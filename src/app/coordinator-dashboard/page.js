"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../contexts/AuthContext";
import AuthGate from "../../components/AuthGate";
import { api } from "../../services/api";
import { updateEvent } from "../../services/events";
import Link from "next/link";
import OnboardingChecklist from "../../components/OnboardingChecklist";

export default function CoordinatorDashboardPage() {
  return (
    <AuthGate allowedRoles={["coordinator", "admin"]}>
      <CoordinatorDashboardInner />
    </AuthGate>
  );
}

function CoordinatorDashboardInner() {
  const { user } = useAuth();
  const router = useRouter();
  const [eventUrl, setEventUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [myEvents, setMyEvents] = useState([]);
  const [loadingEvents, setLoadingEvents] = useState(true);

  useEffect(() => {
    // Redirect non-coordinators (admins have the same event tools)
    const isOrganizer = user && (user.role === 'coordinator' || user.role === 'admin');
    if (user && !isOrganizer) {
      router.push('/');
    }

    // Fetch coordinator's events
    if (isOrganizer) {
      fetchMyEvents();
    }
  }, [user, router]);

  const fetchMyEvents = async () => {
    setLoadingEvents(true);
    try {
      const events = await api("/api/events/my_events");
      setMyEvents(Array.isArray(events) ? events : events?.events || []);
    } catch (err) {
      console.error("Failed to fetch events", err);
      setMyEvents([]);
    } finally {
      setLoadingEvents(false);
    }
  };

  const handleTogglePublic = async (e, event) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await updateEvent(event.id, { is_public: !event.isPublic });
      setMyEvents((prev) => prev.map((ev) => ev.id === event.id ? { ...ev, isPublic: !ev.isPublic } : ev));
    } catch (err) {
      console.error("Failed to update event visibility", err);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const response = await api("/api/events/from_url", {
        method: "POST",
        body: { url: eventUrl }
      });

      setSuccess("Event created successfully!");
      setEventUrl("");

      // Refresh events list
      await fetchMyEvents();

      // Clear success message after 3 seconds
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      console.error("Failed to create event", err);
      setError(err?.details?.error || "Failed to create event from URL. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const getStatusStyles = (status) => {
    switch (status) {
      case 'upcoming':
        return 'bg-[var(--violet-100)] text-[var(--violet-700)]';
      case 'active':
        return 'bg-[var(--mint-100)] text-[var(--mint-700)]';
      case 'past':
        return 'bg-[var(--gray-100)] text-[var(--gray-600)]';
      default:
        return 'bg-[var(--gray-100)] text-[var(--gray-600)]';
    }
  };

  const getStatusEmoji = (status) => {
    switch (status) {
      case 'upcoming': return '📅';
      case 'active': return '🎉';
      case 'past': return '✓';
      default: return '📌';
    }
  };

  const upcomingCount = myEvents.filter((e) => e.status === 'upcoming').length;
  const activeCount = myEvents.filter((e) => e.status === 'active').length;

  return (
    <div className="clay-home-experiment min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)] pb-24">
      {/* Success Toast */}
      {success && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 animate-bounce-in">
          <div className="bg-[var(--mint-600)] text-white px-6 py-3 rounded-full shadow-xl flex items-center gap-3">
            <span className="text-xl">🎉</span>
            <span className="font-semibold">{success}</span>
          </div>
        </div>
      )}

      {/* Header — matches Vendor Dashboard */}
      <div className="px-4 pt-12 pb-5 safe-area-top">
        <div className="max-w-lg mx-auto">
          <div className="flex items-center justify-between mb-4">
            <div className="min-w-0">
              <p className="text-[var(--gray-500)] text-sm">Welcome back</p>
              <h1 className="text-h2 text-[var(--gray-900)] truncate">
                {user?.name || user?.email || "Event Dashboard"}
              </h1>
            </div>
            <Link
              href="/profile"
              className="clay-btn w-10 h-10 rounded-full flex items-center justify-center text-[var(--gray-700)] flex-shrink-0"
              aria-label="Account settings"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </Link>
          </div>

          {/* Summary Stats Card */}
          <div className="clay-card bg-white p-4">
            <div className="grid grid-cols-3 divide-x divide-[var(--gray-100)] text-center">
              <div className="px-2">
                <p className="text-2xl font-bold text-[var(--gray-900)]">{myEvents.length}</p>
                <p className="text-xs text-[var(--gray-500)] font-medium mt-0.5">Total Events</p>
              </div>
              <div className="px-2">
                <p className="text-2xl font-bold text-[var(--gray-900)]">{upcomingCount}</p>
                <p className="text-xs text-[var(--gray-500)] font-medium mt-0.5">Upcoming</p>
              </div>
              <div className="px-2">
                <p className="text-2xl font-bold text-[var(--gray-900)]">{activeCount}</p>
                <p className="text-xs text-[var(--gray-500)] font-medium mt-0.5">Active Now</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions — matches Vendor Dashboard */}
      <div className="px-4 mt-1">
        <div className="max-w-lg mx-auto">
          <h2 className="text-h3 mb-3">Quick Actions</h2>
          <div className="grid grid-cols-3 gap-3">
            <CoordinatorQuickAction href="/coordinator-dashboard/create" icon="🎪" label="Create Event" color="var(--violet-100)" />
            <CoordinatorQuickAction href="/buyer-dashboard" icon="📝" label="Proposals" color="var(--magenta-100)" />
            <CoordinatorQuickAction href="/coordinator-dashboard/payments" icon="💳" label="Payments" color="var(--amber-100)" />
          </div>
        </div>
      </div>

      <div className="px-4 mt-5">
        <div className="max-w-lg mx-auto space-y-5">
          <OnboardingChecklist role="coordinator" />

          {/* Manage Menu — matches Vendor Dashboard */}
          <div>
            <h2 className="text-h3 mb-3">Manage</h2>
            <div className="card bg-white p-0 overflow-hidden">
              <CoordinatorMenuLink
                href="/events"
                label="Events"
                icon={
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                }
              />
              <CoordinatorMenuLink
                href="/buyer-dashboard"
                label="Proposals"
                icon={
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                }
              />
              <CoordinatorMenuLink
                href="/coordinator-dashboard/payments"
                label="Payments & Tax"
                icon={
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                  </svg>
                }
              />
              <CoordinatorMenuLink
                href="/coordinator-dashboard/goals"
                label="Goals"
                icon={
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8c-1.657 0-3-1.343-3-3S10.343 2 12 2s3 1.343 3 3-1.343 3-3 3zm0 2c3.866 0 7 2.239 7 5v1H5v-1c0-2.761 3.134-5 7-5z" />
                  </svg>
                }
              />
              <CoordinatorMenuLink
                href="/dashboard/social"
                label="Social Planner"
                icon={
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                }
              />
              <CoordinatorMenuLink
                href="/profile"
                label="Account"
                isLast
                icon={
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                }
              />
            </div>
          </div>

          {/* My Events Section */}
        <div className="clay-card bg-white overflow-hidden">
          <div className="p-6 border-b border-[var(--gray-100)] flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[var(--amber-100)] flex items-center justify-center text-xl">
                📅
              </div>
              <div>
                <h2 className="text-lg font-semibold text-[var(--gray-900)]">My Events</h2>
                <p className="text-sm text-[var(--gray-500)]">{myEvents.length} event{myEvents.length !== 1 ? 's' : ''}</p>
              </div>
            </div>
            <button
              onClick={fetchMyEvents}
              disabled={loadingEvents}
              className="flex items-center gap-2 px-4 py-2 rounded-[var(--radius-lg)] text-sm font-medium text-[var(--gray-600)] hover:bg-[var(--gray-100)] transition-colors disabled:opacity-50"
            >
              <svg className={loadingEvents ? "animate-spin" : ""} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="23 4 23 10 17 10"/>
                <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
              </svg>
              Refresh
            </button>
          </div>

          {loadingEvents ? (
            <div className="text-center py-16">
              <div className="w-12 h-12 mx-auto mb-4 rounded-full border-3 border-[var(--violet-200)] border-t-[var(--violet-600)] animate-spin" />
              <p className="text-sm text-[var(--gray-500)]">Loading your events...</p>
            </div>
          ) : myEvents.length === 0 ? (
            <div className="text-center py-16 px-6">
              <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-[var(--gray-100)] flex items-center justify-center">
                <span className="text-4xl">🎪</span>
              </div>
              <h3 className="text-lg font-semibold text-[var(--gray-900)] mb-2">No events yet</h3>
              <p className="text-[var(--gray-500)] mb-6 max-w-sm mx-auto">
                Tap Create Event above to make your first event and start connecting with amazing vendors!
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--gray-100)]">
              {(() => {
                const now = new Date();
                const upcoming = myEvents
                  .filter((ev) => !ev.endDate || new Date(ev.endDate) >= now)
                  .sort((a, b) => new Date(a.startDate || 0) - new Date(b.startDate || 0));
                const preview = (upcoming.length > 0 ? upcoming : myEvents).slice(0, 3);
                return preview;
              })().map((event) => (
                <Link
                  key={event.id}
                  href={`/events/${event.id}`}
                  className="flex items-center gap-4 p-4 sm:p-6 hover:bg-[var(--gray-50)] transition-colors group"
                >
                  {/* Event Image/Emoji */}
                  <div className="flex-shrink-0">
                    {event.image ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={event.image}
                        alt={event.name}
                        className="w-16 h-16 sm:w-20 sm:h-20 object-cover rounded-[var(--radius-xl)] shadow-sm"
                      />
                    ) : (
                      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-[var(--radius-xl)] bg-gradient-to-br from-[var(--violet-500)] to-[var(--magenta-500)] flex items-center justify-center">
                        <span className="text-2xl sm:text-3xl">🎪</span>
                      </div>
                    )}
                  </div>

                  {/* Event Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-semibold text-[var(--gray-900)] truncate group-hover:text-[var(--violet-600)] transition-colors">
                        {event.name}
                      </h3>
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${getStatusStyles(event.status)}`}>
                        {getStatusEmoji(event.status)} {event.status}
                      </span>
                      <button
                        onClick={(e) => handleTogglePublic(e, event)}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium transition-colors ${
                          event.isPublic
                            ? "bg-[var(--mint-50)] text-[var(--mint-700)] hover:bg-[var(--mint-100)]"
                            : "bg-[var(--gray-100)] text-[var(--gray-500)] hover:bg-[var(--gray-200)]"
                        }`}
                      >
                        {event.isPublic ? "🌐 Public" : "🔒 Private"}
                      </button>
                    </div>

                    {event.description && (
                      <p className="text-sm text-[var(--gray-500)] line-clamp-1 mb-2">
                        {event.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--gray-400)]">
                      <span className="flex items-center gap-1">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                          <line x1="16" y1="2" x2="16" y2="6"/>
                          <line x1="8" y1="2" x2="8" y2="6"/>
                        </svg>
                        {formatDate(event.startDate)}
                      </span>
                      {event.location && (
                        <span className="flex items-center gap-1">
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                            <circle cx="12" cy="10" r="3"/>
                          </svg>
                          {event.location.split(',')[0]}
                        </span>
                      )}
                      {event.attendees > 0 && (
                        <span className="flex items-center gap-1">
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
                            <circle cx="9" cy="7" r="4"/>
                            <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
                            <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
                          </svg>
                          {(event.attendees / 1000).toFixed(0)}K expected
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Arrow */}
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-[var(--gray-100)] group-hover:bg-[var(--violet-100)] flex items-center justify-center transition-colors">
                    <svg className="text-[var(--gray-400)] group-hover:text-[var(--violet-600)] transition-colors" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="9 18 15 12 9 6"/>
                    </svg>
                  </div>
                </Link>
              ))}
              <div className="p-4 text-center">
                <Link
                  href="/events"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--gray-900)] px-5 py-2 text-xs font-semibold text-white transition hover:bg-black"
                >
                  View more events →
                </Link>
              </div>
            </div>
          )}
        </div>
        </div>
      </div>
    </div>
  );
}

function CoordinatorMenuLink({ href, icon, label, isLast = false }) {
  return (
    <Link
      href={href}
      className={`flex items-center gap-4 p-4 hover:bg-[var(--gray-50)] transition-colors ${!isLast ? "border-b border-[var(--gray-100)]" : ""}`}
    >
      <div className="text-[var(--gray-500)]">{icon}</div>
      <span className="flex-1 font-medium text-[var(--foreground)]">{label}</span>
      <svg className="w-5 h-5 text-[var(--gray-400)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
      </svg>
    </Link>
  );
}

function CoordinatorQuickAction({ href, icon, label }) {
  return (
    <Link
      href={href}
      className="group flex flex-col items-center gap-1.5 relative"
    >
      <div
        className="clay-chip-glass relative w-[64px] h-[64px] rounded-full flex items-center justify-center text-[1.65rem] transition-transform duration-200 group-hover:scale-[1.04]"
      >
        <span aria-hidden="true" className="leading-none relative z-[1]">
          {icon}
        </span>
      </div>
      <span className="text-[11px] font-medium text-center text-[var(--gray-700)] group-hover:text-[var(--gray-900)]">
        {label}
      </span>
    </Link>
  );
}
