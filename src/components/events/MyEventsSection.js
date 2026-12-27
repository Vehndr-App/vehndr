"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "../../contexts/AuthContext";
import { api } from "../../services/api";
import EventDeleteButton from "./EventDeleteButton";

export default function MyEventsSection() {
  const { user, loading: authLoading } = useAuth();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);

  const isOrganizer = user?.role === "coordinator" || user?.role === "admin";

  useEffect(() => {
    if (authLoading || !isOrganizer) return;
    let active = true;
    setLoading(true);
    api("/api/events/my_events")
      .then((data) => {
        if (active) setEvents(Array.isArray(data) ? data : data?.events || []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, isOrganizer]);

  if (authLoading || !isOrganizer) return null;

  return (
    <section>
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-[var(--gray-900)]">My Events</h2>
            <p className="text-xs text-[var(--gray-500)]">
              {events.length} event{events.length === 1 ? "" : "s"} you manage
            </p>
          </div>
          <Link
            href="/events/new"
            className="rounded-full bg-[var(--gray-900)] px-4 py-2 text-xs font-semibold text-white hover:bg-black"
          >
            + Create Event
          </Link>
        </div>

        {loading ? (
          <p className="py-4 text-sm text-[var(--gray-500)]">Loading your events…</p>
        ) : events.length === 0 ? (
          <div className="vehndr-glass-panel relative !rounded-[20px] p-6 text-center">
            <p className="text-sm font-medium text-[var(--gray-700)]">You haven&apos;t created any events yet.</p>
          </div>
        ) : (
          <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 sm:-mx-6 sm:px-6">
            {events.map((event) => {
              const cover = event.coverImage || event.image || event.carouselImages?.[0]?.url;
              return (
              <div
                key={event.id}
                className="vehndr-glass-panel relative flex w-[280px] flex-shrink-0 snap-start flex-col justify-between !rounded-[20px] p-4"
              >
                <div className="flex items-start gap-3">
                  {cover ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={cover}
                      alt={event.name}
                      className="aspect-[4/5] w-14 flex-shrink-0 rounded-xl bg-white object-cover"
                    />
                  ) : (
                    <div className="flex aspect-[4/5] w-14 flex-shrink-0 items-center justify-center rounded-xl bg-[var(--gray-100)] text-xl">
                      📅
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/events/${event.id}`}
                      className="line-clamp-1 text-sm font-bold text-[var(--gray-900)] hover:underline"
                    >
                      {event.name}
                    </Link>
                    {event.startDate ? (
                      <p className="mt-0.5 text-xs text-[var(--gray-500)]">
                        {new Date(event.startDate).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </p>
                    ) : null}
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      <span className="rounded-full bg-[var(--gray-100)] px-2 py-0.5 text-[10px] font-semibold text-[var(--gray-700)]">
                        {event.isPublic ? "Public" : "Private"}
                      </span>
                      {event.status ? (
                        <span className="rounded-full bg-[var(--gray-100)] px-2 py-0.5 text-[10px] font-semibold capitalize text-[var(--gray-700)]">
                          {event.status}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2 border-t border-black/5 pt-3">
                  <Link
                    href={`/events/${event.id}`}
                    className="rounded-full border border-black/10 px-3 py-1 text-xs font-semibold text-[var(--gray-800)] hover:bg-[var(--gray-50)]"
                  >
                    View
                  </Link>
                  <Link
                    href={`/events/${event.id}/edit`}
                    className="rounded-full border border-black/10 px-3 py-1 text-xs font-semibold text-[var(--gray-800)] hover:bg-[var(--gray-50)]"
                  >
                    Edit
                  </Link>
                  <Link
                    href={`/events/${event.id}/dashboard`}
                    className="rounded-full bg-[var(--gray-900)] px-3 py-1 text-xs font-semibold text-white hover:bg-black"
                  >
                    Dashboard
                  </Link>
                  <EventDeleteButton
                    eventId={event.id}
                    eventName={event.name}
                    redirectTo="/coordinator-dashboard"
                    className="rounded-full border border-black/10 px-3 py-1 text-xs font-semibold text-[var(--gray-800)] hover:bg-[var(--gray-50)]"
                  />
                </div>
              </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
