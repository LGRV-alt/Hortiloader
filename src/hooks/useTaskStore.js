// import { create } from "zustand";
// import pb from "../api/pbConnect";

// const buildFilter = ({ week, year } = {}) => {
//   const parts = ["deleted = false"];
//   if (Number.isInteger(week)) parts.push(`weekNumber = ${week}`);
//   if (Number.isInteger(year)) parts.push(`year = ${year}`);
//   return parts.join(" && ");
// };

// export const useTaskStore = create((set, get) => ({
//   tasks: [],
//   loading: false,
//   pollingIntervalId: null,
//   lastFetched: null,
//   // currentFetchId: null,

//   fetchTasks: async (params) => {
//     const isInitialLoad = get().tasks.length === 0;
//     console.log("fetch tasks called");

//     // const fetchId = crypto.randomUUID();
//     // set({ currentFetchId: fetchId, loading: true });
//     if (isInitialLoad) set({ loading: true });
//     try {
//       set({ loading: true });
//       const filter = buildFilter(params);
//       const tasks = await pb
//         .collection("tasks")
//         .getFullList({ filter, sort: "+created" });
//       // if (get().currentFetchId !== fetchId) return;
//       set({ tasks, lastFetched: new Date().toISOString(), loading: false });
//     } finally {
//       if (isInitialLoad) set({ loading: false });
//       // }  catch (err) {
//       //   if (get().currentFetchId === fetchId) set({ loading: false });
//       //   throw err;
//     }
//   },

//   startPolling: (ms = 5 * 60 * 1000, params) => {
//     if (get().pollingIntervalId) return;
//     console.log("Polling check");

//     const intervalId = setInterval(() => {
//       const { lastFetched, fetchTasks } = get();
//       const now = Date.now();

//       // If never fetched, or it's older than `ms`, then fetch
//       if (!lastFetched || now - new Date(lastFetched).getTime() >= ms) {
//         fetchTasks(params);
//       }
//     }, 3000); // check every second (or every 30s to be lighter)

//     set({ pollingIntervalId: intervalId });
//   },

//   stopPolling: () => {
//     const id = get().pollingIntervalId;
//     if (id) {
//       clearInterval(id);
//       set({ pollingIntervalId: null });
//     }
//   },

//   startPollingWithImmediateFetch: (params) => {
//     get().fetchTasks(params); // Immediate fetch
//     get().startPolling(); // Start polling after that
//   },

//   createTask: async (data) => {
//     const tempId = crypto.randomUUID();
//     const optimisticTask = { ...data, id: tempId, _optimistic: true };
//     set((state) => ({ tasks: [...state.tasks, optimisticTask] }));

//     try {
//       const created = await pb.collection("tasks").create(data);
//       set((state) => ({
//         tasks: state.tasks.map((t) => (t.id === tempId ? created : t)),
//       }));
//     } catch (err) {
//       set((state) => ({
//         tasks: state.tasks.filter((t) => t.id !== tempId),
//       }));
//       throw err;
//     }
//   },

//   updateTask: async (id, data) => {
//     const prev = get().tasks.find((t) => t.id === id);
//     set((state) => ({
//       tasks: state.tasks.map((t) => (t.id === id ? { ...t, ...data } : t)),
//     }));

//     try {
//       const updated = await pb.collection("tasks").update(id, data);
//       set((state) => ({
//         tasks: state.tasks.map((t) => (t.id === id ? updated : t)),
//       }));
//     } catch (err) {
//       set((state) => ({
//         tasks: state.tasks.map((t) => (t.id === id ? prev : t)),
//       }));
//       throw err;
//     }
//   },

//   deleteTask: async (id) => {
//     const prevTasks = get().tasks;
//     set((state) => ({
//       tasks: state.tasks.filter((t) => t.id !== id),
//     }));

//     try {
//       // Get the user at the moment you delete!
//       const user = pb.authStore?.record;
//       await pb.collection("tasks").update(id, {
//         deleted: true,
//         deleted_by: user?.id ?? null, // fallback if user is undefined
//         deleted_at: new Date().toISOString(),
//       });
//       // await pb.collection("tasks").delete(id);
//     } catch (err) {
//       set({ tasks: prevTasks });
//       throw err;
//     }
//   },
// }));

import { create } from "zustand";
import pb from "../api/pbConnect";

