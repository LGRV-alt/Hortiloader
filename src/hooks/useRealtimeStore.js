import { create } from "zustand";
import pb from "../api/pbConnect";
import { TASK_QUERY, useTaskStore } from "./useTaskStore";

// Live updates for the board's selected week via PocketBase realtime (SSE).
//
// status:
//   idle         - not connected (logged out / not started)
//   connecting   - first subscribe for this session is in progress
//   live         - connected and receiving changes
//   reconnecting - connection dropped; the SDK is retrying on its own
//                  (it retries forever, backing off up to every 2s)
//   offline      - browser is offline, or subscribing failed outright -
//                  needs a reconnect (automatic when the browser comes back
//                  online / the tab is refocused, or via reconnect())
//
// Realtime doesn't replay events missed while disconnected, so every
// reconnect triggers a silent task refetch to catch up.

// Module-level handles - these aren't UI state, so they live outside zustand.
let unsubscribeTasks = null;
let unsubscribeConnect = null;
let generation = 0; // bumps on every connect/disconnect so stale async work can bail out
let needsResync = false; // set when the connection drops; cleared after resync
let lifecycleAttached = false;
let onlineCheckTimer = null;

const ONLINE_RECHECK_MS = 5000;

const buildRealtimeFilter = ({ week, year }) =>
  // Deliberately no `deleted = false`: a soft delete is an update that sets
  // deleted=true, and the filter is checked against the record's NEW values,
  // so excluding deleted records would hide soft deletes from other users.
  pb.filter("weekNumber = {:week} && year = {:year}", { week, year });

function resyncTasks() {
  const params = useRealtimeStore.getState().params;
  if (!params) return;
  useTaskStore
    .getState()
    .fetchTasks(params, { silent: true })
    .catch((err) => console.error("Realtime resync failed:", err));
}

function handleTaskEvent(event) {
  useRealtimeStore.setState({ lastEventAt: Date.now() });
  useTaskStore.getState().applyRealtimeEvent(event);
}

// PB_CONNECT fires on the first connect and on every automatic reconnect,
// after the SDK has resubmitted our subscriptions.
function handleConnect() {
  useRealtimeStore.setState({ status: "live", lastConnectedAt: Date.now() });
  if (needsResync) {
    needsResync = false;
    resyncTasks();
  }
}

async function teardownTaskSubscription() {
  const unsub = unsubscribeTasks;
  unsubscribeTasks = null;
  if (unsub) {
    try {
      await unsub();
    } catch (err) {
      console.warn("Realtime unsubscribe failed:", err);
    }
  }
}

function attachLifecycleListeners() {
  if (lifecycleAttached) return;
  lifecycleAttached = true;

  // activeSubscriptions is empty when we unsubscribed on purpose.
  pb.realtime.onDisconnect = (activeSubscriptions) => {
    if (!activeSubscriptions.length) return;
    needsResync = true;
    const { status } = useRealtimeStore.getState();
    if (status !== "offline" && status !== "idle") {
      useRealtimeStore.setState({ status: "reconnecting" });
    }
  };

  window.addEventListener("offline", () => {
    if (useRealtimeStore.getState().status === "idle") return;
    needsResync = true;
    useRealtimeStore.setState({ status: "offline" });
  });

  window.addEventListener("online", () => {
    if (useRealtimeStore.getState().status === "idle") return;
    useRealtimeStore.setState({ status: "reconnecting" });
    // Normally the SDK's own retry loop picks the connection back up and
    // PB_CONNECT flips us to live. If it hasn't shortly after the network
    // returns, force a fresh subscribe.
    clearTimeout(onlineCheckTimer);
    onlineCheckTimer = setTimeout(() => {
      const { status, reconnect } = useRealtimeStore.getState();
      if (status !== "live" && status !== "idle") reconnect();
    }, ONLINE_RECHECK_MS);
  });

  // Laptops waking from sleep / long-backgrounded tabs can leave a dead
  // connection behind - check again when the user comes back to the tab.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    const { status, reconnect } = useRealtimeStore.getState();
    if (status === "idle" || status === "connecting") return;
    if (status !== "live" || !pb.realtime.isConnected) reconnect();
  });
}

export const useRealtimeStore = create((set, get) => ({
  status: "idle",
  params: null, // { week, year } currently subscribed to
  lastEventAt: null,
  lastConnectedAt: null,

  /**
   * Subscribe to task changes for { week, year }, replacing any previous
   * week's subscription. Safe to call on every week/year change.
   */
  connect: async (params) => {
    const gen = ++generation;
    attachLifecycleListeners();

    const { status } = get();
    set({
      params,
      // Keep showing "live" while swapping weeks on a healthy connection
      // rather than flashing "connecting".
      status: !navigator.onLine
        ? "offline"
        : status === "live"
          ? "live"
          : status === "idle"
            ? "connecting"
            : "reconnecting",
    });

    await teardownTaskSubscription();
    if (gen !== generation) return;

    try {
      if (!unsubscribeConnect) {
        const unsub = await pb.realtime.subscribe("PB_CONNECT", handleConnect);
        if (gen !== generation) {
          await unsub();
          return;
        }
        unsubscribeConnect = unsub;
      }

      const unsub = await pb
        .collection("tasks")
        .subscribe("*", handleTaskEvent, {
          ...TASK_QUERY,
          filter: buildRealtimeFilter(params),
        });
      if (gen !== generation) {
        await unsub();
        return;
      }
      unsubscribeTasks = unsub;
      set({ status: "live", lastConnectedAt: Date.now() });
    } catch (err) {
      if (gen !== generation) return;
      console.error("Realtime subscribe failed:", err);
      needsResync = true;
      set({ status: "offline" });
    }
  },

  /** Force a fresh subscription for the current week and resync tasks. */
  reconnect: async () => {
    const { params, connect } = get();
    if (!params) return;
    needsResync = false;
    await connect(params);
    if (get().status === "live") resyncTasks();
  },

  /** Drop all subscriptions (logout / unmount). */
  disconnect: async () => {
    ++generation;
    clearTimeout(onlineCheckTimer);
    needsResync = false;
    set({ status: "idle", params: null });

    await teardownTaskSubscription();
    const unsub = unsubscribeConnect;
    unsubscribeConnect = null;
    if (unsub) {
      try {
        await unsub();
      } catch (err) {
        console.warn("Realtime unsubscribe failed:", err);
      }
    }
  },
}));
