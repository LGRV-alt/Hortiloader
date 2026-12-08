import { useEffect, useState } from "react";
import { IoIosRefresh } from "react-icons/io";
import toast from "react-hot-toast";
import { useRealtimeStore } from "../hooks/useRealtimeStore";
import { useTaskStore } from "../hooks/useTaskStore";

// The server routinely drops idle realtime connections and the SDK
// reconnects within a second or two - only show "reconnecting" if it lasts
// longer than this, so the indicator doesn't flicker.
const RECONNECTING_GRACE_MS = 3000;

const STYLES = {
  connecting: {
    dot: "bg-gray-400 animate-pulse",
    label: "Connecting…",
    title: "Connecting to live updates",
  },
  live: {
    dot: "bg-green-500",
    label: "Live",
    title: "Connected — changes from other users appear automatically",
  },
  reconnecting: {
    dot: "bg-amber-400 animate-pulse",
    label: "Reconnecting…",
    title: "Connection lost — trying to reconnect. Changes from other users may be missing.",
  },
  offline: {
    dot: "bg-red-500",
    label: "Offline",
    title: "Not receiving live updates. Changes from other users may be missing.",
  },
};

const formatTime = (ms) =>
  new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

// Header connection indicator. While live it's just a dot + "Live"; when the
// connection is down it also shows when the board was last synced and a
// Refresh button (reconnect + refetch the week).
export default function RealtimeStatus() {
  const status = useRealtimeStore((s) => s.status);
  const lastEventAt = useRealtimeStore((s) => s.lastEventAt);
  const reconnect = useRealtimeStore((s) => s.reconnect);
  const lastFetched = useTaskStore((s) => s.lastFetched);
  const [showReconnecting, setShowReconnecting] = useState(false);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    if (status !== "reconnecting") {
      setShowReconnecting(false);
      return;
    }
    const timer = setTimeout(
      () => setShowReconnecting(true),
      RECONNECTING_GRACE_MS,
    );
    return () => clearTimeout(timer);
  }, [status]);

  if (status === "idle") return null;

  // During the grace period keep showing "Live".
  const shown =
    status === "reconnecting" && !showReconnecting ? "live" : status;
  const style = STYLES[shown];
  const disconnected = shown === "reconnecting" || shown === "offline";

  // The board is as fresh as the latest full fetch or realtime change.
  const lastSynced = Math.max(lastFetched || 0, lastEventAt || 0) || null;
  const title = lastSynced
    ? `${style.title} Last synced ${formatTime(lastSynced)}.`
    : style.title;

  const handleRefresh = async () => {
    setRetrying(true);
    try {
      await reconnect();
      if (useRealtimeStore.getState().status === "live") {
        toast.success("Reconnected");
      } else {
        toast.error("Still can't reach the server — check your connection.");
      }
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div className="flex items-center gap-1.5 text-xs text-gray-300">
      <span
        role="status"
        aria-live="polite"
        aria-label={`Live updates: ${style.label}`}
        title={title}
        className="flex items-center gap-1"
      >
        <span className={`inline-block w-2 h-2 rounded-full ${style.dot}`} />
        <span>{style.label}</span>
      </span>

      {disconnected && (
        <>
          {lastSynced && (
            <span className="hidden sm:inline text-gray-400">
              · synced {formatTime(lastSynced)}
            </span>
          )}
          <button
            type="button"
            onClick={handleRefresh}
            disabled={retrying}
            className="flex items-center gap-0.5 rounded px-1 text-blue-400 hover:text-blue-300 hover:bg-white/10 disabled:opacity-60"
            title="Reconnect and reload this week"
          >
            <IoIosRefresh className={retrying ? "animate-spin" : ""} />
            <span>Refresh</span>
          </button>
        </>
      )}
    </div>
  );
}