// Every task the store holds is loaded with its creator's/updater's display
// name attached (expand), limited to just that field. View Task reads the
// names from here instead of fetching the task again. Used for the list
// fetch, create/update responses, and the realtime subscription, so a record
// never loses its names when it's replaced.
export const TASK_QUERY = {
  expand: "created_by,updated_by",
  fields:
    "*,expand.created_by.display_username,expand.updated_by.display_username",
};

const buildFilter = ({ week, year } = {}) => {
  const parts = ["deleted = false"];
  if (Number.isInteger(week)) parts.push(`weekNumber = ${week}`);
  if (Number.isInteger(year)) parts.push(`year = ${year}`);
  return parts.join(" && ");
};

const paramsKey = (p = {}) =>
  `${Number.isInteger(p.week) ? p.week : "any"}-${
    Number.isInteger(p.year) ? p.year : "any"
  }`;

// Fields worth recording in the task_history audit trail (metadata like
// updated_by is tracked separately and isn't itself a "change").
// How many recently viewed weeks to keep in memory for instant switching.
const WEEK_CACHE_SIZE = 8;

// Returns a new cache with key set (most recent last), trimmed to size.
function cacheWeek(cache, key, tasks, fetchedAt) {
  if (!key || !fetchedAt) return cache;
  const next = { ...cache };
  delete next[key];
  next[key] = { tasks, fetchedAt };
  const keys = Object.keys(next);
  for (const old of keys.slice(0, Math.max(0, keys.length - WEEK_CACHE_SIZE))) {
    delete next[old];
  }
  return next;
}

const HISTORY_TRACKED_FIELDS = [
  "title",
  "day",
  "postcode",
  "orderNumber",
  "customerType",
  "other",
  "weekNumber",
  "orderInfo",
  "status",
  "year",
  "trollies",
  "extras",
];

const matchesParams = (record, params = {}) =>
  (!Number.isInteger(params.week) || Number(record.weekNumber) === params.week) &&
  (!Number.isInteger(params.year) || Number(record.year) === params.year);

// Applies one realtime event ({ action, record }) to a task list for the
// given week/year params. Pure - returns the same array if nothing changed.
//
// - A record that no longer belongs (deleted, soft-deleted, or moved to a
//   different week/year) is removed if present.
// - A create for a record we don't have yet is skipped while one of our own
//   optimistic creates by the same user is pending: createTask() swaps the
//   temp item for the real record when its API call returns, so adding it
//   here too would show a duplicate.
// - An update never replaces a record with an older version of itself
//   (`updated` is a sortable "YYYY-MM-DD HH:MM:SS.mmmZ" string).
function reduceRealtimeEvent(tasks, { action, record }, params) {
  if (!record?.id) return tasks;
  const idx = tasks.findIndex((t) => t.id === record.id);
  const belongs =
    action !== "delete" && !record.deleted && matchesParams(record, params);

  if (!belongs) {
    return idx === -1 ? tasks : tasks.filter((t) => t.id !== record.id);
  }

  if (idx === -1) {
    const ownCreatePending =
      action === "create" &&
      tasks.some((t) => t._optimistic && t.created_by === record.created_by);
    return ownCreatePending ? tasks : [...tasks, record];
  }

  const existing = tasks[idx];
  if (existing.updated && record.updated && record.updated < existing.updated) {
    return tasks;
  }
  const next = tasks.slice();
  next[idx] = record;
  return next;
}

function buildChanges(prev, data) {
  const changes = {};
  for (const key of HISTORY_TRACKED_FIELDS) {
    if (!(key in data)) continue;
    const before = prev?.[key] ?? null;
    const after = data[key] ?? null;
    if (String(before) !== String(after)) {
      changes[key] = { from: before, to: after };
    }
  }
  return changes;
}

