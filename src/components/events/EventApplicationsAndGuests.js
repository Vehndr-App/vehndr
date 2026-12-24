"use client";

import { useEffect, useState } from "react";
import { api } from "../../services/api";

export default function EventApplicationsAndGuests({ eventId }) {
  const [applications, setApplications] = useState([]);
  const [guests, setGuests] = useState([]);
  const [counts, setCounts] = useState({ going: 0, maybe: 0 });
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      api(`/api/events/${eventId}/vendor_applications`).catch(() => ({ applications: [] })),
      api(`/api/events/${eventId}/guests`).catch(() => ({ guests: [], counts: { going: 0, maybe: 0 } })),
    ]).then(([appRes, guestRes]) => {
      if (!active) return;
      setApplications(appRes.applications || []);
      setGuests(guestRes.guests || []);
      setCounts(guestRes.counts || { going: 0, maybe: 0 });
    });
    return () => {
      active = false;
    };
  }, [eventId]);

  const updateStatus = async (appId, status) => {
    setBusyId(appId);
    try {
      const res = await api(`/api/vendor_applications/${appId}`, {
        method: "PATCH",
        body: { status },
      });
      setApplications((prev) => prev.map((a) => (a.id === appId ? { ...a, status: res.application.status } : a)));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Vendor Applications Inbox */}
      <section className="rounded-2xl border border-black/10 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-[var(--gray-900)]">Vendor Applications</h2>
          <span className="rounded-full bg-[var(--gray-100)] px-2.5 py-0.5 text-xs font-semibold text-[var(--gray-700)]">
            {applications.length}
          </span>
        </div>

        {applications.length === 0 ? (
          <p className="text-sm text-[var(--gray-500)]">No vendor applications yet.</p>
        ) : (
          <div className="space-y-3">
            {applications.map((app) => (
              <div key={app.id} className="rounded-xl border border-black/10 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[var(--gray-900)]">{app.vendor?.name || "Vendor"}</p>
                    {app.vendor?.location ? (
                      <p className="text-xs text-[var(--gray-500)]">{app.vendor.location}</p>
                    ) : null}
                  </div>
                  <span className="rounded-full bg-[var(--gray-100)] px-2.5 py-0.5 text-xs font-semibold capitalize text-[var(--gray-800)]">
                    {app.status}
                  </span>
                </div>
                {app.message ? (
                  <p className="mt-2 whitespace-pre-line text-xs text-[var(--gray-600)]">{app.message}</p>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-2">
                  {["accepted", "waitlisted", "declined"].map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={busyId === app.id || app.status === st}
                      onClick={() => updateStatus(app.id, st)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold capitalize transition disabled:opacity-40 ${
                        st === "accepted"
                          ? "bg-[var(--gray-900)] text-white hover:bg-black"
                          : "border border-black/10 bg-white text-[var(--gray-700)] hover:bg-[var(--gray-50)]"
                      }`}
                    >
                      {st === "accepted" ? "Accept" : st === "waitlisted" ? "Waitlist" : "Decline"}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Guests List */}
      <section className="rounded-2xl border border-black/10 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-[var(--gray-900)]">Guests</h2>
          <span className="text-xs font-semibold text-[var(--gray-500)]">
            {counts.going} going · {counts.maybe} maybe
          </span>
        </div>

        {guests.length === 0 ? (
          <p className="text-sm text-[var(--gray-500)]">No RSVPs yet.</p>
        ) : (
          <div className="space-y-2">
            {guests.map((g) => (
              <div key={g.id} className="flex items-center justify-between rounded-xl border border-black/5 px-3 py-2">
                <div className="flex items-center gap-2.5">
                  {g.avatarUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={g.avatarUrl} alt={g.name} className="h-7 w-7 rounded-full object-cover" />
                  ) : (
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[var(--gray-900)] text-xs font-bold text-white">
                      {(g.name || "G").charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="text-sm font-semibold text-[var(--gray-900)]">{g.name}</span>
                </div>
                <span className="rounded-full bg-[var(--gray-100)] px-2.5 py-0.5 text-xs font-semibold capitalize text-[var(--gray-700)]">
                  {g.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
