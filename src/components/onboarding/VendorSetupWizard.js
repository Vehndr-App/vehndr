"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { api } from "../../services/api";
import { getListingType } from "../../utils/listingType";
import { resendVerification } from "../../services/auth";
import { buildVendorFormData } from "../../utils/vendorFormData";
import { resizeImages } from "../../utils/imageResize";
import { useVendorOnboarding } from "../../hooks/useVendorOnboarding";
import OnboardingWizardLayout from "./OnboardingWizardLayout";
import OnboardingStepHeader from "./OnboardingStepHeader";
import PhotoUploadField from "../vendor-profile/PhotoUploadField";
import LocationField from "../vendor-profile/LocationField";
import CategoryFields from "../vendor-profile/CategoryFields";
import StripeConnectButton from "../StripeConnectButton";
import ImageEditorModal from "../ImageEditorModal";
import AutoGrowTextarea from "../AutoGrowTextarea";
import {
  API_STEP_TO_WIZARD_INDEX,
  ONBOARDING_STEP_STORAGE_KEY,
  STEP_LABELS,
  WIZARD_STEPS
} from "../../constants/vendorOnboardingSteps";
import {
  MASCOT_ANIMATIONS,
  setMascotCelebrationActive
} from "../../constants/mascot";
import {
  clearPreviewConciergeRequested,
  isLocalOnboardingPreview,
  markPreviewConciergeRequested
} from "../../utils/previewConciergeSetup";
import { rememberOnboardingProgress } from "../../utils/onboardingProgress";
import { isConciergeWaiting } from "../../utils/adminVendorSetup";

const CELEBRATION_CONFETTI = [
  { left: "8%", color: "#F59E0B", delay: "0s", duration: "2.3s", drift: "-18px", size: 9, round: false },
  { left: "16%", color: "#EC4899", delay: "0.15s", duration: "2.6s", drift: "22px", size: 8, round: true },
  { left: "24%", color: "#10B981", delay: "0.05s", duration: "2.2s", drift: "-12px", size: 10, round: false },
  { left: "32%", color: "#3B82F6", delay: "0.25s", duration: "2.5s", drift: "16px", size: 8, round: true },
  { left: "40%", color: "#F97316", delay: "0.1s", duration: "2.4s", drift: "-20px", size: 9, round: false },
  { left: "48%", color: "#8B5CF6", delay: "0.2s", duration: "2.7s", drift: "14px", size: 10, round: true },
  { left: "56%", color: "#EC4899", delay: "0.08s", duration: "2.3s", drift: "-16px", size: 8, round: false },
  { left: "64%", color: "#F59E0B", delay: "0.28s", duration: "2.5s", drift: "20px", size: 9, round: true },
  { left: "72%", color: "#10B981", delay: "0.12s", duration: "2.2s", drift: "-14px", size: 10, round: false },
  { left: "80%", color: "#3B82F6", delay: "0.22s", duration: "2.6s", drift: "18px", size: 8, round: true },
  { left: "88%", color: "#F97316", delay: "0.04s", duration: "2.4s", drift: "-22px", size: 9, round: false },
  { left: "20%", color: "#8B5CF6", delay: "0.45s", duration: "2.5s", drift: "15px", size: 7, round: true },
  { left: "52%", color: "#10B981", delay: "0.5s", duration: "2.3s", drift: "-18px", size: 8, round: false },
  { left: "76%", color: "#EC4899", delay: "0.4s", duration: "2.6s", drift: "12px", size: 7, round: true }
];

const OFFERING_TYPES = [
  {
    value: "flat_booth",
    label: "Flat booth fee (paid by vendor)",
    description: "One fixed fee for the whole event",
    icon: "🏪",
    color: "var(--mint-100)"
  },
  {
    value: "package",
    label: "Package (paid by event host)",
    description: "Bundled services at one price",
    icon: "📦",
    color: "var(--magenta-100)"
  },
  {
    value: "trade",
    label: "Trade / exposure",
    description: "No fee - visibility in exchange",
    icon: "🤝",
    color: "var(--amber-100)"
  },
  {
    value: "free_with_sales",
    label: "Free + on-site sales",
    description: "No booking fee; sell at the event",
    icon: "🛍️",
    color: "var(--coral-100)"
  }
];

const SERVICE_RATE_TYPES = [
  {
    value: "per_hour",
    label: "Per hour",
    helper: "Great for DJs, bartenders, photographers",
    durationMinutes: 60
  },
  {
    value: "day_rate",
    label: "Day rate",
    helper: "Best for full-day staffing and activations",
    durationMinutes: 480
  },
  {
    value: "flat_service",
    label: "Flat service fee",
    helper: "One fixed price for the service",
    durationMinutes: null
  }
];

const EMPTY_PRODUCT_FORM = {
  name: "",
  price: "",
  description: "",
  isService: false,
  serviceRateType: "per_hour",
  images: []
};

const EMPTY_OFFERING_FORM = {
  title: "",
  offeringType: "package",
  price: "",
  description: "",
  showOnStorefront: true,
  images: []
};

const WEEKDAYS = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 0, label: "Sun" }
];

const TIME_OPTIONS = Array.from({ length: 48 }, (_, index) => {
  const hour = Math.floor(index / 2);
  const minute = index % 2 === 0 ? "00" : "30";
  const value = `${String(hour).padStart(2, "0")}:${minute}`;
  const hour12 = ((hour + 11) % 12) + 1;
  const suffix = hour >= 12 ? "PM" : "AM";
  return {
    value,
    label: `${String(hour12).padStart(2, "0")}:${minute} ${suffix}`
  };
});

const DEFAULT_AVAILABILITY_SCHEDULE = WEEKDAYS.reduce((acc, day) => {
  acc[day.value] = {
    enabled: day.value >= 1 && day.value <= 5,
    start: "09:00",
    end: "17:00"
  };
  return acc;
}, {});

