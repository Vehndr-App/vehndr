const KEY = "vehndr_preview_concierge_setup";

export function isLocalOnboardingPreview() {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname;
  return host === "localhost" || host === "127.0.0.1";
}

export function markPreviewConciergeRequested(vendorId) {
  if (!isLocalOnboardingPreview() || !vendorId) return;
  window.localStorage.setItem(KEY, String(vendorId));
}

export function isPreviewConciergeRequested(vendorId) {
  if (!isLocalOnboardingPreview() || !vendorId) return false;
  return window.localStorage.getItem(KEY) === String(vendorId);
}

export function clearPreviewConciergeRequested(vendorId) {
  if (!isLocalOnboardingPreview()) return;
  if (!vendorId || window.localStorage.getItem(KEY) === String(vendorId)) {
    window.localStorage.removeItem(KEY);
  }
}

export function applyPreviewConcierge(onboarding, vendorId) {
  if (!onboarding) return onboarding;
  if (onboarding.conciergeSetup?.status === "requested" || onboarding.conciergeSetup?.status === "in_progress") return onboarding;
  if (!isPreviewConciergeRequested(vendorId)) return onboarding;
  return {
    ...onboarding,
    conciergeSetup: {
      ...(onboarding.conciergeSetup || {}),
      status: "requested"
    }
  };
}
