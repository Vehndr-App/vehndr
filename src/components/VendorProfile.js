"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import Link from "next/link";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  useSortable
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { api } from "../services/api";
import SmartImage from "./SmartImage";
import ImageEditorModal from "./ImageEditorModal";
import GuidanceModal from "./GuidanceModal";
import LocationField from "./vendor-profile/LocationField";
import VendorStoryFields from "./vendor-profile/VendorStoryFields";
import TaxJurisdictionSettings from "./TaxJurisdictionSettings";
import { PolicyPicker } from "./agreements/AgreementParts";
import { parseUsStateCodeFromLocation } from "../utils/vendorMarketplace";
import {
  CATEGORY_DISPLAY,
  EVENT_TYPES,
  VENDOR_CATEGORIES,
  VENDOR_CATEGORY_TREE,
  normalizeEventType,
  normalizeVendorCategory,
  normalizeVendorCategories
} from "../constants/categories";
import {
  resizeImage,
  resizeImages,
  prepareImageForUpload,
  formatFileSize,
  validateFileSize,
  validateFileType
} from "../utils/imageResize";

const DEFAULT_HERO_FOCAL_POINT = { x: 50, y: 50 };

function clampFocalPoint(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return 50;
  return Math.min(Math.max(numeric, 0), 100);
}

function getHeroObjectPosition(focalX, focalY) {
  return `${clampFocalPoint(focalX)}% ${clampFocalPoint(focalY)}%`;
}

// Makes ONE preview address per picked file (instead of a new one on every keystroke),
// which stops photos from reloading/flickering while typing.
function useObjectUrl(file) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!file) {
      setUrl("");
      return undefined;
    }
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);
  return url;
}