export default function VendorSetupWizard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    user,
    setUser,
    vendor,
    setVendor,
    onboarding,
    loading,
    error: loadError,
    stepIndex,
    currentStep,
    goNext,
    goBack,
    goToStep,
    refresh,
    refreshOnboarding
  } = useVendorOnboarding();

  const [saving, setSaving] = useState(false);
  const [stepError, setStepError] = useState(null);

  const [setupChoice, setSetupChoice] = useState("");
  const [setupInfo, setSetupInfo] = useState("");
  const [conciergeWebsite, setConciergeWebsite] = useState("");
  const [conciergeInstagram, setConciergeInstagram] = useState("");
  const [consentContent, setConsentContent] = useState(false);
  const [consentPackages, setConsentPackages] = useState(false);
  const [name, setName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [phone, setPhone] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [serviceRadiusMiles, setServiceRadiusMiles] = useState("");
  const [categories, setCategories] = useState([]);
  const [eventTypes, setEventTypes] = useState([]);

  const [profileFile, setProfileFile] = useState(null);
  const [profilePreview, setProfilePreview] = useState("");
  const [coverFile, setCoverFile] = useState(null);
  const [coverPreview, setCoverPreview] = useState("");
  const [heroEditor, setHeroEditor] = useState({ isOpen: false, imageSrc: null });
  const [profileEditor, setProfileEditor] = useState({ isOpen: false, imageSrc: null });

  const [galleryFiles, setGalleryFiles] = useState([]);

  const [productForm, setProductForm] = useState(EMPTY_PRODUCT_FORM);
  const [storefrontItemsAdded, setStorefrontItemsAdded] = useState(0);
  const [storefrontSuccess, setStorefrontSuccess] = useState("");

  const [offeringForm, setOfferingForm] = useState(EMPTY_OFFERING_FORM);
  const [offeringsAdded, setOfferingsAdded] = useState(0);
  const [existingPackages, setExistingPackages] = useState([]);
  const [editingPackage, setEditingPackage] = useState(null);
  const [offeringSuccess, setOfferingSuccess] = useState("");

  const [availabilitySchedule, setAvailabilitySchedule] = useState(DEFAULT_AVAILABILITY_SCHEDULE);
  const [sameHoursEveryDay, setSameHoursEveryDay] = useState(true);

  const [stripeStatus, setStripeStatus] = useState(null);
  const [celebrationReplayKey, setCelebrationReplayKey] = useState(0);
  const [celebrationPlaying, setCelebrationPlaying] = useState(false);

  const playCelebration = useCallback(() => {
    setCelebrationReplayKey((k) => k + 1);
    setCelebrationPlaying(true);
    setMascotCelebrationActive(true);
  }, []);

  useEffect(() => {
    if (currentStep?.id !== "celebration" || !onboarding?.isComplete) {
      setCelebrationPlaying(false);
      setMascotCelebrationActive(false);
      return;
    }

    const seenKey = vendor?.id ? `vehndr_celebration_seen_${vendor.id}` : null;
    const alreadySeen =
      seenKey && typeof window !== "undefined"
        ? window.localStorage.getItem(seenKey) === "1"
        : false;

    if (!alreadySeen) {
      if (seenKey && typeof window !== "undefined") {
        window.localStorage.setItem(seenKey, "1");
      }
      playCelebration();
    }

    return () => {
      setMascotCelebrationActive(false);
    };
  }, [currentStep?.id, onboarding?.isComplete, vendor?.id, playCelebration]);

  useEffect(() => {
    if (!celebrationPlaying) return;
    const timer = window.setTimeout(() => {
      setCelebrationPlaying(false);
      setMascotCelebrationActive(false);
    }, 3800);
    return () => window.clearTimeout(timer);
  }, [celebrationPlaying, celebrationReplayKey]);

  useEffect(() => {
    if (!user && !vendor) return;
    setName(user?.name || "");
    setPhone(user?.phone || "");
    setBusinessName(vendor?.name || "");
    setDescription(vendor?.description || "");
    setLocation(vendor?.location || "");
    const savedLocalRadius =
      vendor?.id && typeof window !== "undefined"
        ? window.localStorage.getItem(`vehndr_vendor_radius_${vendor.id}`)
        : null;
    setServiceRadiusMiles(
      vendor?.serviceRadiusMiles !== undefined && vendor?.serviceRadiusMiles !== null && Number(vendor.serviceRadiusMiles) > 0
        ? String(vendor.serviceRadiusMiles)
        : savedLocalRadius || "25"
    );
    setCategories(vendor?.categories || []);
    setEventTypes(vendor?.eventTypes || []);
    setProfilePreview(vendor?.profileImage || "");
    setCoverPreview(vendor?.heroImage || "");
  }, [user, vendor]);

  useEffect(() => {
    const step = searchParams.get("step");
    if (step === "stripe" && !loading) {
      goToStep("stripe");
    }
  }, [searchParams, loading, goToStep]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [stepIndex]);

  useEffect(() => {
    if (!vendor?.id || !currentStep?.id) return;
    const setupChosen =
      currentStep.id !== "welcome" && currentStep.id !== "setupChoice"
        ? true
        : isConciergeWaiting(onboarding?.conciergeSetup?.status) ||
          onboarding?.conciergeSetup?.status === "completed";
    rememberOnboardingProgress(vendor.id, {
      welcomeSeen: true,
      setupChosen
    });
  }, [vendor?.id, currentStep?.id, onboarding?.conciergeSetup?.status]);

  const loadExistingPackages = useCallback(async () => {
    if (!vendor?.id) return;
    try {
      const [productsRes, offeringsRes] = await Promise.all([
        api(`/api/vendors/${vendor.id}/products`).catch(() => []),
        api(`/api/vendors/${vendor.id}/offerings`).catch(() => [])
      ]);
      const productList = Array.isArray(productsRes)
        ? productsRes
        : (productsRes?.products ?? []);
      const storefrontPackages = productList
        .filter((p) => getListingType(p) === "package")
        .map((p) => {
          const rawImages = Array.isArray(p.images)
            ? p.images
            : p.imageUrl
              ? [p.imageUrl]
              : [];
          const normalizedImages = rawImages
            .map((img, idx) => {
              if (typeof img === "string") {
                return { id: `existing-${idx}`, preview: img, url: img, isExisting: true };
              }
              const url = img?.url || img?.imageUrl || img?.src || "";
              if (!url) return null;
              return {
                id: img.id ?? `existing-${idx}`,
                preview: url,
                url,
                signedId: img.signedId || img.signed_id || null,
                isExisting: true
              };
            })
            .filter(Boolean);

          return {
            id: `product-${p.id}`,
            productId: p.id,
            title: p.name || "Untitled package",
            description: p.description || "",
            priceCents: p.price ?? p.priceCents ?? 0,
            offeringType: p.offeringType || p.offering_type || "package",
            showOnStorefront: p.active !== false,
            images: normalizedImages
          };
        });

      const offeringList = Array.isArray(offeringsRes)
        ? offeringsRes
        : (offeringsRes?.offerings ?? offeringsRes?.vendor_offerings ?? []);

      // Prefer storefront packages list; fall back to offerings if none exist yet
      const combined =
        storefrontPackages.length >= offeringList.length
          ? storefrontPackages
          : offeringList.map((o) => ({
              id: `offering-${o.id}`,
              offeringId: o.id,
              title: o.title || "Untitled package",
              description: o.description || "",
              priceCents: o.priceCents ?? o.price_cents ?? 0,
              offeringType: o.offeringType || o.offering_type || "package",
              showOnStorefront: true
            }));

      setExistingPackages(combined);
      setOfferingsAdded(combined.length);
    } catch {
      // Ignore load errors
    }
  }, [vendor?.id]);

  useEffect(() => {
    loadExistingPackages();
  }, [loadExistingPackages]);

  const loadStripeStatus = useCallback(async () => {
    if (!vendor?.id) return;
    try {
      const response = await api(`/api/vendors/${vendor.id}/stripe/account`);
      setStripeStatus(response);
    } catch {
      setStripeStatus(null);
    }
  }, [vendor?.id]);

  useEffect(() => {
    if (currentStep?.id === "stripe") {
      loadStripeStatus();
    }
  }, [currentStep?.id, loadStripeStatus]);

  const patchVendor = async (fields) => {
    const formData = buildVendorFormData(fields);
    const result = await api(`/api/vendors/${vendor.id}`, { method: "PATCH", body: formData });
    const v = result.vendor || result;
    setVendor(v);
    return v;
  };

  const patchUser = async (fields) => {
    const data = new FormData();
    if (fields.name !== undefined) data.append("name", fields.name);
    if (fields.phone !== undefined) data.append("phone", fields.phone);
    const result = await api("/api/auth/update_profile", { method: "PATCH", body: data });
    const u = result.user || result;
    setUser(u);
    return u;
  };

  const runStep = async (handler, { advance = true } = {}) => {
    setSaving(true);
    setStepError(null);
    try {
      await handler();
      await refreshOnboarding();
      if (advance) goNext();
    } catch (err) {
      setStepError(err.message || "Something went wrong");
    } finally {
      setSaving(false);
    }
  };

  const createStorefrontItem = async () => {
    if (!productForm.name.trim() || !productForm.price) {
      throw new Error("Add an item name and price");
    }

    const fd = new FormData();
    const selectedServiceRate = SERVICE_RATE_TYPES.find(
      (rateType) => rateType.value === productForm.serviceRateType
    );
    const durationMinutes = productForm.isService ? selectedServiceRate?.durationMinutes : null;

    fd.append("product[name]", productForm.name.trim());
    fd.append("product[description]", productForm.description || "");
    fd.append("product[price]", String(Math.round(parseFloat(productForm.price) * 100)));
    fd.append("product[is_service]", productForm.isService ? "true" : "false");
    if (productForm.isService && durationMinutes) {
      fd.append("product[duration]", String(durationMinutes));
    }
    fd.append("product[active]", "true");
    productForm.images.forEach((image) => {
      if (image) fd.append("images[]", image);
    });

    const created = await api("/api/products", { method: "POST", body: fd });
    setStorefrontItemsAdded((count) => count + 1);
    return created;
  };

  const updateExistingPackage = async () => {
    if (!editingPackage) return;
    if (!offeringForm.title.trim()) {
      throw new Error("Add a package name");
    }

    const isFree =
      offeringForm.offeringType === "trade" ||
      offeringForm.offeringType === "free_with_sales";
    const priceCents = isFree
      ? 0
      : Math.round(parseFloat(offeringForm.price || "0") * 100);

    if (editingPackage.productId) {
      const formData = new FormData();
      formData.append("product[name]", offeringForm.title.trim());
      formData.append("product[description]", offeringForm.description || "");
      formData.append("product[price]", String(priceCents));
      formData.append("product[listing_type]", "package");
      formData.append("product[offering_type]", offeringForm.offeringType || "package");
      formData.append("product[active]", offeringForm.showOnStorefront ? "true" : "false");
      const existingImgs = (offeringForm.images || []).filter((item) => item.isExisting);
      const newImgs = (offeringForm.images || []).filter((item) => !item.isExisting && item.file);
      existingImgs.forEach((item) => {
        formData.append("keep_images[]", item.signedId || item.url || item.preview);
      });
      newImgs.forEach((item) => {
        formData.append("images[]", item.file);
      });
      await api(`/api/products/${editingPackage.productId}`, {
        method: "PATCH",
        body: formData
      });
    } else if (editingPackage.offeringId) {
      await api(`/api/vendors/${vendor.id}/offerings/${editingPackage.offeringId}`, {
        method: "PATCH",
        body: {
          vendor_offering: {
            title: offeringForm.title.trim(),
            offering_type: offeringForm.offeringType,
            price_cents: priceCents,
            description: offeringForm.description || ""
          }
        }
      });
    }

    setExistingPackages((prev) =>
      prev.map((pkg) =>
        pkg.id === editingPackage.id
          ? {
              ...pkg,
              title: offeringForm.title.trim(),
              description: offeringForm.description || "",
              priceCents,
              offeringType: offeringForm.offeringType,
              showOnStorefront: offeringForm.showOnStorefront,
              images: offeringForm.images || []
            }
          : pkg
      )
    );
    setEditingPackage(null);
  };

  const createOfferingPackage = async () => {
    if (!offeringForm.title.trim()) {
      throw new Error("Add a package name");
    }

    const isFree =
      offeringForm.offeringType === "trade" ||
      offeringForm.offeringType === "free_with_sales";
    const priceCents = isFree
      ? 0
      : Math.round(parseFloat(offeringForm.price || "0") * 100);

    // 1. Save the booking offering (counts toward onboarding completion)
    const created = await api(`/api/vendors/${vendor.id}/offerings`, {
      method: "POST",
      body: {
        vendor_offering: {
          title: offeringForm.title.trim(),
          offering_type: offeringForm.offeringType,
          price_cents: priceCents,
          description: offeringForm.description || "",
          active: true
        }
      }
    });

    // 2. Also create the matching storefront package with photos + visibility
    try {
      const formData = new FormData();
      formData.append("product[name]", offeringForm.title.trim());
      formData.append("product[description]", offeringForm.description || "");
      formData.append("product[price]", String(priceCents));
      formData.append("product[listing_type]", "package");
      formData.append("product[is_service]", "false");
      formData.append("product[active]", offeringForm.showOnStorefront ? "true" : "false");
      (offeringForm.images || []).forEach((item) => {
        if (item.file) formData.append("images[]", item.file);
      });
      await api("/api/products", { method: "POST", body: formData });
    } catch (err) {
      console.error("Failed to sync storefront package during onboarding", err);
    }

    setExistingPackages((prev) => [
      ...prev,
      {
        id: `added-${Date.now()}`,
        title: offeringForm.title.trim(),
        priceCents
      }
    ]);
    setOfferingsAdded((count) => count + 1);
    return created;
  };

  const handleSkipFlow = () => {
    router.push("/dashboard");
  };

  const continueButton = (label = "Continue", disabled = false, onClick) => (
    <button
      type="button"
      onClick={onClick}
      disabled={saving || disabled}
      className="btn btn-gradient w-full !h-14 text-base font-semibold rounded-[var(--radius-full)] disabled:opacity-50 disabled:cursor-not-allowed"
    >
      {saving ? "Saving…" : label}
    </button>
  );

  const renderStep = () => {
    switch (currentStep?.id) {
      case "welcome":
        return (
          <div className="space-y-5">
            <OnboardingStepHeader
              title="Welcome to your vendor onboarding"
              subtitle="Swipe through what you unlock on Vehndr."
            />
            <div className="overflow-x-auto -mx-1 px-1 pb-1">
              <div className="flex gap-3 snap-x snap-mandatory">
                {[
                  {
                    emoji: "📅",
                    bg: "bg-[#FFF5FA] border-[#FBCFE8]",
                    iconBg: "bg-white",
                    title: "Get more bookings",
                    text: "Show up right in front of event hosts actively searching for vendors."
                  },
                  {
                    emoji: "⚡",
                    bg: "bg-[#F0F9FF] border-[#BAE6FD]",
                    iconBg: "bg-white",
                    title: "Everything in one place",
                    text: "Track bookings, proposals, payouts, and updates from one dashboard."
                  },
                  {
                    emoji: "✨",
                    bg: "bg-[#FEFCE8] border-[#FDE68A]",
                    iconBg: "bg-white",
                    title: "Stand out & shine",
                    text: "Great photos and clear packages help your business get picked faster."
                  },
                  {
                    emoji: "🤝",
                    bg: "bg-[#F0FDF4] border-[#BBF7D0]",
                    iconBg: "bg-white",
                    title: "Connect with event hosts",
                    text: "Land paid gigs, trade collabs, and sponsored event opportunities."
                  }
                ].map((slide) => (
                  <div
                    key={slide.title}
                    className={`snap-start min-w-[82%] rounded-[var(--radius-xl)] border p-4 shadow-xs ${slide.bg}`}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        aria-hidden="true"
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-xl shadow-xs ${slide.iconBg}`}
                      >
                        {slide.emoji}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[var(--gray-900)]">{slide.title}</p>
                        <p className="text-xs text-[var(--gray-600)] mt-1 leading-relaxed">{slide.text}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <p className="text-xs text-[var(--gray-500)]">Tip: swipe cards left to preview benefits.</p>

            <div className="overflow-hidden rounded-[var(--radius-2xl)] border border-[var(--gray-200)] bg-white shadow-sm">
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-[var(--gray-100)]">
                <img
                  src="/images/founders.jpg"
                  alt="Shay and Gabby, co-founders of Vehndr"
                  className="h-full w-full object-cover object-top"
                />
                <span className="absolute top-3 left-3 rounded-full bg-[var(--gray-900)]/85 backdrop-blur-sm px-3 py-1 text-[11px] font-semibold text-white">
                  Built for vendors, by vendors
                </span>
              </div>
              <div className="p-4 space-y-2.5">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--gray-500)]">
                    Meet your co-founders
                  </p>
                  <h2 className="text-xl font-bold text-[var(--gray-900)] mt-0.5">
                    Hey! We&apos;re Shay &amp; Gabby
                  </h2>
                </div>
                <p className="text-sm text-[var(--gray-700)] leading-relaxed">
                  We met through the Austin events community - <strong>Shay</strong> has 5+ years of vending experience across 20+ major music festivals &amp; private events, and <strong>Gabby</strong> has hosted 25+ events with VIP status on Partiful and a knack for bringing people together.
                </p>
                <p className="text-sm text-[var(--gray-600)] leading-relaxed">
                  We built Vehndr because vendors deserve better than cold outreach and high subscription fees, and event hosts deserve an easier way to discover amazing local talent. We already have helpful tools built into the app for vendors and event coordinators, and we are building more every month. Everything you need - all in one place, built for our community.
                </p>
                <a
                  href="https://www.instagram.com/vehndr/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 flex items-center justify-between gap-3 rounded-xl border border-[var(--gray-200)] bg-[var(--gray-50)] px-3.5 py-2.5 hover:bg-[var(--gray-100)] transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[var(--gray-900)]">
                      Follow us on Instagram @vehndr
                    </p>
                    <p className="text-[11px] text-[var(--gray-600)] mt-0.5">
                      Vending tips, event recs, and vendor spotlights.
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-[var(--gray-900)] px-3 py-1 text-[11px] font-semibold text-white">
                    Follow
                  </span>
                </a>
              </div>
            </div>
          </div>
        );

      case "setupChoice": {
        const requested = isConciergeWaiting(onboarding?.conciergeSetup?.status);
        if (requested) {
          return (
            <div className="space-y-4">
              <OnboardingStepHeader
                title="We’re setting up your profile"
                subtitle="This usually takes 1 to 3 business days. Your store stays hidden until it’s ready."
              />
              <p className="text-sm text-[var(--gray-600)]">
                You can connect payments now, or come back and finish that later.
              </p>
              {isLocalOnboardingPreview() ? (
                <p className="text-xs text-[var(--gray-500)]">
                  Preview only: the live site will save this request after the server is updated.
                </p>
              ) : null}
              <button
                type="button"
                onClick={() => goToStep("basics")}
                className="w-full rounded-full bg-[var(--gray-900)] px-4 py-3 text-sm font-semibold text-white"
              >
                Fill out my profile
              </button>
              <button
                type="button"
                onClick={() => goToStep("stripe")}
                className="w-full rounded-full border border-black/10 bg-white px-4 py-3 text-sm font-semibold text-[var(--gray-800)]"
              >
                Connect payments now
              </button>
              <button
                type="button"
                onClick={() => router.push("/dashboard")}
                className="w-full rounded-full border border-black/10 bg-white px-4 py-3 text-sm font-semibold text-[var(--gray-800)]"
              >
                I’ll finish payments later
              </button>
              <button
                type="button"
                onClick={switchToSelfSetup}
                disabled={saving}
                className="w-full rounded-full px-4 py-3 text-sm font-semibold text-[var(--gray-700)]"
              >
                Cancel request and set it up myself
              </button>
            </div>
          );
        }


        return (
          <div className="space-y-4">
            <OnboardingStepHeader
              title="How do you want to set up?"
              subtitle="You can fill out your profile yourself, or let us do it for you."
            >
              <p className="mt-2 text-[15px] text-[var(--gray-700)] leading-relaxed">
                Your profile needs to be fully set up before it can show on the vendor search page.
              </p>
            </OnboardingStepHeader>

            {[
              {
                id: "diy",
                title: "I’ll set it up myself",
                info: "You’ll add your photo, business details, photos, and packages step by step."
              },
              {
                id: "help",
                title: "Please set up my profile for me",
                info: "We’ll build your profile from your website or Instagram. This usually takes 1 to 3 business days, and your store stays hidden until it’s ready. We’ll send you an email when it’s ready."
              }
            ].map((option) => (
              <div
                key={option.id}
                role="button"
                tabIndex={0}
                onClick={() => {
                  setSetupChoice(option.id);
                  setStepError(null);
                  if (vendor?.id) {
                    rememberOnboardingProgress(vendor.id, { welcomeSeen: true, setupChosen: true });
                  }
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setSetupChoice(option.id);
                    setStepError(null);
                    if (vendor?.id) {
                      rememberOnboardingProgress(vendor.id, { welcomeSeen: true, setupChosen: true });
                    }
                  }
                }}
                className={`cursor-pointer rounded-[16px] border p-3 ${
                  setupChoice === option.id ? "border-[var(--gray-900)] bg-[var(--gray-50)]" : "border-[var(--gray-200)] bg-white"
                }`}
              >
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1 text-left">
                    <p className="text-sm font-semibold text-[var(--gray-900)]">
                      {option.title}
                    </p>
                    {option.id === "help" ? (
                      <p className="mt-1 text-xs leading-relaxed text-[var(--gray-600)]">
                        We’ll send you an email when it’s ready.
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    aria-label={`What ${option.title} means`}
                    onClick={(event) => {
                      event.stopPropagation();
                      if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
                      setSetupInfo((open) => (open === option.id ? "" : option.id));
                    }}
                    onMouseEnter={() => setSetupInfo(option.id)}
                    onMouseLeave={() => setSetupInfo((open) => (open === option.id ? "" : open))}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-black/10 text-xs font-bold text-[var(--gray-700)]"
                  >
                    i
                  </button>
                </div>
                {setupInfo === option.id ? (
                  <p className="mt-2 text-xs leading-relaxed text-[var(--gray-600)]">{option.info}</p>
                ) : null}
              </div>
            ))}

            {setupChoice === "help" ? (
              <div className="space-y-3 rounded-[16px] border border-[var(--gray-200)] bg-[var(--gray-50)] p-3">
                <p className="text-xs text-[var(--gray-600)]">
                  Add a website or Instagram. A menu is helpful, but not required.
                </p>
                <label className="block text-sm font-medium text-[var(--gray-700)]">
                  Website
                  <input
                    type="text"
                    value={conciergeWebsite}
                    onChange={(e) => setConciergeWebsite(e.target.value)}
                    placeholder="https://"
                    className="input mt-1 text-base py-3"
                  />
                </label>
                <label className="block text-sm font-medium text-[var(--gray-700)]">
                  Instagram
                  <input
                    type="text"
                    value={conciergeInstagram}
                    onChange={(e) => setConciergeInstagram(e.target.value)}
                    placeholder="@yourbusiness"
                    className="input mt-1 text-base py-3"
                  />
                </label>
                <label className="flex items-start gap-2 text-sm text-[var(--gray-700)]">
                  <input
                    type="checkbox"
                    checked={consentContent}
                    onChange={(e) => setConsentContent(e.target.checked)}
                    className="mt-1 h-4 w-4 accent-[var(--gray-900)]"
                  />
                  <span>I give Vehndr permission to use photos, menu details, and business info from my website or Instagram.</span>
                </label>
                <label className="flex items-start gap-2 text-sm text-[var(--gray-700)]">
                  <input
                    type="checkbox"
                    checked={consentPackages}
                    onChange={(e) => setConsentPackages(e.target.checked)}
                    className="mt-1 h-4 w-4 accent-[var(--gray-900)]"
                  />
                  <span>I’m okay with Vehndr creating starter packages for me. I can change them later.</span>
                </label>
              </div>
            ) : null}

            {setupChoice ? (
              <button
                type="button"
                onClick={handleContinueClick}
                disabled={saving}
                className="w-full rounded-full bg-[var(--gray-900)] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                {saving ? "Saving…" : setupChoice === "help" ? "Send request" : "Continue"}
              </button>
            ) : null}
          </div>
        );
      }

      case "basics":
        return (
          <>
            <OnboardingStepHeader
              title="Owner profile and basics"
              subtitle="Add your photo and contact info in one step. Fields with * are required."
            />
            <div className="space-y-4 rounded-[var(--radius-xl)] border border-[var(--gray-200)] p-3 bg-[var(--gray-50)]">
              {!!profilePreview && (
                <div className="rounded-[var(--radius-xl)] border border-[var(--gray-200)] p-3 bg-white">
                  <p className="text-xs text-[var(--gray-500)] mb-2">Profile preview</p>
                  <div className="w-24 h-24 mx-auto rounded-full overflow-hidden shadow-[var(--shadow-card)] border-2 border-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={profilePreview} alt="Profile preview" className="w-full h-full object-cover" />
                  </div>
                </div>
              )}
              <div className="rounded-[var(--radius-xl)] border border-[var(--gray-200)] p-3 bg-white">
                <p className="text-sm text-[var(--gray-600)] mb-3">
                  Upload a clear photo of you, the business owner. Crop to center your face.
                </p>
                <PhotoUploadField
                  variant="onboarding"
                  aspect="circle"
                  label="Profile photo *"
                  imageUrl={profileFile ? URL.createObjectURL(profileFile) : profilePreview}
                  onFileSelect={(file) => {
                    const reader = new FileReader();
                    reader.onload = () => {
                      setProfileEditor({ isOpen: true, imageSrc: reader.result });
                    };
                    reader.readAsDataURL(file);
                  }}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--gray-700)] mb-2">Your name *</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="input text-base py-3"
                  placeholder="Your full name"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--gray-700)] mb-2">Business name *</label>
                <input
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  className="input text-base py-3"
                  placeholder="Your business name"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--gray-700)] mb-2">
                  Phone <span className="font-normal text-[var(--gray-500)]">(optional, recommended)</span>
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="input text-base py-3"
                  placeholder="(555) 123-4567"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--gray-700)] mb-2">Email *</label>
                <input
                  type="email"
                  value={user?.email || ""}
                  disabled
                  className="input text-base py-3 bg-white text-[var(--gray-500)]"
                />
                {user && !user.emailVerified && (
                  <div className="mt-2 p-3 rounded-[var(--radius-lg)] bg-[var(--amber-50)] border border-[var(--amber-100)]">
                    <p className="text-sm text-[var(--amber-800)] mb-2">Verify your email before accepting paid bookings.</p>
                    <button
                      type="button"
                      className="text-sm font-semibold text-[var(--violet-700)]"
                      onClick={async () => {
                        try {
                          await resendVerification(user.email);
                          alert("Verification email sent.");
                        } catch (e) {
                          alert(e.message);
                        }
                      }}
                    >
                      Resend verification email
                    </button>
                  </div>
                )}
              </div>
            </div>
            <ImageEditorModal
              isOpen={profileEditor.isOpen}
              imageSrc={profileEditor.imageSrc}
              fileName="profile-photo.jpg"
              onClose={() => setProfileEditor({ isOpen: false, imageSrc: null })}
              onSave={async (editedFile) => {
                setStepError(null);
                setProfileFile(editedFile);
                setProfilePreview(URL.createObjectURL(editedFile));
                setProfileEditor({ isOpen: false, imageSrc: null });
              }}
            />
          </>
        );

      case "businessPhotos":
        return (
          <>
            <OnboardingStepHeader
              title="Business cover and gallery"
              subtitle="Show your business in action with real photos of services, products, and setup."
            />

            {!!coverPreview && (
              <div className="mb-4 rounded-[var(--radius-xl)] border border-[var(--gray-200)] p-2.5 bg-[var(--gray-50)]">
                <p className="text-xs text-[var(--gray-500)] mb-2 px-1">Cover preview</p>
                <div className="aspect-[21/9] rounded-[var(--radius-lg)] overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={coverPreview} alt="Cover preview" className="w-full h-full object-cover" />
                </div>
              </div>
            )}
            <div className="mb-4 rounded-[var(--radius-xl)] border border-[var(--gray-200)] p-3 bg-[var(--gray-50)]">
              <p className="text-sm text-[var(--gray-600)] mb-3">
                Cover photo should show your business in action. Avoid logos-only images.
              </p>
              <PhotoUploadField
                variant="onboarding"
                aspect="cover"
                label="Business cover photo"
                imageUrl={coverFile ? URL.createObjectURL(coverFile) : coverPreview}
                onFileSelect={async (file) => {
                  const reader = new FileReader();
                  reader.onload = () => {
                    setHeroEditor({ isOpen: true, imageSrc: reader.result });
                  };
                  reader.readAsDataURL(file);
                }}
              />
            </div>

            <OnboardingStepHeader
              overline="Gallery"
              title="Add gallery photos"
              subtitle="Add examples of your work, products, team, setup, and service quality."
            />
            <label className="block">
              <div className="border-2 border-dashed border-[var(--gray-200)] rounded-[var(--radius-xl)] p-8 text-center cursor-pointer hover:border-[var(--violet-400)] transition-colors bg-[var(--gray-50)]">
                <span className="text-sm font-semibold text-[var(--violet-700)]">Add photos</span>
              </div>
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={async (e) => {
                  const files = Array.from(e.target.files || []);
                  if (!files.length) return;
                  const resized = await resizeImages(files);
                  setGalleryFiles((prev) => [...prev, ...resized]);
                  e.target.value = "";
                }}
              />
            </label>
            {galleryFiles.length > 0 && (
              <div className="mt-4 space-y-2.5">
                <p className="text-xs text-[var(--gray-500)]">Gallery preview</p>
                <div className="rounded-[var(--radius-xl)] overflow-hidden border border-[var(--gray-200)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={URL.createObjectURL(galleryFiles[0])} alt="Featured gallery preview" className="w-full aspect-[4/3] object-cover" />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {galleryFiles.map((file, i) => (
                    <div key={i} className="relative aspect-square rounded-lg overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={URL.createObjectURL(file)} alt="Gallery preview" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/60 text-white text-xs"
                        onClick={() => setGalleryFiles((prev) => prev.filter((_, j) => j !== i))}
                        aria-label="Remove photo"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {(vendor?.galleryImages?.length > 0 || vendor?.galleryImagesData?.length > 0) && (
              <p className="text-sm text-[var(--mint-700)] mt-2">
                Existing gallery photos are already on your profile.
              </p>
            )}

            <ImageEditorModal
              isOpen={heroEditor.isOpen}
              imageSrc={heroEditor.imageSrc}
              fileName="cover-photo.jpg"
              onClose={() => setHeroEditor({ isOpen: false, imageSrc: null })}
              onSave={async (editedFile) => {
                setCoverFile(editedFile);
                setCoverPreview(URL.createObjectURL(editedFile));
                setHeroEditor({ isOpen: false, imageSrc: null });
              }}
            />
          </>
        );

      case "business":
        return (
          <>
            <OnboardingStepHeader
              title="Business details"
              subtitle="Describe your business, choose categories, and set your location."
            />
            <div className="rounded-[var(--radius-xl)] border border-[var(--gray-200)] p-3 bg-[var(--gray-50)] mb-4">
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="input min-h-[160px] text-base py-3 resize-y"
                placeholder="We provide premium cocktail catering for weddings, brand activations, and private events..."
              />
            </div>
            <div className="rounded-[var(--radius-xl)] border border-[var(--gray-200)] p-3 bg-[var(--gray-50)] mb-4">
              <LocationField
                variant="onboarding"
                value={location}
                onChange={setLocation}
                radiusMiles={serviceRadiusMiles}
                onRadiusChange={setServiceRadiusMiles}
              />
            </div>
            <div className="rounded-[var(--radius-xl)] border border-[var(--gray-200)] p-3 bg-[var(--gray-50)]">
              <CategoryFields
                categories={categories}
                eventTypes={eventTypes}
                onCategoriesChange={setCategories}
                onEventTypesChange={setEventTypes}
              />
            </div>
          </>
        );

      case "storefront":
        return (
          <>
            <OnboardingStepHeader
              title="Add your first item"
              subtitle="Create one product or service with a price and photo."
            />
            <div className="space-y-4 rounded-[var(--radius-xl)] border border-[var(--gray-200)] p-3 bg-[var(--gray-50)]">
              {storefrontItemsAdded > 0 && (
                <div className="rounded-[var(--radius-lg)] border border-[var(--mint-200)] bg-[var(--mint-50)] px-3 py-2">
                  <p className="text-sm font-medium text-[var(--mint-700)]">
                    {storefrontItemsAdded} item{storefrontItemsAdded === 1 ? "" : "s"} added in this step.
                  </p>
                </div>
              )}
              {storefrontSuccess && (
                <div className="rounded-[var(--radius-lg)] border border-[var(--info-100)] bg-[var(--info-50)] px-3 py-2">
                  <p className="text-sm font-medium text-[var(--info)]">{storefrontSuccess}</p>
                </div>
              )}
              <div className="rounded-[var(--radius-xl)] border border-[var(--gray-200)] bg-white p-3.5">
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div>
                    <p className="text-sm font-semibold text-[var(--gray-900)]">Photos</p>
                    <p className="text-xs text-[var(--gray-500)] mt-1">
                      Add one or multiple photos to help buyers trust your listing.
                    </p>
                  </div>
                  <span className="text-xs font-medium text-[var(--gray-500)]">
                    {productForm.images.length} selected
                  </span>
                </div>
                <label className="block cursor-pointer">
                  <div className="border-2 border-dashed border-[var(--gray-200)] rounded-[var(--radius-xl)] px-4 py-6 text-center hover:border-[var(--violet-400)] hover:bg-[var(--violet-50)] transition-colors">
                    <p className="text-sm font-semibold text-[var(--violet-700)]">
                      Add photo{productForm.images.length === 1 ? "" : "s"}
                    </p>
                    <p className="text-xs text-[var(--gray-500)] mt-1">PNG, JPG, HEIC supported</p>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={async (e) => {
                      const files = Array.from(e.target.files || []);
                      if (!files.length) return;
                      const resized = await resizeImages(files);
                      setProductForm((prev) => ({ ...prev, images: [...prev.images, ...resized] }));
                      e.target.value = "";
                    }}
                  />
                </label>
                {productForm.images.length > 0 && (
                  <div className="grid grid-cols-3 gap-2 mt-3">
                    {productForm.images.map((file, i) => (
                      <div key={`${file.name}-${i}`} className="relative aspect-square rounded-lg overflow-hidden border border-[var(--gray-200)]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={URL.createObjectURL(file)} alt="Product preview" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/65 text-white text-xs"
                          onClick={() =>
                            setProductForm((prev) => ({
                              ...prev,
                              images: prev.images.filter((_, index) => index !== i)
                            }))
                          }
                          aria-label="Remove image"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <input
                type="text"
                value={productForm.name}
                onChange={(e) => setProductForm((p) => ({ ...p, name: e.target.value }))}
                className="input"
                placeholder="Item or service name"
              />
              <AutoGrowTextarea
                value={productForm.description}
                onChange={(e) => setProductForm((p) => ({ ...p, description: e.target.value }))}
                rows={4}
                className="input min-h-[110px] h-auto py-3"
                placeholder="Short description"
              />
              <p className="text-xs text-[var(--gray-400)] -mt-2">
                Press Enter for a new line. Start a line with &quot;- &quot; for a bullet. Wrap text in **double stars** to make it bold.
              </p>
              <div className="flex gap-3">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={productForm.price}
                  onChange={(e) => setProductForm((p) => ({ ...p, price: e.target.value }))}
                  className="input flex-1"
                  placeholder="Price ($)"
                />
                <label className="flex items-center gap-2 text-sm text-[var(--gray-700)] shrink-0 px-2">
                  <input
                    type="checkbox"
                    checked={productForm.isService}
                    onChange={(e) =>
                      setProductForm((p) => ({ ...p, isService: e.target.checked, serviceRateType: "per_hour" }))
                    }
                  />
                  Service
                </label>
              </div>
              {productForm.isService && (
                <div className="space-y-2 rounded-[var(--radius-xl)] border border-[var(--gray-200)] bg-white p-3">
                  <p className="text-sm font-semibold text-[var(--gray-900)]">Service pricing style</p>
                  <div className="grid grid-cols-1 gap-2">
                    {SERVICE_RATE_TYPES.map((rateType) => (
                      <button
                        key={rateType.value}
                        type="button"
                        onClick={() =>
                          setProductForm((prev) => ({ ...prev, serviceRateType: rateType.value }))
                        }
                        className={`w-full rounded-[var(--radius-lg)] border px-3 py-2.5 text-left transition-colors ${
                          productForm.serviceRateType === rateType.value
                            ? "border-[var(--violet-500)] bg-[var(--violet-50)]"
                            : "border-[var(--gray-200)] bg-[var(--gray-50)] hover:border-[var(--violet-300)]"
                        }`}
                      >
                        <p className="text-sm font-semibold text-[var(--gray-900)]">{rateType.label}</p>
                        <p className="text-xs text-[var(--gray-500)] mt-0.5">{rateType.helper}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <button
                type="button"
                className="btn btn-secondary w-full !h-12 text-sm font-semibold"
                disabled={saving}
                onClick={async () => {
                  setStepError(null);
                  setStorefrontSuccess("");
                  try {
                    setSaving(true);
                    await createStorefrontItem();
                    setProductForm({ ...EMPTY_PRODUCT_FORM });
                    setStorefrontSuccess("Saved. You can add another item or continue.");
                    await refreshOnboarding();
                  } catch (err) {
                    setStepError(err.message || "Could not save item");
                  } finally {
                    setSaving(false);
                  }
                }}
              >
                Save item and add another
              </button>
            </div>
          </>
        );

      case "offerings":
        return (
          <>
            <OnboardingStepHeader
              title="Add your first packages"
              subtitle="We recommend adding 3 packages (like Basic, Standard, and Premium) so event organizers can easily compare and book you."
            />
            <div
              className={`rounded-[var(--radius-lg)] border px-3 py-2.5 mb-3 flex items-center justify-between gap-2 ${
                offeringsAdded >= 3
                  ? "border-[var(--mint-200)] bg-[var(--mint-50)]"
                  : offeringsAdded > 0
                    ? "border-[var(--violet-200)] bg-[var(--violet-50)]"
                    : "border-[var(--gray-200)] bg-[var(--gray-50)]"
              }`}
            >
              <p
                className={`text-sm font-medium ${
                  offeringsAdded >= 3
                    ? "text-[var(--mint-700)]"
                    : offeringsAdded > 0
                      ? "text-[var(--violet-700)]"
                      : "text-[var(--gray-600)]"
                }`}
              >
                {offeringsAdded >= 3
                  ? `🎉 ${offeringsAdded} packages added - step complete!`
                  : offeringsAdded > 0
                    ? `${offeringsAdded} of 3 required packages added`
                    : "Add 3 packages to complete your profile"}
              </p>
              <span className="text-xs font-bold tabular-nums text-[var(--gray-500)] flex-shrink-0">
                {Math.min(offeringsAdded, 3)}/3
              </span>
            </div>
            {existingPackages.length > 0 && (
              <div className="mb-3 space-y-1.5">
                {existingPackages.map((pkg) => {
                  const isEditingThis = editingPackage?.id === pkg.id;
                  return (
                    <div
                      key={pkg.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm ${
                        isEditingThis
                          ? "border-[var(--violet-400)] bg-[var(--violet-50)]"
                          : "border-[var(--gray-200)] bg-white"
                      }`}
                    >
                      <span className="font-medium text-[var(--gray-800)] truncate">
                        ✓ {pkg.title}
                      </span>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className="text-xs font-semibold text-[var(--gray-500)] tabular-nums">
                          {pkg.priceCents > 0 ? `$${(pkg.priceCents / 100).toFixed(0)}` : "Free / Trade"}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPackage(pkg);
                            setOfferingForm({
                              title: pkg.title || "",
                              offeringType: pkg.offeringType || "package",
                              price: pkg.priceCents > 0 ? (pkg.priceCents / 100).toFixed(2) : "",
                              description: pkg.description || "",
                              showOnStorefront: pkg.showOnStorefront !== false,
                              images: pkg.images || []
                            });
                            setStepError(null);
                            setOfferingSuccess("");
                          }}
                          className="text-xs font-semibold text-[var(--violet-600)] hover:text-[var(--violet-700)] px-2 py-0.5 rounded-full bg-[var(--violet-50)] cursor-pointer"
                        >
                          {isEditingThis ? "Editing" : "Edit"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            {offeringSuccess && (
              <div className="rounded-[var(--radius-lg)] border border-[var(--info-100)] bg-[var(--info-50)] px-3 py-2 mb-3">
                <p className="text-sm font-medium text-[var(--info)]">{offeringSuccess}</p>
              </div>
            )}
            <div className="space-y-3 rounded-[var(--radius-xl)] border border-[var(--gray-200)] p-3.5 bg-[var(--gray-50)]">
              <div>
                <label className="block text-xs font-semibold text-[var(--gray-700)] mb-1">
                  Package type
                </label>
                <select
                  value={offeringForm.offeringType}
                  onChange={(e) => {
                    const nextType = e.target.value;
                    setOfferingForm((p) => ({
                      ...p,
                      offeringType: nextType,
                      price: nextType === "trade" || nextType === "free_with_sales" ? "0" : p.price
                    }));
                  }}
                  className="input"
                >
                  {OFFERING_TYPES.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.icon} {type.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--gray-700)] mb-1">
                  Name *
                </label>
                <input
                  type="text"
                  value={offeringForm.title}
                  onChange={(e) => setOfferingForm((p) => ({ ...p, title: e.target.value }))}
                  className="input"
                  placeholder="e.g. Basic 2-Hour Package"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--gray-700)] mb-1">
                  Description
                </label>
                <textarea
                  value={offeringForm.description}
                  onChange={(e) => setOfferingForm((p) => ({ ...p, description: e.target.value }))}
                  className="input min-h-[88px] h-auto py-2.5"
                  placeholder="What's included, guest count, setup notes..."
                />
              </div>

              {offeringForm.offeringType !== "trade" &&
                offeringForm.offeringType !== "free_with_sales" && (
                  <div>
                    <label className="block text-xs font-semibold text-[var(--gray-700)] mb-1">
                      Price ($)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={offeringForm.price}
                      onChange={(e) => setOfferingForm((p) => ({ ...p, price: e.target.value }))}
                      className="input"
                      placeholder="0.00"
                    />
                  </div>
                )}

              <label className="flex items-center gap-2.5 pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={offeringForm.showOnStorefront}
                  onChange={(e) =>
                    setOfferingForm((p) => ({ ...p, showOnStorefront: e.target.checked }))
                  }
                  className="w-4 h-4 rounded accent-[var(--violet-600)]"
                />
                <span className="text-sm font-medium text-[var(--gray-800)]">
                  Show on my storefront
                </span>
              </label>

              <div>
                <label className="block text-xs font-semibold text-[var(--gray-700)] mb-1.5">
                  Photos
                </label>
                <div className="flex flex-wrap gap-2">
                  {(offeringForm.images || []).map((img, idx) => (
                    <div
                      key={img.preview || idx}
                      className="relative w-16 h-16 rounded-xl overflow-hidden border border-[var(--gray-200)] bg-white"
                    >
                      <img
                        src={img.preview}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setOfferingForm((p) => ({
                            ...p,
                            images: p.images.filter((_, i) => i !== idx)
                          }))
                        }
                        className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/65 text-white text-xs flex items-center justify-center"
                        aria-label="Remove photo"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  <label className="w-16 h-16 rounded-xl border-2 border-dashed border-[var(--gray-300)] bg-white flex flex-col items-center justify-center text-[var(--gray-500)] hover:border-[var(--violet-400)] hover:text-[var(--violet-600)] cursor-pointer transition-colors">
                    <span className="text-lg leading-none">+</span>
                    <span className="text-[10px] font-medium mt-0.5">Photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        const files = Array.from(e.target.files || []);
                        if (!files.length) return;
                        const added = files.map((file) => ({
                          file,
                          preview: URL.createObjectURL(file)
                        }));
                        setOfferingForm((p) => ({
                          ...p,
                          images: [...(p.images || []), ...added].slice(0, 6)
                        }));
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="flex gap-2 mt-1">
                {editingPackage && (
                  <button
                    type="button"
                    className="btn btn-secondary !h-12 px-4 text-sm font-semibold"
                    disabled={saving}
                    onClick={() => {
                      setEditingPackage(null);
                      setOfferingForm({ ...EMPTY_OFFERING_FORM });
                      setStepError(null);
                    }}
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-secondary flex-1 !h-12 text-sm font-semibold"
                  disabled={saving}
                  onClick={async () => {
                    setStepError(null);
                    setOfferingSuccess("");
                    try {
                      setSaving(true);
                      if (editingPackage) {
                        await updateExistingPackage();
                        setOfferingForm({ ...EMPTY_OFFERING_FORM });
                        setOfferingSuccess("Package updated!");
                      } else {
                        await createOfferingPackage();
                        setOfferingForm({ ...EMPTY_OFFERING_FORM });
                        setOfferingSuccess("Package saved! Add another or continue.");
                        await refreshOnboarding();
                      }
                    } catch (err) {
                      setStepError(err.message || "Could not save package");
                    } finally {
                      setSaving(false);
                    }
                  }}
                >
                  {editingPackage ? "Save changes" : "Save package and add another"}
                </button>
              </div>
            </div>
          </>
        );

      case "availability": {
        const enabledDays = WEEKDAYS.filter((d) => availabilitySchedule[d.value]?.enabled);
        const firstEnabled = enabledDays[0] ? availabilitySchedule[enabledDays[0].value] : null;
        const sharedStart = firstEnabled?.start || "09:00";
        const sharedEnd = firstEnabled?.end || "17:00";

        const setDays = (predicate) =>
          setAvailabilitySchedule((prev) => {
            const next = { ...prev };
            WEEKDAYS.forEach((d) => {
              next[d.value] = {
                ...prev[d.value],
                enabled: predicate(d.value),
                ...(sameHoursEveryDay ? { start: sharedStart, end: sharedEnd } : {})
              };
            });
            return next;
          });

        const setSharedTime = (field, value) =>
          setAvailabilitySchedule((prev) => {
            const next = { ...prev };
            WEEKDAYS.forEach((d) => {
              next[d.value] = { ...prev[d.value], [field]: value };
            });
            return next;
          });

        const setDayTime = (dayValue, field, value) =>
          setAvailabilitySchedule((prev) => ({
            ...prev,
            [dayValue]: { ...prev[dayValue], [field]: value }
          }));

        const isPreset = (predicate) =>
          WEEKDAYS.every((d) => !!availabilitySchedule[d.value]?.enabled === predicate(d.value));

        const presets = [
          { id: "weekdays", label: "Weekdays", test: (v) => v >= 1 && v <= 5 },
          { id: "weekends", label: "Weekends", test: (v) => v === 0 || v === 6 },
          { id: "all", label: "Every day", test: () => true }
        ];

        const timeSelect = (value, onChange, ariaLabel) => (
          <select
            value={value}
            onChange={(e) => onChange(e.target.value)}
            aria-label={ariaLabel}
            className="input !h-10 !px-2.5 text-sm"
          >
            {TIME_OPTIONS.map((timeOption) => (
              <option key={timeOption.value} value={timeOption.value}>
                {timeOption.label}
              </option>
            ))}
          </select>
        );

        return (
          <>
            <OnboardingStepHeader
              title="When are you available?"
              subtitle="Pick your days and hours. You can fine-tune specific dates later."
            />

            <div className="space-y-4">
              {/* Days */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-semibold text-[var(--gray-700)]">Days</p>
                  <div className="flex gap-1.5">
                    {presets.map((p) => {
                      const active = isPreset(p.test);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setDays(p.test)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                            active
                              ? "bg-[var(--violet-600)] text-white"
                              : "bg-[var(--gray-100)] text-[var(--gray-600)] hover:bg-[var(--violet-50)] hover:text-[var(--violet-700)]"
                          }`}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {WEEKDAYS.map((day) => {
                    const isEnabled = !!availabilitySchedule[day.value]?.enabled;
                    return (
                      <button
                        key={day.value}
                        type="button"
                        aria-pressed={isEnabled}
                        onClick={() =>
                          setAvailabilitySchedule((prev) => ({
                            ...prev,
                            [day.value]: {
                              ...prev[day.value],
                              enabled: !isEnabled,
                              ...(sameHoursEveryDay && !isEnabled
                                ? { start: sharedStart, end: sharedEnd }
                                : {})
                            }
                          }))
                        }
                        className={`h-11 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          isEnabled
                            ? "bg-[var(--gray-900)] text-white shadow-sm"
                            : "bg-white border border-[var(--gray-200)] text-[var(--gray-500)] hover:border-[var(--gray-400)]"
                        }`}
                      >
                        {day.label.slice(0, 2)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Hours */}
              <div className="rounded-[var(--radius-xl)] border border-[var(--gray-200)] bg-[var(--gray-50)] p-3">
                <div className="flex items-center justify-between gap-3 mb-2.5">
                  <p className="text-xs font-semibold text-[var(--gray-700)]">Hours</p>
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <span className="text-[11px] font-medium text-[var(--gray-600)]">Same hours every day</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={sameHoursEveryDay}
                      onClick={() => {
                        const next = !sameHoursEveryDay;
                        setSameHoursEveryDay(next);
                        if (next) {
                          setSharedTime("start", sharedStart);
                          setSharedTime("end", sharedEnd);
                        }
                      }}
                      className={`relative h-6 w-10 rounded-full transition-colors ${
                        sameHoursEveryDay ? "bg-[var(--violet-600)]" : "bg-[var(--gray-300)]"
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                          sameHoursEveryDay ? "translate-x-4" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </label>
                </div>

                {enabledDays.length === 0 ? (
                  <p className="text-sm text-[var(--gray-500)] py-2 text-center">
                    Pick at least one day above.
                  </p>
                ) : sameHoursEveryDay ? (
                  <div className="flex items-center gap-2">
                    <div className="flex-1">
                      {timeSelect(sharedStart, (v) => setSharedTime("start", v), "Start time")}
                    </div>
                    <span className="text-sm text-[var(--gray-400)]">to</span>
                    <div className="flex-1">
                      {timeSelect(sharedEnd, (v) => setSharedTime("end", v), "End time")}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {enabledDays.map((day) => {
                      const daySchedule = availabilitySchedule[day.value];
                      return (
                        <div key={day.value} className="flex items-center gap-2">
                          <span className="w-9 text-xs font-bold text-[var(--gray-700)]">
                            {day.label}
                          </span>
                          <div className="flex-1">
                            {timeSelect(
                              daySchedule?.start || "09:00",
                              (v) => setDayTime(day.value, "start", v),
                              `${day.label} start time`
                            )}
                          </div>
                          <span className="text-xs text-[var(--gray-400)]">–</span>
                          <div className="flex-1">
                            {timeSelect(
                              daySchedule?.end || "17:00",
                              (v) => setDayTime(day.value, "end", v),
                              `${day.label} end time`
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
            <Link
              href="/dashboard/availability?from=onboarding"
              className="inline-block mt-4 text-sm font-semibold text-[var(--violet-700)]"
            >
              Customize full calendar →
            </Link>
          </>
        );
      }

      case "stripe":
        return (
          <>
            <OnboardingStepHeader
              title="Connect payments"
              subtitle="Connect Stripe to accept card payments and receive payouts."
            />
            <div className="rounded-[var(--radius-xl)] border border-[var(--gray-200)] p-3 bg-[var(--gray-50)]">
              {vendor?.id && (
                <StripeConnectButton
                  vendorId={vendor.id}
                  accountStatus={stripeStatus}
                  onStatusUpdate={loadStripeStatus}
                />
              )}
            </div>
          </>
        );

      case "celebration": {
        if (isConciergeWaiting(onboarding?.conciergeSetup?.status)) {
          return (
            <div className="py-4 text-center">
              <h1 className="text-xl font-bold text-[var(--gray-900)]">We’re setting up your profile</h1>
              <p className="mt-2 text-sm text-[var(--gray-600)]">
                This usually takes 1 to 3 business days. We’ll email you when your store is ready.
              </p>
              <button
                type="button"
                onClick={() => router.push("/dashboard")}
                className="mt-5 w-full rounded-xl bg-[var(--gray-900)] py-3 text-sm font-semibold text-white"
              >
                Go to Dashboard
              </button>
            </div>
          );
        }

        const isProfileComplete = Boolean(onboarding?.isComplete);
        const missingSteps = Object.entries(onboarding?.steps || {})
          .filter(([, info]) => info?.required && !info?.complete)
          .map(([key]) => ({
            key,
            label: STEP_LABELS[key] || key,
            wizardIndex: API_STEP_TO_WIZARD_INDEX[key]
          }))
          .filter((item, idx, arr) =>
            item.wizardIndex !== undefined &&
            arr.findIndex((other) => other.wizardIndex === item.wizardIndex) === idx
          );

        if (isProfileComplete) {
          return (
            <div className="relative overflow-hidden py-4 text-center">
              {celebrationPlaying && (
                <div
                  key={celebrationReplayKey}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 overflow-hidden"
                >
                  {CELEBRATION_CONFETTI.map((piece, i) => (
                    <span
                      key={i}
                      className="confetti-piece absolute top-0"
                      style={{
                        left: piece.left,
                        width: `${piece.size}px`,
                        height: piece.round ? `${piece.size}px` : `${piece.size * 1.5}px`,
                        borderRadius: piece.round ? "9999px" : "2px",
                        backgroundColor: piece.color,
                        "--confetti-delay": piece.delay,
                        "--confetti-duration": piece.duration,
                        "--confetti-drift": piece.drift
                      }}
                    />
                  ))}
                </div>
              )}

              <div className="relative z-10 mx-auto flex min-h-48 flex-col items-center justify-center">
                {celebrationPlaying ? (
                  <div
                    key={`mascot-${celebrationReplayKey}`}
                    className="mascot-celebration-wrap flex flex-col items-center justify-center"
                  >
                    <div className="mascot-bubble-enter relative mb-2 max-w-[260px] rounded-2xl border border-[var(--gray-200)] bg-white px-4 py-2.5 text-xs font-semibold text-[var(--gray-900)] shadow-md">
                      Main character energy. Your storefront is live and ready to pop off. 🙌
                      <span
                        aria-hidden="true"
                        className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-r border-b border-[var(--gray-200)] bg-white"
                      />
                    </div>
                    <img
                      src={MASCOT_ANIMATIONS.idle}
                      alt="Vehndr mascot celebrating"
                      className="mascot-dance h-44 w-44 object-contain drop-shadow-[0_12px_20px_rgba(0,0,0,0.14)]"
                    />
                  </div>
                ) : (
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[var(--gray-900)] text-white shadow-md">
                    <svg
                      className="h-9 w-9"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2.5}
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                )}
              </div>

              <h1 className="relative z-10 mt-3 text-2xl font-bold text-[var(--gray-900)]">
                You&apos;re all set!
              </h1>
              <p className="relative z-10 mt-1.5 text-sm text-[var(--gray-600)] max-w-xs mx-auto">
                Your profile is 100% complete and ready to shine on Vehndr.
              </p>

              <div className="relative z-10 mt-6 flex flex-col gap-2.5 max-w-xs mx-auto">
                <button
                  type="button"
                  onClick={() => {
                    if (typeof window !== "undefined") {
                      window.localStorage.removeItem(ONBOARDING_STEP_STORAGE_KEY);
                    }
                    router.push("/dashboard?setup=complete");
                  }}
                  className="w-full rounded-xl bg-[var(--gray-900)] text-white py-3 text-sm font-semibold shadow-sm hover:bg-[var(--gray-800)] transition-colors"
                >
                  Go to Dashboard
                </button>
                <button
                  type="button"
                  onClick={playCelebration}
                  className="w-full rounded-xl border border-[var(--gray-200)] bg-white text-[var(--gray-900)] py-2.5 text-sm font-semibold hover:bg-[var(--gray-50)] transition-colors"
                >
                  Replay celebration
                </button>
              </div>
            </div>
          );
        }

        return (
          <div className="py-4 text-center">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[var(--gray-50)] border border-[var(--gray-200)] text-3xl">
              🎁
            </div>
            <h1 className="mt-4 text-xl font-bold text-[var(--gray-900)]">
              Finish setting up your profile for a surprise!
            </h1>
            <p className="mt-1.5 text-sm text-[var(--gray-600)] max-w-xs mx-auto">
              Complete the remaining steps below to unlock your celebration.
            </p>
            {missingSteps.length > 0 && (
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {missingSteps.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => goToStep(item.wizardIndex)}
                    className="rounded-full border border-[var(--gray-200)] bg-white px-3.5 py-1.5 text-xs font-semibold text-[var(--gray-900)] shadow-xs hover:bg-[var(--gray-50)] transition-colors"
                  >
                    {item.label} →
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      }

      default:
        return null;
    }
  };

  const switchToSelfSetup = async () => {
    if (!vendor?.id) return;
    setSaving(true);
    setStepError(null);
    try {
      try {
        await api(`/api/vendors/${vendor.id}/concierge_setup`, { method: "DELETE" });
      } catch (err) {
        if (!(err.status === 404 && isLocalOnboardingPreview())) throw err;
      }
      clearPreviewConciergeRequested(vendor.id);
      await refreshOnboarding();
      setSetupChoice("diy");
      goToStep("setupChoice");
    } catch (err) {
      setStepError(err.message || "Could not switch to setting it up yourself");
    } finally {
      setSaving(false);
    }
  };

  const handleContinue = async () => {
    const id = currentStep?.id;

    if (id === "welcome") {
      goNext();
      return;
    }

    if (id === "setupChoice") {
      if (isConciergeWaiting(onboarding?.conciergeSetup?.status)) {
        goToStep("basics");
        return;
      }
      if (setupChoice === "diy") {
        goNext();
        return;
      }
      if (setupChoice !== "help") {
        setStepError("Please choose how you want to set up your profile");
        return;
      }
      if (!conciergeWebsite.trim() && !conciergeInstagram.trim()) {
        setStepError("Please add a website or Instagram account");
        return;
      }
      if (!consentContent || !consentPackages) {
        setStepError("Please check both boxes so we can set up your profile");
        return;
      }
      await runStep(async () => {
        try {
          await api(`/api/vendors/${vendor.id}/concierge_setup`, {
            method: "POST",
            body: {
              website: conciergeWebsite.trim(),
              instagram: conciergeInstagram.trim(),
              consentContent: true,
              consentPackages: true
            }
          });
        } catch (err) {
          if (err.status === 404 && isLocalOnboardingPreview()) {
            markPreviewConciergeRequested(vendor.id);
            return;
          }
          if (err.status === 404) {
            throw new Error("This help request can’t be saved yet. The live site doesn’t have this new option until the server is updated.");
          }
          throw err;
        }
        await refreshOnboarding();
      }, { advance: false });
      return;
    }

    if (!vendor?.id && id !== "welcome") {
      setStepError("Vendor profile not found. Please contact support.");
      return;
    }

    switch (id) {
      case "basics":
        if (!name.trim()) {
          setStepError("Please enter your name");
          return;
        }
        if (!businessName.trim()) {
          setStepError("Please enter your business name");
          return;
        }
        if (!profileFile && !vendor?.profileImage) {
          setStepError("Please add a profile photo");
          return;
        }
        await runStep(async () => {
          await patchUser({ name: name.trim(), phone: phone.trim() });
          const updatedVendor = await patchVendor({
            name: businessName.trim(),
            ...(profileFile ? { profileImage: profileFile } : {})
          });
          if (updatedVendor?.profileImage) {
            setProfilePreview(updatedVendor.profileImage);
            setProfileFile(null);
          }
        });
        break;

      case "businessPhotos": {
        const hasExistingGallery =
          (vendor?.galleryImages?.length || 0) > 0 ||
          (vendor?.galleryImagesData?.length || 0) > 0;
        const hasCover = !!coverFile || !!vendor?.heroImage;
        const hasGallery = galleryFiles.length > 0 || hasExistingGallery;

        if (!hasCover) {
          setStepError("Please add a cover photo");
          return;
        }
        if (!hasGallery) {
          setStepError("Please add at least one gallery photo");
          return;
        }

        if (!coverFile && galleryFiles.length === 0) {
          goNext();
          return;
        }

        await runStep(async () => {
          const fields = {};
          if (coverFile) {
            fields.heroImage = coverFile;
            fields.heroFocalX = 50;
            fields.heroFocalY = 50;
          }
          if (galleryFiles.length > 0) fields.galleryImages = galleryFiles;
          await patchVendor(fields);
        });
        break;
      }

      case "business":
        if (!description.trim()) {
          setStepError("Please add a description");
          return;
        }
        if (!location.trim()) {
          setStepError("Please enter your location");
          return;
        }
        if (!serviceRadiusMiles || Number(serviceRadiusMiles) <= 0) {
          setStepError("Please set your service radius in miles");
          return;
        }
        if (!categories.length) {
          setStepError("Please select at least one category");
          return;
        }
        const radiusToSave = String(
          Math.round(Number(serviceRadiusMiles) > 0 ? Number(serviceRadiusMiles) : 25)
        );
        if (vendor?.id && typeof window !== "undefined") {
          window.localStorage.setItem(`vehndr_vendor_radius_${vendor.id}`, radiusToSave);
        }
        await runStep(() =>
          patchVendor({
            description: description.trim(),
            location: location.trim(),
            serviceRadiusMiles: radiusToSave,
            categories,
            eventTypes
          })
        );
        break;

      case "storefront": {
        const skippable = currentStep.skippable;
        const hasDraftInput =
          !!productForm.name.trim() ||
          !!productForm.price ||
          !!productForm.description.trim() ||
          productForm.images.length > 0;

        if (!hasDraftInput && storefrontItemsAdded > 0) {
          goNext();
          return;
        }

        if (!productForm.name.trim() || !productForm.price) {
          if (skippable) {
            goNext();
            return;
          }
          setStepError("Add an item name and price, or skip this step");
          return;
        }
        await runStep(async () => {
          await createStorefrontItem();
          setProductForm({ ...EMPTY_PRODUCT_FORM });
          setStorefrontSuccess("");
        });
        break;
      }

      case "offerings": {
        const hasOfferingDraft =
          !!offeringForm.title.trim() ||
          !!offeringForm.price ||
          !!offeringForm.description.trim();

        if (!hasOfferingDraft && offeringsAdded >= 3) {
          goNext();
          return;
        }

        if (!offeringForm.title.trim()) {
          setStepError(`Add 3 packages to continue (${offeringsAdded} of 3 added).`);
          return;
        }
        const nextCount = offeringsAdded + 1;
        setStepError(null);
        setSaving(true);
        try {
          await createOfferingPackage();
          setOfferingForm({ ...EMPTY_OFFERING_FORM });
          await refreshOnboarding();
          if (nextCount >= 3) {
            setOfferingSuccess("");
            goNext();
          } else {
            setOfferingSuccess(`Package saved (${nextCount} of 3). Add ${3 - nextCount} more to continue.`);
          }
        } catch (err) {
          setStepError(err.message || "Could not save package");
        } finally {
          setSaving(false);
        }
        break;
      }

      case "availability":
        {
        const selectedDaySchedules = WEEKDAYS
          .map((day) => ({ day: day.value, ...availabilitySchedule[day.value] }))
          .filter((daySchedule) => daySchedule.enabled);

        if (!selectedDaySchedules.length) {
          if (currentStep.skippable) {
            goNext();
            return;
          }
          setStepError("Select at least one day");
          return;
        }

        const invalidSchedule = selectedDaySchedules.find(
          (daySchedule) => !daySchedule.start || !daySchedule.end || daySchedule.start >= daySchedule.end
        );
        if (invalidSchedule) {
          setStepError("Each available day needs a valid From/To time range");
          return;
        }

        await runStep(async () => {
          for (const daySchedule of selectedDaySchedules) {
            await api(`/api/vendors/${vendor.id}/availabilities`, {
              method: "POST",
              body: {
                vendor_availability: {
                  day_of_week: daySchedule.day,
                  start_time: daySchedule.start,
                  end_time: daySchedule.end,
                  slot_duration: 60,
                  employee_count: 1,
                  break_duration: 0
                }
              }
            });
          }
        });
        break;
        }

      case "stripe":
        if (stripeStatus?.chargesEnabled) {
          await refreshOnboarding();
          goNext();
        } else {
          goNext();
        }
        break;

      case "celebration":
        if (typeof window !== "undefined") {
          window.localStorage.removeItem(ONBOARDING_STEP_STORAGE_KEY);
        }
        router.push("/dashboard?setup=complete");
        break;

      default:
        goNext();
    }
  };

  const handleContinueClick = () => {
    if (currentStep?.id === "welcome") {
      goNext();
      return;
    }
    if (currentStep?.id === "stripe") {
      handleContinue();
      return;
    }
    handleContinue();
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--background)]">
        <p className="text-[var(--gray-500)]">Loading setup…</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <p className="text-[var(--error)]">{loadError}</p>
      </div>
    );
  }

  if (!user?.vendorId) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 gap-4">
        <p className="text-[var(--gray-600)]">Create your vendor profile first.</p>
        <Link href="/dashboard/profile" className="btn btn-primary">
          Set up profile
        </Link>
      </div>
    );
  }

  const isLast = currentStep?.id === "celebration";

  return (
    <OnboardingWizardLayout
      stepIndex={stepIndex}
      onBack={() => {
        if (
          isConciergeWaiting(onboarding?.conciergeSetup?.status) &&
          (currentStep?.id === "basics" || currentStep?.id === "stripe")
        ) {
          goToStep("setupChoice");
          return;
        }
        goBack();
      }}
      onStepBack={() => {
        if (
          isConciergeWaiting(onboarding?.conciergeSetup?.status) &&
          (currentStep?.id === "basics" || currentStep?.id === "stripe")
        ) {
          goToStep("setupChoice");
          return;
        }
        goBack();
      }}
      onStepForward={handleContinueClick}
      canStepForward={!saving}
      onSkip={handleSkipFlow}
      hideSkip={isLast}
    >
      {stepError && (
        <div className="mb-4 p-3 rounded-[var(--radius-lg)] bg-[var(--error-50)] text-[var(--error)] text-sm">
          {stepError}
        </div>
      )}
      {isConciergeWaiting(onboarding?.conciergeSetup?.status) &&
        currentStep?.id !== "setupChoice" &&
        currentStep?.id !== "celebration" && (
          <div className="mb-4 rounded-[16px] border border-[var(--gray-200)] bg-[var(--gray-50)] px-3 py-2.5 text-sm text-[var(--gray-700)]">
            We’re setting up your profile. This usually takes 1 to 3 business days. You can still fill things out yourself.
          </div>
        )}
      {renderStep()}
    </OnboardingWizardLayout>
  );
}
