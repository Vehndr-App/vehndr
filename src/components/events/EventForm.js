"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "../../services/api";
import { useAuth } from "../../contexts/AuthContext";
import CarouselEditor, { makeSlideKey } from "./CarouselEditor";

const EVENT_TYPES = [
  "Festival",
  "Market",
  "Pop-Up",
  "Concert",
  "Wedding",
  "Corporate",
  "Private Party",
  "Community",
  "Food & Drink",
  "Other",
];

const YES_NO_OPTIONS = [
  { value: "", label: "Not specified" },
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

function toInputDateTime(val) {
  if (!val) return "";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function toInputDate(val) {
  if (!val) return "";
  return String(val).slice(0, 10);
}

export default function EventForm({ initialEvent = null, backHref = "/", backLabel = "Back to Home" }) {
  const router = useRouter();
  const { user } = useAuth();
  const isEdit = Boolean(initialEvent?.id);
  const canAcceptVendors = user?.role === "admin" || user?.role === "coordinator";
  const [form, setForm] = useState(() => ({
    name: initialEvent?.name || "",
    description: initialEvent?.description || "",
    location: initialEvent?.location || "",
    streetAddress: initialEvent?.streetAddress || "",
    startDate: toInputDateTime(initialEvent?.startDate),
    endDate: toInputDateTime(initialEvent?.endDate),
    image: initialEvent?.image || "",
    isPublic: initialEvent?.isPublic ?? false,
    category: initialEvent?.category || "",
    attendees: initialEvent?.attendees ? String(initialEvent.attendees) : "",
    status: initialEvent?.status || "upcoming",

    // Open for vendors
    acceptingVendors: Boolean(initialEvent?.acceptingVendors),
    applyMethod: initialEvent?.vendorApplicationUrl ? "external" : "vehndr",
    vendorApplicationUrl: initialEvent?.vendorApplicationUrl || "",
    vendorApplicationDeadline: toInputDate(initialEvent?.vendorApplicationDeadline),
    vendorFeeDollars: initialEvent?.vendorFeeCents != null ? String(initialEvent.vendorFeeCents / 100) : "",
    vendorFeeNote: initialEvent?.vendorFeeNote || "",
    vendorSpots: initialEvent?.vendorSpots ? String(initialEvent.vendorSpots) : "",
    vendorRequirements: initialEvent?.vendorRequirements || "",
    listForVendors: initialEvent?.listForVendors ?? true,
    boothSize: initialEvent?.boothSize || "",
    indoorOutdoor: initialEvent?.indoorOutdoor || "",
    canopyAllowed: initialEvent?.canopyAllowed || "",
    accessToPower: initialEvent?.accessToPower || "",
    accessToWater: initialEvent?.accessToWater || "",
    wifiAvailability: initialEvent?.wifiAvailability || "",
    parkingAvailable: initialEvent?.parkingAvailable || "",
    securityPresence: initialEvent?.securityPresence || "",
    requiresCoi: Boolean(initialEvent?.requiresCoi),
    vendorLoadIn: initialEvent?.vendorLoadIn || "",
    vendorLoadOut: initialEvent?.vendorLoadOut || "",

    // RSVPs
    rsvpEnabled: Boolean(initialEvent?.rsvpEnabled),
    showGuestList: initialEvent?.showGuestList ?? true,
    rsvpCapacity: initialEvent?.rsvpCapacity ? String(initialEvent.rsvpCapacity) : "",
  }));

  const [slides, setSlides] = useState(() => {
    const initial = [];
    const link = initialEvent?.image;
    if (link && !String(link).startsWith("data:")) {
      initial.push({ key: makeSlideKey(), kind: "link", url: link });
    }
    (initialEvent?.carouselImages || []).forEach((img) => {
      initial.push({ key: makeSlideKey(), kind: "existing", id: img.id, url: img.url });
    });
    return initial;
  });
  const [showPublicConfirm, setShowPublicConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      const notice = sessionStorage.getItem("vehndr_event_notice");
      if (notice) {
        sessionStorage.removeItem("vehndr_event_notice");
        setError(notice);
      }
    } catch (_) {
      // ignore storage errors
    }
  }, []);

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.startDate) {
      setError("Please add an event title and start date.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const feeNum = parseFloat(form.vendorFeeDollars);
      const payload = {
        event: {
          name: form.name.trim(),
          description: form.description.trim() || null,
          location: form.location.trim() || null,
          street_address: form.streetAddress.trim() || null,
          start_date: new Date(form.startDate).toISOString(),
          end_date: new Date(form.endDate || form.startDate).toISOString(),
          image: slides.find((s) => s.kind === "link")?.url || null,
          is_public: form.isPublic,
          category: form.category || null,
          event_type: form.category ? form.category.toLowerCase().replace(/[^a-z0-9]+/g, "-") : null,
          attendees: form.attendees ? parseInt(form.attendees, 10) : 0,
          status: form.status || "upcoming",

          accepting_vendors: canAcceptVendors ? form.acceptingVendors : false,
          vendor_application_url:
            canAcceptVendors && form.acceptingVendors && form.applyMethod === "external"
              ? form.vendorApplicationUrl.trim() || null
              : null,
          vendor_application_deadline:
            canAcceptVendors && form.acceptingVendors ? form.vendorApplicationDeadline || null : null,
          vendor_fee_cents:
            canAcceptVendors && form.acceptingVendors && Number.isFinite(feeNum)
              ? Math.round(feeNum * 100)
              : null,
          vendor_fee_note:
            canAcceptVendors && form.acceptingVendors ? form.vendorFeeNote.trim() || null : null,
          vendor_spots:
            canAcceptVendors && form.acceptingVendors && form.vendorSpots
              ? parseInt(form.vendorSpots, 10)
              : null,
          vendor_requirements:
            canAcceptVendors && form.acceptingVendors ? form.vendorRequirements.trim() || null : null,
          list_for_vendors: canAcceptVendors ? form.listForVendors : false,
          booth_size: form.boothSize.trim() || null,
          indoor_outdoor: form.indoorOutdoor || null,
          canopy_allowed: form.canopyAllowed || null,
          access_to_power: form.accessToPower || null,
          access_to_water: form.accessToWater || null,
          wifi_availability: form.wifiAvailability || null,
          parking_available: form.parkingAvailable || null,
          security_presence: form.securityPresence || null,
          requires_coi: form.requiresCoi,
          vendor_load_in: form.vendorLoadIn.trim() || null,
          vendor_load_out: form.vendorLoadOut.trim() || null,

          rsvp_enabled: form.rsvpEnabled,
          show_guest_list: form.showGuestList,
          rsvp_capacity: form.rsvpCapacity ? parseInt(form.rsvpCapacity, 10) : null,
        },
      };

      const saved = isEdit
        ? await api(`/api/events/${initialEvent.id}`, { method: "PATCH", body: payload })
        : await api("/api/events", { method: "POST", body: payload });

      const uploadSlides = slides.filter((s) => s.kind !== "link");
      const hadCarousel = (initialEvent?.carouselImages || []).length > 0;
      if (uploadSlides.length > 0 || hadCarousel) {
        const fd = new FormData();
        let fileIndex = 0;
        uploadSlides.forEach((slide) => {
          if (slide.kind === "existing") {
            fd.append("layout[]", `existing:${slide.id}`);
          } else {
            fd.append("layout[]", `new:${fileIndex}`);
            fd.append("files[]", slide.file, slide.file.name || `slide-${fileIndex + 1}.jpg`);
            fileIndex += 1;
          }
        });
        if (uploadSlides.length === 0) fd.append("layout[]", "");
        try {
          await api(`/api/events/${saved.id}/carousel`, { method: "PUT", body: fd });
        } catch (uploadErr) {
          const message = `Your event was saved, but the images didn't upload (${uploadErr?.message || "try again"}). Add them again below and save.`;
          if (isEdit) {
            setError(message);
            return;
          }
          // New event: it already exists, so send the organizer to edit it and show the warning there
          try {
            sessionStorage.setItem("vehndr_event_notice", message);
          } catch (_) {
            // ignore storage errors
          }
          router.push(`/events/${saved.id}/edit`);
          return;
        }
      }

      router.push(`/events/${saved.id}`);
    } catch (err) {
      setError(err?.message || "Could not save event. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="clay-home-experiment min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)] pb-24">
      <div className="mx-auto max-w-4xl px-4 pt-5 sm:px-6 sm:pt-8">
        <div className="mb-4 flex items-center justify-between gap-3">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--gray-600)] hover:text-[var(--gray-900)]"
          >
            ← {backLabel}
          </Link>
          <span className="rounded-full border border-black/10 bg-white/80 px-3 py-1 text-[11px] font-semibold text-[var(--gray-600)]">
            {isEdit ? "Editing event" : "Draft preview"}
          </span>
        </div>

        {error ? (
          <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
          {/* Partiful-style Hero with 4:5 Instagram Carousel Infographic */}
          <section className="vehndr-glass-panel relative !rounded-[26px] p-5 sm:p-6">
            <div className="grid grid-cols-1 items-center gap-6 sm:grid-cols-[260px_1fr] md:grid-cols-[300px_1fr]">
              <CarouselEditor slides={slides} onChange={setSlides} />

              {/* Event Type + Title */}
              <div className="flex flex-col items-start gap-3">
                <select
                  value={form.category}
                  onChange={(e) => setField("category", e.target.value)}
                  aria-label="Event type"
                  className="rounded-full border border-black/10 bg-white/85 px-3.5 py-1.5 text-xs font-semibold text-[var(--gray-800)] outline-none focus:border-[var(--gray-900)]"
                >
                  <option value="">+ Event type</option>
                  {EVENT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setField("name", e.target.value)}
                  placeholder="Untitled Event…"
                  className="w-full bg-transparent font-display text-[30px] leading-tight tracking-tight text-[var(--gray-900)] placeholder:text-[var(--gray-400)] outline-none sm:text-[42px]"
                />

                <p className="text-sm text-[var(--gray-500)]">
                  Upload up to 10 flyers or Instagram carousel slides (4:5 portrait) so guests and vendors see all the details at a glance.
                </p>
              </div>
            </div>
          </section>

          {/* Quick Facts Card — mirrors the live Event page quick facts */}
          <section className="vehndr-glass-panel relative !rounded-[22px] p-4 sm:p-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-[16px] bg-white/75 p-3">
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-[var(--gray-500)]">
                  Starts *
                </label>
                <input
                  type="datetime-local"
                  required
                  value={form.startDate}
                  onChange={(e) => setField("startDate", e.target.value)}
                  className="mt-1 w-full bg-transparent text-sm font-semibold text-[var(--gray-900)] outline-none"
                />
              </div>

              <div className="rounded-[16px] bg-white/75 p-3">
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-[var(--gray-500)]">
                  Ends
                </label>
                <input
                  type="datetime-local"
                  value={form.endDate}
                  onChange={(e) => setField("endDate", e.target.value)}
                  className="mt-1 w-full bg-transparent text-sm font-semibold text-[var(--gray-900)] outline-none"
                />
              </div>

              <div className="rounded-[16px] bg-white/75 p-3">
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-[var(--gray-500)]">
                  Location
                </label>
                <input
                  type="text"
                  value={form.location}
                  onChange={(e) => setField("location", e.target.value)}
                  placeholder="City or venue name"
                  className="mt-1 w-full bg-transparent text-sm font-semibold text-[var(--gray-900)] placeholder:font-normal placeholder:text-[var(--gray-400)] outline-none"
                />
              </div>

              <div className="rounded-[16px] bg-white/75 p-3">
                <label className="block text-[11px] font-semibold uppercase tracking-wide text-[var(--gray-500)]">
                  Expected guests
                </label>
                <input
                  type="number"
                  min="0"
                  value={form.attendees}
                  onChange={(e) => setField("attendees", e.target.value)}
                  placeholder="e.g. 250"
                  className="mt-1 w-full bg-transparent text-sm font-semibold text-[var(--gray-900)] placeholder:font-normal placeholder:text-[var(--gray-400)] outline-none"
                />
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-[16px] bg-white/65 px-3.5 py-2.5">
              <input
                type="text"
                value={form.streetAddress}
                onChange={(e) => setField("streetAddress", e.target.value)}
                placeholder="Optional street address…"
                className="min-w-[180px] flex-1 bg-transparent text-xs text-[var(--gray-700)] placeholder:text-[var(--gray-400)] outline-none"
              />
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--gray-800)]">
                <input
                  type="checkbox"
                  checked={form.isPublic}
                  onChange={(e) => {
                    if (e.target.checked) {
                      setShowPublicConfirm(true);
                    } else {
                      setField("isPublic", false);
                    }
                  }}
                  className="h-4 w-4 accent-[var(--gray-900)]"
                />
                Public event
              </label>
            </div>
          </section>

          {/* About this event — mirrors the live Event page About card */}
          <section className="vehndr-glass-panel relative !rounded-[22px] p-5 sm:p-6">
            <h2 className="mb-2 text-[17px] font-bold text-[var(--gray-900)]">About this event</h2>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setField("description", e.target.value)}
              placeholder="Write a short description, lineup, schedule highlights, or anything guests should know…"
              className="w-full resize-y rounded-xl bg-white/60 p-3 text-[15px] leading-relaxed text-[var(--gray-800)] placeholder:text-[var(--gray-400)] outline-none focus:bg-white/90"
            />
          </section>

          {/* RSVP & Guest List Card */}
          <section className="vehndr-glass-panel relative !rounded-[22px] p-5 sm:p-6">
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <div>
                <h2 className="text-[17px] font-bold text-[var(--gray-900)]">RSVP &amp; Guest List</h2>
                <p className="text-xs text-[var(--gray-500)]">Let guests sign in to RSVP Going, Maybe, or Can&apos;t go</p>
              </div>
              <input
                type="checkbox"
                checked={form.rsvpEnabled}
                onChange={(e) => setField("rsvpEnabled", e.target.checked)}
                className="h-5 w-5 accent-[var(--gray-900)]"
              />
            </label>

            {form.rsvpEnabled ? (
              <div className="mt-4 grid grid-cols-1 gap-3 border-t border-black/5 pt-4 sm:grid-cols-2">
                <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-white/75 px-3.5 py-2.5 text-sm font-medium text-[var(--gray-800)]">
                  <input
                    type="checkbox"
                    checked={form.showGuestList}
                    onChange={(e) => setField("showGuestList", e.target.checked)}
                    className="h-4 w-4 accent-[var(--gray-900)]"
                  />
                  Show guest list to signed-in guests
                </label>
                <input
                  type="number"
                  min="1"
                  value={form.rsvpCapacity}
                  onChange={(e) => setField("rsvpCapacity", e.target.value)}
                  placeholder="Optional RSVP capacity"
                  className="rounded-xl border border-black/10 bg-white/85 px-3.5 py-2.5 text-sm text-[var(--gray-900)] outline-none"
                />
              </div>
            ) : null}
          </section>

          {/* Vendor Details & Applications Card (Admins & Organizers) */}
          {canAcceptVendors ? (
            <section className="vehndr-glass-panel relative !rounded-[22px] p-5 sm:p-6">
              <label className="flex cursor-pointer items-center justify-between gap-3">
                <div>
                  <h2 className="text-[17px] font-bold text-[var(--gray-900)]">Vendor details &amp; applications</h2>
                  <p className="text-xs text-[var(--gray-500)]">
                    Accept vendor applications and share setup info (hidden behind sign-in on the live page)
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={form.acceptingVendors}
                  onChange={(e) => setField("acceptingVendors", e.target.checked)}
                  className="h-5 w-5 accent-[var(--gray-900)]"
                />
              </label>

              {form.acceptingVendors ? (
                <div className="mt-4 space-y-4 border-t border-black/5 pt-4">
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: "vehndr", label: "Apply on Vehndr" },
                      { id: "external", label: "External link" },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setField("applyMethod", opt.id)}
                        className={`rounded-xl border px-3 py-2 text-sm font-semibold transition ${
                          form.applyMethod === opt.id
                            ? "border-[var(--gray-900)] bg-[var(--gray-900)] text-white"
                            : "border-black/10 bg-white/75 text-[var(--gray-700)]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {form.applyMethod === "external" ? (
                    <input
                      type="url"
                      value={form.vendorApplicationUrl}
                      onChange={(e) => setField("vendorApplicationUrl", e.target.value)}
                      placeholder="External application URL (https://...)"
                      className="w-full rounded-xl border border-black/10 bg-white/85 px-3.5 py-2.5 text-sm text-[var(--gray-900)] outline-none"
                    />
                  ) : null}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <input
                      type="number"
                      min="0"
                      value={form.vendorFeeDollars}
                      onChange={(e) => setField("vendorFeeDollars", e.target.value)}
                      placeholder="Vendor fee ($)"
                      className="rounded-xl border border-black/10 bg-white/85 px-3.5 py-2.5 text-sm text-[var(--gray-900)] outline-none"
                    />
                    <input
                      type="text"
                      value={form.vendorFeeNote}
                      onChange={(e) => setField("vendorFeeNote", e.target.value)}
                      placeholder="Fee note (Free, Host pays…)"
                      className="rounded-xl border border-black/10 bg-white/85 px-3.5 py-2.5 text-sm text-[var(--gray-900)] outline-none"
                    />
                    <input
                      type="number"
                      min="1"
                      value={form.vendorSpots}
                      onChange={(e) => setField("vendorSpots", e.target.value)}
                      placeholder="Vendor spots"
                      className="rounded-xl border border-black/10 bg-white/85 px-3.5 py-2.5 text-sm text-[var(--gray-900)] outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[var(--gray-500)]">Application deadline</label>
                      <input
                        type="date"
                        value={form.vendorApplicationDeadline}
                        onChange={(e) => setField("vendorApplicationDeadline", e.target.value)}
                        className="w-full rounded-xl border border-black/10 bg-white/85 px-3.5 py-2 text-sm text-[var(--gray-900)] outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[var(--gray-500)]">Booth / space size</label>
                      <input
                        type="text"
                        value={form.boothSize}
                        onChange={(e) => setField("boothSize", e.target.value)}
                        placeholder="e.g. 10x10"
                        className="w-full rounded-xl border border-black/10 bg-white/85 px-3.5 py-2 text-sm text-[var(--gray-900)] outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[var(--gray-500)]">Setting</label>
                      <select
                        value={form.indoorOutdoor}
                        onChange={(e) => setField("indoorOutdoor", e.target.value)}
                        className="w-full rounded-xl border border-black/10 bg-white/85 px-2.5 py-2 text-xs text-[var(--gray-900)]"
                      >
                        <option value="">Not specified</option>
                        <option value="indoor">Indoor</option>
                        <option value="outdoor">Outdoor</option>
                        <option value="both">Both</option>
                      </select>
                    </div>
                    {[
                      { key: "accessToPower", label: "Power" },
                      { key: "accessToWater", label: "Water" },
                      { key: "wifiAvailability", label: "Wi-Fi" },
                      { key: "canopyAllowed", label: "Canopy" },
                      { key: "parkingAvailable", label: "Parking" },
                      { key: "securityPresence", label: "Security" },
                    ].map((item) => (
                      <div key={item.key}>
                        <label className="mb-1 block text-[11px] font-semibold text-[var(--gray-500)]">{item.label}</label>
                        <select
                          value={form[item.key]}
                          onChange={(e) => setField(item.key, e.target.value)}
                          className="w-full rounded-xl border border-black/10 bg-white/85 px-2.5 py-2 text-xs text-[var(--gray-900)]"
                        >
                          {YES_NO_OPTIONS.map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      value={form.vendorLoadIn}
                      onChange={(e) => setField("vendorLoadIn", e.target.value)}
                      placeholder="Load-in time (e.g. 8:00 AM)"
                      className="rounded-xl border border-black/10 bg-white/85 px-3.5 py-2 text-sm text-[var(--gray-900)] outline-none"
                    />
                    <input
                      type="text"
                      value={form.vendorLoadOut}
                      onChange={(e) => setField("vendorLoadOut", e.target.value)}
                      placeholder="Load-out time (e.g. 6:00 PM)"
                      className="rounded-xl border border-black/10 bg-white/85 px-3.5 py-2 text-sm text-[var(--gray-900)] outline-none"
                    />
                  </div>

                  <textarea
                    rows={3}
                    value={form.vendorRequirements}
                    onChange={(e) => setField("vendorRequirements", e.target.value)}
                    placeholder="What's included & vendor requirements (tables provided, COI, bring your own tent…)"
                    className="w-full rounded-xl border border-black/10 bg-white/85 px-3.5 py-2.5 text-sm text-[var(--gray-900)] outline-none"
                  />

                  <div className="flex flex-wrap gap-4">
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--gray-800)]">
                      <input
                        type="checkbox"
                        checked={form.requiresCoi}
                        onChange={(e) => setField("requiresCoi", e.target.checked)}
                        className="h-4 w-4 accent-[var(--gray-900)]"
                      />
                      COI required
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--gray-800)]">
                      <input
                        type="checkbox"
                        checked={form.listForVendors}
                        onChange={(e) => setField("listForVendors", e.target.checked)}
                        className="h-4 w-4 accent-[var(--gray-900)]"
                      />
                      Show in Vendor Opportunities even if private
                    </label>
                  </div>
                </div>
              ) : null}
            </section>
          ) : null}

          {/* Sticky bottom Publish bar */}
          <div className="sticky bottom-4 z-20 flex items-center justify-end gap-3 rounded-full border border-black/10 bg-white/90 px-4 py-2.5 shadow-[0_10px_30px_rgba(20,30,50,0.14)] backdrop-blur-md">
            <Link
              href={backHref}
              className="rounded-full px-4 py-2 text-xs font-semibold text-[var(--gray-600)] hover:text-[var(--gray-900)]"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-[var(--gray-900)] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-black disabled:opacity-50"
            >
              {saving ? "Saving…" : isEdit ? "Save Changes" : "Publish Event"}
            </button>
          </div>
        </form>
      </div>

      {showPublicConfirm ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="public-confirm-title"
        >
          <div className="w-full max-w-sm rounded-[22px] border border-black/10 bg-white p-5 shadow-2xl">
            <h3 id="public-confirm-title" className="text-base font-bold text-[var(--gray-900)]">
              Make this event public?
            </h3>
            <p className="mt-1.5 text-sm text-[var(--gray-600)]">
              Public events show up on the Vehndr Events page for anyone to see. Keep this off for private events like weddings or parties.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPublicConfirm(false)}
                className="rounded-full border border-black/10 bg-white px-4 py-2 text-xs font-semibold text-[var(--gray-700)] hover:bg-[var(--gray-50)]"
              >
                Keep private
              </button>
              <button
                type="button"
                onClick={() => {
                  setField("isPublic", true);
                  setShowPublicConfirm(false);
                }}
                className="rounded-full bg-[var(--gray-900)] px-4 py-2 text-xs font-semibold text-white hover:bg-black"
              >
                Yes, make it public
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
