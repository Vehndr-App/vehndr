"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "../../services/api";
import { updateVendorApplicationStatus } from "../../services/eventApplications";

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
      const res = await updateVendorApplicationStatus(appId, status);
      setApplications((prev) => prev.map((a) => (a.id === appId ? { ...a, ...res.application } : a)));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
      <section className="rounded-2xl border border-black/10 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-[var(--gray-900)]">Vendor Applications</h2>
          <span className="rounded-full bg-[var(--gray-100)] px-2.5 py-0.5 text-xs font-semibold text-[var(--gray-700)]">
            {applications.length}
          </span>
        </div>
        <p className="text-xs text-[var(--gray-500)] mb-3">
          Negotiate and accept in{" "}
          <Link href="/buyer-dashboard" className="font-semibold underline">Proposals</Link>.
        </p>

        {applications.length === 0 ? (
          <p className="text-sm text-[var(--gray-500)]">No vendor applications yet.</p>
        ) : (
          <div className="space-y-3">
            {applications.map((app) => (
              <div key={app.id} className="rounded-xl border border-black/10 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[var(--gray-900)]">{app.vendor?.name || "Vendor"}</p>
                    <p className="text-[11px] text-[var(--gray-500)] tabular-nums">Application #{app.applicationNumber}</p>
                  </div>
                  <span className="rounded-full bg-[var(--gray-100)] px-2.5 py-0.5 text-xs font-semibold capitalize text-[var(--gray-800)]">
                    {app.status}
                  </span>
                </div>
                {app.inquiryId && (
                  <Link
                    href={`/buyer-dashboard?p=${app.inquiryId}`}
                    className="mt-2 inline-block text-xs font-semibold text-[var(--gray-800)] underline"
                  >
                    Open in Proposals →
                  </Link>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  {app.status === "waitlisted" && (
                    <button
                      type="button"
                      disabled={busyId === app.id}
                      onClick={() => updateStatus(app.id, "submitted")}
                      className="rounded-full bg-[var(--gray-900)] px-3 py-1 text-xs font-semibold text-white"
                    >
                      Resume review
                    </button>
                  )}
                  {app.status === "submitted" && (
                    <button
                      type="button"
                      disabled={busyId === app.id}
                      onClick={() => updateStatus(app.id, "waitlisted")}
                      className="rounded-full border border-black/10 px-3 py-1 text-xs font-semibold"
                    >
                      Waitlist
                    </button>
                  )}
                  {["submitted", "waitlisted"].includes(app.status) && (
                    <button
                      type="button"
                      disabled={busyId === app.id}
                      onClick={() => updateStatus(app.id, "declined")}
                      className="rounded-full border border-black/10 px-3 py-1 text-xs font-semibold"
                    >
                      Decline
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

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
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={g.avatarUrl} alt={g.name} className="h-7 w-7 rounded-full object-cover" />
                  ) : (
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[var(--gray-900)] text-xs font-bold text-white">
                      {(g.name || "G").charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="text-sm font-semibold text-[var(--gray-900)]">{g.name}</span>
                </div>
                <span className="text-xs capitalize text-[var(--gray-500)]">{g.status}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}