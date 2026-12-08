// Pulsing grey placeholder shown while content loads. Size it like the
// content it stands in for (e.g. "w-20", "w-3/4 h-3") so nothing shifts
// when the real thing arrives.
export default function Skeleton({ className = "w-20" }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block h-[0.9em] align-middle rounded bg-slate-300 dark:bg-slate-600 animate-pulse ${className}`}
    />
  );
}
