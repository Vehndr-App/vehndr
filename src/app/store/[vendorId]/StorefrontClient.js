"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import { getVendorProfile, getVendorProducts } from "../../../services/vendors";
import ProductCard from "../../../components/ProductCard";
import ProposalModal from "../../../components/ProposalModal";
import StorefrontHeroGallery from "../../../components/storefront/StorefrontHeroGallery";
import StorefrontPhotoTour from "../../../components/storefront/StorefrontPhotoTour";
import StorefrontGalleryCarousel from "../../../components/storefront/StorefrontGalleryCarousel";
import { getStorefrontUrl, getStorefrontPath } from "../../../utils/storefrontLinks";
import {
  getVendorBookingPriceLabel,
  VENDOR_BOOKING_FOOTER_SUBTITLE,
} from "../../../utils/vendorBookingDisplay";
import { useAuth } from "../../../contexts/AuthContext";
import { getEvent } from "../../../services/events";
import MarketplaceComingSoonBadge from "../../../components/MarketplaceComingSoonBadge";
import {
  isVendorMarketplaceBookable,
  MARKETPLACE_COMING_SOON_BLURB,
} from "../../../utils/vendorMarketplace";
import { loadBookingDraft } from "../../../utils/bookingDraft";
import { useCart } from "../../../contexts/CartContext";
import { getListingType, isPackageListing, isShopListing } from "../../../utils/listingType";
import SmartImage from "../../../components/SmartImage";
import FormattedText from "../../../components/FormattedText";

function clampFocalPoint(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return 50;
  return Math.min(Math.max(numeric, 0), 100);
}

function getHeroObjectPosition(vendor) {
  return `${clampFocalPoint(vendor?.heroFocalX)}% ${clampFocalPoint(vendor?.heroFocalY)}%`;
}

