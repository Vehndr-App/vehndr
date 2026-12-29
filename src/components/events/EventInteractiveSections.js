"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useAuth } from "../../contexts/AuthContext";
import { api } from "../../services/api";
import { vendorDealSummary } from "../../utils/vendorDeal";
import VendorEventApplyPanel from "./VendorEventApplyPanel";

const LOGISTICS_ITEMS = [
  { key: "indoorOutdoor", label: "Setting", fmt: (v) => (v === "indoor" ? "Indoor" : v === "both" ? "Indoor & Outdoor" : "Outdoor") },
  { key: "boothSize", label: "Booth size", fmt: (v) => v },
  { key: "accessToPower", label: "Power", fmt: (v) => (v === "yes" ? "Available" : "No") },
  { key: "accessToWater", label: "Water", fmt: (v) => (v === "yes" ? "Available" : "No") },
  { key: "wifiAvailability", label: "Wi-Fi", fmt: (v) => (v === "yes" ? "Available" : "No") },
  { key: "canopyAllowed", label: "Canopy", fmt: (v) => (v === "yes" ? "Allowed" : "Not allowed") },
  { key: "parkingAvailable", label: "Parking", fmt: (v) => (v === "yes" ? "On-site" : v === "paid" ? "Paid" : "No") },
  { key: "securityPresence", label: "Security", fmt: (v) => (v === "yes" ? "On-site" : "No") },
  { key: "vendorLoadIn", label: "Load-in", fmt: (v) => v },
  { key: "vendorLoadOut", label: "Load-out", fmt: (v) => v },
];