export const useTaskStore = create((set, get) => ({
  tasks: [],
  loading: false,
  inFlight: false,
  pollingIntervalId: null,
  pollingMs: 5 * 60 * 1000, // 5 minutes
  lastFetched: null, // number (epoch ms) is easier for comparisons
  currentParamsKey: null, // tracks the params used for the last fetch
  currentFetchId: null,
  activeParams: null, // week/year the board is showing (or loading) - realtime events are matched against this
  pendingEvents: [], // realtime events received while a fetch is in flight, replayed onto its result
  weekCache: {}, // paramsKey -> { tasks, fetchedAt } for recently viewed weeks

  /** Clear everything - called on logout so the next account never sees cached data. */
  reset: () => {
    get().stopPolling();
    set({
      tasks: [],
      weekCache: {},
      pendingEvents: [],
      activeParams: null,
      currentParamsKey: null,
      currentFetchId: null,
      lastFetched: null,
      loading: false,
      inFlight: false,
    });
  },

  // fetchTasks: async (params) => {
  //   const key = paramsKey(params);
  //   const state = get();
  //   if (state.inFlight) return;

  //   const isInitialLoad = state.tasks.length === 0;
  //   if (isInitialLoad) set({ loading: true });

  //   try {
  //     set({ loading: true, inFlight: true });

  //     const filter = buildFilter(params);
  //     const tasks = await pb
  //       .collection("tasks")
  //       .getFullList({ filter, sort: "+created" });

  //     set({
  //       tasks,
  //       lastFetched: Date.now(),
  //       currentParamsKey: key,
  //       loading: false,
  //       inFlight: false,
  //     });
  //   } catch (err) {
  //     // keep lastFetched unchanged on failure so we’ll retry on next tick
  //     set({ loading: false, inFlight: false });
  //     throw err;
  //   }
  // },

  /**
   * Fetch tasks for { week, year }. `silent: true` skips the full-screen
   * loader - used for background polls and realtime resyncs so the board
   * doesn't flash while the user is working.
   */
  fetchTasks: async (params, { silent = false } = {}) => {
    const fetchId = crypto.randomUUID();
    const startedAt = Date.now();
    const key = paramsKey(params);
    const state = get();

    // Switching weeks: stash the week we're leaving (including any realtime
    // / optimistic changes made to it since it was fetched), and if we've
    // seen the target week recently, show it straight away and refresh it
    // silently instead of putting up the full-screen loader.
    let weekCache = state.weekCache;
    let fromCache = {};
    if (key !== state.currentParamsKey) {
      weekCache = cacheWeek(
        weekCache,
        state.currentParamsKey,
        state.tasks,
        state.lastFetched,
      );
      const cached = weekCache[key];
      if (cached) {
        silent = true;
        fromCache = {
          tasks: cached.tasks,
          currentParamsKey: key,
          lastFetched: cached.fetchedAt,
        };
      }
    }

    // Events that arrived before this point are already reflected in what
    // this fetch will return, so the buffer starts fresh.
    set({
      currentFetchId: fetchId,
      inFlight: true,
      activeParams: params,
      pendingEvents: [],
      weekCache,
      ...fromCache,
      ...(silent ? {} : { loading: true }),
    });

    try {
      const filter = buildFilter(params);
      const fetched = await pb
        .collection("tasks")
        .getFullList({ filter, sort: "+created", ...TASK_QUERY });

      // only the latest request is allowed to commit
      if (get().currentFetchId !== fetchId) return;

      // Replay realtime events that landed while the request was in flight -
      // the fetched snapshot may predate them.
      const tasks = get().pendingEvents.reduce(
        (list, event) => reduceRealtimeEvent(list, event, params),
        fetched,
      );

      set((s) => ({
        tasks,
        pendingEvents: [],
        lastFetched: startedAt,
        currentParamsKey: key,
        weekCache: cacheWeek(s.weekCache, key, tasks, startedAt),
        inFlight: false,
        loading: false,
      }));
    } catch (err) {
      // ignore abort-like errors below, see #2
      if (get().currentFetchId === fetchId) {
        const { pendingEvents, currentParamsKey } = get();
        // If the board is still showing these params, don't lose the
        // buffered events - apply them to what's on screen.
        const sameParams = currentParamsKey === key;
        set((state) => ({
          tasks: sameParams
            ? pendingEvents.reduce(
                (list, event) => reduceRealtimeEvent(list, event, params),
                state.tasks,
              )
            : state.tasks,
          pendingEvents: [],
          inFlight: false,
          loading: false,
        }));
      }
      throw err;
    }
  },

  /** Apply a realtime { action, record } event from useRealtimeStore. */
  applyRealtimeEvent: (event) => {
    const { activeParams, inFlight } = get();
    if (!activeParams) return;
    if (inFlight) {
      set((state) => ({ pendingEvents: [...state.pendingEvents, event] }));
      return;
    }
    set((state) => {
      const tasks = reduceRealtimeEvent(state.tasks, event, activeParams);
      return tasks === state.tasks ? state : { tasks };
    });
  },

  /** Start polling with specific params and optional interval ms. */
  startPolling: (ms, params) => {
    // Always reset the interval when (re)starting so new params are respected
    const { pollingIntervalId } = get();
    if (pollingIntervalId) {
      clearInterval(pollingIntervalId);
    }

    if (typeof ms === "number" && ms > 0) {
      set({ pollingMs: ms });
    }

    const intervalId = setInterval(() => {
      const { lastFetched, pollingMs, currentParamsKey, loading, inFlight } =
        get();

      // 1) If params changed since last fetch → fetch immediately
      const key = paramsKey(params);
      if (key !== currentParamsKey) {
        get()
          .fetchTasks(params)
          .catch((err) => console.error("Task fetch failed:", err));
        return;
      }

      // 2) Time-based refresh every pollingMs from the last successful fetch.
      // Silent: with realtime this is a background safety net (it also
      // catches tasks another user moved OUT of this week, which the
      // week-filtered realtime subscription can't see).
      if (!loading && !inFlight) {
        const now = Date.now();
        if (!lastFetched || now - lastFetched >= pollingMs) {
          get()
            .fetchTasks(params, { silent: true })
            .catch((err) => console.error("Background task poll failed:", err));
        }
      }
    }, 5000); // check every 5s; light weight, responsive

    set({ pollingIntervalId: intervalId });
  },

  stopPolling: () => {
    const id = get().pollingIntervalId;
    if (id) {
      clearInterval(id);
      set({ pollingIntervalId: null });
    }
  },

  /** Convenience: fetch now, then start polling with the same params + interval. */
  startPollingWithImmediateFetch: (params, ms) => {
    get()
      .fetchTasks(params)
      .catch((err) => console.error("Task fetch failed:", err));
    get().startPolling(ms, params);
  },

  createTask: async (data) => {
    const tempId = crypto.randomUUID();
    const optimisticTask = { ...data, id: tempId, _optimistic: true };
    set((state) => ({ tasks: [...state.tasks, optimisticTask] }));

    try {
      const created = await pb.collection("tasks").create(data, TASK_QUERY);
      // Drop any copy realtime already delivered before swapping in the
      // real record, so the task never appears twice.
      set((state) => ({
        tasks: state.tasks
          .filter((t) => t.id !== created.id)
          .map((t) => (t.id === tempId ? created : t)),
      }));
    } catch (err) {
      set((state) => ({
        tasks: state.tasks.filter((t) => t.id !== tempId),
      }));
      throw err;
    }
  },

  updateTask: async (id, data) => {
    const prev = get().tasks.find((t) => t.id === id);
    set((state) => ({
      tasks: state.tasks.map((t) => (t.id === id ? { ...t, ...data } : t)),
    }));

    try {
      const updated = await pb
        .collection("tasks")
        .update(id, data, TASK_QUERY);
      set((state) => ({
        tasks: state.tasks.map((t) => (t.id === id ? updated : t)),
      }));

      // Best-effort audit trail — a history-write failure shouldn't roll
      // back the task update itself, so it's fire-and-forget.
      const changes = buildChanges(prev, data);
      if (Object.keys(changes).length > 0) {
        const changedBy = data.updated_by ?? pb.authStore.record?.id;
        pb.collection("task_history")
          .create({
            task: id,
            changed_by: changedBy,
            user: changedBy,
            org: prev?.org,
            changes,
          })
          .catch((err) => console.error("Failed to record task history:", err));
      }
    } catch (err) {
      set((state) => ({
        tasks: state.tasks.map((t) => (t.id === id ? prev : t)),
      }));
      throw err;
    }
  },

  deleteTask: async (id) => {
    const prevTasks = get().tasks;
    set((state) => ({
      tasks: state.tasks.filter((t) => t.id !== id),
    }));

    try {
      const user = pb.authStore?.record;
      await pb.collection("tasks").update(id, {
        deleted: true,
        deleted_by: user?.id ?? null,
        deleted_at: new Date().toISOString(),
      });
    } catch (err) {
      set({ tasks: prevTasks });
      throw err;
    }
  },
}));
