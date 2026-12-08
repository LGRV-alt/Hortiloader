import { useEffect } from "react";
import { create } from "zustand";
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
  const { id, name, subscription_status, trial_ends, grace_ends } = org;
  localStorage.setItem(
    BILLING_CACHE_KEY,
    JSON.stringify({ id, name, subscription_status, trial_ends, grace_ends }),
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

// One shared copy of the org's billing status for the whole app. Several
// components read it (SubscriptionGate, TrialBanner, and the trial/pending
// badges in the header and side menu); previously each one fetched the
// organization record itself whenever it mounted - so e.g. opening the side
// menu fetched it twice. Now it's fetched once per login/org and shared.
const useBillingStore = create(() => ({
  org: usableCache(),
  loading: !usableCache(),
}));

let started = false;
let fetchedForOrg = null; // org id the current data was fetched for
let inflight = null; // { orgId, promise } - dedupes concurrent refreshes

// Fetch the org record once - concurrent callers share the same request.
// Resolves to the record, or null on failure.
function fetchOrg(orgId) {
  if (inflight?.orgId === orgId) return inflight.promise;

  const promise = (async () => {
    try {
      // requestKey: null - opt out of SDK auto-cancel; dedupe is handled
      // by `inflight` above.
      const record = await pb
        .collection("organization")
        .getOne(orgId, { requestKey: null });
      // Only store it if it's still the logged-in user's org.
      if (pb.authStore.record?.organization === orgId) {
        writeCachedOrg(record);
        fetchedForOrg = orgId;
        useBillingStore.setState({ org: record, loading: false });
      }
      return record;
    } catch (err) {
      console.error("Failed to load organization:", err);
      useBillingStore.setState({ loading: false });
      return null;
    } finally {
      if (inflight?.promise === promise) inflight = null;
    }
  })();
  inflight = { orgId, promise };
  return promise;
}

async function refresh() {
  const orgId = pb.authStore.record?.organization;
  if (!pb.authStore.isValid || !orgId) {
    fetchedForOrg = null;
    useBillingStore.setState({ org: null, loading: false });
    return null;
  }
  return fetchOrg(orgId);
}

/**
 * Load the logged-in user's organization record, sharing the request with
 * the billing check (login() uses this for its org-name check, so logging
 * in fetches the org once, not twice). Resolves to the record or null.
 */
export function loadOrganization(orgId) {
  return fetchOrg(orgId);
}

/** The organization's name from the shared record (null until loaded). */
export function useOrganizationName() {
  useEffect(() => {
    ensureStarted();
  }, []);
  return useBillingStore((st) => st.org?.name ?? null);
}

// Started by the first component that uses the hook; runs for the app's
// lifetime.
function ensureStarted() {
  if (started) return;
  started = true;
  refresh();
  // Only refetch when the logged-in org actually changes (login, logout,
  // switching accounts) - not on every auth store save.
  pb.authStore.onChange(() => {
    const orgId = pb.authStore.isValid
      ? pb.authStore.record?.organization
      : null;
    if (orgId && orgId === fetchedForOrg) return;
    const cached = usableCache();
    useBillingStore.setState({ org: cached, loading: !cached && !!orgId });
    refresh();
  });
}

export default function useSubscriptionStatus() {
  const org = useBillingStore((st) => st.org);
  const loading = useBillingStore((st) => st.loading);

  useEffect(() => {
    ensureStarted();
  }, []);

  return { ...computeUiState(org), loading, refresh };
}
