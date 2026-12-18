import Link from "next/link";
import { Suspense } from "react";
import { listVendors } from "../services/vendors";
import { api } from "../services/api";
import FavoriteButton from "../components/FavoriteButton";
import HeroMedia from "../components/HeroMedia";
import HomeToggle from "../components/HomeToggle";
import {
  LandingEventNavProvider,
  LandingVendorTypeChips,
} from "../components/LandingEventBrowse";
import CategoryFilterLink, {
  RestoreCategoryScrollAnchor,
} from "../components/CategoryFilterLink";
import ClayHomeChrome from "../components/ClayHomeChrome";
import UserTypePopup from "../components/UserTypePopup";
import VendorRatingBadge from "../components/VendorRatingBadge";
import { getVendorPlaceholderImage } from "../utils/placeholderImages";
import {
  DEFAULT_LANDING_EVENT_SLUG,
  EVENT_TYPE_DISPLAY,
  LANDING_EVENTS_CATEGORIES,
  categorySlug,
  getLandingEventBrowse,
  getLandingVendorTypes,
  getVendorCategoryLabel,
  isLandingAllEvent,
  normalizeEventType,
  normalizeVendorCategories,
  normalizeVendorCategory,
  resolveLandingEventSlug,
  vendorMatchesCategory,
  vendorMatchesEventType,
} from "../constants/categories";
import { getStorefrontPath } from "../utils/storefrontLinks";
import { vendorMatchesServiceArea } from "../constants/serviceAreas";

/** Shareable home browse URL (stays on disco/glass landing). */
function buildHomeVendorsHref({ eventSlug, categorySlugValue, search }) {
  const params = new URLSearchParams();
  params.set("mode", "vendors");
  params.set("event_type", eventSlug || DEFAULT_LANDING_EVENT_SLUG);
  if (categorySlugValue) params.set("category", categorySlugValue);
  if (search) params.set("search", search);
  return `/?${params.toString()}`;
}

// Fetch events function
async function listEvents(params = {}) {
  try {
    const queryParams = new URLSearchParams();
    if (params.search) queryParams.set("search", params.search);
    if (params.type) queryParams.set("event_type", normalizeEventType(params.type));
    if (params.date) queryParams.set("date", params.date);
    if (params.location) queryParams.set("location", params.location);
    if (params.size) queryParams.set("size", params.size);
    if (params.length) queryParams.set("length", params.length);
    if (params.venueType) queryParams.set("venue_type", params.venueType);
    
    const url = `/api/events${queryParams.toString() ? `?${queryParams.toString()}` : ""}`;
    const response = await api(url);
    return Array.isArray(response) ? response : response?.events || [];
  } catch (error) {
    console.error("Failed to fetch events:", error);
    return [];
  }
}

