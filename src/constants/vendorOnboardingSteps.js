/** Wizard screen order (UI steps). */
export const WIZARD_STEPS = [
  { id: "welcome", title: "Welcome", skippable: true },
  { id: "setupChoice", title: "Setup choice", skippable: true },
  { id: "basics", title: "Basics", skippable: false },
  { id: "businessPhotos", title: "Business photos", skippable: false },
  { id: "business", title: "Business details", skippable: false },
  { id: "offerings", title: "Packages", skippable: false },
  { id: "availability", title: "Availability", skippable: true },
  { id: "stripe", title: "Payments", skippable: false },
  { id: "celebration", title: "Finish", skippable: false }
];

/** Map API onboarding currentStep to wizard index. */
export const API_STEP_TO_WIZARD_INDEX = {
  contact: 2,
  profilePhoto: 2,
  businessIdentity: 4,
  coverPhoto: 3,
  location: 4,
  gallery: 3,
  categories: 4,
  storefront: 5,
  offerings: 5,
  availability: 6,
  stripe: 7
};

export const ONBOARDING_STEP_STORAGE_KEY = "vehndr_onboarding_step";
export const ONBOARDING_SKIP_STORAGE_KEY = "vehndr_onboarding_skipped_at";

export const STEP_LABELS = {
  contact: "Contact info",
  profilePhoto: "Profile photo",
  businessIdentity: "Business details",
  coverPhoto: "Cover photo",
  location: "Location",
  gallery: "Gallery photos",
  categories: "Categories",
  storefront: "Storefront item",
  offerings: "Packages",
  availability: "Availability",
  stripe: "Stripe payments",
  celebration: "Finish"
};

export function wizardIndexFromApiStep(apiStep, user, vendor) {
  if (!apiStep) return 0;
  if (apiStep === "businessIdentity") {
    if (!vendor?.name || !vendor?.profileImage) return 2;
    if (!vendor?.description || !vendor?.location || !vendor?.categories?.length) return 4;
    return 4;
  }
  if (apiStep === "contact") {
    if (!user?.name || !vendor?.profileImage) return 2;
    return API_STEP_TO_WIZARD_INDEX.contact ?? 2;
  }
  return API_STEP_TO_WIZARD_INDEX[apiStep] ?? 0;
}