export default function EventInteractiveSections({ eventId, initialEvent }) {
  const { user, loading: authLoading } = useAuth();
  const searchParams = useSearchParams();
  const vendorSectionRef = useRef(null);
  const [event, setEvent] = useState(initialEvent);
  const [rsvpBusy, setRsvpBusy] = useState(false);
  const [applyBusy, setApplyBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [vendorOpen, setVendorOpen] = useState(false);
  const [wantsApply, setWantsApply] = useState(false);

  const applyReturnPath = `/events/${eventId}?apply=1`;
  const encodedApplyReturn = encodeURIComponent(applyReturnPath);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    api(`/api/events/${eventId}`)
      .then((fresh) => {
        if (active && fresh) setEvent(fresh);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [eventId, user, authLoading]);

  useEffect(() => {
    if (searchParams.get("apply") !== "1") return;
    setVendorOpen(true);
    setWantsApply(true);
    const t = window.setTimeout(() => {
      vendorSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 150);
    return () => window.clearTimeout(t);
  }, [searchParams]);

  const handleApplyHere = (e) => {
    e?.stopPropagation?.();
    setVendorOpen(true);
    setWantsApply(true);
    if (event?.vendorApplicationUrl) {
      window.open(event.vendorApplicationUrl, "_blank", "noopener,noreferrer");
      return;
    }
    window.setTimeout(() => {
      vendorSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 80);
  };

  const handleRsvp = async (status) => {
    if (!user || rsvpBusy) return;
    setRsvpBusy(true);
    setFeedback("");
    try {
      const current = event?.myRsvp?.status;
      const res =
        current === status
          ? await api(`/api/events/${eventId}/rsvp`, { method: "DELETE" })
          : await api(`/api/events/${eventId}/rsvp`, { method: "POST", body: { status } });
      setEvent((prev) => ({
        ...prev,
        myRsvp: res.rsvp,
        rsvpCounts: res.counts || prev.rsvpCounts,
      }));
      // Refresh guest list
      const refreshed = await api(`/api/events/${eventId}`);
      if (refreshed) setEvent(refreshed);
    } catch (err) {
      setFeedback(err?.message || "Could not update RSVP.");
    } finally {
      setRsvpBusy(false);
    }
  };

  const handleWithdraw = async () => {
    if (!event?.myApplication?.id || applyBusy) return;
    setApplyBusy(true);
    try {
      const res = await api(`/api/vendor_applications/${event.myApplication.id}`, {
        method: "PATCH",
        body: { status: "withdrawn" },
      });
      setEvent((prev) => ({ ...prev, myApplication: res.application }));
    } catch (err) {
      setFeedback(err?.message || "Could not withdraw application.");
    } finally {
      setApplyBusy(false);
    }
  };

  const goingCount = event?.rsvpCounts?.going || 0;
  const maybeCount = event?.rsvpCounts?.maybe || 0;
  const guestList = Array.isArray(event?.guestList) ? event.guestList : [];

  const filledLogistics = LOGISTICS_ITEMS.filter((item) => event?.[item.key]);
  const deal = vendorDealSummary(event);

  return (
    <div className="space-y-4 sm:space-y-5">
      {feedback ? (
        <div className="rounded-2xl border border-black/10 bg-white/90 px-4 py-3 text-sm font-medium text-[var(--gray-900)]">
          {feedback}
        </div>
      ) : null}

      {/* RSVP & Guest List */}
      {event?.rsvpEnabled ? (
        <section className="vehndr-glass-panel relative !rounded-[14px] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[17px] font-bold text-[var(--gray-900)]">RSVP</h2>
              <p className="mt-0.5 text-xs text-[var(--gray-500)]">
                {goingCount} going{maybeCount > 0 ? ` · ${maybeCount} maybe` : ""}
                {event.rsvpCapacity ? ` · ${event.rsvpCapacity} max` : ""}
              </p>
            </div>

            {user ? (
              <div className="flex flex-wrap gap-2">
                {[
                  { id: "going", label: "Going" },
                  { id: "maybe", label: "Maybe" },
                  { id: "not_going", label: "Can't go" },
                ].map((opt) => {
                  const active = event?.myRsvp?.status === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={rsvpBusy}
                      onClick={() => handleRsvp(opt.id)}
                      className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                        active
                          ? "bg-[var(--gray-900)] text-white shadow-sm"
                          : "border border-black/10 bg-white/80 text-[var(--gray-700)] hover:bg-white"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            ) : (
              <Link
                href={`/login?redirect=${redirectPath}`}
                className="rounded-full bg-[var(--gray-900)] px-4 py-2 text-xs font-semibold text-white hover:bg-black"
              >
                Sign in to RSVP
              </Link>
            )}
          </div>

          {user && event.showGuestList && guestList.length > 0 ? (
            <div className="mt-4 border-t border-black/5 pt-4">
              <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-[var(--gray-500)]">
                Who&apos;s going
              </p>
              <div className="flex flex-wrap gap-2">
                {guestList.map((g) => (
                  <div
                    key={g.id}
                    className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white/80 py-1 pl-1.5 pr-3"
                  >
                    {g.avatarUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={g.avatarUrl} alt={g.name} className="h-6 w-6 rounded-full object-cover" />
                    ) : (
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--gray-900)] text-[10px] font-bold text-white">
                        {(g.name || "G").charAt(0).toUpperCase()}
                      </span>
                    )}
                    <span className="text-xs font-semibold text-[var(--gray-800)]">{g.name}</span>
                    {g.status === "maybe" ? (
                      <span className="text-[10px] text-[var(--gray-400)]">Maybe</span>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Vendor Details & Apply (Locked for signed-out users) */}
      {event?.acceptingVendors || (user && filledLogistics.length > 0) ? (
        <section
          ref={vendorSectionRef}
          id="vendor-apply"
          className="vehndr-glass-panel relative overflow-hidden !rounded-[14px] p-5 sm:p-6 scroll-mt-24"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setVendorOpen((open) => !open)}
              className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left"
              aria-expanded={vendorOpen}
            >
              <h2 className="text-[17px] font-bold text-[var(--gray-900)]">Vendor details &amp; applications</h2>
              <span className="flex shrink-0 items-center gap-2">
                {event?.acceptingVendors ? (
                  <span className="hidden rounded-full bg-[var(--gray-900)] px-2.5 py-1 text-[11px] font-semibold text-white sm:inline">
                    Open for vendors
                  </span>
                ) : null}
                <span
                  className={`text-lg leading-none text-[var(--gray-400)] transition-transform ${vendorOpen ? "rotate-90" : ""}`}
                  aria-hidden="true"
                >
                  ›
                </span>
              </span>
            </button>
            {event?.acceptingVendors ? (
              <button
                type="button"
                onClick={handleApplyHere}
                className="shrink-0 rounded-full bg-[var(--gray-900)] px-5 py-2 text-xs font-semibold text-white hover:bg-black sm:text-sm"
              >
                {event.vendorApplicationUrl ? "Apply here ↗" : "Apply here"}
              </button>
            ) : null}
          </div>

          {vendorOpen ? (
          !user || event?.vendorDetailsLocked ? (
            <div className="relative mt-4">
              <div className="pointer-events-none select-none space-y-3 blur-[6px] opacity-60" aria-hidden>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  <div className="rounded-xl bg-white/80 p-3">
                    <p className="text-[10px] text-[var(--gray-400)]">Booth size</p>
                    <p className="text-sm font-semibold">10x10 ft</p>
                  </div>
                  <div className="rounded-xl bg-white/80 p-3">
                    <p className="text-[10px] text-[var(--gray-400)]">Vendor fee</p>
                    <p className="text-sm font-semibold">$150</p>
                  </div>
                  <div className="rounded-xl bg-white/80 p-3">
                    <p className="text-[10px] text-[var(--gray-400)]">Power &amp; Wi-Fi</p>
                    <p className="text-sm font-semibold">Available</p>
                  </div>
                </div>
                <div className="rounded-xl bg-white/80 p-3 text-sm">
                  Setup instructions, load-in times, and vendor application link…
                </div>
              </div>

              <div className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl bg-white/75 p-4 text-center backdrop-blur-[2px]">
                <p className="max-w-sm text-sm font-bold text-[var(--gray-900)]">
                  Sign in or create a vendor account to apply
                </p>
                <p className="mt-1 max-w-sm text-xs text-[var(--gray-600)]">
                  We&apos;ll bring you back to this event to finish your application.
                </p>
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  <Link
                    href={`/login?redirect=${encodedApplyReturn}`}
                    className="rounded-full bg-[var(--gray-900)] px-5 py-2 text-xs font-semibold text-white hover:bg-black"
                  >
                    Sign in
                  </Link>
                  <Link
                    href={`/register?role=vendor&redirect=${encodedApplyReturn}`}
                    className="rounded-full border border-black/15 bg-white px-5 py-2 text-xs font-semibold text-[var(--gray-900)] hover:bg-[var(--gray-50)]"
                  >
                    Create vendor account
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {(deal || event.vendorSpots || event.vendorApplicationDeadline) ? (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {deal ? (
                    <div className="rounded-xl border border-black/5 bg-white/80 p-3 sm:col-span-3">
                      <p className="text-[11px] font-semibold uppercase text-[var(--gray-400)]">{deal.title}</p>
                      <p className="mt-0.5 text-sm font-bold text-[var(--gray-900)]">{deal.detail}</p>
                      {deal.note ? <p className="mt-1 text-xs text-[var(--gray-600)]">{deal.note}</p> : null}
                    </div>
                  ) : null}
                  {event.vendorSpots ? (
                    <div className="rounded-xl border border-black/5 bg-white/80 p-3">
                      <p className="text-[11px] font-semibold uppercase text-[var(--gray-400)]">Vendor spots</p>
                      <p className="mt-0.5 text-sm font-bold text-[var(--gray-900)]">{event.vendorSpots}</p>
                    </div>
                  ) : null}
                  {event.vendorApplicationDeadline ? (
                    <div className="rounded-xl border border-black/5 bg-white/80 p-3">
                      <p className="text-[11px] font-semibold uppercase text-[var(--gray-400)]">Apply by</p>
                      <p className="mt-0.5 text-sm font-bold text-[var(--gray-900)]">
                        {new Date(`${event.vendorApplicationDeadline}T12:00:00`).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {filledLogistics.length > 0 ? (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                  {filledLogistics.map((item) => (
                    <div key={item.key} className="rounded-xl border border-black/5 bg-white/75 px-3 py-2.5">
                      <p className="text-[10px] font-semibold uppercase text-[var(--gray-400)]">{item.label}</p>
                      <p className="mt-0.5 text-xs font-semibold text-[var(--gray-800)]">{item.fmt(event[item.key])}</p>
                    </div>
                  ))}
                </div>
              ) : null}

              {event.requiresCoi ? (
                <p className="inline-flex rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                  Certificate of Insurance (COI) required
                </p>
              ) : null}

              {event.vendorRequirements ? (
                <div className="rounded-xl border border-black/5 bg-white/75 p-3.5">
                  <p className="text-xs font-semibold uppercase text-[var(--gray-400)]">What&apos;s included &amp; requirements</p>
                  <p className="mt-1 whitespace-pre-line text-sm text-[var(--gray-700)]">{event.vendorRequirements}</p>
                </div>
              ) : null}

              <VendorEventApplyPanel
                eventId={eventId}
                event={event}
                applyReturnPath={applyReturnPath}
                autoOpenForm={wantsApply}
                onApplied={(application) => {
                  setEvent((prev) => ({ ...prev, myApplication: application }));
                  if (application?.status === "draft") {
                    setFeedback("Draft saved — come back anytime to finish.");
                  } else {
                    setFeedback("Application submitted!");
                    setWantsApply(false);
                  }
                }}
              />
            </div>
          )
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