export default function VendorProfile({ user, onSuccess }) {
  const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const [vendor, setVendor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    slug: '',
    description: '',
    location: '',
    collectTax: true,
    salesTaxState: "tx",
    salesTaxCity: "phoenix",
    profileImage: null,           // Profile photo (the actual person)
    profileImageUrl: '',
    heroImage: null,              // Cover photo (business in action)
    heroImageUrl: '',
    logo: null,                   // Business logo (optional)
    logoUrl: '',
    heroFocalX: DEFAULT_HERO_FOCAL_POINT.x,
    heroFocalY: DEFAULT_HERO_FOCAL_POINT.y,
    galleryImages: [],           // New files to upload (File objects)
    existingGalleryImages: [],   // Existing images from server [{id, url}]
    categories: [],
    eventTypes: [],
    bookingAcceptsFree: false,
    bookingAcceptsTrade: false,
    bookingAcceptsPaid: false,
    bookingStartingFeeDollars: "",
    defaultDepositType: "non_refundable",
    yearsInBusiness: "",
    bestFor: [],
    languagesSpoken: [],
    trustedBy: [],
    trustedByText: "",
    pastEvents: [],
    faqs: [],
    teamMembers: [],
  });
  const [processingImages, setProcessingImages] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(null);
  const [savingOrder, setSavingOrder] = useState(false);
  const [slugError, setSlugError] = useState(null);
  const [galleryItems, setGalleryItems] = useState([]);
  const [heroEditor, setHeroEditor] = useState({
    isOpen: false,
    imageSrc: null,
    fileName: "cover-photo.jpg"
  });
  const [galleryEditor, setGalleryEditor] = useState({
    isOpen: false,
    imageSrc: null,
    fileName: "gallery-photo.jpg",
    targetId: null,
    isExisting: false
  });
  const [showCoverPhotoTip, setShowCoverPhotoTip] = useState(false);
  const coverPhotoFileInputRef = useRef(null);
  const profilePhotoFileInputRef = useRef(null);
  const logoFileInputRef = useRef(null);

  // Handle hash-based scroll and auto-trigger upload (e.g., from dashboard avatar click)
  useEffect(() => {
    if (typeof window === "undefined") return;
    
    const hash = window.location.hash;
    if (hash === "#profile-photo") {
      // Small delay to ensure element is rendered
      setTimeout(() => {
        const element = document.getElementById("profile-photo");
        if (element) {
          element.scrollIntoView({ behavior: "smooth", block: "center" });
          // Auto-trigger file input if no profile photo exists
          if (!formData.profileImageUrl && !formData.profileImage) {
            setTimeout(() => {
              profilePhotoFileInputRef.current?.click();
            }, 500);
          }
        }
        // Clear hash from URL
        window.history.replaceState(null, "", window.location.pathname);
      }, 100);
    }
  }, [loading, formData.profileImageUrl, formData.profileImage]);

  const fetchVendor = useCallback(async () => {
    if (!user?.vendorId) {
      setLoading(false);
      return;
    }

    try {
      const data = await api(`/api/vendors/${user.vendorId}`);

      // Handle both wrapped and unwrapped responses
      const vendorData = data.vendor || data;
      setVendor(vendorData);

      const newFormData = {
        name: vendorData.name || '',
        slug: vendorData.slug || '',
        description: vendorData.description || '',
        location: vendorData.location || '',
        collectTax: vendorData.collectTax !== false,
        salesTaxState:
          vendorData.salesTaxState ||
          parseUsStateCodeFromLocation(vendorData.location || "") ||
          "tx",
        salesTaxCity: vendorData.salesTaxCity || "phoenix",
        profileImage: null,
        profileImageUrl: vendorData.profileImage || '',
        heroImage: null,
        heroImageUrl: vendorData.heroImage || '',
        logo: null,
        logoUrl: vendorData.logo || '',
        heroFocalX: vendorData.heroFocalX ?? DEFAULT_HERO_FOCAL_POINT.x,
        heroFocalY: vendorData.heroFocalY ?? DEFAULT_HERO_FOCAL_POINT.y,
        galleryImages: [],
        // Use galleryImagesData if available (has id+url), fallback to galleryImages URLs
        existingGalleryImages: vendorData.galleryImagesData ||
          (vendorData.galleryImages || []).map((url, i) => ({ id: `legacy_${i}`, url })),
        categories: normalizeVendorCategories(vendorData.categories || []),
        eventTypes: (vendorData.eventTypes || vendorData.event_types || []).map(normalizeEventType).filter(Boolean),
        bookingAcceptsFree: vendorData.bookingAcceptsFree ?? vendorData.booking_accepts_free ?? false,
        bookingAcceptsTrade: vendorData.bookingAcceptsTrade ?? vendorData.booking_accepts_trade ?? false,
        bookingAcceptsPaid: vendorData.bookingAcceptsPaid ?? vendorData.booking_accepts_paid ?? false,
        bookingStartingFeeDollars: (() => {
          const cents = vendorData.bookingStartingFeeCents ?? vendorData.booking_starting_fee_cents;
          return cents != null && cents > 0 ? String(cents / 100) : "";
        })(),
        defaultDepositType: vendorData.defaultDepositType || "non_refundable",
        yearsInBusiness:
          vendorData.yearsInBusiness ?? vendorData.years_in_business ?? "",
        bestFor: vendorData.bestFor || vendorData.best_for || [],
        languagesSpoken: vendorData.languagesSpoken || vendorData.languages_spoken || [],
        trustedBy: vendorData.trustedBy || vendorData.trusted_by || [],
        trustedByText: (vendorData.trustedBy || vendorData.trusted_by || []).join("\n"),
        pastEvents: (vendorData.pastEvents || vendorData.past_events || []).map((event) => ({
          name: event.name || "",
          year: event.year || "",
          location: event.location || "",
        })),
        faqs: (vendorData.faqs || []).map((faq) => ({
          question: faq.question || "",
          answer: faq.answer || "",
        })),
        teamMembers: (vendorData.teamMembers || vendorData.team_members || []).map((member) => ({
          id: member.id || `team_${Math.random().toString(36).slice(2, 9)}`,
          name: member.name || "",
          title: member.title || "",
          photoUrl: member.photoUrl || member.photo_url || "",
          photoSignedId: member.photoSignedId || member.photo_signed_id || "",
          photoFile: null,
          photoFilePreview: null,
        })),
      };
      setFormData(newFormData);
      const existingItems = (vendorData.galleryImagesData ||
        (vendorData.galleryImages || []).map((url, i) => ({ id: `legacy_${i}`, url }))
      ).map((img) => ({
        id: img.id,
        url: img.url,
        signedId: img.signed_id || img.signedId || null,
        isExisting: true,
        file: null
      }));
      setGalleryItems(existingItems);
    } catch (err) {
      console.error("Failed to fetch vendor", err);
      setError(`Failed to load vendor profile: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user?.vendorId) {
      fetchVendor();
    } else {
      setLoading(false);
    }
  }, [user, fetchVendor]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const normalizedSlug = formData.slug?.trim().toLowerCase();
    if (normalizedSlug && !slugPattern.test(normalizedSlug)) {
      setSlugError("Use lowercase letters, numbers, and dashes only.");
      return;
    }
    setSlugError(null);
    setSaving(true);
    setError(null);

    try {
      const formDataToSend = new FormData();
      formDataToSend.append('vendor[name]', formData.name);
      formDataToSend.append('vendor[slug]', normalizedSlug || '');
      formDataToSend.append('vendor[description]', formData.description);
      formDataToSend.append('vendor[location]', formData.location);
      formDataToSend.append('vendor[collect_tax]', formData.collectTax ? 'true' : 'false');
      formDataToSend.append('vendor[sales_tax_state]', formData.salesTaxState || 'tx');
      if (formData.salesTaxState === 'az') {
        formDataToSend.append('vendor[sales_tax_city]', formData.salesTaxCity || 'phoenix');
      }

      // Add categories as an array
      normalizeVendorCategories(formData.categories).forEach(category => {
        formDataToSend.append('vendor[categories][]', category);
      });

      formData.eventTypes.forEach(eventType => {
        formDataToSend.append('vendor[event_types][]', eventType);
      });

      formDataToSend.append('vendor[booking_accepts_free]', formData.bookingAcceptsFree ? 'true' : 'false');
      formDataToSend.append('vendor[booking_accepts_trade]', formData.bookingAcceptsTrade ? 'true' : 'false');
      formDataToSend.append('vendor[booking_accepts_paid]', formData.bookingAcceptsPaid ? 'true' : 'false');
      if (formData.bookingAcceptsPaid && formData.bookingStartingFeeDollars !== "") {
        const dollars = parseFloat(formData.bookingStartingFeeDollars);
        if (!Number.isNaN(dollars) && dollars > 0) {
          formDataToSend.append('vendor[booking_starting_fee_cents]', Math.round(dollars * 100).toString());
        } else {
          formDataToSend.append('vendor[booking_starting_fee_cents]', '');
        }
      } else {
        formDataToSend.append('vendor[booking_starting_fee_cents]', '');
      }

      formDataToSend.append('vendor[default_deposit_type]', formData.defaultDepositType || 'non_refundable');

      if (formData.yearsInBusiness === "" || formData.yearsInBusiness == null) {
        formDataToSend.append("vendor[years_in_business]", "");
      } else {
        formDataToSend.append("vendor[years_in_business]", String(formData.yearsInBusiness));
      }

      (formData.bestFor || []).forEach((item) => {
        formDataToSend.append("vendor[best_for][]", item);
      });
      if (!(formData.bestFor || []).length) {
        formDataToSend.append("vendor[best_for][]", "");
      }

      (formData.languagesSpoken || []).forEach((item) => {
        formDataToSend.append("vendor[languages_spoken][]", item);
      });
      if (!(formData.languagesSpoken || []).length) {
        formDataToSend.append("vendor[languages_spoken][]", "");
      }

      const trustedByLines = (
        formData.trustedByText != null
          ? formData.trustedByText
          : (formData.trustedBy || []).join("\n")
      )
        .split("\n")
        .map((n) => n.trim())
        .filter(Boolean);
      formDataToSend.append(
        "vendor[trusted_by_json]",
        JSON.stringify(trustedByLines)
      );
      formDataToSend.append(
        "vendor[faqs_json]",
        JSON.stringify(
          (formData.faqs || [])
            .map((faq) => ({
              question: (faq.question || "").trim(),
              answer: (faq.answer || "").trim(),
            }))
            .filter((faq) => faq.question && faq.answer)
        )
      );
      formDataToSend.append(
        "vendor[past_events_json]",
        JSON.stringify(
          (formData.pastEvents || [])
            .map((event) => ({
              name: (event.name || "").trim(),
              year: (event.year || "").trim(),
              location: (event.location || "").trim(),
            }))
            .filter((event) => event.name)
        )
      );

      const teamPayload = (formData.teamMembers || [])
        .map((member) => ({
          id: member.id,
          name: (member.name || "").trim(),
          title: (member.title || "").trim(),
          photo_signed_id: member.photoSignedId || null,
        }))
        .filter((member) => member.name);
      formDataToSend.append("vendor[team_members_json]", JSON.stringify(teamPayload));
      for (const member of formData.teamMembers || []) {
        if (!member.photoFile || !member.id) continue;
        let photo = member.photoFile;
        try {
          photo = await prepareImageForUpload(member.photoFile, {
            maxWidth: 1200,
            maxHeight: 1200,
            quality: 0.85,
          });
        } catch (err) {
          console.warn("Team photo prepare failed on save:", err);
        }
        formDataToSend.append("team_member_photo_ids[]", member.id);
        formDataToSend.append("team_member_photos[]", photo);
      }

      // Add profile image if a new file was selected
      if (formData.profileImage) {
        formDataToSend.append('vendor[profile_image]', formData.profileImage);
      } else if (vendor && vendor.profileImage && !formData.profileImageUrl) {
        // Profile image was removed
        formDataToSend.append('remove_profile_image', 'true');
      }

      // Add business logo if a new file was selected
      if (formData.logo) {
        formDataToSend.append('vendor[logo]', formData.logo);
      } else if (vendor && vendor.logo && !formData.logoUrl) {
        // Logo was removed
        formDataToSend.append('remove_logo', 'true');
      }

      // Add hero image if a new file was selected
      if (formData.heroImage) {
        formDataToSend.append('vendor[hero_image]', formData.heroImage);
      } else if (vendor && vendor.heroImage && !formData.heroImageUrl) {
        // Hero image was removed (had one before, now empty, no new one selected)
        formDataToSend.append('remove_hero_image', 'true');
      }
      formDataToSend.append('vendor[hero_focal_x]', clampFocalPoint(formData.heroFocalX).toString());
      formDataToSend.append('vendor[hero_focal_y]', clampFocalPoint(formData.heroFocalY).toString());

      const newGalleryItems = galleryItems.filter((item) => !item.isExisting);
      const existingGalleryItems = galleryItems.filter((item) => item.isExisting);

      // Add gallery images if new files were selected
      if (newGalleryItems.length > 0) {
        newGalleryItems.forEach(item => {
          if (!item.file) return;
          formDataToSend.append('vendor[gallery_images][]', item.file);
        });
      }

      // When editing, send the list of existing gallery images to keep and their order
      // This allows the backend to delete images that were removed and maintain order
      if (vendor) {
        if (existingGalleryItems.length > 0) {
          existingGalleryItems.forEach(img => {
            const keepValue = img.signedId || img.url;
            formDataToSend.append('keep_gallery_images[]', keepValue);
          });
          // Send the order of image IDs (existing images in their current order)
          existingGalleryItems.forEach(img => {
            if (img.id && !img.id.startsWith('legacy_')) {
              formDataToSend.append('vendor[gallery_image_order][]', img.id);
            }
          });
        }
      }

      let result;
      const url = vendor ? `/api/vendors/${vendor.id}` : '/api/vendors';
      const method = vendor ? 'PATCH' : 'POST';

      result = await api(url, {
        method,
        body: formDataToSend
      });

      // Handle wrapped response
      const resultData = result.vendor || result;
      setVendor(resultData);

      // Update form data with new URLs
      setFormData(prev => ({
        ...prev,
        collectTax: resultData.collectTax !== false,
        profileImage: null,
        profileImageUrl: resultData.profileImage || prev.profileImageUrl,
        heroImage: null,
        heroImageUrl: resultData.heroImage || prev.heroImageUrl,
        logo: null,
        logoUrl: resultData.logo || '',
        heroFocalX: resultData.heroFocalX ?? prev.heroFocalX,
        heroFocalY: resultData.heroFocalY ?? prev.heroFocalY,
        galleryImages: [],
        slug: resultData.slug || prev.slug,
        existingGalleryImages: resultData.galleryImagesData ||
          (resultData.galleryImages || []).map((url, i) => ({ id: `legacy_${i}`, url })),
        yearsInBusiness: resultData.yearsInBusiness ?? resultData.years_in_business ?? "",
        bestFor: resultData.bestFor || resultData.best_for || [],
        languagesSpoken: resultData.languagesSpoken || resultData.languages_spoken || [],
        trustedBy: resultData.trustedBy || resultData.trusted_by || [],
        trustedByText: (resultData.trustedBy || resultData.trusted_by || []).join("\n"),
        pastEvents: (resultData.pastEvents || resultData.past_events || []).map((event) => ({
          name: event.name || "",
          year: event.year || "",
          location: event.location || "",
        })),
        faqs: (resultData.faqs || []).map((faq) => ({
          question: faq.question || "",
          answer: faq.answer || "",
        })),
        teamMembers: (resultData.teamMembers || resultData.team_members || []).map((member) => ({
          id: member.id || `team_${Math.random().toString(36).slice(2, 9)}`,
          name: member.name || "",
          title: member.title || "",
          photoUrl: member.photoUrl || member.photo_url || "",
          photoSignedId: member.photoSignedId || member.photo_signed_id || "",
          photoFile: null,
          photoFilePreview: null,
        })),
        bookingAcceptsFree: resultData.bookingAcceptsFree ?? resultData.booking_accepts_free ?? false,
        bookingAcceptsTrade: resultData.bookingAcceptsTrade ?? resultData.booking_accepts_trade ?? false,
        bookingAcceptsPaid: resultData.bookingAcceptsPaid ?? resultData.booking_accepts_paid ?? false,
        bookingStartingFeeDollars: (() => {
          const cents = resultData.bookingStartingFeeCents ?? resultData.booking_starting_fee_cents;
          return cents != null && cents > 0 ? String(cents / 100) : "";
        })(),
        defaultDepositType: resultData.defaultDepositType || "non_refundable"
      }));
      const nextGalleryItems = (resultData.galleryImagesData ||
        (resultData.galleryImages || []).map((url, i) => ({ id: `legacy_${i}`, url }))
      ).map((img) => ({
        id: img.id,
        url: img.url,
        signedId: img.signed_id || img.signedId || null,
        isExisting: true,
        file: null
      }));
      setGalleryItems(nextGalleryItems);

      if (onSuccess) {
        onSuccess(resultData);
      }
    } catch (err) {
      console.error("Failed to save vendor profile", err);
      setError(err.message || "Failed to save vendor profile");
    } finally {
      setSaving(false);
    }
  };

  const normalizeSlugInput = (value) => (
    value
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-+|-+$/g, "")
  );

  const toggleCategory = (category) => {
    const normalizedCategory = normalizeVendorCategory(category);
    setFormData(prev => ({
      ...prev,
      categories: prev.categories.includes(normalizedCategory)
        ? prev.categories.filter(c => c !== normalizedCategory)
        : [...prev.categories, normalizedCategory]
    }));
  };

  const toggleEventType = (eventType) => {
    const normalizedEventType = normalizeEventType(eventType);
    setFormData(prev => ({
      ...prev,
      eventTypes: prev.eventTypes.includes(normalizedEventType)
        ? prev.eventTypes.filter(type => type !== normalizedEventType)
        : [...prev.eventTypes, normalizedEventType]
    }));
  };

  const openHeroEditor = (imageSrc, fileName = "cover-photo.jpg") => {
    setHeroEditor({ isOpen: true, imageSrc, fileName });
  };

  const openGalleryEditor = (item) => {
    setGalleryEditor({
      isOpen: true,
      imageSrc: item.url,
      fileName: item.file?.name || "gallery-photo.jpg",
      targetId: item.id,
      isExisting: item.isExisting
    });
  };

  const createGalleryItem = (file) => ({
    id: `new_${Date.now()}_${Math.random().toString(16).slice(2)}`,
    url: URL.createObjectURL(file),
    file,
    isExisting: false
  });

  const removeGalleryImage = (itemId, isExisting) => {
    setConfirmRemove({ itemId, isExisting });
  };

  const sortableIds = useMemo(() => galleryItems.map((item) => item.id), [galleryItems]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } })
  );

  const persistGalleryOrder = async (nextImages) => {
    const orderedIds = nextImages
      .filter((img) => img.isExisting)
      .map((img) => img.id)
      .filter((id) => id && !id.startsWith("legacy_"));
    const hasLegacy = orderedIds.length !== nextImages.filter((img) => img.isExisting).length;
    if (hasLegacy) {
      setError("Some images need a full save to persist order.");
      return;
    }

    setSavingOrder(true);
    try {
      await api(`/api/vendors/${vendor.id}/photos/reorder`, {
        method: "PATCH",
        body: { ordered_ids: orderedIds }
      });
    } catch (err) {
      throw err;
    } finally {
      setSavingOrder(false);
    }
  };


  const handleGalleryDragEnd = async (event) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const current = galleryItems;
    const oldIndex = current.findIndex((img) => img.id === active.id);
    const newIndex = current.findIndex((img) => img.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;

    const nextImages = arrayMove(current, oldIndex, newIndex);
    setGalleryItems(nextImages);

    const existingOnly = nextImages.filter((img) => img.isExisting);
    if (existingOnly.length === nextImages.length) {
      try {
        await persistGalleryOrder(existingOnly);
      } catch (err) {
        setGalleryItems(current);
        setError(err.message || "Failed to save gallery order");
      }
    }
  };

  const handleConfirmRemove = async () => {
    if (!confirmRemove) return;
    const { itemId, isExisting } = confirmRemove;
    setConfirmRemove(null);

    if (!isExisting) {
      setGalleryItems((prev) => prev.filter((item) => item.id !== itemId));
      return;
    }

    const existingImages = galleryItems.filter((item) => item.isExisting);
    const image = existingImages.find((item) => item.id === itemId);
    if (!image) return;

    const nextImages = galleryItems.filter((item) => item.id !== itemId);
    setGalleryItems(nextImages);

    try {
      await api(`/api/vendors/${vendor.id}/photos/${image.id}`, { method: "DELETE" });
    } catch (err) {
      setGalleryItems(galleryItems);
      setError(err.message || "Failed to remove photo");
    }
  };

  const heroFilePreviewUrl = useObjectUrl(formData.heroImage);
  const profileFilePreviewUrl = useObjectUrl(formData.profileImage);
  const logoFilePreviewUrl = useObjectUrl(formData.logo);
  const heroDisplayUrl = formData.heroImage ? heroFilePreviewUrl : formData.heroImageUrl;

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="card bg-white p-6">
          <div className="animate-pulse space-y-4">
            <div className="h-32 bg-[var(--gray-200)] rounded-xl"></div>
            <div className="h-4 bg-[var(--gray-200)] rounded w-1/3"></div>
            <div className="h-4 bg-[var(--gray-200)] rounded w-2/3"></div>
          </div>
        </div>
      </div>
    );
  }

  // Preview of how the storefront will look
  // Plain function (not a component) so React does not rebuild it from scratch on every keystroke
  const renderPreview = () => {
    const heroUrl = heroDisplayUrl;
    const heroObjectPosition = getHeroObjectPosition(formData.heroFocalX, formData.heroFocalY);

    // Filter out any null/undefined URLs
    const allGalleryImages = galleryItems.map((item) => item.url).filter((url) => url);

    if (!heroUrl && allGalleryImages.length === 0 && !formData.name) {
      return null;
    }

    return (
      <div className="card bg-white overflow-hidden mb-6">
        <div className="p-4 border-b border-[var(--gray-100)]">
          <h3 className="text-h4 flex items-center gap-2">
            <svg className="w-5 h-5 text-[var(--violet-600)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
            Storefront Preview
          </h3>
        </div>
        
        {/* Hero Image Preview - Clickable to upload cover photo */}
        <button
          type="button"
          onClick={() => {
            if (typeof window !== "undefined" && !localStorage.getItem("vehndr_cover_photo_tip_seen")) {
              setShowCoverPhotoTip(true);
            } else {
              coverPhotoFileInputRef.current?.click();
            }
          }}
          className="relative w-full text-left group"
        >
          {heroUrl ? (
            <div className="aspect-[21/9] bg-[var(--gray-100)]">
              <SmartImage 
                src={heroUrl} 
                alt="Hero preview" 
                className="w-full h-full object-cover"
                style={{ objectPosition: heroObjectPosition }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
              {/* Edit overlay on hover */}
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                <div className="bg-white/90 rounded-full p-3 shadow-lg">
                  <svg className="w-5 h-5 text-[var(--gray-700)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </div>
              </div>
            </div>
          ) : (
            <div className="aspect-[21/9] bg-gradient-primary group-hover:opacity-90 transition-opacity relative">
              {/* Upload prompt when no image */}
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center text-white/80">
                  <svg className="w-8 h-8 mx-auto mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  <p className="text-sm font-medium">Tap to add cover photo</p>
                </div>
              </div>
            </div>
          )}
          
          {/* Store Info Overlay */}
          <div className="absolute bottom-0 left-0 right-0 p-4 text-white pointer-events-none">
            <h2 className="text-h2 text-white drop-shadow-lg">{formData.name || 'Your Business Name'}</h2>
            {formData.location && (
              <p className="text-sm text-white/80 mt-1 flex items-center gap-1">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                {formData.location}
              </p>
            )}
          </div>
        </button>

        {/* Gallery Preview */}
        {allGalleryImages.length > 0 && (
          <div className="p-4 border-t border-[var(--gray-100)]">
            <p className="text-xs text-[var(--gray-500)] mb-2">{allGalleryImages.length} gallery photo{allGalleryImages.length !== 1 ? 's' : ''}</p>
            <div className="flex gap-2 overflow-x-auto scrollbar-hide">
              {allGalleryImages.slice(0, 5).map((url, index) => (
                <div key={index} className="flex-shrink-0 w-20 h-20 rounded-lg overflow-hidden bg-[var(--gray-100)]">
                  <SmartImage src={url} alt={`Gallery ${index + 1}`} className="w-full h-full object-cover" />
                </div>
              ))}
              {allGalleryImages.length > 5 && (
                <div className="flex-shrink-0 w-20 h-20 rounded-lg bg-[var(--gray-200)] flex items-center justify-center">
                  <span className="text-sm font-semibold text-[var(--gray-600)]">+{allGalleryImages.length - 5}</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  const completenessChecks = [
    { key: "name", label: "Business name", done: Boolean(formData.name?.trim()) },
    { key: "description", label: "Description", done: Boolean(formData.description?.trim()) },
    { key: "location", label: "Location", done: Boolean(formData.location?.trim()) },
    { key: "categories", label: "Category", done: formData.categories.length > 0 },
    {
      key: "photo",
      label: "Profile or cover photo",
      done: Boolean(
        formData.profileImage ||
          formData.profileImageUrl ||
          formData.heroImage ||
          formData.heroImageUrl
      ),
    },
    { key: "tax", label: "Tax settings", done: Boolean(formData.salesTaxState) },
  ];
  const completenessDone = completenessChecks.filter((item) => item.done).length;
  const completenessTotal = completenessChecks.length;
  const completenessPercent = Math.round((completenessDone / completenessTotal) * 100);
  const storefrontHref = formData.slug ? `/store/${formData.slug}` : null;

  return (
    <div className="space-y-6">
      {/* Preview */}
      {renderPreview()}

      <div className="card bg-white p-5">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div>
            <h3 className="text-h4">Profile completeness</h3>
            <p className="text-sm text-[var(--gray-500)] mt-1">
              {completenessDone} of {completenessTotal} essentials filled in
            </p>
          </div>
          <span className="text-sm font-semibold text-[var(--violet-700)]">{completenessPercent}%</span>
        </div>
        <div className="h-2 rounded-full bg-[var(--gray-100)] overflow-hidden mb-3">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[var(--violet-600)] to-[var(--magenta-500)] transition-all"
            style={{ width: `${completenessPercent}%` }}
          />
        </div>
        {completenessDone < completenessTotal && (
          <ul className="flex flex-wrap gap-2 mb-3">
            {completenessChecks
              .filter((item) => !item.done)
              .map((item) => (
                <li
                  key={item.key}
                  className="text-xs px-2.5 py-1 rounded-full bg-[var(--gray-100)] text-[var(--gray-600)]"
                >
                  Add {item.label.toLowerCase()}
                </li>
              ))}
          </ul>
        )}
        {storefrontHref && (
          <Link
            href={storefrontHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--violet-600)] hover:text-[var(--violet-700)]"
          >
            View my storefront
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
            </svg>
          </Link>
        )}
      </div>

      {error && (
        <div className="card bg-[var(--error)]/10 border border-[var(--error)]/30 p-4">
          <div className="flex items-start gap-3">
            <svg className="w-5 h-5 text-[var(--error)] flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-sm text-[var(--error)]">{error}</p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6 pb-24">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--gray-500)] px-1">
          1. Basics
        </p>

        {/* Business Logo Card - near the top, optional */}
        <div className="card bg-white p-5">
          <h3 className="text-h4 mb-2">Business Logo <span className="text-sm font-normal text-[var(--gray-400)]">(optional)</span></h3>
          <p className="text-sm text-[var(--gray-500)] mb-4">
            Your logo shows near the top of your storefront. A square image with a plain or transparent background looks best.
          </p>

          <div className="flex items-center gap-4">
            <div className="relative flex-shrink-0">
              <div className="w-20 h-20 rounded-xl overflow-hidden bg-[var(--gray-50)] border border-[var(--gray-200)] flex items-center justify-center">
                {(formData.logoUrl || formData.logo) ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={formData.logo ? logoFilePreviewUrl : formData.logoUrl}
                    alt="Business logo"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <span className="text-xs text-[var(--gray-400)] text-center px-2">No logo yet</span>
                )}
              </div>
              {(formData.logoUrl || formData.logo) && (
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, logo: null, logoUrl: '' })}
                  className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-[var(--gray-700)] text-white flex items-center justify-center hover:bg-[var(--gray-800)] transition-colors shadow-sm"
                  aria-label="Remove logo"
                >
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>

            <div className="flex-1">
              <input
                ref={logoFileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
                onChange={async (e) => {
                  const file = e.target.files[0];
                  e.target.value = '';
                  if (!file) return;
                  const sizeCheck = validateFileSize(file, 5);
                  if (!sizeCheck.valid) {
                    setError(sizeCheck.message);
                    return;
                  }
                  setError(null);
                  try {
                    const prepared = await prepareImageForUpload(file, { maxWidth: 600, maxHeight: 600, quality: 0.9 });
                    setFormData(prev => ({ ...prev, logo: prepared }));
                  } catch (err) {
                    console.warn("Logo prepare failed:", err);
                    setError("Could not use that logo image. Try a JPG or PNG.");
                  }
                }}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => logoFileInputRef.current?.click()}
                className="btn btn-secondary w-full justify-center"
              >
                {(formData.logoUrl || formData.logo) ? 'Change Logo' : 'Upload Logo'}
              </button>
              <p className="text-xs text-[var(--gray-500)] mt-2 text-center">
                JPG or PNG, max 5MB
              </p>
            </div>
          </div>
        </div>

        {/* Basic Info Card */}
        <div className="card bg-white p-5">
          <h3 className="text-h4 mb-4">Basic Information</h3>
          <div className="space-y-4">
            {/* Name */}
            <div>
              <label className="block text-sm font-medium text-[var(--gray-700)] mb-2">
                Business Name <span className="text-[var(--error)]">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="input"
                placeholder="Your business name"
              />
            </div>

            {/* Storefront Slug */}
            <div>
              <label className="block text-sm font-medium text-[var(--gray-700)] mb-2">
                Storefront URL
              </label>
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <span className="text-xs text-[var(--gray-500)] sm:whitespace-nowrap">
                  https://www.vehndr.com/store/
                </span>
                <input
                  type="text"
                  value={formData.slug}
                  onChange={(e) => {
                    const nextSlug = normalizeSlugInput(e.target.value);
                    setFormData({ ...formData, slug: nextSlug });
                    if (nextSlug && !slugPattern.test(nextSlug)) {
                      setSlugError("Use lowercase letters, numbers, and dashes only.");
                    } else {
                      setSlugError(null);
                    }
                  }}
                  className="input flex-1"
                  placeholder="your-business-name"
                />
              </div>
              <p className="text-xs text-[var(--gray-500)] mt-2">
                This is the link you can share with customers.
              </p>
              {slugError && (
                <p className="text-xs text-[var(--error)] mt-2">{slugError}</p>
              )}
            </div>

            {/* Description */}
            <div>
              <label className="block text-sm font-medium text-[var(--gray-700)] mb-2">
                Description <span className="text-[var(--error)]">*</span>
              </label>
              <textarea
                required
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                rows={6}
                className="input h-auto py-3 whitespace-pre-wrap"
                placeholder={"Tell customers about your business...\n\nPress Enter to start a new line or paragraph."}
              />
              <p className="text-xs text-[var(--gray-500)] mt-2">
                Tip: press Enter to add line breaks — they’ll show on your storefront.
              </p>
            </div>

            <LocationField
              label="Location"
              value={formData.location}
              onChange={(location) => {
                const inferredState = parseUsStateCodeFromLocation(location);
                setFormData((prev) => ({
                  ...prev,
                  location,
                  ...(inferredState
                    ? {
                        salesTaxState: inferredState,
                        salesTaxCity: inferredState === "az" ? prev.salesTaxCity || "phoenix" : "phoenix",
                      }
                    : {}),
                }));
              }}
            />

            {/* Tax Setting — also editable under Account → Payments & Tax */}
            <div className="p-4 rounded-[var(--radius-lg)] bg-[var(--gray-50)] border border-[var(--gray-200)] space-y-4">
              <div>
                <p className="text-sm font-semibold text-[var(--gray-900)]">Sales tax</p>
                <p className="text-xs text-[var(--gray-500)] mt-1">
                  Used at checkout. You can also change this under Payments &amp; Tax.
                </p>
              </div>
              <TaxJurisdictionSettings
                salesTaxState={formData.salesTaxState}
                salesTaxCity={formData.salesTaxCity}
                onSalesTaxStateChange={(value) =>
                  setFormData({
                    ...formData,
                    salesTaxState: value,
                    salesTaxCity: value === "az" ? (formData.salesTaxCity || "phoenix") : "phoenix",
                  })
                }
                onSalesTaxCityChange={(value) => setFormData({ ...formData, salesTaxCity: value })}
              />
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  id="collectTax"
                  checked={formData.collectTax}
                  onChange={(e) => setFormData({ ...formData, collectTax: e.target.checked })}
                  className="w-5 h-5 mt-0.5 rounded border-[var(--gray-300)] text-[var(--violet-600)] focus:ring-[var(--violet-500)]"
                />
                <label htmlFor="collectTax" className="flex-1 cursor-pointer">
                  <div className="font-medium text-[var(--gray-900)]">Collect sales tax at checkout</div>
                  <div className="text-xs text-[var(--gray-500)] mt-1">
                    When enabled, customers are charged tax during checkout. Turn off if your business should not collect tax through Vehndr.
                  </div>
                </label>
              </div>
            </div>
          </div>
        </div>

        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--gray-500)] px-1 pt-2">
          2. Photos
        </p>

        {/* Profile Photo Card - Photo of the actual person */}
        <div id="profile-photo" className="card bg-white p-5 scroll-mt-20">
          <h3 className="text-h4 mb-2">Your Profile Photo</h3>
          <p className="text-sm text-[var(--gray-500)] mb-4">
            A photo of you, the vendor. This helps organizers and customers put a face to your business.
          </p>

          <div className="flex items-start gap-4">
            {/* Current Profile Photo */}
            <div className="relative flex-shrink-0">
              <div className="w-24 h-24 rounded-full overflow-hidden bg-[var(--violet-100)] border-4 border-[var(--gray-100)]">
                {(formData.profileImageUrl || formData.profileImage) ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={formData.profileImage ? profileFilePreviewUrl : formData.profileImageUrl}
                    alt="Profile photo"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <svg className="w-10 h-10 text-[var(--violet-300)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                  </div>
                )}
              </div>
              {(formData.profileImageUrl || formData.profileImage) && (
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, profileImage: null, profileImageUrl: '' })}
                  className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-[var(--gray-700)] text-white flex items-center justify-center hover:bg-[var(--gray-800)] transition-colors shadow-sm"
                >
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>

            {/* Upload Button */}
            <div className="flex-1">
              <input
                ref={profilePhotoFileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={async (e) => {
                  const file = e.target.files[0];
                  if (file) {
                    const typeCheck = validateFileType(file);
                    if (!typeCheck.valid) {
                      setError(typeCheck.message);
                      return;
                    }
                    const sizeCheck = validateFileSize(file, 5);
                    if (!sizeCheck.valid) {
                      setError(sizeCheck.message);
                      return;
                    }
                    setError(null);
                    // Resize and set directly (no editor for profile photo)
                    const resized = await resizeImage(file, { maxWidth: 400, maxHeight: 400, quality: 0.85 });
                    setFormData(prev => ({ ...prev, profileImage: resized }));
                  }
                }}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => profilePhotoFileInputRef.current?.click()}
                className="btn btn-secondary w-full justify-center"
              >
                <svg className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                {(formData.profileImageUrl || formData.profileImage) ? 'Change Photo' : 'Upload Photo'}
              </button>
              <p className="text-xs text-[var(--gray-500)] mt-2 text-center">
                JPG or PNG, max 5MB
              </p>
            </div>
          </div>
        </div>

        {/* Hero Image Card */}
        <div className="card bg-white p-5">
          <h3 className="text-h4 mb-2">Cover Photo</h3>
          <p className="text-sm text-[var(--gray-500)] mb-4">
            This banner image appears at the top of your storefront (recommended: 1200×400px)
          </p>

          {/* Cover Photo Recommendation - Good vs Bad Examples */}
          <div className="mb-6 p-4 rounded-[var(--radius-xl)] bg-[var(--violet-50)] border border-[var(--violet-100)]">
            <p className="text-sm font-medium text-[var(--foreground)] mb-3">
              Use a photo of your business in action—not a logo. Professional quality helps attract bookings.
            </p>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col items-center">
                <div className="w-full aspect-[2/1] rounded-lg overflow-hidden border-2 border-[var(--mint-500)] shadow-sm">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/onboarding/cover-good.svg"
                    alt="Good example: business in action"
                    className="w-full h-full object-cover"
                  />
                </div>
                <p className="text-xs font-semibold text-[var(--mint-600)] mt-2">Good example</p>
                <p className="text-xs text-[var(--gray-600)] text-center">Real setup, booth, or service in action</p>
              </div>
              <div className="flex flex-col items-center">
                <div className="w-full aspect-[2/1] rounded-lg overflow-hidden border-2 border-[var(--gray-300)] shadow-sm opacity-80">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/onboarding/cover-bad.svg"
                    alt="Bad example: logo only"
                    className="w-full h-full object-cover"
                  />
                </div>
                <p className="text-xs font-semibold text-[var(--gray-600)] mt-2">Avoid</p>
                <p className="text-xs text-[var(--gray-600)] text-center">Logo only, blurry, or stock clip-art</p>
              </div>
            </div>
          </div>

          {/* Current/Preview Image */}
          {(formData.heroImageUrl || formData.heroImage) && (
            <div className="relative mb-4 rounded-xl overflow-hidden">
              <div className="aspect-[3/1] bg-[var(--gray-100)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={heroDisplayUrl}
                  alt="Cover photo"
                  className="w-full h-full object-cover"
                  style={{ objectPosition: getHeroObjectPosition(formData.heroFocalX, formData.heroFocalY) }}
                />
              </div>
              <button
                type="button"
                onClick={() => openHeroEditor(heroDisplayUrl)}
                className="absolute top-2 left-2 px-3 py-1.5 rounded-full bg-black/60 text-white text-xs font-semibold hover:bg-black/70 transition-colors"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => setFormData({
                  ...formData,
                  heroImage: null,
                  heroImageUrl: '',
                  heroFocalX: DEFAULT_HERO_FOCAL_POINT.x,
                  heroFocalY: DEFAULT_HERO_FOCAL_POINT.y
                })}
                className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70 transition-colors"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          )}

          {(formData.heroImageUrl || formData.heroImage) && (
            <FocalPointPicker
              imageSrc={heroDisplayUrl}
              focalX={formData.heroFocalX}
              focalY={formData.heroFocalY}
              onChange={({ x, y }) =>
                setFormData((prev) => ({
                  ...prev,
                  heroFocalX: x,
                  heroFocalY: y
                }))
              }
            />
          )}

          {/* Upload Button */}
          <input
            ref={coverPhotoFileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={async (e) => {
              const file = e.target.files[0];
              if (file) {
                const typeCheck = validateFileType(file);
                if (!typeCheck.valid) {
                  setError(typeCheck.message);
                  return;
                }
                const sizeCheck = validateFileSize(file, 10);
                if (!sizeCheck.valid) {
                  setError(sizeCheck.message);
                  return;
                }
                setError(null);
                setFormData((prev) => ({
                  ...prev,
                  heroFocalX: DEFAULT_HERO_FOCAL_POINT.x,
                  heroFocalY: DEFAULT_HERO_FOCAL_POINT.y
                }));
                openHeroEditor(URL.createObjectURL(file), file.name);
              }
            }}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => {
              if (typeof window !== "undefined" && !localStorage.getItem("vehndr_cover_photo_tip_seen")) {
                setShowCoverPhotoTip(true);
              } else {
                coverPhotoFileInputRef.current?.click();
              }
            }}
            className="w-full text-left"
          >
            <div className="border-2 border-dashed border-[var(--gray-300)] rounded-xl p-6 text-center hover:border-[var(--violet-400)] hover:bg-[var(--violet-50)] transition-colors cursor-pointer">
              <div className="w-12 h-12 mx-auto rounded-full bg-[var(--violet-100)] flex items-center justify-center mb-3">
                <svg className="w-6 h-6 text-[var(--violet-600)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <p className="font-medium text-[var(--foreground)]">Upload cover photo</p>
              <p className="text-sm text-[var(--gray-500)] mt-1">JPG, PNG or GIF up to 10MB</p>
            </div>
          </button>
        </div>

        <GuidanceModal
          isOpen={showCoverPhotoTip}
          onClose={() => setShowCoverPhotoTip(false)}
          title="Cover Photo Tips"
          description="Use a photo of your business in action—not a logo. Show your booth, food truck, DJ setup, or service in progress. Professional quality helps attract more bookings."
          primaryAction={{
            label: "Got it",
            onClick: () => {
              if (typeof window !== "undefined") {
                localStorage.setItem("vehndr_cover_photo_tip_seen", "true");
              }
              setShowCoverPhotoTip(false);
              setTimeout(() => coverPhotoFileInputRef.current?.click(), 100);
            }
          }}
        />

        {/* Gallery Images Card */}
        <div className="card bg-white p-5">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-h4">Gallery Photos</h3>
            {galleryItems.length > 0 && (
              <span className="chip chip-filled text-xs">
                {galleryItems.length} photo{galleryItems.length !== 1 ? 's' : ''}
              </span>
            )}
          </div>
          <p className="text-sm text-[var(--gray-500)] mb-2">
            Add photos to showcase your products, services, and workspace. Drag to reorder.
          </p>
          <p className="text-sm text-[var(--violet-600)] font-medium mb-4 px-3 py-2 rounded-lg bg-[var(--violet-50)] border border-[var(--violet-100)]">
            Showcase your work, products, and setup. Mix close-ups and wide shots for best impact.
          </p>

          {/* Existing & New Gallery Images */}
          {galleryItems.length > 0 && (
            <div className="grid grid-cols-3 gap-2 mb-4">
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleGalleryDragEnd}
              >
                <SortableContext items={sortableIds} strategy={rectSortingStrategy}>
                  {galleryItems.map((item, index) => (
                    <SortableGalleryImage
                      key={item.id}
                      id={item.id}
                      item={item}
                      index={index}
                      onEdit={() => openGalleryEditor(item)}
                      onRemove={() => removeGalleryImage(item.id, item.isExisting)}
                    />
                  ))}
                </SortableContext>
              </DndContext>
            </div>
          )}

          {/* Upload Button */}
          <label className="block">
            <div className="border-2 border-dashed border-[var(--gray-300)] rounded-xl p-4 text-center hover:border-[var(--violet-400)] hover:bg-[var(--violet-50)] transition-colors cursor-pointer">
              <div className="flex items-center justify-center gap-2">
                <svg className="w-5 h-5 text-[var(--violet-600)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                <span className="font-medium text-[var(--violet-600)]">Add photos</span>
              </div>
            </div>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={async (e) => {
                const files = Array.from(e.target.files);
                if (files.length > 0) {
                  const validFiles = [];
                  const errors = [];
                  files.forEach((file) => {
                    const typeCheck = validateFileType(file);
                    if (!typeCheck.valid) {
                      errors.push(typeCheck.message);
                      return;
                    }
                    const sizeCheck = validateFileSize(file, 10);
                    if (!sizeCheck.valid) {
                      errors.push(sizeCheck.message);
                      return;
                    }
                    validFiles.push(file);
                  });

                  if (errors.length > 0) {
                    setError(errors[0]);
                  }

                  if (validFiles.length === 0) {
                    return;
                  }

                  setError(null);
                  setProcessingImages(true);
                  try {
                    const totalOriginal = validFiles.reduce((sum, f) => sum + f.size, 0);
                    const resizedFiles = await resizeImages(validFiles);
                    const totalResized = resizedFiles.reduce((sum, f) => sum + f.size, 0);
                    if (totalResized < totalOriginal) {
                      console.log(`Gallery images resized: ${formatFileSize(totalOriginal)} → ${formatFileSize(totalResized)}`);
                    }
                    setGalleryItems(prev => ([
                      ...prev,
                      ...resizedFiles.map(createGalleryItem)
                    ]));
                  } catch (err) {
                    console.error('Failed to resize images:', err);
                    setGalleryItems(prev => ([
                      ...prev,
                      ...validFiles.map(createGalleryItem)
                    ]));
                  } finally {
                    setProcessingImages(false);
                  }
                }
              }}
              className="hidden"
            />
          </label>
        </div>

        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--gray-500)] px-1 pt-2">
          3. What you offer
        </p>

        {/* Categories + event types in one place */}
        <div className="card bg-white p-5 space-y-8">
          <div>
            <h3 className="text-h4 mb-1">What you offer &amp; who you book</h3>
            <p className="text-sm text-[var(--gray-500)]">
              Two quick picks — what kind of vendor you are, and which events you take.
            </p>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-[var(--gray-900)] mb-1">
              What do you offer?
            </h4>
            <p className="text-sm text-[var(--gray-500)] mb-4">
              Pick the categories that describe your business (required).
            </p>

            <div className="space-y-4">
              {VENDOR_CATEGORY_TREE.filter((category) => !category.parent).map((parent) => {
                const children = VENDOR_CATEGORY_TREE.filter((category) => (
                  category.parent === parent.slug || category.groups?.includes(parent.slug)
                ));
                const options = [parent, ...children];

                return (
                  <div key={parent.slug}>
                    <p className="text-xs font-semibold uppercase tracking-wide text-[var(--gray-500)] mb-2">
                      {parent.label}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {options.map((category) => (
                        <button
                          key={category.slug}
                          type="button"
                          onClick={() => toggleCategory(category.label)}
                          className={`chip ${
                            formData.categories.includes(category.label)
                              ? "chip-active"
                              : "chip-outlined"
                          }`}
                        >
                          {formData.categories.includes(category.label) && (
                            <svg className="w-3.5 h-3.5 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                          )}
                          {CATEGORY_DISPLAY[category.label]?.label || category.label}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
              {formData.categories.some((category) => !VENDOR_CATEGORIES.includes(category)) && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--gray-500)] mb-2">
                    Custom tags
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {formData.categories.filter((category) => !VENDOR_CATEGORIES.includes(category)).map((category) => (
                      <button
                        key={category}
                        type="button"
                        onClick={() => toggleCategory(category)}
                        className="chip chip-active"
                      >
                        <svg className="w-3.5 h-3.5 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                        {category}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {formData.categories.length === 0 && (
              <p className="text-sm text-[var(--error)] mt-3 flex items-center gap-1">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                Please select at least one category
              </p>
            )}
          </div>

          <div className="pt-6 border-t border-[var(--gray-100)]">
            <h4 className="text-sm font-semibold text-[var(--gray-900)] mb-1">
              What events do you book?
            </h4>
            <p className="text-sm text-[var(--gray-500)] mb-4">
              Leave blank if you are open to any event type.
            </p>

            <div className="flex flex-wrap gap-2">
              {EVENT_TYPES.map((eventType) => (
                <button
                  key={eventType.slug}
                  type="button"
                  onClick={() => toggleEventType(eventType.slug)}
                  className={`chip ${
                    formData.eventTypes.includes(eventType.slug)
                      ? "chip-active"
                      : "chip-outlined"
                  }`}
                >
                  {formData.eventTypes.includes(eventType.slug) && (
                    <svg className="w-3.5 h-3.5 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                  {eventType.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="card bg-white p-5">
          <h3 className="text-h4 mb-2">Event Booking Preferences</h3>
          <p className="text-sm text-[var(--gray-500)] mb-4">
            How can customers book you for their whole event? This appears on your storefront (not your product prices).
          </p>

          <div className="flex flex-col gap-3">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.bookingAcceptsFree}
                onChange={(e) => setFormData((prev) => ({ ...prev, bookingAcceptsFree: e.target.checked }))}
                className="mt-1 w-4 h-4 rounded border-[var(--gray-300)] text-[var(--violet-600)] focus:ring-[var(--violet-500)]"
              />
              <span>
                <span className="text-sm font-medium text-[var(--gray-900)]">Free events</span>
                <span className="block text-xs text-[var(--gray-500)]">Open to bookings at no charge (shows $0+ on your storefront)</span>
              </span>
            </label>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.bookingAcceptsTrade}
                onChange={(e) => setFormData((prev) => ({ ...prev, bookingAcceptsTrade: e.target.checked }))}
                className="mt-1 w-4 h-4 rounded border-[var(--gray-300)] text-[var(--violet-600)] focus:ring-[var(--violet-500)]"
              />
              <span>
                <span className="text-sm font-medium text-[var(--gray-900)]">Trade / barter</span>
                <span className="block text-xs text-[var(--gray-500)]">Willing to trade services or goods instead of cash</span>
              </span>
            </label>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.bookingAcceptsPaid}
                onChange={(e) => setFormData((prev) => ({
                  ...prev,
                  bookingAcceptsPaid: e.target.checked,
                  ...(e.target.checked ? {} : { bookingStartingFeeDollars: "" })
                }))}
                className="mt-1 w-4 h-4 rounded border-[var(--gray-300)] text-[var(--violet-600)] focus:ring-[var(--violet-500)]"
              />
              <span>
                <span className="text-sm font-medium text-[var(--gray-900)]">Paid bookings</span>
                <span className="block text-xs text-[var(--gray-500)]">Available for paid event bookings only</span>
              </span>
            </label>
          </div>

          {formData.bookingAcceptsPaid && (
            <div className="mt-4 pl-7">
              <label className="block text-sm font-medium text-[var(--gray-700)] mb-1">
                Starting fee (optional)
              </label>
              <div className="relative max-w-[200px]">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--gray-500)] text-sm">$</span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  placeholder="0"
                  value={formData.bookingStartingFeeDollars}
                  onChange={(e) => setFormData((prev) => ({ ...prev, bookingStartingFeeDollars: e.target.value }))}
                  className="w-full pl-7 pr-3 py-2.5 rounded-xl border border-[var(--gray-200)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--violet-500)]"
                />
              </div>
              <p className="text-xs text-[var(--gray-500)] mt-1">
                Leave blank if you prefer to quote per event. Shown as &quot;From $X&quot; when set.
              </p>
            </div>
          )}
        </div>

        <div className="card bg-white p-5">
          <h3 className="text-h4 mb-2">Your Cancellation Policy</h3>
          <p className="text-sm text-[var(--gray-500)] mb-4">
            Every booking offer you send includes a cancellation policy that both sides agree to. Pick your usual choice here and it will be filled in for you each time. You can still change it on any offer.
          </p>

          <p className="text-sm font-semibold text-[var(--gray-700)] mb-1.5">Usual cancellation policy</p>
          <PolicyPicker
            value={formData.defaultDepositType}
            onChange={(value) => setFormData((prev) => ({ ...prev, defaultDepositType: value }))}
          />
        </div>

        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--gray-500)] px-1 pt-2">
          4. About
        </p>

        <VendorStoryFields formData={formData} setFormData={setFormData} />

        {/* Processing indicator */}
        {(processingImages || savingOrder) && (
          <div className="card bg-[var(--violet-50)] border border-[var(--violet-200)] p-4">
            <div className="flex items-center gap-3">
              <svg className="animate-spin h-5 w-5 text-[var(--violet-600)]" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              <p className="text-sm text-[var(--violet-700)]">
                {savingOrder ? "Saving gallery order..." : "Optimizing images for upload..."}
              </p>
            </div>
          </div>
        )}

        {/* Sticky Save */}
        <div className="fixed bottom-16 left-0 right-0 z-30 px-4 pb-3 pointer-events-none safe-area-bottom">
          <div className="max-w-lg mx-auto pointer-events-auto">
            <button
              type="submit"
              disabled={saving || processingImages || formData.categories.length === 0}
              className="clay-login-submit w-full !h-12 !min-h-0 !rounded-[18px] flex items-center justify-center gap-2 text-sm font-bold disabled:opacity-50"
            >
              {saving && (
                <svg className="animate-spin h-5 w-5 relative z-[1]" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
              )}
              <span className="relative z-[1]">{saving ? "Saving..." : vendor ? "Save Changes" : "Create Store Profile"}</span>
            </button>
            {formData.categories.length === 0 && (
              <p className="text-center text-xs text-[var(--error)] mt-2 bg-white/90 rounded-lg py-1">
                Pick at least one category to save
              </p>
            )}
          </div>
        </div>
      </form>

      {confirmRemove && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div className="w-full max-w-sm rounded-[var(--radius-xl)] bg-white p-5 shadow-xl">
            <h4 className="text-lg font-semibold text-[var(--gray-900)]">Remove this photo?</h4>
            <p className="text-sm text-[var(--gray-600)] mt-1">
              This will permanently delete the photo from your gallery.
            </p>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmRemove(null)}
                className="flex-1 btn btn-outlined"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRemove}
                className="flex-1 btn btn-gradient"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
      <ImageEditorModal
        isOpen={heroEditor.isOpen}
        imageSrc={heroEditor.imageSrc}
        fileName={heroEditor.fileName}
        initialAspect={3 / 1}
        onClose={() => setHeroEditor({ isOpen: false, imageSrc: null, fileName: "cover-photo.jpg" })}
        onSave={async (editedFile) => {
          setProcessingImages(true);
          try {
            const originalSize = editedFile.size;
            const resizedFile = await resizeImage(editedFile, { maxWidth: 2400, maxHeight: 800 });
            const newSize = resizedFile.size;
            if (newSize < originalSize) {
              console.log(`Hero image resized: ${formatFileSize(originalSize)} → ${formatFileSize(newSize)}`);
            }
            setFormData(prev => ({ ...prev, heroImage: resizedFile }));
          } catch (err) {
            console.error("Failed to resize image:", err);
            setFormData(prev => ({ ...prev, heroImage: editedFile }));
          } finally {
            setProcessingImages(false);
          }
        }}
      />
      <ImageEditorModal
        isOpen={galleryEditor.isOpen}
        imageSrc={galleryEditor.imageSrc}
        fileName={galleryEditor.fileName}
        initialAspect={1}
        onClose={() => setGalleryEditor({
          isOpen: false,
          imageSrc: null,
          fileName: "gallery-photo.jpg",
          targetId: null,
          isExisting: false
        })}
        onSave={(editedFile) => {
          setGalleryItems((prev) =>
            prev.map((item) => {
              if (item.id !== galleryEditor.targetId) return item;
              return {
                ...item,
                url: URL.createObjectURL(editedFile),
                file: editedFile,
                isExisting: false
              };
            })
          );
        }}
      />
    </div>
  );
}

function FocalPointPicker({ imageSrc, focalX, focalY, onChange }) {
  const pickerRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const x = clampFocalPoint(focalX);
  const y = clampFocalPoint(focalY);

  const updateFocalPoint = (event) => {
    const bounds = pickerRef.current?.getBoundingClientRect();
    if (!bounds) return;

    onChange?.({
      x: clampFocalPoint(((event.clientX - bounds.left) / bounds.width) * 100),
      y: clampFocalPoint(((event.clientY - bounds.top) / bounds.height) * 100)
    });
  };

  const handlePointerDown = (event) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    setDragging(true);
    updateFocalPoint(event);
  };

  const handlePointerMove = (event) => {
    if (!dragging) return;
    updateFocalPoint(event);
  };

  const handlePointerEnd = () => {
    setDragging(false);
  };

  const handleKeyDown = (event) => {
    const step = event.shiftKey ? 10 : 2;
    const updates = {
      ArrowLeft: { x: clampFocalPoint(x - step), y },
      ArrowRight: { x: clampFocalPoint(x + step), y },
      ArrowUp: { x, y: clampFocalPoint(y - step) },
      ArrowDown: { x, y: clampFocalPoint(y + step) }
    };
    const nextPoint = updates[event.key];
    if (!nextPoint) return;

    event.preventDefault();
    onChange?.(nextPoint);
  };

  return (
    <div className="mb-4 rounded-xl border border-[var(--gray-200)] bg-[var(--gray-50)] p-3">
      <div className="flex items-center justify-between gap-3 mb-2">
        <span className="text-sm font-semibold text-[var(--foreground)]">Banner focal point</span>
        <span className="text-xs text-[var(--gray-500)]">{Math.round(x)}% / {Math.round(y)}%</span>
      </div>
      <div
        ref={pickerRef}
        role="slider"
        tabIndex={0}
        aria-label="Banner focal point"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(x)}
        aria-valuetext={`${Math.round(x)} percent from left, ${Math.round(y)} percent from top`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onKeyDown={handleKeyDown}
        className="relative aspect-[3/1] overflow-hidden rounded-lg bg-[var(--gray-200)] touch-none cursor-crosshair"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageSrc}
          alt=""
          draggable={false}
          className="w-full h-full object-cover select-none"
          style={{ objectPosition: getHeroObjectPosition(x, y) }}
        />
        <div className="absolute inset-0 bg-black/10 pointer-events-none" />
        <div
          className="absolute w-9 h-9 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-black/35 shadow-lg pointer-events-none"
          style={{ left: `${x}%`, top: `${y}%` }}
        >
          <div className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" />
        </div>
      </div>
      <p className="mt-2 text-xs text-[var(--gray-500)]">
        Tap or drag the marker to keep the main subject visible on the storefront banner.
      </p>
    </div>
  );
}

function SortableGalleryImage({ id, item, index, onEdit, onRemove }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="relative aspect-square rounded-lg overflow-hidden group bg-[var(--gray-100)] cursor-grab active:cursor-grabbing transition-all"
      {...attributes}
      {...listeners}
    >
      <SmartImage src={item.url} alt={`Gallery ${index + 1}`} className="w-full h-full object-cover pointer-events-none" />
      {!item.isExisting && (
        <span className="absolute top-1 left-1 badge bg-[var(--violet-600)] text-white text-[10px]">New</span>
      )}
      <div className="absolute bottom-1 left-1 w-5 h-5 rounded bg-black/30 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8h16M4 16h16" />
        </svg>
      </div>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onEdit?.();
        }}
        className="absolute bottom-1 right-1 w-6 h-6 rounded-full bg-black/50 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
      >
        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536M9 11l6-6m2.828 2.828l-6 6M7 17l-2 2 2-2z" />
        </svg>
      </button>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onRemove?.();
        }}
        className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/50 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
      >
        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}
