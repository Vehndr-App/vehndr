import Link from "next/link";
import { listEvents } from "../../services/events";
import MyEventsSection from "../../components/events/MyEventsSection";
import EventsCalendar from "../../components/events/EventsCalendar";
import { EVENT_TYPES, EVENT_TYPE_DISPLAY, normalizeEventType } from "../../constants/categories";

// Force dynamic rendering to always get fresh data
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function EventsPage({ searchParams }) {
  const params = await searchParams;
  const category = typeof params?.category === "string" ? params.category : null;
  const startDate = typeof params?.startDate === "string" ? params.startDate : null;
  const endDate = typeof params?.endDate === "string" ? params.endDate : null;
  const eventType = typeof params?.event_type === "string"
    ? normalizeEventType(params.event_type)
    : typeof params?.vibe === "string"
      ? normalizeEventType(params.vibe)
      : null;

  const events = await listEvents({ category, eventType, startDate, endDate });

  // Filter events based on params
  let filteredEvents = events;
  
  if (category) {
    filteredEvents = filteredEvents.filter(e => 
      e.category?.toLowerCase() === category.toLowerCase()
    );
  }
  
  if (startDate) {
    const start = new Date(startDate);
    filteredEvents = filteredEvents.filter(e => 
      new Date(e.startDate) >= start
    );
  }
  
  if (endDate) {
    const end = new Date(endDate);
    filteredEvents = filteredEvents.filter(e => 
      new Date(e.startDate) <= end
    );
  }

  // Group events by month for better organization
  const eventsByMonth = filteredEvents.reduce((acc, event) => {
    const month = new Date(event.startDate).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    if (!acc[month]) acc[month] = [];
    acc[month].push(event);
    return acc;
  }, {});

  // Event type quick filters
  const eventVibes = [{ slug: "all", label: "All Events" }, ...EVENT_TYPES];

  return (
    <div className="clay-home-experiment w-full min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)]">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-6 sm:pt-10 space-y-8">
        {/* Header */}
        <header className="vehndr-glass-panel relative !rounded-[28px] p-6 sm:p-8">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/80 border border-black/5 text-[var(--gray-700)] text-xs font-semibold mb-4">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--mint-500)] animate-pulse" />
            {events.length} event{events.length === 1 ? "" : "s"} available
          </div>
          <h1 className="font-display text-3xl sm:text-4xl md:text-5xl tracking-tight text-[var(--gray-900)] mb-2">
            Discover Events
          </h1>
          <p className="text-[var(--gray-600)] text-sm sm:text-base max-w-2xl">
            Find your festival, market, or gathering and discover all the amazing vendors that will be there.
          </p>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <PlanningCard href="/events/new" title="Create Event" description="Create and publish a new event." />
            <PlanningCard href="/vendor-opportunities" title="Vendor Opportunities" description="Find events accepting vendor applications." />
            <PlanningCard href="/events/plan" title="Plan With Recommendations" description="Save a planning request for future recommendations." />
          </div>
        </header>

        <MyEventsSection />

        <EventsCalendar events={events} />

        {/* Vibe Quick Filters */}
        <div className="scroll-horizontal scrollbar-hide gap-2 -mx-4 px-4">
          {eventVibes.map((vibeItem) => (
            <Link
              key={vibeItem.slug}
              href={vibeItem.slug === 'all' ? '/events' : `/events?event_type=${vibeItem.slug}`}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap transition-all ${
                (!eventType && vibeItem.slug === 'all') || eventType === vibeItem.slug
                  ? 'bg-[var(--gray-900)] text-white shadow-md'
                  : 'bg-white/75 text-[var(--gray-700)] border border-white hover:bg-white shadow-xs'
              }`}
            >
              {vibeItem.label}
            </Link>
          ))}
        </div>
      </div>

      {/* Active Filters */}
      {(category || startDate || endDate || eventType) && (
        <div>
          <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-4">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm text-[var(--gray-500)]">Filters:</span>
              {category && (
                <FilterBadge label={category} href="/events" />
              )}
              {eventType && (
                <FilterBadge label={EVENT_TYPE_DISPLAY[eventType] || eventType} href="/events" />
              )}
              {startDate && (
                <FilterBadge label={`From ${startDate}`} href="/events" />
              )}
              <Link 
                href="/events" 
                className="text-sm font-semibold text-[var(--gray-900)] underline-offset-2 hover:underline ml-2"
              >
                Clear all
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Events Grid */}
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 pb-16">
        {Object.keys(eventsByMonth).length > 0 ? (
          <div className="space-y-12">
            {Object.entries(eventsByMonth).map(([month, monthEvents]) => (
              <div key={month}>
                {/* Month Header */}
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 rounded-full bg-white/80 border border-white shadow-xs flex items-center justify-center">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--gray-900)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                      <line x1="16" y1="2" x2="16" y2="6"/>
                      <line x1="8" y1="2" x2="8" y2="6"/>
                      <line x1="3" y1="10" x2="21" y2="10"/>
                    </svg>
                  </div>
                  <div>
                    <h2 className="text-xl font-semibold text-[var(--gray-900)]">{month}</h2>
                    <p className="text-sm text-[var(--gray-500)]">{monthEvents.length} event{monthEvents.length !== 1 ? 's' : ''}</p>
                  </div>
                </div>

                {/* Events Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {monthEvents.map((event, index) => (
                    <EventCard key={event.id} event={event} index={index} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState />
        )}
      </div>
    </div>
  );
}

function FilterBadge({ label, href }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/80 border border-white text-[var(--gray-800)] text-sm font-medium hover:bg-white transition-colors"
    >
      {label}
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="18" y1="6" x2="6" y2="18"/>
        <line x1="6" y1="6" x2="18" y2="18"/>
      </svg>
    </Link>
  );
}

function PlanningCard({ href, title, description }) {
  return (
    <Link
      href={href}
      className="rounded-[20px] border border-white bg-white/70 p-4 shadow-xs hover:bg-white hover:-translate-y-0.5 transition-all"
    >
      <p className="font-semibold text-[var(--gray-900)]">{title}</p>
      <p className="mt-1 text-sm text-[var(--gray-500)]">{description}</p>
    </Link>
  );
}

function EventCard({ event, index }) {
  const hasImage = event.image && event.image.length > 0;
  
  // Generate a gradient based on event category
  const getCategoryGradient = (category) => {
    const gradients = {
      'Market': 'from-[#ffe3f2] to-[#fff1d6]',
      'Expo': 'from-[#e0f2fe] to-[#ede7ff]',
      'Wellness': 'from-[#dcfce7] to-[#e0f2fe]',
      'Food': 'from-[#fff1d6] to-[#ffe3f2]',
      'Festival': 'from-[#ede7ff] to-[#ffe3f2]',
      'Party': 'from-[#ffe3f2] to-[#ede7ff]',
      'Music': 'from-[#ede7ff] to-[#e0f2fe]',
      'Educational': 'from-[#e0f2fe] to-[#dcfce7]',
    };
    return gradients[category] || 'from-[#e0f2fe] to-[#ffe3f2]';
  };

  const getCategoryEmoji = (category) => {
    const emojis = {
      'Market': '🛍️',
      'Expo': '🎪',
      'Wellness': '💆',
      'Food': '🍕',
      'Festival': '🎉',
      'Party': '🥳',
      'Music': '🎵',
      'Educational': '📚',
    };
    return emojis[category] || '✨';
  };

  return (
    <Link
      href={`/events/${event.id}`}
      className="group cursor-pointer"
      style={{ animationDelay: `${index * 50}ms` }}
    >
      {/* Event Card */}
      <div className="relative rounded-[var(--radius-2xl)] overflow-hidden shadow-[var(--shadow-card)] hover:shadow-[var(--shadow-card-hover)] transition-all duration-300 hover:-translate-y-1 bg-white">
        {/* Image Container */}
        <div className="relative h-[200px] overflow-hidden">
          {hasImage ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={event.image}
              alt={event.name}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
          ) : (
            <div className={`w-full h-full bg-gradient-to-br ${getCategoryGradient(event.category)} flex items-center justify-center`}>
              <span className="text-6xl opacity-50">{getCategoryEmoji(event.category)}</span>
            </div>
          )}

          {/* Overlay Gradient */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

          {/* Top Badges */}
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/95 backdrop-blur-sm rounded-full text-xs font-semibold text-[var(--gray-900)] shadow-md">
              <span>{getCategoryEmoji(event.category)}</span>
              {event.category}
            </span>
            <span className="bg-white/95 backdrop-blur-sm text-[var(--gray-900)] px-2.5 py-1 rounded-full text-xs font-semibold shadow-md">
              {event.vendorIds?.length || 0} Vendors
            </span>
          </div>

          {/* Bottom Info on Image */}
          <div className="absolute bottom-4 left-4 right-4">
            <h3 className="font-semibold text-lg text-white mb-1 line-clamp-2 group-hover:text-[var(--amber-300)] transition-colors">
              {event.name}
            </h3>
            <div className="flex items-center gap-3 text-xs text-white/90">
              <span className="flex items-center gap-1">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                  <line x1="16" y1="2" x2="16" y2="6"/>
                  <line x1="8" y1="2" x2="8" y2="6"/>
                </svg>
                {new Date(event.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
              </span>
              <span className="flex items-center gap-1">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                  <circle cx="12" cy="10" r="3"/>
                </svg>
                {event.location?.split(',')[0]}
              </span>
            </div>
          </div>
        </div>

        {/* Card Footer */}
        <div className="p-4">
          <p className="text-sm text-[var(--gray-500)] line-clamp-2 mb-3">{event.description}</p>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1 text-xs text-[var(--gray-400)]">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
                <circle cx="9" cy="7" r="4"/>
                <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
                <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
              </svg>
              <span className="font-medium">{(event.attendees / 1000).toFixed(0)}K expected</span>
            </div>
            <span className="text-xs font-semibold text-[var(--gray-900)] group-hover:underline">
              View Details →
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}

function EmptyState() {
  return (
    <div className="text-center py-16">
      <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-[var(--gray-100)] flex items-center justify-center">
        <span className="text-5xl">🎪</span>
      </div>
      <h2 className="text-xl font-semibold text-[var(--gray-900)] mb-2">No events found</h2>
      <p className="text-[var(--gray-500)] mb-8 max-w-sm mx-auto">
        Try adjusting your filters or check back later for new events.
      </p>
      <Link
        href="/events"
        className="inline-flex items-center gap-2 rounded-full bg-[var(--gray-900)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-black"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <polyline points="1 4 1 10 7 10"/>
          <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>
        </svg>
        Clear Filters
      </Link>
    </div>
  );
}
