"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AuthGate from "../../components/AuthGate";
import { api } from "../../services/api";
import { vendorDealSummary } from "../../utils/vendorDeal";
import { eventCoverImageUrls, formatEventScheduleLine } from "../../utils/eventDisplay";

function VendorOpportunitiesInner() {
  const [tab, setTab] = useState("open");
  const [opportunities, setOpportunities] = useState([]);
  const [applications, setApplications] = useState([]);
  const [search, setSearch] = useState("");
  const [location, setLocation] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (location.trim()) params.set("location", location.trim());
    const qs = params.toString() ? `?${params.toString()}` : "";

    setLoading(true);
    setLoadError("");
    Promise.all([
      api(`/api/events/vendor_opportunities${qs}`),
      api("/api/vendor_applications/mine").catch(() => ({ applications: [] })),
    ])
      .then(([oppRes, appRes]) => {
        if (!active) return;
        setOpportunities(oppRes.opportunities || []);
        setApplications(appRes.applications || []);
      })
      .catch((err) => {
        if (!active) return;
        setOpportunities([]);
        setApplications([]);
        setLoadError(err?.message || "Could not load vendor opportunities. Try signing in again.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [search, location]);

  return (
    <div className="clay-home-experiment min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)] pb-20">
      <div className="mx-auto max-w-5xl px-4 pt-6 sm:px-6 sm:pt-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl tracking-tight text-[var(--gray-900)]">
              Vendor Opportunities
            </h1>
            <p className="mt-1 text-sm text-[var(--gray-500)]">
              Browse public festivals and private events looking for vendors.
            </p>
          </div>
          <Link
            href="/events"
            className="rounded-full border border-black/10 bg-white/80 px-4 py-2 text-xs font-semibold text-[var(--gray-800)] hover:bg-white"
          >
            All Events
          </Link>
        </div>

        <div className="mb-5 inline-flex rounded-full border border-black/10 bg-white/70 p-0.5 backdrop-blur-md">
          {[
            { id: "open", label: `Open opportunities (${opportunities.length})` },
            { id: "mine", label: `My applications (${applications.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                tab === t.id
                  ? "bg-[var(--gray-900)] text-white shadow-sm"
                  : "text-[var(--gray-600)] hover:text-[var(--gray-900)]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "open" ? (
          <>
            <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search events by name or keyword…"
                className="h-11 rounded-full border border-black/10 bg-white/85 px-4 text-sm text-[var(--gray-900)] outline-none focus:border-[var(--gray-900)]"
              />
              <input
                type="search"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Filter by city or state…"
                className="h-11 rounded-full border border-black/10 bg-white/85 px-4 text-sm text-[var(--gray-900)] outline-none focus:border-[var(--gray-900)]"
              />
            </div>

            {loading ? (
              <p className="py-12 text-center text-sm text-[var(--gray-500)]">Loading opportunities…</p>
            ) : loadError ? (
              <div className="vehndr-glass-panel !rounded-[22px] p-10 text-center">
                <p className="text-sm font-semibold text-red-600">{loadError}</p>
              </div>
            ) : opportunities.length === 0 ? (
              <div className="vehndr-glass-panel !rounded-[22px] p-10 text-center">
                <p className="text-sm font-semibold text-[var(--gray-700)]">No open vendor opportunities right now.</p>
                <p className="mt-1 text-xs text-[var(--gray-500)]">
                  {search.trim() || location.trim()
                    ? "Try clearing the search boxes above."
                    : "Events need vendor applications turned on, a future end date, and no past application deadline."}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {opportunities.map((opp) => {
                  const deal = vendorDealSummary(opp);
                  const fee = deal ? [deal.title, deal.detail !== deal.title ? deal.detail : null].filter(Boolean).join(" · ") : null;
                  const cover = eventCoverImageUrls(opp)[0] || opp.image;
                  const whenLine = formatEventScheduleLine(opp);
                  return (
                    <Link
                      key={opp.id}
                      href={`/events/${opp.id}`}
                      className="group block transition hover:-translate-y-0.5"
                    >
                      <div className="event-polaroid h-full">
                        <div className="event-polaroid-photo relative aspect-[3/2] overflow-hidden bg-[var(--gray-100)]">
                          {cover ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img src={cover} alt={opp.name} className="h-full w-full object-cover" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-3xl">🎪</div>
                          )}
                          {!opp.isPublic ? (
                            <span className="absolute left-2 top-2 rounded-full bg-[var(--gray-900)] px-2 py-0.5 text-[9px] font-semibold text-white">
                              Private
                            </span>
                          ) : null}
                          {opp.myApplicationStatus ? (
                            <span className="absolute right-2 top-2 rounded-full bg-white/95 px-2 py-0.5 text-[9px] font-bold capitalize text-[var(--gray-900)]">
                              {opp.myApplicationStatus}
                            </span>
                          ) : null}
                        </div>
                        <div className="event-polaroid-caption flex flex-1 flex-col">
                          <h3 className="line-clamp-2 text-[13px] font-bold text-[var(--gray-900)]">{opp.name}</h3>
                          {whenLine ? (
                            <p className="mt-0.5 text-[10px] font-semibold leading-snug text-[var(--gray-700)]">{whenLine}</p>
                          ) : null}
                          {opp.location ? (
                            <p className="mt-0.5 text-[10px] text-[var(--gray-500)] line-clamp-1">{opp.location}</p>
                          ) : null}
                        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-2.5">
                          {fee ? (
                            <span className="rounded-full bg-[var(--gray-100)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--gray-800)]">
                              {fee}
                            </span>
                          ) : null}
                          {opp.vendorSpots ? (
                            <span className="rounded-full bg-[var(--gray-100)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--gray-700)]">
                              {opp.vendorSpots} spots
                            </span>
                          ) : null}
                          {opp.vendorApplicationDeadline ? (
                            <span className="text-[11px] text-[var(--gray-500)]">
                              Due {opp.vendorApplicationDeadline}
                            </span>
                          ) : null}
                        </div>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </>
        ) : applications.length === 0 ? (
          <div className="vehndr-glass-panel !rounded-[22px] p-10 text-center">
            <p className="text-sm font-semibold text-[var(--gray-700)]">You haven&apos;t applied to any events yet.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {applications.map((app) => (
              <Link
                key={app.id}
                href={`/events/${app.eventId}`}
                className="flex items-center justify-between gap-4 rounded-2xl border border-black/10 bg-white/90 p-4 shadow-sm transition hover:bg-white"
              >
                <div>
                  <p className="text-sm font-bold text-[var(--gray-900)]">{app.event?.name || "Event"}</p>
                  {app.event?.location ? (
                    <p className="text-xs text-[var(--gray-500)]">{app.event.location}</p>
                  ) : null}
                </div>
                <span className="rounded-full bg-[var(--gray-900)] px-3 py-1 text-xs font-semibold capitalize text-white">
                  {app.status}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function VendorOpportunitiesPage() {
  return (
    <AuthGate allowedRoles={["vendor", "coordinator", "admin", "customer"]}>
      <VendorOpportunitiesInner />
    </AuthGate>
  );
}
