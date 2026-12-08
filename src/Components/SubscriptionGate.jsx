import { useEffect, useRef, useState } from "react";
import useSubscriptionStatus from "../hooks/useSubscriptionStatus";
import SubscribeRequired from "../pages/SubscribeRequired";
import DanishTrolleyLoader from "./DanishTrolleyLoader";

// Only show the loading screen if the org-status check is actually slow -
// returning users normally get a cached answer instantly, and a fresh check
// usually finishes well within this.
const SHOW_LOADER_AFTER_MS = 300;
// Once the loader does appear, keep it up at least this long so it doesn't
// just flash.
const MIN_LOADER_VISIBLE_MS = 800;

// Wraps the authenticated app shell. Blocks app access once the org's
// grace period has ended and it's not active/comped/pending - see
// useSubscriptionStatus for the underlying rule.
export default function SubscriptionGate({ children }) {
  const { uiState, loading } = useSubscriptionStatus();
  const [showLoader, setShowLoader] = useState(false);
  const shownAtRef = useRef(0);

  useEffect(() => {
    if (loading) {
      if (showLoader) return;
      const timer = setTimeout(() => {
        shownAtRef.current = Date.now();
        setShowLoader(true);
      }, SHOW_LOADER_AFTER_MS);
      return () => clearTimeout(timer);
    }

    if (!showLoader) return;
    const remaining = Math.max(
      0,
      MIN_LOADER_VISIBLE_MS - (Date.now() - shownAtRef.current),
    );
    const timer = setTimeout(() => setShowLoader(false), remaining);
    return () => clearTimeout(timer);
  }, [loading, showLoader]);

  if (showLoader) {
    return (
      <div
        className="fixed inset-0 z-50 flex flex-col justify-center bg-white dark:bg-darkMain gap-4"
        role="status"
        aria-live="polite"
        aria-label="Loading"
      >
        <div className="flex justify-center items-center flex-col">
          <p className="dark:text-slate-300 text-slate-600 text-lg font-bold ">
            Gathering your orders...
          </p>
        </div>
        <div className="">
          <DanishTrolleyLoader />
        </div>
      </div>
    );
  }

  // Still checking, but not for long enough to bother showing the loader.
  if (loading) {
    return <div className="fixed inset-0 bg-white dark:bg-darkMain" />;
  }

  if (uiState === "blocked") {
    return <SubscribeRequired />;
  }

  return children;
}
