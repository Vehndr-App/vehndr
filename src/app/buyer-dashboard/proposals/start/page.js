"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "../../../../contexts/AuthContext";
import { getMyEvents } from "../../../../services/events";
import ClayHomeChrome from "../../../../components/ClayHomeChrome";

function fmtEventDate(startRaw, endRaw) {
  if (!startRaw) return null;
  const parse = (r) => new Date(String(r).includes("T") ? r : `${r}T00:00:00`);
  const fmt = (d) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  try {
    const start = parse(startRaw);
    if (!endRaw || endRaw === startRaw) return fmt(start);
    return `${fmt(start)} – ${fmt(parse(endRaw))}`;
  } catch {
    return null;
  }
}

function EventPickCard({ event, selected, onSelect }) {
  const dateStr = fmtEventDate(event.startDate || event.start_date, event.endDate || event.end_date);
  return (
    <button
      type="button"
      onClick={() => onSelect(event.id)}
      className={`w-full text-left clay-card bg-white p-4 transition-all ${
        selected ? "ring-2 ring-[var(--gray-900)] ring-offset-2" : ""
      }`}
    >
      <span className="flex items-start gap-3">
        <span
          className={`mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full border-2 ${
            selected ? "border-[var(--gray-900)] bg-[var(--gray-900)]" : "border-[var(--gray-300)] bg-white"
          }`}
          aria-hidden
        >
          {selected && (
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          )}
        </span>
        <span className="min-w-0 flex-1 block">
          <span className="block text-[15px] font-bold text-[var(--gray-900)] truncate">{event.name}</span>
          <span className="block text-xs text-[var(--gray-500)] mt-1 line-clamp-2">
            {[dateStr, event.location || event.streetAddress].filter(Boolean).join(" · ") || "No date set yet"}
          </span>
        </span>
      </span>
    </button>
  );
}

export default function NewProposalStartPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push(`/login?redirect=${encodeURIComponent("/buyer-dashboard/proposals/start")}`);
      return;
    }
    getMyEvents()
      .then((data) => setEvents(Array.isArray(data) ? data : []))
      .catch(() => setEvents([]))
      .finally(() => setLoading(false));
  }, [user, authLoading, router]);

  function continueToVendors() {
    if (!selectedId) return;
    const q = new URLSearchParams({ event_id: String(selectedId), flow: "proposal" });
    router.push(`/vendors?${q.toString()}`);
  }

  return (
    <div className="clay-home-experiment min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)] pb-28">
      <ClayHomeChrome />
      <div className="px-4 pt-6 max-w-lg mx-auto">
        <Link
          href="/buyer-dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--gray-500)] hover:text-[var(--gray-800)] mb-4"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
          Proposals
        </Link>

        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--gray-400)] mb-1">Step 1 of 2</p>
        <h1 className="text-h2 text-[var(--gray-900)]">Which event is this for?</h1>
        <p className="text-sm text-[var(--gray-500)] mt-2 mb-6">
          Pick an event first. Next you&apos;ll choose a vendor and send your proposal.
        </p>

        {loading ? (
          <div className="space-y-3">
            <div className="clay-card bg-white h-20 animate-pulse" />
            <div className="clay-card bg-white h-20 animate-pulse" />
          </div>
        ) : events.length === 0 ? (
          <div className="clay-card bg-white p-6 text-center">
            <p className="text-4xl mb-3" aria-hidden>
              🗓️
            </p>
            <h2 className="text-[15px] font-semibold text-[var(--gray-900)] mb-1">Create an event first</h2>
            <p className="text-[13px] text-[var(--gray-500)] mb-5 max-w-xs mx-auto">
              Proposals are tied to an event. Set one up, then come back to invite vendors.
            </p>
            <Link
              href="/events/new"
              className="inline-flex h-11 items-center rounded-full bg-[var(--gray-900)] px-5 text-sm font-semibold text-white"
            >
              Create event
            </Link>
          </div>
        ) : (
          <>
            <div className="space-y-3 mb-5">
              {events.map((evt) => (
                <EventPickCard
                  key={evt.id}
                  event={evt}
                  selected={selectedId === evt.id}
                  onSelect={setSelectedId}
                />
              ))}
            </div>
            <Link
              href="/events/new"
              className="block text-center text-sm font-semibold text-[var(--gray-600)] hover:text-[var(--gray-900)] mb-6"
            >
              + Create a new event
            </Link>
            <button
              type="button"
              disabled={!selectedId}
              onClick={continueToVendors}
              className="w-full h-12 rounded-full bg-[var(--gray-900)] text-white text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Choose a vendor
            </button>
          </>
        )}
      </div>
    </div>
  );
}