export default async function Home({ searchParams }) {
  const params = await searchParams;
  const mode = typeof params?.mode === "string" ? params.mode : "vendors";
  const search = typeof params?.search === "string" ? params.search : null;
  const location = typeof params?.location === "string" ? params.location : null;
  const category = typeof params?.category === "string" ? params.category : null;
  const minPrice = typeof params?.minPrice === "string" ? params.minPrice : null;
  const maxPrice = typeof params?.maxPrice === "string" ? params.maxPrice : null;
  const rawEventType = typeof params?.event_type === "string"
    ? params.event_type
    : typeof params?.type === "string"
      ? params.type
      : null;
  const eventDate = typeof params?.date === "string" ? params.date : null;
  const eventSize = typeof params?.size === "string" ? params.size : null;
  const eventLength = typeof params?.length === "string" ? params.length : null;
  const eventVenueType = typeof params?.venue_type === "string" ? params.venue_type : null;

  // Vendors mode defaults to All (video hero + broad browse)
  const landingEventSlug =
    mode === "vendors"
      ? resolveLandingEventSlug(rawEventType)
      : normalizeEventType(rawEventType) || null;
  const landingEvent = mode === "vendors" ? getLandingEventBrowse(landingEventSlug) : null;
  const landingVendorTypes = mode === "vendors" ? getLandingVendorTypes(landingEventSlug) : [];
  const isAllLanding = mode === "vendors" && isLandingAllEvent(landingEventSlug);
  const categoryFilters = category ? category.split(",").filter(Boolean) : [];

  // Fetch data based on mode
  let vendors = [];
  let events = [];
  let allCategories = [];
  /** @type {{ label: string, slug: string, vendors: any[] }[]} */
  let landingSections = [];

  if (mode === "events") {
    events = await listEvents({
      search,
      type: rawEventType,
      date: eventDate,
      location,
      size: eventSize,
      length: eventLength,
      venueType: eventVenueType,
    });
  } else {
    const allVendors = await listVendors({
      search,
      minPrice,
      maxPrice,
      location,
    });
    allCategories = Array.from(
      new Set(allVendors.flatMap((v) => normalizeVendorCategories(v.categories ?? [])))
    ).sort();

    const locationFiltered = allVendors.filter((v) => {
      if (location && !vendorMatchesServiceArea(v, location)) return false;
      return true;
    });

    // Keyword search: show broad matches (don't hide behind event-type browse rules)
    if (search) {
      let searchVendors = locationFiltered;
      if (categoryFilters.length) {
        searchVendors = searchVendors.filter((v) =>
          categoryFilters.some((filter) => vendorMatchesCategory(v.categories ?? [], filter))
        );
      }
      vendors = searchVendors;
      landingSections =
        searchVendors.length > 0
          ? [
              {
                label: `Results for “${search}”`,
                slug: "search-results",
                vendors: searchVendors,
              },
            ]
          : [];
    } else {
      // Browse mode: All = every vendor; specific event = locked event + vendor types
      const eventVendors = isAllLanding
        ? locationFiltered
        : locationFiltered.filter((v) =>
            vendorMatchesEventType(v, landingEventSlug, { requireExplicit: true })
          );

      const sectionTypes = (() => {
        if (!categoryFilters.length) return landingVendorTypes;
        const matched = landingVendorTypes.filter((type) =>
          categoryFilters.some((filter) => {
            const normalized = normalizeVendorCategory(filter);
            return type.slug === categorySlug(filter) || type.label === normalized;
          })
        );
        return matched.length > 0
          ? matched
          : categoryFilters.map((filter) => ({
              label: getVendorCategoryLabel(filter),
              slug: categorySlug(filter),
            }));
      })();

      landingSections = sectionTypes
        .map((type) => ({
          label: type.label,
          slug: type.slug,
          vendors: eventVendors.filter((v) =>
            vendorMatchesCategory(v.categories ?? [], type.label)
          ),
        }))
        .filter((section) => section.vendors.length > 0);

      const seen = new Set();
      vendors = [];
      landingSections.forEach((section) => {
        section.vendors.forEach((vendor) => {
          if (seen.has(vendor.id)) return;
          seen.add(vendor.id);
          vendors.push(vendor);
        });
      });
    }
  }

  const eventType = mode === "events" ? rawEventType : landingEventSlug;

  return (
    <div className="w-full clay-home-experiment">
      <ClayHomeChrome hero />
      <UserTypePopup />

      {/* Hero: both Vendors and Events fill the first screen */}
      <section className="relative flex flex-col clay-hero-underlap clay-hero-fold">
        {mode === "vendors" ? (
          <Suspense fallback={null}>
            <LandingEventNavProvider eventSlug={landingEventSlug}>
              <div className="relative z-10 w-full mx-auto max-w-3xl px-3 sm:px-6 pt-6 sm:pt-8 pb-6 sm:pb-8 flex-1 flex flex-col min-h-0">
                <HomeToggle
                  categories={allCategories}
                  initialMode={mode}
                  activeEventSlug={landingEventSlug}
                  vendorCount={vendors.length}
                  clayPreview
                />
              </div>
            </LandingEventNavProvider>
          </Suspense>
        ) : (
          <>
            <div className="absolute inset-0 z-0 bg-[var(--gray-900)] overflow-hidden pointer-events-none">
              <HeroMedia
                videoSrc="/landing/all-v3.mp4"
                imageSrc="/landing/all-v3.jpg"
                overlayOpacity={0.5}
              />
            </div>
            <div className="relative z-10 w-full mx-auto max-w-3xl px-3 sm:px-6 pt-4 sm:pt-6 pb-6 sm:pb-14 flex-1 flex flex-col min-h-0">
              <Suspense fallback={null}>
                <HomeToggle
                  categories={allCategories}
                  initialMode={mode}
                  activeEventSlug={landingEventSlug}
                  vendorCount={vendors.length}
                  clayPreview
                />
              </Suspense>
            </div>
          </>
        )}
      </section>

      {/* Vendors body — All keeps black disco; other events use white for now */}
      {mode === "vendors" && (
      <div
        className={`clay-disco-float${isAllLanding ? " clay-disco-float--all" : " clay-disco-float--light"}`}
        data-landing-event={landingEventSlug}
      >
        <div className="clay-disco-float-bg" aria-hidden="true" />
      {/* Vendor-type chips for the selected event */}
        <Suspense fallback={null}>
          <LandingVendorTypeChips
            activeEventSlug={landingEventSlug}
            activeCategory={category}
            clayPreview
          />
        </Suspense>

      {/*
        Active filters only for search / price — chip picks already show on the
        Browse strip, so a second “Active filters” bar felt bulky on phone.
      */}
      {(search || minPrice || maxPrice) && (
        <section className="bg-white/70 border-b border-white/60 backdrop-blur-md">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm text-[var(--gray-500)]">Active filters:</span>
              {search && (
                <FilterBadge
                  label={`"${search}"`}
                  href={`/?mode=vendors&event_type=${encodeURIComponent(landingEventSlug)}${category ? `&category=${encodeURIComponent(category)}` : ""}`}
                />
              )}
              {(minPrice || maxPrice) && (
                <FilterBadge
                  label={`$${minPrice || "0"} - $${maxPrice || "∞"}`}
                  href={`/?mode=vendors&event_type=${encodeURIComponent(landingEventSlug)}${category ? `&category=${encodeURIComponent(category)}` : ""}${search ? `&search=${encodeURIComponent(search)}` : ""}`}
                />
              )}
              <Link
                href={`/?mode=vendors&event_type=${encodeURIComponent(landingEventSlug)}${category ? `&category=${encodeURIComponent(category)}` : ""}`}
                className="text-sm font-medium text-[var(--violet-600)] hover:text-[var(--violet-700)] ml-2"
              >
                Clear all
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Main Content - Vendors */}
        <div className="pt-2 sm:pt-4 pb-6">
          {/* Search / event-only summary — chip filters use the section title below instead */}
          {(search || (!isAllLanding && !category)) && (
            <div className="mx-auto max-w-6xl px-4 sm:px-6 mb-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-lg font-semibold text-[var(--gray-900)] truncate">
                    {search
                      ? `Results for "${search}"`
                      : `${landingEvent?.label || "Event"} vendors`}
                  </h2>
                  <p className="text-xs sm:text-sm text-[var(--gray-500)]">
                    {vendors.length} vendor{vendors.length !== 1 ? "s" : ""} {search ? "found" : "available"}
                  </p>
                </div>
              </div>
            </div>
          )}

          <RestoreCategoryScrollAnchor watchKey={category || search || "all"} />

          {/* Vendors grouped only by locked vendor types for this event.
              Keep the same list key when only category changes so the page
              doesn’t jump/remount — filter expands in place. */}
          <div key={search || landingEventSlug || "browse"} className="space-y-5 sm:space-y-8">
            {landingSections.length > 0 ? (
              landingSections.map((section) => {
                // Keyword search is already a flat results list — expand in place, no category hop.
                if (search) {
                  return (
                    <CategorySection
                      key={section.slug}
                      category={section.label}
                      categoryKey={section.slug}
                      vendors={section.vendors}
                      expanded
                    />
                  );
                }

                const isExpanded = Boolean(
                  categoryFilters.length > 0 &&
                    categoryFilters.some(
                      (filter) =>
                        categorySlug(filter) === section.slug ||
                        normalizeVendorCategory(filter) === section.label
                    )
                );

                return (
                  <CategorySection
                    key={section.slug}
                    category={section.label}
                    categoryKey={section.slug}
                    vendors={section.vendors}
                    expanded={isExpanded}
                    filterHref={buildHomeVendorsHref({
                      eventSlug: landingEventSlug,
                      categorySlugValue: section.slug,
                    })}
                    clearHref={buildHomeVendorsHref({
                      eventSlug: landingEventSlug,
                    })}
                  />
                );
              })
            ) : (
              <div className="mx-auto max-w-6xl px-4 sm:px-6">
                <EmptyState
                  type="vendors"
                  title={
                    search
                      ? `No results for “${search}”`
                      : `No ${landingEvent?.label || "event"} vendors yet`
                  }
                  message={
                    search
                      ? "Try another keyword, a shorter word, or clear filters. Search checks vendor names, categories, and products."
                      : "Only vendors who marked this event type and one of the vendor types above show up here. Try another event type or chip."
                  }
                  clearHref={
                    search
                      ? `/?mode=vendors&event_type=${encodeURIComponent(landingEventSlug)}`
                      : `/?mode=vendors&event_type=${encodeURIComponent(landingEventSlug)}`
                  }
                />
              </div>
            )}
          </div>
        </div>
      </div>
      )}

      {/* Events body — uses the same disco ball background as the Vendors page */}
      {mode === "events" && (
        <div className="clay-disco-float clay-disco-float--all">
          <div className="clay-disco-float-bg" aria-hidden="true" />

          {/* Event Quick Actions */}
          <section className="relative z-10 border-b border-white/10">
            <div className="mx-auto max-w-6xl px-4 sm:px-6 py-4">
              <div className="flex items-start justify-center gap-3 sm:gap-8">
                <QuickActionCard href="/events/new" icon="🗓️" label="Create Event" />
                <QuickActionCard href="/coordinator-dashboard" icon="📋" label="My Events" />
              </div>
            </div>
          </section>

          {/* Active Filters Display - Events */}
          {(search || eventType || eventDate || eventSize || eventLength || eventVenueType) && (
            <section className="relative z-10 bg-white/10 border-b border-white/15 backdrop-blur-md">
              <div className="mx-auto max-w-6xl px-4 sm:px-6 py-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm text-white/75">Active filters:</span>
                  {search && (
                    <FilterBadge label={`"${search}"`} href="/?mode=events" />
                  )}
                  {eventType && (
                    <FilterBadge label={LANDING_EVENTS_CATEGORIES.find((c) => c.slug === normalizeEventType(eventType))?.label || EVENT_TYPE_DISPLAY[normalizeEventType(eventType)] || eventType} href="/?mode=events" />
                  )}
                  {eventDate && (
                    <FilterBadge label={eventDate} href="/?mode=events" />
                  )}
                  {eventSize && (
                    <FilterBadge label={`Size: ${eventSize}`} href="/?mode=events" />
                  )}
                  {eventLength && (
                    <FilterBadge label={`${eventLength} day${eventLength === "1" ? "" : "s"}`} href="/?mode=events" />
                  )}
                  {eventVenueType && (
                    <FilterBadge label={`Venue: ${eventVenueType === "both" ? "Indoor & Outdoor" : eventVenueType}`} href="/?mode=events" />
                  )}
                  <Link
                    href="/?mode=events"
                    className="text-sm font-medium text-white/85 hover:text-white ml-2"
                  >
                    Clear all
                  </Link>
                </div>
              </div>
            </section>
          )}

          {/* Main Content - Events */}
          <div className="relative z-10 py-6">
            <div className="mx-auto max-w-6xl px-4 sm:px-6 mb-6">
              {/* Results Count */}
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-white">
                    {search
                      ? `Events matching "${search}"`
                      : eventType
                        ? (LANDING_EVENTS_CATEGORIES.find((c) => c.slug === normalizeEventType(eventType))?.label ||
                            EVENT_TYPE_DISPLAY[normalizeEventType(eventType)] ||
                            eventType)
                        : "Upcoming Events"}
                  </h2>
                  <p className="text-sm text-white/70">
                    {events.length} event{events.length !== 1 ? 's' : ''} {search ? 'found' : 'near you'}
                  </p>
                </div>
                <Link
                  href="/events"
                  className="text-sm font-medium text-white/90 hover:text-white"
                >
                  View all →
                </Link>
              </div>
            </div>

            {/* Events Grid */}
            <div className="mx-auto max-w-6xl px-4 sm:px-6">
              {events.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {events.map((event, index) => (
                    <EventCard key={event.id} event={event} index={index} />
                  ))}
                </div>
              ) : (
                <EmptyState type="events" />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function QuickActionCard({ href, icon, label }) {
  return (
    <Link
      href={href}
      className="group flex flex-col items-center gap-1.5 shrink-0 focus-visible:outline-offset-2"
      style={{ minWidth: 80 }}
    >
      <span
        className="relative flex items-center justify-center transition-all duration-200 clay-chip-glass rounded-full"
        style={{ width: 56, height: 56, fontSize: "1.5rem" }}
      >
        <span aria-hidden="true" className="leading-none relative z-[1]">
          {icon}
        </span>
      </span>
      <span
        className="font-semibold text-center leading-tight clay-browse-chip-label"
        style={{ fontSize: 12, maxWidth: 100 }}
      >
        {label}
      </span>
    </Link>
  );
}

function FilterBadge({ label, href }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[var(--violet-100)] text-[var(--violet-700)] text-sm font-medium hover:bg-[var(--violet-200)] transition-colors"
    >
      {label}
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="18" y1="6" x2="6" y2="18"/>
        <line x1="6" y1="6" x2="18" y2="18"/>
      </svg>
    </Link>
  );
}

function CategorySection({
  category,
  categoryKey,
  vendors,
  expanded = false,
  filterHref,
  clearHref,
}) {
  // Collapsed: swipeable preview. Expanded (filtered): full grid on home.
  const previewVendors = expanded ? vendors : vendors.slice(0, 12);
  const countLabel = `${vendors.length} vendor${vendors.length !== 1 ? "s" : ""}`;
  const canFilter = Boolean(filterHref);
  const sectionId = categoryKey ? `landing-cat-${categoryKey}` : undefined;

  return (
    <section id={sectionId} className="mx-auto max-w-6xl">
      <div className="flex items-center justify-between gap-3 mb-2 px-4 sm:px-6">
        {expanded || !canFilter ? (
          <h3 className="text-sm sm:text-base font-semibold text-[var(--gray-900)]">
            {category}
          </h3>
        ) : (
          <CategoryFilterLink
            href={filterHref}
            sectionId={sectionId}
            className="text-sm sm:text-base font-semibold text-[var(--gray-900)] hover:text-[var(--violet-600)] transition-colors"
          >
            {category}
          </CategoryFilterLink>
        )}
        {expanded ? (
          <div className="flex items-center gap-3 flex-shrink-0">
            <span className="text-xs sm:text-sm text-[var(--gray-500)]">{countLabel}</span>
            {clearHref ? (
              <CategoryFilterLink
                href={clearHref}
                sectionId={sectionId}
                className="text-xs sm:text-sm font-medium text-[var(--violet-600)] hover:text-[var(--violet-700)]"
              >
                Show all types
              </CategoryFilterLink>
            ) : null}
          </div>
        ) : canFilter ? (
          <CategoryFilterLink
            href={filterHref}
            sectionId={sectionId}
            className="flex items-center gap-1 text-xs sm:text-sm font-medium text-[var(--violet-600)] hover:text-[var(--violet-700)]"
          >
            {countLabel}
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="9 18 15 12 9 6"/>
            </svg>
          </CategoryFilterLink>
        ) : (
          <span className="text-xs sm:text-sm text-[var(--gray-500)]">{countLabel}</span>
        )}
      </div>
      <div
        className={
          expanded
            ? "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-4 px-4 sm:px-6"
            : "clay-scroll-row scrollbar-hide gap-2.5 sm:gap-4 px-4 sm:px-6"
        }
        role="list"
        aria-label={`${category} vendors`}
      >
        {previewVendors.map((vendor, index) => (
          <div
            key={vendor.id}
            role="listitem"
            className={
              expanded
                ? "min-w-0"
                : "w-[42vw] max-w-[180px] sm:w-[160px] md:w-[180px] flex-shrink-0 snap-start"
            }
          >
            <VendorCard vendor={vendor} index={index} />
          </div>
        ))}
      </div>
    </section>
  );
}

function VendorCard({ vendor, index }) {
  const hasImage = vendor.heroImage && vendor.heroImage.length > 0;
  const placeholderImage = getVendorPlaceholderImage(vendor.categories, vendor.id);
  
  return (
    <Link
      href={getStorefrontPath(vendor)}
      className="group block min-w-0"
      style={{ animationDelay: `${index * 50}ms` }}
    >
      <div className="clay-disco-polaroid h-full">
        <div className="clay-disco-polaroid-photo relative aspect-square overflow-hidden bg-[var(--gray-100)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={hasImage ? vendor.heroImage : placeholderImage}
            alt={vendor.name}
            className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />

          <FavoriteButton vendorId={vendor.id} className="absolute top-2 left-2 z-10 scale-90 sm:scale-100 sm:top-3 sm:left-3" />

          <VendorRatingBadge vendor={vendor} />

          <div className="absolute bottom-2 right-2 sm:bottom-3 sm:right-3 z-10 w-9 h-9 sm:w-12 sm:h-12 md:w-14 md:h-14 rounded-full border-2 border-white shadow-md overflow-hidden bg-[var(--violet-100)]">
            {vendor.profileImage ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={vendor.profileImage}
                alt={`${vendor.name} profile`}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <svg className="w-5 h-5 sm:w-6 sm:h-6 md:w-7 md:h-7 text-[var(--violet-400)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </div>
            )}
          </div>
        </div>

        <div className="clay-disco-polaroid-caption">
          <h4 className="font-semibold text-[13px] sm:text-sm text-[var(--gray-900)] line-clamp-1 group-hover:text-[var(--violet-600)] transition-colors">
            {vendor.name}
          </h4>
          <p className="text-[11px] sm:text-xs text-[var(--gray-500)] line-clamp-1 mt-0.5">
            {vendor.description}
          </p>
          <div className="flex items-center gap-1 mt-0.5 text-[11px] sm:text-xs text-[var(--gray-400)]">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
              <circle cx="12" cy="10" r="3"/>
            </svg>
            <span className="truncate">{vendor.location}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}

function EventCard({ event, index }) {
  const eventDate = event.start_time ? new Date(event.start_time) : null;
  
  return (
    <Link
      href={`/events/${event.id}`}
      className="group"
      style={{ animationDelay: `${index * 50}ms` }}
    >
      <div className="clay-card overflow-hidden">
        {/* Event Image */}
        <div className="relative aspect-[16/9] rounded-t-[26px] overflow-hidden">
          {event.image_url ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={event.image_url}
              alt={event.name}
              className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[var(--violet-500)] to-[var(--magenta-500)] flex items-center justify-center">
              <span className="text-5xl">🎉</span>
            </div>
          )}
          
          {/* Date Badge */}
          {eventDate && (
            <div className="absolute top-3 left-3 bg-white rounded-[var(--radius-lg)] p-2 shadow-lg text-center min-w-[50px]">
              <div className="text-xs font-bold text-[var(--coral-500)] uppercase">
                {eventDate.toLocaleDateString('en-US', { month: 'short' })}
              </div>
              <div className="text-lg font-bold text-[var(--gray-900)]">
                {eventDate.getDate()}
              </div>
            </div>
          )}

          {/* Status Badge */}
          {event.status && (
            <div className="absolute top-3 right-3">
              <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                event.status === 'upcoming' 
                  ? 'bg-[var(--mint-500)] text-white'
                  : event.status === 'active'
                  ? 'bg-[var(--violet-500)] text-white'
                  : 'bg-[var(--gray-400)] text-white'
              }`}>
                {event.status === 'upcoming' ? 'Upcoming' : event.status === 'active' ? 'Live' : 'Past'}
              </span>
            </div>
          )}
        </div>

        {/* Event Info */}
        <div className="p-4">
          <h3 className="font-semibold text-[var(--gray-900)] line-clamp-1 group-hover:text-[var(--violet-600)] transition-colors mb-1">
            {event.name}
          </h3>
          
          {eventDate && (
            <p className="text-sm text-[var(--gray-500)] mb-2">
              {eventDate.toLocaleDateString('en-US', { 
                weekday: 'short',
                month: 'short', 
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit'
              })}
            </p>
          )}

          {event.location && (
            <div className="flex items-center gap-1.5 text-xs text-[var(--gray-400)]">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                <circle cx="12" cy="10" r="3"/>
              </svg>
              <span className="line-clamp-1">{event.location}</span>
            </div>
          )}

          {/* Attendees */}
          {event.attendee_count > 0 && (
            <div className="flex items-center gap-2 mt-3 pt-3 border-t border-[var(--gray-100)]">
              <div className="flex -space-x-2">
                {[...Array(Math.min(3, event.attendee_count))].map((_, i) => (
                  <div key={i} className="w-6 h-6 rounded-full bg-gradient-to-br from-[var(--violet-400)] to-[var(--magenta-400)] border-2 border-white" />
                ))}
              </div>
              <span className="text-xs text-[var(--gray-500)]">
                {event.attendee_count}+ going
              </span>
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}

function EmptyState({
  type = "vendors",
  title,
  message,
  clearHref,
}) {
  const isEvents = type === "events";

  return (
    <div className="text-center py-16">
      <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-[var(--gray-100)] flex items-center justify-center">
        {isEvents ? (
          <span className="text-4xl">🗓️</span>
        ) : (
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--gray-400)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8"/>
            <path d="m21 21-4.35-4.35"/>
          </svg>
        )}
      </div>
      <h3 className={`text-lg font-semibold mb-2 ${isEvents ? "text-white" : "text-[var(--gray-900)]"}`}>
        {title || (isEvents ? "No events found" : "No vendors found")}
      </h3>
      <p className={`mb-6 max-w-sm mx-auto ${isEvents ? "text-white/75" : "text-[var(--gray-500)]"}`}>
        {message ||
          (isEvents
            ? "Try adjusting your filters or check back later for new events."
            : "Try adjusting your filters or browse all vendors to discover something new.")}
      </p>
      <Link
        href={clearHref || (isEvents ? "/?mode=events" : "/")}
        className="btn btn-gradient inline-flex"
      >
        Clear Filters
      </Link>
    </div>
  );
}
