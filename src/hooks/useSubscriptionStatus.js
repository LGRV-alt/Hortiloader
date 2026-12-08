import { useCallback, useEffect, useState } from "react";
import pb from "../api/pbConnect";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

// Last-known billing fields for the user's org, so returning users get into
// the app instantly while the real status is re-checked in the background.
// Cleared on signout (see signout() in src/api/pocketbase.js).
export const BILLING_CACHE_KEY = "org_billing_cache";

function readCachedOrg() {
  const orgId = pb.authStore.record?.organization;
  if (!pb.authStore.isValid || !orgId) return null;
  try {
    const cached = JSON.parse(localStorage.getItem(BILLING_CACHE_KEY));
    return cached?.id === orgId ? cached : null;
  } catch {
    return null;
  }
}

function writeCachedOrg(org) {
  const { id, subscription_status, trial_ends, grace_ends } = org;
  localStorage.setItem(
    BILLING_CACHE_KEY,
    JSON.stringify({ id, subscription_status, trial_ends, grace_ends }),
  );
}

// A cached org is only trusted if it lets the user in - if the cache says
// "blocked" we wait for the fresh answer rather than flash the paywall at
// someone who may have just paid.
function usableCache() {
  const cached = readCachedOrg();
  return cached && computeUiState(cached).uiState !== "blocked" ? cached : null;
}

const EMPTY_STATE = {
  status: null,
  trialEnds: null,
  graceEnds: null,
  daysLeftInTrial: null,
  uiState: "clear",
};

// Billing is per-organization - trial_ends/grace_ends/subscription_status
// live on the organization record (see signup() in src/api/pocketbase.js
// for where they get set, and the PocketBase admin UI for how they get
// changed afterwards; there's no server-side code anywhere in this
// feature, so nothing keeps this in sync with Stripe automatically).
function computeUiState(org) {
  if (!org) return EMPTY_STATE;

  const status = org.subscription_status;
  const trialEnds = org.trial_ends ? new Date(org.trial_ends) : null;
  const graceEnds = org.grace_ends ? new Date(org.grace_ends) : null;
  const now = new Date();

  let uiState;
  if (status === "active" || status === "comped") {
    uiState = "clear";
  } else if (status === "pending") {
    uiState = "pending";
  } else if (!graceEnds || now > graceEnds) {
    uiState = "blocked";
  } else if (trialEnds && now <= trialEnds) {
    uiState = "trial";
  } else {
    uiState = "grace";
  }

  const daysLeftInTrial =
    uiState === "trial" && trialEnds
      ? Math.max(0, Math.ceil((trialEnds.getTime() - now.getTime()) / MS_PER_DAY))
      : null;

  return { status, trialEnds, graceEnds, daysLeftInTrial, uiState };
}

export default function useSubscriptionStatus() {
  const [org, setOrg] = useState(usableCache);
  const [loading, setLoading] = useState(() => !usableCache());

  const refresh = useCallback(async () => {
    const orgId = pb.authStore.record?.organization;
    if (!pb.authStore.isValid || !orgId) {
      setOrg(null);
      setLoading(false);
      return;
    }
    try {
      const record = await pb.collection("organization").getOne(orgId);
      writeCachedOrg(record);
      setOrg(record);
      setLoading(false);
    } catch (err) {
      // Mount and authStore.onChange can fire refresh() back to back; the SDK
      // auto-cancels the older request, and the newer one will finish the
      // job - so don't end loading (or log) for the cancelled one.
      if (err?.isAbort) return;
      console.error("Failed to load organization billing status:", err);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const unsub = pb.authStore.onChange(() => {
      const cached = usableCache();
      setOrg(cached);
      setLoading(!cached);
      refresh();
    });
    return () => unsub();
  }, [refresh]);

  return { ...computeUiState(org), loading, refresh };
}