export default function StorefrontPage() {
  const { vendorId } = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const preselectedEventId = searchParams.get("event_id");
  const [vendor, setVendor] = useState(null);
  const [storeUnavailable, setStoreUnavailable] = useState(false);
  const [products, setProducts] = useState([]);
  const [sort, setSort] = useState("recommended");
  const [galleryView, setGalleryView] = useState("closed");
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [carouselReturnToTour, setCarouselReturnToTour] = useState(false);
  const [shareStatus, setShareStatus] = useState(null);
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [bookingDraft, setBookingDraft] = useState(null);
  const [preselectedEvent, setPreselectedEvent] = useState(null);
  const [door, setDoor] = useState("book"); // "book" | "shop"
  const [prefillBudget, setPrefillBudget] = useState(""); // dollars, from package price
  const [descExpanded, setDescExpanded] = useState(false);
  const { user } = useAuth();
  const { totalItems } = useCart();

  useEffect(() => {
    (async () => {
      try {
        const v = await getVendorProfile(vendorId);
        if (!v?.id) {
          setStoreUnavailable(true);
          return;
        }
        const p = await getVendorProducts(vendorId);
        setVendor(v);
        setProducts(p);
      } catch {
        setStoreUnavailable(true);
      }
    })();
  }, [vendorId]);

  useEffect(() => {
    if (!preselectedEventId) return;
    getEvent(preselectedEventId).then(setPreselectedEvent).catch(() => {});
  }, [preselectedEventId]);

  useEffect(() => {
    if (searchParams.get("resume_booking") !== "1") return;
    if (!user || !vendor) return;
    const draft = loadBookingDraft();
    if (!draft || String(draft.vendorId) !== String(vendor.id)) return;
    setBookingDraft(draft);
    setInquiryOpen(true);
    router.replace(`/store/${vendorId}`, { scroll: false });
  }, [user, vendor, searchParams, vendorId, router]);

  const hasHeroImage = vendor?.heroImage && vendor.heroImage.length > 0;
  const galleryImages = vendor?.galleryImages || [];
  const allImages = hasHeroImage ? [vendor.heroImage, ...galleryImages] : galleryImages;
  const shopItems = useMemo(() => products.filter((p) => isShopListing(p)), [products]);
  const packages = useMemo(() => products.filter((p) => isPackageListing(p)), [products]);
  const productCount = shopItems.filter((p) => getListingType(p) === "product").length;
  const serviceCount = shopItems.filter((p) => getListingType(p) === "service").length;
  const packageCount = packages.length;

  const sortedShopItems = useMemo(() => {
    const list = [...shopItems];
    switch (sort) {
      case "price_asc":
        return list.sort((a, b) => a.price - b.price);
      case "price_desc":
        return list.sort((a, b) => b.price - a.price);
      case "name_asc":
        return list.sort((a, b) => a.name.localeCompare(b.name));
      default:
        return list;
    }
  }, [shopItems, sort]);
  const storefrontUrl = useMemo(() => getStorefrontUrl(vendor), [vendor]);
  const storefrontPath = useMemo(() => getStorefrontPath(vendor), [vendor]);
  const heroObjectPosition = useMemo(() => getHeroObjectPosition(vendor), [vendor]);

  const footerPriceLabel = useMemo(() => getVendorBookingPriceLabel(vendor), [vendor]);
  const marketplaceBookable = vendor ? isVendorMarketplaceBookable(vendor) : true;
  const isBookDoor = door === "book";

  function budgetDollarsFromPackage(pkg) {
    if (!pkg || typeof pkg.price !== "number" || pkg.price <= 0) return "";
    return String(Math.round(pkg.price / 100));
  }

  function handleBookClick(pkg) {
    if (!marketplaceBookable) return;
    const budget = budgetDollarsFromPackage(pkg);
    setPrefillBudget(budget);
    if (preselectedEventId && user) {
      const params = new URLSearchParams({
        vendor_id: String(vendor.id),
        event_id: String(preselectedEventId),
      });
      if (budget) params.set("budget", budget);
      router.push(`/buyer-dashboard/proposals/new?${params.toString()}`);
      return;
    }
    setInquiryOpen(true);
  }

  const handleShare = async (event) => {
    event?.stopPropagation();
    if (!storefrontUrl) return;

    try {
      if (navigator.share) {
        await navigator.share({
          title: vendor?.name || "Vehndr Storefront",
          url: storefrontUrl,
        });
        setShareStatus("shared");
        return;
      }

      await navigator.clipboard.writeText(storefrontUrl);
      setShareStatus("copied");
    } catch (error) {
      console.error("Failed to share storefront link:", error);
      setShareStatus("error");
    } finally {
      setTimeout(() => setShareStatus(null), 2500);
    }
  };

  const openCarousel = (index = 0, { fromTour = false } = {}) => {
    setGalleryIndex(index);
    setCarouselReturnToTour(fromTour);
    setGalleryView("carousel");
  };

  const openPhotoTour = () => {
    setGalleryView("tour");
  };

  const closeGallery = () => {
    setGalleryView("closed");
    setCarouselReturnToTour(false);
  };

  const closeCarousel = () => {
    if (carouselReturnToTour) {
      setGalleryView("tour");
      setCarouselReturnToTour(false);
    } else {
      closeGallery();
    }
  };

  if (storeUnavailable) {
    return (
      <div className="clay-home-experiment w-full min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)]">
        <div className="mx-auto w-full max-w-lg px-4 py-16 text-center">
          <h1 className="text-xl font-bold text-[var(--gray-900)]">This store isn’t available</h1>
          <p className="mt-2 text-sm text-[var(--gray-600)]">The page you opened is closed right now.</p>
          <Link href="/vendors" className="mt-6 inline-flex rounded-full bg-[var(--gray-900)] px-4 py-2.5 text-sm font-semibold text-white">
            Browse vendors
          </Link>
        </div>
      </div>
    );
  }

  if (!vendor) {
    return (
      <div className="clay-home-experiment w-full min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)]">
        <div className="mx-auto w-full max-w-6xl px-4 py-8 pb-24">
          <div className="animate-pulse space-y-4">
            <div className="h-[45vh] max-h-[480px] bg-white/60 rounded-[28px]" />
            <div className="h-8 bg-white/60 rounded-full w-1/3" />
            <div className="h-4 bg-white/60 rounded-full w-2/3" />
          </div>
        </div>
      </div>
    );
  }

  const subtitleParts = [vendor.location].filter(Boolean);

  return (
    <div className="clay-home-experiment w-full min-h-screen pb-36 bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)]">
      <StorefrontHeroGallery
        images={allImages}
        heroObjectPosition={heroObjectPosition}
        vendorId={vendor.id}
        onShare={handleShare}
        onImageClick={openCarousel}
        onShowAll={openPhotoTour}
      />

      {/* Vendor info sheet — frosted glass over the hero */}
      <div className="relative z-10 -mt-12 sm:-mt-14 rounded-t-[28px] clay-storefront-sheet">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-6 pb-2">
          <div className="flex items-center gap-3">
            {vendor.logo && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={vendor.logo}
                alt={`${vendor.name} logo`}
                className="h-12 w-12 sm:h-14 sm:w-14 rounded-2xl object-contain shrink-0 clay-storefront-logo"
              />
            )}
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-[26px] font-display font-bold text-[var(--gray-900)] tracking-tight leading-tight truncate">
                {vendor.name}
              </h1>
              {subtitleParts.length > 0 && (
                <p className="text-sm text-[var(--gray-500)] mt-0.5">{subtitleParts.join(" · ")}</p>
              )}
            </div>
          </div>
          {!marketplaceBookable && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <MarketplaceComingSoonBadge />
              <span className="text-xs text-[var(--gray-500)]">{MARKETPLACE_COMING_SOON_BLURB}</span>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3 mt-3 text-sm">
            {Number(vendor.rating) > 0 ? (
              <span className="flex items-center gap-1 font-semibold text-[var(--gray-900)]">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="var(--amber-500)" stroke="none">
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                </svg>
                {vendor.rating}
              </span>
            ) : (
              <span className="font-semibold text-[var(--gray-900)]">New</span>
            )}
            {productCount + serviceCount + packageCount > 0 && (
              <span className="text-[var(--gray-500)]">
                {[
                  productCount > 0 && `${productCount} product${productCount !== 1 ? "s" : ""}`,
                  serviceCount > 0 && `${serviceCount} service${serviceCount !== 1 ? "s" : ""}`,
                  packageCount > 0 && `${packageCount} package${packageCount !== 1 ? "s" : ""}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {shareStatus && (
          <div className="mt-4 flex items-center gap-2 rounded-full clay-gallery-glass text-xs px-3 py-1.5 w-fit">
            {shareStatus === "copied" && "Storefront link copied!"}
            {shareStatus === "shared" && "Thanks for sharing!"}
            {shareStatus === "error" && "Unable to share. Try again."}
          </div>
        )}

        {vendor.description && (
          <div className="mt-4 mb-6">
            <p
              className={`text-[var(--gray-600)] text-sm whitespace-pre-wrap leading-relaxed ${
                descExpanded ? "" : "line-clamp-3"
              }`}
            >
              {vendor.description}
            </p>
            {vendor.description.trim().length > 160 && (
              <button
                type="button"
                onClick={() => setDescExpanded((open) => !open)}
                className="mt-1.5 text-sm font-semibold text-[var(--gray-800)] underline decoration-[var(--gray-300)] underline-offset-2"
                aria-expanded={descExpanded}
              >
                {descExpanded ? "Show less" : "Read more"}
              </button>
            )}
          </div>
        )}

        <StorefrontMetaChips vendor={vendor} />

        {/* Door toggle: Book for events vs Shop in person */}
        <div className="mb-3">
          <div className="flex gap-1.5 p-1.5 clay-card !rounded-full w-full sm:w-fit border border-white/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]">
            <button
              type="button"
              onClick={() => setDoor("book")}
              className={`clay-btn flex-1 sm:flex-none px-4 py-2.5 rounded-full text-sm font-semibold transition-all ${
                isBookDoor ? "clay-btn-active" : ""
              }`}
            >
              <span className="relative z-[1]">Book for your event</span>
            </button>
            <button
              type="button"
              onClick={() => setDoor("shop")}
              className={`clay-btn flex-1 sm:flex-none px-4 py-2.5 rounded-full text-sm font-semibold transition-all ${
                !isBookDoor ? "clay-btn-active" : ""
              }`}
            >
              <span className="relative z-[1]">Shop in person</span>
            </button>
          </div>
          <p className="text-xs text-[var(--gray-500)] mt-2.5 leading-relaxed">
            {isBookDoor
              ? "Hire this vendor for your wedding, party, or event."
              : "For on-site / in-person shopping. Browse items and check out here."}
          </p>
        </div>

        {isBookDoor ? (
          <div className="mb-2">
            <div className="flex items-center justify-between gap-3 mb-3">
              <h2 className="text-sm font-semibold text-[var(--gray-900)]">Packages</h2>
              {marketplaceBookable && (
                <button
                  type="button"
                  onClick={handleBookClick}
                  className="text-sm font-semibold text-[var(--gray-800)] underline decoration-[var(--gray-300)] underline-offset-2 hover:text-[var(--gray-950)]"
                >
                  Message
                </button>
              )}
            </div>

            {packages.length > 0 ? (
              <div className="space-y-3">
                {packages.map((pkg) => (
                  <PackageCard
                    key={pkg.id}
                    pkg={pkg}
                    href={`${storefrontPath}/products/${pkg.id}`}
                    onRequest={marketplaceBookable ? () => handleBookClick(pkg) : undefined}
                  />
                ))}
              </div>
            ) : (
              <div className="clay-card px-4 py-8 text-center border-dashed">
                <p className="text-sm font-medium text-[var(--gray-800)] mb-1">No packages listed yet</p>
                <p className="text-xs text-[var(--gray-500)] mb-4">
                  You can still send a custom booking request.
                </p>
                {marketplaceBookable && (
                  <button
                    type="button"
                    onClick={handleBookClick}
                    className="clay-login-submit px-5 py-2.5 text-sm font-bold"
                  >
                    <span className="relative z-[1]">Message</span>
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="mb-6 scroll-horizontal scrollbar-hide -mx-4 px-4 gap-2">
              <SortChip label="Recommended" active={sort === "recommended"} onClick={() => setSort("recommended")} />
              <SortChip label="Price: Low to High" active={sort === "price_asc"} onClick={() => setSort("price_asc")} />
              <SortChip label="Price: High to Low" active={sort === "price_desc"} onClick={() => setSort("price_desc")} />
              <SortChip label="A–Z" active={sort === "name_asc"} onClick={() => setSort("name_asc")} />
            </div>

            {sortedShopItems.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
                {sortedShopItems.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            ) : (
              <div className="clay-card px-4 py-10 text-center !rounded-[28px]">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full clay-storefront-logo flex items-center justify-center relative z-[1]">
                  <svg
                    width="32"
                    height="32"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="var(--gray-400)"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="9" cy="21" r="1" />
                    <circle cx="20" cy="21" r="1" />
                    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-[var(--gray-900)] mb-1 relative z-[1]">No shop items yet</h3>
                <p className="text-[var(--gray-500)] text-sm relative z-[1]">
                  This vendor hasn&apos;t added in-person shop items yet.
                </p>
              </div>
            )}
          </>
        )}

        <StorefrontStorySections vendor={vendor} />

        <div className="mt-8 mb-4 grid grid-cols-3 gap-3">
          {[
            { icon: "⚡", label: "Easy Booking", sub: "Book in a few taps" },
            { icon: "🔒", label: "Secure Pay", sub: "Protected by Stripe" },
            { icon: "⭐", label: "From the Field", sub: "Built by event pros" },
          ].map(({ icon, label, sub }) => (
            <div
              key={label}
              className="clay-card flex flex-col items-center text-center p-3 !rounded-[22px]"
            >
              <span className="text-xl mb-1 relative z-[1]">{icon}</span>
              <p className="text-[11px] font-bold text-[var(--gray-800)] relative z-[1]">{label}</p>
              <p className="text-[10px] text-[var(--gray-400)] leading-tight mt-0.5 relative z-[1]">{sub}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Sticky footer — frosted bar (still opaque enough for iOS overscroll) */}
      <div
        className="fixed inset-x-0 bottom-0 z-30 clay-storefront-footer"
        style={{
          paddingBottom: "max(env(safe-area-inset-bottom, 0px), 10px)",
          transform: "translateZ(0)",
        }}
      >
        {isBookDoor && preselectedEvent && (
          <div className="clay-storefront-footer-event px-4 sm:px-6 py-2.5">
            <div className="mx-auto max-w-6xl w-full flex items-center gap-2.5">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0 opacity-70">
                <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
              </svg>
              <p className="text-[12px] text-white/60 flex-shrink-0">Event:</p>
              <p className="text-[12px] font-semibold text-white truncate">{preselectedEvent.name}</p>
            </div>
          </div>
        )}

        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          {isBookDoor ? (
            <>
              <div className="flex-1 min-w-0">
                <p className="text-base font-bold text-[var(--gray-900)]">
                  {footerPriceLabel}
                </p>
                <p className="text-xs text-[var(--gray-500)] mt-0.5 leading-snug">
                  {marketplaceBookable
                    ? (preselectedEvent ? "Ready to send your request" : VENDOR_BOOKING_FOOTER_SUBTITLE)
                    : "This vendor is not bookable yet in your area"}
                </p>
              </div>
              <button
                type="button"
                onClick={handleBookClick}
                disabled={!marketplaceBookable}
                className={`tap-scale flex-shrink-0 !h-11 !min-h-0 px-5 sm:px-7 text-sm font-bold whitespace-nowrap min-w-[120px] sm:min-w-[140px] inline-flex items-center justify-center ${
                  marketplaceBookable
                    ? "clay-login-submit !rounded-[14px]"
                    : "text-[var(--gray-600)] bg-[var(--gray-100)] rounded-[14px] cursor-not-allowed"
                }`}
              >
                <span className="relative z-[1]">
                  {marketplaceBookable ? "Message" : "Coming soon"}
                </span>
              </button>
            </>
          ) : (
            <>
              <div className="flex-1 min-w-0">
                <p className="text-base font-bold text-[var(--gray-900)]">
                  {totalItems > 0 ? `${totalItems} in cart` : "Shop items"}
                </p>
                <p className="text-xs text-[var(--gray-500)] mt-0.5 leading-snug">
                  In-person style shopping — checkout when you&apos;re ready
                </p>
              </div>
              <Link
                href="/cart"
                className="clay-login-submit tap-scale flex-shrink-0 !h-11 !min-h-0 !rounded-[14px] px-5 sm:px-7 text-sm font-bold whitespace-nowrap min-w-[120px] sm:min-w-[140px] inline-flex items-center justify-center"
              >
                <span className="relative z-[1]">
                  {totalItems > 0 ? "View cart" : "Go to cart"}
                </span>
              </Link>
            </>
          )}
        </div>
      </div>

      <ProposalModal
        vendor={vendor}
        isOpen={inquiryOpen}
        onClose={() => {
          setInquiryOpen(false);
          setBookingDraft(null);
          setPrefillBudget("");
        }}
        resumeDraft={bookingDraft}
        initialBudget={prefillBudget}
      />

      {galleryView === "tour" && allImages.length > 0 && (
        <StorefrontPhotoTour
          images={allImages}
          vendorId={vendor.id}
          vendorName={vendor.name}
          onShare={handleShare}
          onClose={closeGallery}
          onImageClick={(index) => openCarousel(index, { fromTour: true })}
        />
      )}

      {galleryView === "carousel" && allImages.length > 0 && (
        <StorefrontGalleryCarousel
          images={allImages}
          initialIndex={galleryIndex}
          heroObjectPosition={heroObjectPosition}
          onClose={closeCarousel}
        />
      )}
    </div>
  );
}

function StorefrontMetaChips({ vendor }) {
  const years = vendor.yearsInBusiness ?? vendor.years_in_business;
  const languages = vendor.languagesSpoken || vendor.languages_spoken || [];
  const hasYears = years != null && years !== "";
  if (!hasYears && languages.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2 mb-6">
      {hasYears && (
        <span className="clay-chip inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-[var(--gray-700)]">
          <span className="relative z-[1]">
            {Number(years) === 1 ? "1 year in business" : `${years} years in business`}
          </span>
        </span>
      )}
      {languages.map((language) => (
        <span
          key={language}
          className="clay-chip inline-flex items-center px-3 py-1.5 rounded-full text-xs font-medium text-[var(--gray-700)]"
        >
          <span className="relative z-[1]">{language}</span>
        </span>
      ))}
    </div>
  );
}

function StorefrontStorySections({ vendor }) {
  const trustedBy = (vendor.trustedBy || vendor.trusted_by || []).filter(Boolean);
  const pastEvents = (vendor.pastEvents || vendor.past_events || []).filter((event) => event?.name);
  const faqs = (vendor.faqs || []).filter((faq) => faq?.question && faq?.answer);
  const teamMembers = (vendor.teamMembers || vendor.team_members || []).filter((m) => m?.name);

  const hasAny =
    trustedBy.length > 0 ||
    pastEvents.length > 0 ||
    faqs.length > 0 ||
    teamMembers.length > 0;
  if (!hasAny) return null;

  return (
    <div className="space-y-6 mt-10 mb-8 pt-8 border-t border-white/60">
      {trustedBy.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold text-[var(--gray-900)] mb-2">Trusted by</h2>
          <div className="flex flex-wrap gap-2">
            {trustedBy.map((name) => (
              <span
                key={name}
                className="clay-chip px-3 py-1.5 rounded-full text-xs font-medium text-[var(--gray-800)]"
              >
                <span className="relative z-[1]">{name}</span>
              </span>
            ))}
          </div>
        </section>
      )}

      {pastEvents.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold text-[var(--gray-900)] mb-3">Events worked</h2>
          <ul className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-3 -mx-4 px-4 sm:mx-0 sm:px-0 [scrollbar-width:thin]">
            {pastEvents.map((event, index) => {
              const meta = [event.year, event.location].filter(Boolean).join(" · ");
              return (
                <li
                  key={`${event.name}-${index}`}
                  className="clay-card flex-none w-64 sm:w-72 snap-start flex items-start gap-3 !rounded-[22px] px-4 py-3"
                >
                  <span className="mt-0.5 text-[var(--violet-500)]" aria-hidden>
                    ✦
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--gray-900)] leading-snug">
                      {event.name}
                    </p>
                    {meta && (
                      <p className="text-xs text-[var(--gray-500)] mt-0.5">{meta}</p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {teamMembers.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold text-[var(--gray-900)] mb-3">Team</h2>
          <div className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-3 -mx-4 px-4 sm:mx-0 sm:px-0 [scrollbar-width:thin]">
            {teamMembers.map((member) => {
              const photoSrc = member.photoUrl || member.photo_url;
              return (
                <div
                  key={member.id || member.name}
                  className="flex-none w-28 sm:w-36 snap-start text-center"
                >
                  <div className="relative aspect-square w-full rounded-full overflow-hidden clay-storefront-logo">
                    {photoSrc ? (
                      <SmartImage
                        src={photoSrc}
                        alt=""
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center text-3xl font-semibold text-[var(--gray-400)]">
                        {(member.name || "?").charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <p className="mt-2 text-sm font-semibold text-[var(--gray-900)] leading-snug">
                    {member.name}
                  </p>
                  {member.title && (
                    <p className="text-xs text-[var(--gray-500)] leading-snug line-clamp-2">
                      {member.title}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {faqs.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold text-[var(--gray-900)] mb-3">FAQs</h2>
          <div className="space-y-2">
            {faqs.map((faq, index) => (
              <details
                key={`${faq.question}-${index}`}
                className="group clay-card !rounded-[22px] px-4 py-3"
              >
                <summary className="cursor-pointer list-none flex items-center justify-between gap-3 text-sm font-medium text-[var(--gray-900)]">
                  <span>{faq.question}</span>
                  <span className="text-[var(--gray-400)] group-open:rotate-180 transition-transform">▾</span>
                </summary>
                <div className="mt-2 text-sm text-[var(--gray-600)] leading-relaxed">
                  <FormattedText text={faq.answer} />
                </div>
              </details>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function PackageCard({ pkg, href, onRequest }) {
  const price = typeof pkg.price === "number" ? (pkg.price / 100).toFixed(2) : null;
  const hasImage = pkg.images && pkg.images.length > 0;

  return (
    <div className="clay-card flex items-stretch gap-3 p-3 !rounded-[24px]">
      <Link
        href={href}
        className="relative z-[1] w-28 sm:w-32 min-h-[7.5rem] flex-shrink-0 self-stretch rounded-[18px] overflow-hidden bg-[var(--gray-100)]"
      >
        {hasImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={pkg.images[0]} alt="" className="absolute inset-0 w-full h-full object-cover" />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-2xl">
            ✨
          </div>
        )}
      </Link>
      <div className="relative z-[1] flex-1 min-w-0 flex flex-col justify-between py-0.5">
        <div>
          <Link href={href} className="block">
            <p className="text-sm font-semibold text-[var(--gray-900)] leading-snug line-clamp-2">
              {pkg.name}
            </p>
          </Link>
          {pkg.description && (
            <p className="text-xs text-[var(--gray-500)] mt-1 line-clamp-2">{pkg.description}</p>
          )}
        </div>
        <div className="flex items-center justify-between gap-2 mt-2">
          {price != null && (
            <p className="text-sm font-bold text-[var(--gray-900)]">${price}</p>
          )}
          {onRequest ? (
            <button
              type="button"
              onClick={onRequest}
              className="clay-login-submit !h-9 !min-h-0 px-4 text-xs font-semibold"
            >
              <span className="relative z-[1]">Message</span>
            </button>
          ) : (
            <Link
              href={href}
              className="clay-login-submit !h-9 !min-h-0 px-4 text-xs font-semibold inline-flex items-center justify-center"
            >
              <span className="relative z-[1]">View</span>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

function SortChip({ label, active, onClick }) {
  return (
    <button
      className={`clay-btn flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium ${active ? "clay-btn-active" : ""}`}
      onClick={onClick}
      type="button"
    >
      <span className="relative z-[1]">{label}</span>
    </button>
  );
}
