const STEP_LABELS = {
  contact: "Contact info",
  profilePhoto: "Profile photo",
  businessIdentity: "Business details",
  coverPhoto: "Cover photo",
  location: "Location",
  gallery: "Gallery photos",
  categories: "Categories",
  offerings: "Packages",
  availability: "Availability",
  stripe: "Payments"
};

const IN_PROGRESS_KEY = "vehndr_admin_setup_in_progress";

export function isConciergeWaiting(status) {
  return status === "requested" || status === "in_progress";
}

export function conciergeStatusLabel(status) {
  if (status === "in_progress") return "In progress";
  if (status === "completed") return "Complete";
  if (status === "requested") return "Requested";
  return "";
}

export function readLocalInProgressIds() {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(IN_PROGRESS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function markLocalSetupInProgress(vendorId) {
  if (typeof window === "undefined" || !vendorId) return;
  const ids = new Set(readLocalInProgressIds());
  ids.add(String(vendorId));
  window.localStorage.setItem(IN_PROGRESS_KEY, JSON.stringify([...ids]));
}

export function resolvedConciergeStatus(vendor) {
  const status = vendor?.conciergeSetup?.status || "";
  if (status === "completed") return "completed";
  if (status === "in_progress") return "in_progress";
  if (readLocalInProgressIds().includes(String(vendor?.id)) && status !== "completed") {
    return "in_progress";
  }
  return status;
}

function fallbackMissing(vendor) {
  const missing = [];
  if (!vendor?.profileImage && !vendor?.heroImage) missing.push("Photos");
  if (!vendor?.description) missing.push("Business details");
  if (!vendor?.location) missing.push("Location");
  if (!vendor?.categories?.length) missing.push("Categories");
  if (!vendor?.stripeChargesEnabled) missing.push("Payments");
  return missing;
}

export function vendorSetupProgress(vendor) {
  if (typeof vendor?.onboardingPercent === "number") {
    return {
      percent: vendor.onboardingPercent,
      missing: Array.isArray(vendor.onboardingMissing) ? vendor.onboardingMissing : []
    };
  }

  const missing = fallbackMissing(vendor);
  const total = 5;
  const percent = Math.round(((total - missing.length) / total) * 100);
  return { percent, missing };
}

export function missingStepLabels(keys = []) {
  return keys.map((key) => STEP_LABELS[key] || key);
}
