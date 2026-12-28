import Link from "next/link";
import { listVendors } from "../../services/vendors";
import { getEvent } from "../../services/events";
import SearchFilters from "../../components/SearchFilters";
import FavoriteButton from "../../components/FavoriteButton";
import VendorRatingBadge from "../../components/VendorRatingBadge";
import ClayHomeChrome from "../../components/ClayHomeChrome";
import { getVendorPlaceholderImage } from "../../utils/placeholderImages";
import {
  EVENT_TYPES,
  EVENT_TYPE_DISPLAY,
  HOMEPAGE_VENDOR_GROUPS,
  getVendorCategoryLabel,
  normalizeEventType,
  normalizeVendorCategories
} from "../../constants/categories";
import { getStorefrontPath } from "../../utils/storefrontLinks";
import EventStickyBanner from "../../components/EventStickyBanner";
import MarketplaceComingSoonBadge from "../../components/MarketplaceComingSoonBadge";
import { isVendorMarketplaceBookable } from "../../utils/vendorMarketplace";

export default async function VendorsSelectPage({ searchParams }) {
  const params = await searchParams;
  const searchQuery = typeof params?.search === "string" ? params.search : "";
  const location = typeof params?.location === "string" ? params.location : null;
  const category = typeof params?.category === "string" ? params.category : null;
  const eventType = typeof params?.event_type === "string" ? normalizeEventType(params.event_type) : null;
  const minPrice = typeof params?.minPrice === "string" ? params.minPrice : null;
  const maxPrice = typeof params?.maxPrice === "string" ? params.maxPrice : null;
  const eventId = typeof params?.event_id === "string" ? params.event_id : null;
  const proposalFlow = params?.flow === "proposal";
  let linkedEvent = null;
  if (eventId) {
    try {
      linkedEvent = await getEvent(eventId);
    } catch {
      linkedEvent = null;
    }
  }

  const buildVendorHref = (fields = {}) => {
    const q = new URLSearchParams();
    const merged = {
      event_type: eventType,
      category,
      minPrice,
      maxPrice,
      search: searchQuery,
      ...fields,
    };
    Object.entries(merged).forEach(([k, v]) => {
      if (v != null && v !== "") q.set(k, v);
    });
    if (eventId) q.set("event_id", eventId);
    if (proposalFlow) q.set("flow", "proposal");
    const s = q.toString();
    return s ? `/vendors?${s}` : "/vendors";
  };

  // Fetch filtered vendors for display
  const vendors = await listVendors({ search: searchQuery, category, eventType, minPrice, maxPrice, location });

  // Fetch all vendors to get all categories for the filter
  const allVendors = await listVendors();
  const allCategories = Array.from(
    new Set(allVendors.flatMap((v) => normalizeVendorCategories(v.categories ?? [])))
  ).sort();

  // Group vendors by category
  const vendorsByCategory = vendors.reduce((acc, vendor) => {
    const categories = normalizeVendorCategories(vendor.categories ?? []);
    categories.forEach((cat) => {
      if (!acc[cat]) {
        acc[cat] = [];
      }
      acc[cat].push(vendor);
    });
    return acc;
  }, {});

  const sortedCategories = Object.keys(vendorsByCategory).sort();

  return (
    <div
      className="w-full clay-home-experiment bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)] min-h-screen"
      data-proposal-flow={proposalFlow ? "1" : undefined}
    >
      <ClayHomeChrome />
      {/* Header with Search */}
      <div className="border-b border-white/40">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6">
          <div className="mb-4">
            {proposalFlow && eventId ? (
              <>
                <Link
                  href="/buyer-dashboard/proposals/start"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--gray-500)] hover:text-[var(--gray-800)] mb-2"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="15 18 9 12 15 6" />
                  </svg>
                  Change event
                </Link>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--gray-400)]">Step 2 of 2</p>
                <h1 className="font-display text-2xl sm:text-3xl tracking-tight text-[var(--gray-900)]">
                  Choose a vendor
                </h1>
                <p className="text-[var(--gray-500)] text-sm mt-1">
                  Search or browse categories. Open a storefront to send your proposal.
                </p>
                {linkedEvent?.name && (
                  <div className="clay-card bg-white mt-4 p-3.5 flex items-center gap-3">
                    <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-2xl bg-[var(--gray-100)] text-lg" aria-hidden>
                      🗓️
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--gray-400)]">Event</p>
                      <p className="text-sm font-semibold text-[var(--gray-900)] truncate">{linkedEvent.name}</p>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <>
                <h1 className="font-display text-2xl sm:text-3xl tracking-tight text-[var(--gray-900)]">
                  Find Vendors
                </h1>
                <p className="text-[var(--gray-500)] text-sm mt-1">
                  Choose your event type first, then the vendors you need.
                </p>
              </>
            )}
          </div>

          {!proposalFlow && (
            <div className="clay-card mb-4 p-4">
              <div className="flex items-center justify-between gap-3 mb-3">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--gray-900)]">1. What type of event are you planning?</h2>
                  <p className="text-xs text-[var(--gray-500)]">This helps surface vendors open to that kind of booking.</p>
                </div>
                {eventType && (
                  <Link href={category ? `/vendors?category=${encodeURIComponent(category)}` : "/vendors"} className="text-xs font-medium text-[var(--gray-800)] underline underline-offset-2">
                    Clear
                  </Link>
                )}
              </div>
              <div className="clay-scroll-row clay-scroll-row--chips gap-2 -mx-1 px-1">
                {EVENT_TYPES.map((type) => (
                  <Link
                    key={type.slug}
                    href={`/vendors?event_type=${encodeURIComponent(type.slug)}${category ? `&category=${encodeURIComponent(category)}` : ""}`}
                    className={`clay-btn px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap ${
                      eventType === type.slug ? "clay-btn-active" : ""
                    }`}
                  >
                    {type.label}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {proposalFlow && (
            <details className="clay-card mb-4 p-4 group">
              <summary className="text-sm font-semibold text-[var(--gray-800)] cursor-pointer list-none flex items-center justify-between gap-2">
                <span>Optional: filter by event type</span>
                <span className="text-[var(--gray-400)] text-xs group-open:rotate-180 transition-transform">▼</span>
              </summary>
              <div className="mt-3 pt-3 border-t border-[var(--gray-100)]">
                <div className="clay-scroll-row clay-scroll-row--chips gap-2 -mx-1 px-1">
                  {EVENT_TYPES.map((type) => (
                    <Link
                      key={type.slug}
                      href={buildVendorHref({ event_type: type.slug })}
                      className={`clay-btn px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap ${
                        eventType === type.slug ? "clay-btn-active" : ""
                      }`}
                    >
                      {type.label}
                    </Link>
                  ))}
                </div>
              </div>
            </details>
          )}
          
          {/* Search and Filters */}
          <SearchFilters categories={allCategories} basePath="/vendors" eventType={eventType} clay />
        </div>
      </div>

      {/* Quick Actions - Category Icons */}
      <section className="border-b border-white/40">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-5">
          <div className="clay-scroll-row clay-scroll-row--chips gap-3 sm:gap-4 -mx-1 px-1">
            {HOMEPAGE_VENDOR_GROUPS.map((group) => {
              return (
                <QuickActionCard
                  key={group.slug}
                  href={buildVendorHref({ category: group.slug })}
                  icon={group.icon}
                  label={group.label}
                  color={group.color}
                  isActive={category === group.slug}
                />
              );
            })}
          </div>
        </div>
      </section>

      {/* Active Filters */}
      {(category || minPrice || maxPrice) && (
        <div className="border-b border-white/40">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm text-[var(--gray-500)]">Filters:</span>
              {category && (
                <FilterBadge label={getVendorCategoryLabel(category)} href={buildVendorHref({ category: "" })} />
              )}
              {eventType && (
                <FilterBadge label={EVENT_TYPE_DISPLAY[eventType] || eventType} href={buildVendorHref({ event_type: "" })} />
              )}
              {(minPrice || maxPrice) && (
                <FilterBadge 
                  label={`$${minPrice || '0'} - $${maxPrice || '∞'}`} 
                  href={buildVendorHref({ minPrice: "", maxPrice: "" })}
                />
              )}
              <Link 
                href={buildVendorHref({ category: "", event_type: "", minPrice: "", maxPrice: "", search: "" })} 
                className="text-sm font-medium text-[var(--gray-800)] hover:underline underline-offset-2 ml-2"
              >
                Clear all
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6">
        {/* Vendors by Category */}
        <div className="space-y-10">
          {sortedCategories.length > 0 ? (
            proposalFlow && !category && !searchQuery ? (
              <section>
                <p className="text-sm text-[var(--gray-500)] mb-4">
                  {vendors.length} vendor{vendors.length !== 1 ? "s" : ""} — pick a category above to narrow down, or open any card to propose.
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                  {vendors.map((vendor, index) => (
                    <VendorCard key={vendor.id} vendor={vendor} index={index} eventId={eventId} />
                  ))}
                </div>
              </section>
            ) : (
              sortedCategories.map((cat) => (
                <CategorySection
                  key={cat}
                  category={cat}
                  vendors={vendorsByCategory[cat]}
                  isFiltered={category !== null}
                  eventId={eventId}
                  buildVendorHref={buildVendorHref}
                />
              ))
            )
          ) : (
            <EmptyState proposalFlow={proposalFlow} buildVendorHref={buildVendorHref} />
          )}
        </div>
      </div>

      {/* Event sticky banner */}
      {eventId && !proposalFlow && <EventStickyBanner eventId={eventId} />}
    </div>
  );
}

function FilterBadge({ label, href }) {
  return (
    <Link
      href={href}
      className="clay-btn clay-btn-active inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm font-medium"
    >
      {label}
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="18" y1="6" x2="6" y2="18"/>
        <line x1="6" y1="6" x2="18" y2="18"/>
      </svg>
    </Link>
  );
}

function QuickActionCard({ href, icon, label, color, badge, isActive }) {
  return (
    <Link
      href={href}
      className="group flex flex-col items-center gap-1.5 min-w-[76px] sm:min-w-[84px] snap-start"
    >
      <span
        className={`clay-chip relative w-[68px] h-[68px] sm:w-[76px] sm:h-[76px] rounded-[22px] flex items-center justify-center text-[1.65rem] transition-all duration-200 ${
          isActive ? "scale-[1.04] ring-2 ring-[var(--violet-400)] ring-offset-2" : ""
        }`}
        style={{
          background: `linear-gradient(165deg, #ffffff 0%, ${color || "var(--violet-50)"} 100%)`,
        }}
      >
        <span aria-hidden="true" className="leading-none relative z-[1]">
          {icon}
        </span>
        {badge && (
          <span className="absolute -top-2 -right-2 px-2 py-0.5 bg-[var(--coral-500)] text-white text-[9px] font-bold rounded-full shadow-sm z-10">
            {badge}
          </span>
        )}
      </span>
      <span
        className={`text-[11px] sm:text-xs font-medium text-center leading-snug max-w-[84px] ${
          isActive ? "text-[var(--gray-900)]" : "text-[var(--gray-600)] group-hover:text-[var(--gray-900)]"
        }`}
      >
        {label}
      </span>
    </Link>
  );
}

function CategorySection({ category, vendors, isFiltered, eventId, buildVendorHref }) {
  return (
    <section className="animate-slide-up">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-[var(--gray-900)]">
          {category}
        </h2>
        {!isFiltered && (
          <Link
            href={buildVendorHref ? buildVendorHref({ category }) : `/vendors?category=${encodeURIComponent(category)}${eventId ? `&event_id=${eventId}` : ""}`}
            className="flex items-center gap-1 text-sm font-medium text-[var(--gray-800)] hover:underline underline-offset-2"
          >
            View all
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6"/>
            </svg>
          </Link>
        )}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
        {vendors.map((vendor, index) => (
          <VendorCard key={vendor.id} vendor={vendor} index={index} eventId={eventId} />
        ))}
      </div>
    </section>
  );
}

function VendorCard({ vendor, index, eventId }) {
  const hasImage = vendor.heroImage && vendor.heroImage.length > 0;
  const placeholderImage = getVendorPlaceholderImage(vendor.categories, vendor.id);
  const bookable = isVendorMarketplaceBookable(vendor);
  const storefrontHref = eventId
    ? `${getStorefrontPath(vendor)}?event_id=${eventId}`
    : getStorefrontPath(vendor);

  return (
    <Link
      href={storefrontHref}
      className="group"
      style={{ animationDelay: `${index * 50}ms` }}
    >
      <div className="clay-card p-2.5 pb-3 h-full">
        {/* Image */}
        <div className="relative aspect-[4/3] rounded-[22px] overflow-hidden mb-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={hasImage ? vendor.heroImage : placeholderImage}
            alt={vendor.name}
            className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
          
          {/* Favorite button */}
          <FavoriteButton vendorId={vendor.id} className="absolute top-3 left-3 z-10" />

          {!bookable && (
            <div className="absolute top-3 right-3 z-10">
              <MarketplaceComingSoonBadge className="bg-white/95 shadow-sm" />
            </div>
          )}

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

        {/* Info */}
        <div className="px-1">
          <h3 className="font-semibold text-sm text-[var(--gray-900)] line-clamp-1 group-hover:text-[var(--violet-600)] transition-colors">
            {vendor.name}
          </h3>
          <p className="text-xs text-[var(--gray-500)] line-clamp-2 mt-0.5 min-h-[32px]">
            {vendor.description}
          </p>
          <div className="flex items-center gap-1 mt-1.5 text-xs text-[var(--gray-400)]">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
              <circle cx="12" cy="10" r="3"/>
            </svg>
            {vendor.location}
          </div>
        </div>
      </div>
    </Link>
  );
}

function EmptyState({ proposalFlow, buildVendorHref }) {
  return (
    <div className="text-center py-16">
      <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-[var(--gray-100)] flex items-center justify-center">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--gray-400)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="8"/>
          <path d="m21 21-4.35-4.35"/>
        </svg>
      </div>
      <h3 className="text-lg font-semibold text-[var(--gray-900)] mb-2">No vendors found</h3>
      <p className="text-[var(--gray-500)] mb-6 max-w-sm mx-auto">
        Try adjusting your filters or search to find what you&apos;re looking for.
      </p>
      <Link
        href={buildVendorHref ? buildVendorHref({ category: "", event_type: "", minPrice: "", maxPrice: "", search: "" }) : "/vendors"}
        className="clay-search-submit inline-flex h-11 items-center rounded-full px-5 text-sm font-semibold text-[var(--gray-900)]"
      >
        Clear filters
      </Link>
    </div>
  );
}
