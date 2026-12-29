"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "../../services/api";
import { useAuth } from "../../contexts/AuthContext";
import CarouselEditor, { makeSlideKey } from "./CarouselEditor";
import AddressAutocomplete from "../AddressAutocomplete";
import { VENDOR_ARRANGEMENTS, readDealNote, resolveVendorArrangement, writeDealNote } from "../../utils/vendorDeal";
import EventQuestionnaireEditor from "./EventQuestionnaireEditor";
import { LINK_ICONS, normalizeEventLinks, packEventDescription, suggestLinkIcon, unpackEventLinks } from "../../utils/eventLinks";
import EventDeleteButton from "./EventDeleteButton";
import { scheduleLineFromFormFields } from "../../utils/eventDisplay";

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

const TIME_SLOTS = (() => {
  const slots = [];
  for (let h = 0; h < 24; h += 1) {
    for (const m of [0, 30]) {
      const hour = h % 12 || 12;
      const period = h < 12 ? "AM" : "PM";
      slots.push({
        label: `${hour}:${m.toString().padStart(2, "0")} ${period}`,
        value: `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`,
      });
    }
  }
  return slots;
})();

const CHIP_YES_NO = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];
const CHIP_YES_NO_LTD = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
  { value: "limited", label: "Limited" },
];
const CHIP_INDOOR_OUT = [
  { value: "indoor", label: "Indoor" },
  { value: "outdoor", label: "Outdoor" },
  { value: "both", label: "Both" },
];

function FieldLabel({ children, required, hint }) {
  return (
    <div className="mb-1.5">
      <label className="block text-sm font-semibold text-[var(--gray-800)]">
        {children}
        {required ? <span className="ml-0.5 text-[var(--coral-500)]">*</span> : null}
      </label>
      {hint ? <p className="mt-0.5 text-xs leading-snug text-[var(--gray-400)]">{hint}</p> : null}
    </div>
  );
}

function ChipGroup({ value, onChange, options }) {
  return (
    <div className="mt-0.5 flex flex-wrap gap-2">
      {options.map((opt) => {
        const selected = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(selected ? "" : opt.value)}
            className={`clay-btn rounded-full px-3.5 py-1.5 text-xs font-semibold ${selected ? "clay-btn-active" : ""}`}
          >
            <span className="relative z-[1]">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function Toggle({ checked, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-[26px] w-[46px] flex-shrink-0 cursor-pointer rounded-full transition-all duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-[var(--gray-400)] focus:ring-offset-2 ${
        checked
          ? "bg-[linear-gradient(180deg,#3a3a3a_0%,#111_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_2px_6px_rgba(0,0,0,0.2)]"
          : "bg-[var(--gray-200)]"
      }`}
    >
      <span
        className={`mt-[2px] inline-block h-[22px] w-[22px] transform rounded-full bg-white shadow-sm ring-0 transition-all duration-200 ease-in-out ${
          checked ? "translate-x-[22px]" : "translate-x-[2px]"
        }`}
      />
    </button>
  );
}

function splitDateTime(val) {
  if (!val) return { day: "", time: "" };
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return { day: "", time: "" };
  const pad = (n) => String(n).padStart(2, "0");
  const minutes = d.getMinutes();
  const snapped = minutes < 15 ? "00" : minutes < 45 ? "30" : "00";
  const hour = minutes >= 45 ? (d.getHours() + 1) % 24 : d.getHours();
  return {
    day: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(hour)}:${snapped}`,
  };
}

function combineDateTime(day, time) {
  if (!day) return null;
  const clock = time || "00:00";
  const d = new Date(`${day}T${clock}:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function startOfLocalDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Live hint from the form — not the last server snapshot (avoids scary false warnings). */
function vendorOpportunityHint(form, canAcceptVendors) {
  if (!canAcceptVendors) return null;

  const accepting = form.acceptingVendors || (!form.isPublic && form.listForVendors);
  const tips = [];
  if (!accepting) {
    tips.push("Turn on “Accept vendor applications” (private events also need this).");
  }

  const endIso = combineDateTime(form.endDay || form.startDay, form.endTime || form.startTime);
  if (endIso) {
    const endAt = new Date(endIso);
    if (!Number.isNaN(endAt.getTime()) && endAt < startOfLocalDay(new Date())) {
      tips.push("The event end date is in the past — set a future end date and save.");
    }
  } else if (form.startDay) {
    tips.push("Add an end date and time for the event.");
  }

  if (form.vendorApplicationDeadline) {
    const deadline = new Date(`${form.vendorApplicationDeadline}T12:00:00`);
    if (!Number.isNaN(deadline.getTime()) && deadline < startOfLocalDay(new Date())) {
      tips.push("The vendor application deadline has passed — clear it or pick a future date.");
    }
  }

  return tips.length ? tips.join(" ") : null;
}

function loadTimeOptions(current) {
  const labels = TIME_SLOTS.map((s) => s.label);
  if (current && !labels.includes(current)) return [current, ...labels];
  return labels;
}

function formatLoadDate(day) {
  if (!day) return "";
  const date = new Date(`${day}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function splitLoadValue(value) {
  const text = String(value || "").trim();
  if (!text) return { day: "", time: "" };
  const labeled = text.match(/^([A-Z][a-z]{2} \d{1,2}, \d{4})(?: · (.+))?$/);
  if (labeled) {
    const parsed = new Date(`${labeled[1]} 12:00:00`);
    if (!Number.isNaN(parsed.getTime())) {
      const pad = (n) => String(n).padStart(2, "0");
      return {
        day: `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}`,
        time: labeled[2] || "",
      };
    }
  }
  const iso = text.match(/^(\d{4}-\d{2}-\d{2})(?:[ T](.+))?$/);
  if (iso) return { day: iso[1], time: iso[2] || "" };
  return { day: "", time: text };
}

function combineLoadValue(day, time) {
  const dateLabel = formatLoadDate(day);
  if (dateLabel && time) return `${dateLabel} · ${time}`;
  return dateLabel || time || null;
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
  const canDeleteEvent = isEdit && canAcceptVendors;
  const [form, setForm] = useState(() => ({
    name: initialEvent?.name || "",
    description: unpackEventLinks(initialEvent)?.description || "",
    links: unpackEventLinks(initialEvent)?.customLinks || [],
    address: initialEvent?.streetAddress || initialEvent?.location || "",
    startDay: splitDateTime(initialEvent?.startDate).day,
    startTime: splitDateTime(initialEvent?.startDate).time || "18:00",
    endDay: splitDateTime(initialEvent?.endDate).day,
    endTime: splitDateTime(initialEvent?.endDate).time || "22:00",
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
    vendorArrangement: resolveVendorArrangement(initialEvent),
    vendorFeeDollars: initialEvent?.vendorFeeCents ? String(initialEvent.vendorFeeCents / 100) : "",
    vendorFeeNote: readDealNote(initialEvent?.vendorFeeNote).note,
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
    vendorLoadInDate: splitLoadValue(initialEvent?.vendorLoadIn).day,
    vendorLoadIn: splitLoadValue(initialEvent?.vendorLoadIn).time,
    vendorLoadOutDate: splitLoadValue(initialEvent?.vendorLoadOut).day,
    vendorLoadOut: splitLoadValue(initialEvent?.vendorLoadOut).time,

    // RSVPs
    rsvpEnabled: Boolean(initialEvent?.rsvpEnabled),
    showGuestList: initialEvent?.showGuestList ?? true,
    rsvpCapacity: initialEvent?.rsvpCapacity ? String(initialEvent.rsvpCapacity) : "",
  }));

  const [slides, setSlides] = useState(() => {
    const initial = [];
    const link = initialEvent?.image || initialEvent?.coverImage;
    if (link && !String(link).startsWith("data:")) {
      initial.push({ key: makeSlideKey(), kind: "link", url: link });
    }
    (initialEvent?.carouselImages || []).forEach((img) => {
      initial.push({ key: makeSlideKey(), kind: "existing", id: img.id, url: img.url });
    });
    return initial;
  });
  const schedulePreview = useMemo(
    () => scheduleLineFromFormFields(form),
    [form.startDay, form.startTime, form.endDay, form.endTime]
  );

  const [showPublicConfirm, setShowPublicConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [descriptionOpen, setDescriptionOpen] = useState(true);
  const [vendorOpen, setVendorOpen] = useState(Boolean(initialEvent?.acceptingVendors));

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
    if (!form.name.trim() || !form.startDay || !form.startTime) {
      setError("Please add an event title, start date, and start time.");
      return;
    }
    if (form.vendorApplicationDeadline) {
      const deadline = new Date(`${form.vendorApplicationDeadline}T12:00:00`);
      if (!Number.isNaN(deadline.getTime()) && deadline < startOfLocalDay(new Date())) {
        setError(
          "The vendor application deadline is in the past, so vendors won’t see this event. Clear that date or choose a future day."
        );
        return;
      }
    }

    setSaving(true);
    setError("");
    try {
      const feeNum = parseFloat(form.vendorFeeDollars);
      const vendorsActive =
        canAcceptVendors && (form.acceptingVendors || (!form.isPublic && form.listForVendors));
      const vendorProgramFields = canAcceptVendors
        ? {
            accepting_vendors: vendorsActive,
            vendor_application_url:
              vendorsActive && form.applyMethod === "external"
                ? form.vendorApplicationUrl.trim() || null
                : null,
            vendor_application_deadline: vendorsActive ? form.vendorApplicationDeadline || null : null,
            vendor_arrangement: vendorsActive ? form.vendorArrangement || null : null,
            vendor_fee_cents:
              vendorsActive && form.vendorArrangement === "no_fees"
                ? 0
                : vendorsActive && Number.isFinite(feeNum)
                  ? Math.round(feeNum * 100)
                  : null,
            vendor_fee_note: vendorsActive ? writeDealNote(form.vendorArrangement, form.vendorFeeNote) : null,
            vendor_spots:
              vendorsActive && form.vendorSpots ? parseInt(form.vendorSpots, 10) : null,
            vendor_requirements: vendorsActive ? form.vendorRequirements.trim() || null : null,
            list_for_vendors: form.isPublic ? true : vendorsActive,
          }
        : {};

      const payload = {
        event: {
          name: form.name.trim(),
          description: packEventDescription(form.description, form.links),
          custom_links: normalizeEventLinks(form.links),
          location: form.address.trim() || null,
          street_address: form.address.trim() || null,
          start_date: combineDateTime(form.startDay, form.startTime),
          end_date: combineDateTime(form.endDay || form.startDay, form.endTime || form.startTime),
          image: slides.find((s) => s.kind === "link")?.url || null,
          is_public: form.isPublic,
          category: form.category || null,
          event_type: form.category ? form.category.toLowerCase().replace(/[^a-z0-9]+/g, "-") : null,
          attendees: form.attendees ? parseInt(form.attendees, 10) : 0,
          status: form.status || "upcoming",

          ...vendorProgramFields,
          booth_size: form.boothSize.trim() || null,
          indoor_outdoor: form.indoorOutdoor || null,
          canopy_allowed: form.canopyAllowed || null,
          access_to_power: form.accessToPower || null,
          access_to_water: form.accessToWater || null,
          wifi_availability: form.wifiAvailability || null,
          parking_available: form.parkingAvailable || null,
          security_presence: form.securityPresence || null,
          requires_coi: form.requiresCoi,
          vendor_load_in: combineLoadValue(form.vendorLoadInDate, form.vendorLoadIn.trim()),
          vendor_load_out: combineLoadValue(form.vendorLoadOutDate, form.vendorLoadOut.trim()),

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
          <section className="vehndr-glass-panel relative !rounded-[26px] p-5 sm:p-6">
            <div className="grid grid-cols-1 items-start gap-5 sm:grid-cols-[minmax(0,380px)_1fr] sm:gap-6">
              <div className="event-polaroid mx-auto w-full sm:mx-0">
                <CarouselEditor slides={slides} onChange={setSlides} variant="polaroid" />
                {schedulePreview || form.streetAddress || form.location ? (
                  <div className="event-polaroid-caption">
                    {schedulePreview ? (
                      <p className="text-[12px] font-semibold leading-snug text-[var(--gray-900)]">{schedulePreview}</p>
                    ) : null}
                    {form.streetAddress || form.location ? (
                      <p className="mt-0.5 text-[11px] text-[var(--gray-500)] line-clamp-2">
                        {form.streetAddress || form.location}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>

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
                  The first image is the cover on your public event page. Add up to 10 photos (flyers, lineup, map, etc.).
                </p>
              </div>
            </div>
          </section>

          {/* Dates, times, and address — same controls as the proposal form */}
          <section className="vehndr-glass-panel event-address-card relative !rounded-[22px] p-4 sm:p-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel required>Start date</FieldLabel>
                <input
                  type="date"
                  required
                  value={form.startDay}
                  onChange={(e) => setField("startDay", e.target.value)}
                  className="input !rounded-[14px] !bg-white/80 !border-white/70"
                />
              </div>
              <div>
                <FieldLabel required>Start time</FieldLabel>
                <select
                  required
                  value={form.startTime}
                  onChange={(e) => setField("startTime", e.target.value)}
                  className="input !rounded-[14px] !bg-white/80 !border-white/70"
                >
                  {TIME_SLOTS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <FieldLabel>End date</FieldLabel>
                <input
                  type="date"
                  min={form.startDay || undefined}
                  value={form.endDay}
                  onChange={(e) => setField("endDay", e.target.value)}
                  className="input !rounded-[14px] !bg-white/80 !border-white/70"
                />
              </div>
              <div>
                <FieldLabel>End time</FieldLabel>
                <select
                  value={form.endTime}
                  onChange={(e) => setField("endTime", e.target.value)}
                  className="input !rounded-[14px] !bg-white/80 !border-white/70"
                >
                  {TIME_SLOTS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="event-address-field relative mt-4">
              <FieldLabel hint="Start typing, then pick a suggestion.">Event address</FieldLabel>
              <AddressAutocomplete
                value={form.address}
                onChange={(v) => setField("address", v)}
                placeholder="Start typing an address…"
              />
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel>Expected guests</FieldLabel>
                <input
                  type="number"
                  min="0"
                  value={form.attendees}
                  onChange={(e) => setField("attendees", e.target.value)}
                  placeholder="e.g. 250"
                  className="input !rounded-[14px] !bg-white/80 !border-white/70"
                />
              </div>
              <div className="flex items-end">
                <label className="flex h-[52px] w-full cursor-pointer items-center gap-2 rounded-[14px] border border-white/70 bg-white/80 px-4 text-sm font-semibold text-[var(--gray-800)]">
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
            </div>
          </section>

          <section className="vehndr-glass-panel relative !rounded-[22px] p-5 sm:p-6">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[17px] font-bold text-[var(--gray-900)]">Links</h2>
                <p className="text-xs text-[var(--gray-500)]">Add up to 3 links, like a playlist, registry, or parking info.</p>
              </div>
              {form.links.length < 3 ? (
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({
                    ...prev,
                    links: [...prev.links, { url: "", title: "", icon: "🔗", iconChosen: false }],
                  }))}
                  className="rounded-full bg-[var(--gray-900)] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Add link
                </button>
              ) : null}
            </div>

            {form.links.length === 0 ? (
              <p className="text-sm text-[var(--gray-500)]">No links yet.</p>
            ) : (
              <div className="space-y-3">
                {form.links.map((link, index) => (
                  <div key={index} className="rounded-[12px] border border-black/10 bg-white/70 p-3">
                    <div className="mb-2 flex flex-wrap gap-1.5">
                      {LINK_ICONS.map((icon) => (
                        <button
                          key={icon}
                          type="button"
                          onClick={() => setForm((prev) => ({
                            ...prev,
                            links: prev.links.map((item, itemIndex) => (
                              itemIndex === index ? { ...item, icon, iconChosen: true } : item
                            )),
                          }))}
                          className={`flex h-8 w-8 items-center justify-center rounded-[8px] text-base ${
                            link.icon === icon ? "bg-[var(--gray-900)]" : "bg-white"
                          }`}
                          aria-label={`Use ${icon} for this link`}
                        >
                          {icon}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        value={link.title}
                        onChange={(e) => setForm((prev) => ({
                          ...prev,
                          links: prev.links.map((item, itemIndex) => (
                            itemIndex === index ? { ...item, title: e.target.value } : item
                          )),
                        }))}
                        placeholder="Title, like Playlist"
                        className="input !rounded-[14px] !bg-white/80 !border-white/70"
                      />
                      <input
                        type="text"
                        inputMode="url"
                        autoCapitalize="off"
                        autoCorrect="off"
                        spellCheck={false}
                        value={link.url}
                        onChange={(e) => {
                          const url = e.target.value;
                          setForm((prev) => ({
                            ...prev,
                            links: prev.links.map((item, itemIndex) => (
                              itemIndex === index
                                ? { ...item, url, icon: item.iconChosen ? item.icon : suggestLinkIcon(url) }
                                : item
                            )),
                          }));
                        }}
                        placeholder="https://"
                        className="input !rounded-[14px] !bg-white/80 !border-white/70"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setForm((prev) => ({
                        ...prev,
                        links: prev.links.filter((_, itemIndex) => itemIndex !== index),
                      }))}
                      className="mt-2 text-xs font-semibold text-[var(--gray-500)] hover:text-[var(--gray-900)]"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* About this event — mirrors the live Event page About card */}
          <section className="vehndr-glass-panel relative !rounded-[22px] p-5 sm:p-6">
            <div className="mb-2 flex items-center justify-between gap-3">
              <h2 className="text-[17px] font-bold text-[var(--gray-900)]">About this event</h2>
              {form.description.trim() ? (
                <button
                  type="button"
                  onClick={() => setDescriptionOpen((open) => !open)}
                  className="text-xs font-semibold text-[var(--gray-600)] hover:text-[var(--gray-900)]"
                >
                  {descriptionOpen ? "Hide full description" : "Show full description"}
                </button>
              ) : null}
            </div>
            {descriptionOpen || !form.description.trim() ? (
              <textarea
                rows={descriptionOpen ? 6 : 3}
                value={form.description}
                onChange={(e) => setField("description", e.target.value)}
                placeholder="Write a short description, lineup, schedule highlights, or anything guests should know…"
                className="w-full resize-y rounded-xl bg-white/60 p-3 text-[15px] leading-relaxed text-[var(--gray-800)] placeholder:text-[var(--gray-400)] outline-none focus:bg-white/90"
              />
            ) : (
              <button
                type="button"
                onClick={() => setDescriptionOpen(true)}
                className="w-full rounded-xl bg-white/60 p-3 text-left"
              >
                <p className="line-clamp-2 text-[15px] leading-relaxed text-[var(--gray-700)]">{form.description}</p>
              </button>
            )}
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
              <button
                type="button"
                onClick={() => setVendorOpen((open) => !open)}
                className="flex w-full items-center justify-between gap-3 text-left"
                aria-expanded={vendorOpen}
              >
                <div>
                  <h2 className="text-[17px] font-bold text-[var(--gray-900)]">Vendor details &amp; applications</h2>
                  <p className="text-xs text-[var(--gray-500)]">
                    {form.acceptingVendors
                      ? "Accepting vendor applications"
                      : "Click to add vendor setup info and applications"}
                  </p>
                </div>
                <span
                  className={`text-[var(--gray-400)] transition-transform ${vendorOpen ? "rotate-90" : ""}`}
                  aria-hidden="true"
                >
                  ›
                </span>
              </button>

              {vendorOpen ? (
                <div className="mt-4 border-t border-black/5 pt-4">
                  {vendorOpportunityHint(form, canAcceptVendors) ? (
                    <p className="mb-4 rounded-[14px] border border-amber-200/80 bg-amber-50/90 px-3.5 py-2.5 text-xs leading-relaxed text-amber-950">
                      <span className="font-semibold">Not on Vendor Opportunities yet: </span>
                      {vendorOpportunityHint(form, canAcceptVendors)}
                    </p>
                  ) : canAcceptVendors &&
                    (form.acceptingVendors || (!form.isPublic && form.listForVendors)) ? (
                    <p className="mb-4 rounded-[14px] border border-emerald-200/80 bg-emerald-50/90 px-3.5 py-2.5 text-xs text-emerald-950">
                      After you save, vendors will see this on <strong>Vendor Opportunities</strong> (not the public
                      Events page if it is private).
                    </p>
                  ) : null}
                  <label className="flex cursor-pointer items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[var(--gray-800)]">Accept vendor applications</p>
                      <p className="text-xs text-[var(--gray-500)]">
                        Setup info stays hidden until someone signs in
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={form.acceptingVendors}
                      onChange={(e) => {
                        const on = e.target.checked;
                        setForm((prev) => ({
                          ...prev,
                          acceptingVendors: on,
                          listForVendors: on && !prev.isPublic ? true : on ? prev.listForVendors : prev.isPublic ? prev.listForVendors : false,
                        }));
                      }}
                      className="h-5 w-5 accent-[var(--gray-900)]"
                    />
                  </label>

                  {!form.isPublic ? (
                    <label className="mt-4 flex cursor-pointer items-start gap-2 rounded-[14px] border border-white/70 bg-white/75 px-3.5 py-3 text-sm font-semibold text-[var(--gray-800)]">
                      <input
                        type="checkbox"
                        checked={form.listForVendors}
                        onChange={(e) => {
                          const on = e.target.checked;
                          setForm((prev) => ({
                            ...prev,
                            listForVendors: on,
                            acceptingVendors: on ? true : prev.acceptingVendors,
                          }));
                          if (on) setVendorOpen(true);
                        }}
                        className="mt-0.5 h-4 w-4 accent-[var(--gray-900)]"
                      />
                      <span>
                        Show in Vendor Opportunities
                        <span className="mt-0.5 block text-xs font-normal text-[var(--gray-500)]">
                          Optional — private events with vendor applications on already appear in Vendor Opportunities.
                        </span>
                      </span>
                    </label>
                  ) : null}
                </div>
              ) : null}

              {vendorOpen && (form.acceptingVendors || (!form.isPublic && form.listForVendors)) ? (
                <div className="mt-4 space-y-5 border-t border-black/5 pt-4">
                  <div>
                    <FieldLabel>How vendors apply</FieldLabel>
                    <ChipGroup
                      value={form.applyMethod}
                      onChange={(v) => setField("applyMethod", v || "vehndr")}
                      options={[
                        { value: "vehndr", label: "Apply on Vehndr" },
                        { value: "external", label: "External link" },
                      ]}
                    />
                  </div>

                  {form.applyMethod === "external" ? (
                    <div>
                      <FieldLabel>Application link</FieldLabel>
                      <input
                        type="text"
                        inputMode="url"
                        autoCapitalize="off"
                        autoCorrect="off"
                        spellCheck={false}
                        value={form.vendorApplicationUrl}
                        onChange={(e) => setField("vendorApplicationUrl", e.target.value)}
                        placeholder="https://..."
                        className="input !rounded-[14px] !bg-white/80 !border-white/70"
                      />
                    </div>
                  ) : null}

                  {form.applyMethod !== "external" && isEdit ? (
                    <EventQuestionnaireEditor
                      eventId={initialEvent.id}
                      enabled={form.acceptingVendors || (!form.isPublic && form.listForVendors)}
                    />
                  ) : null}

                  <div>
                    <FieldLabel hint="Same choices as a booking proposal.">How vendors join</FieldLabel>
                    <div className="space-y-2">
                      {VENDOR_ARRANGEMENTS.map((type) => {
                        const selected = form.vendorArrangement === type.value;
                        return (
                          <button
                            key={type.value}
                            type="button"
                            onClick={() => {
                              setForm((prev) => ({
                                ...prev,
                                vendorArrangement: type.value,
                                vendorFeeDollars: type.value === "no_fees" ? "" : prev.vendorFeeDollars,
                              }));
                            }}
                            className={`w-full rounded-[12px] border px-3.5 py-3 text-left transition ${
                              selected
                                ? "border-[var(--gray-900)] bg-white"
                                : "border-black/10 bg-white/70 hover:bg-white"
                            }`}
                          >
                            <p className="text-sm font-semibold text-[var(--gray-900)]">{type.label}</p>
                            <p className="mt-0.5 text-xs text-[var(--gray-500)]">{type.description}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {form.vendorArrangement === "hiring_vendor" || form.vendorArrangement === "charges_fees" ? (
                    <div>
                      <FieldLabel
                        hint={
                          form.vendorArrangement === "hiring_vendor"
                            ? "Optional — helps vendors know what you can spend."
                            : "What a vendor pays to sell at this event."
                        }
                      >
                        {form.vendorArrangement === "hiring_vendor" ? "Your budget (USD)" : "Vending fee (USD)"}
                      </FieldLabel>
                      <input
                        type="number"
                        min="0"
                        value={form.vendorFeeDollars}
                        onChange={(e) => setField("vendorFeeDollars", e.target.value)}
                        placeholder={form.vendorArrangement === "hiring_vendor" ? "500" : "150"}
                        className="input !rounded-[14px] !bg-white/80 !border-white/70"
                      />
                    </div>
                  ) : null}

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <FieldLabel hint="Optional extra detail, like early-bird or sponsor notes.">Fee note</FieldLabel>
                      <input
                        type="text"
                        value={form.vendorFeeNote}
                        onChange={(e) => setField("vendorFeeNote", e.target.value)}
                        placeholder="Optional note"
                        className="input !rounded-[14px] !bg-white/80 !border-white/70"
                      />
                    </div>
                    <div>
                      <FieldLabel>Vendor spots</FieldLabel>
                      <input
                        type="number"
                        min="1"
                        value={form.vendorSpots}
                        onChange={(e) => setField("vendorSpots", e.target.value)}
                        placeholder="e.g. 20"
                        className="input !rounded-[14px] !bg-white/80 !border-white/70"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <FieldLabel hint="Optional. Past dates hide the event from Vendor Opportunities.">
                        Application deadline
                      </FieldLabel>
                      <input
                        type="date"
                        value={form.vendorApplicationDeadline}
                        onChange={(e) => setField("vendorApplicationDeadline", e.target.value)}
                        className="input !rounded-[14px] !bg-white/80 !border-white/70"
                      />
                    </div>
                    <div>
                      <FieldLabel>Booth / space size</FieldLabel>
                      <input
                        type="text"
                        value={form.boothSize}
                        onChange={(e) => setField("boothSize", e.target.value)}
                        placeholder="e.g. 10x10"
                        className="input !rounded-[14px] !bg-white/80 !border-white/70"
                      />
                    </div>
                  </div>

                  <div>
                    <FieldLabel>Indoor or outdoor?</FieldLabel>
                    <ChipGroup
                      value={form.indoorOutdoor}
                      onChange={(v) => setField("indoorOutdoor", v)}
                      options={CHIP_INDOOR_OUT}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <FieldLabel>Access to power?</FieldLabel>
                      <ChipGroup value={form.accessToPower} onChange={(v) => setField("accessToPower", v)} options={CHIP_YES_NO_LTD} />
                    </div>
                    <div>
                      <FieldLabel>Access to water?</FieldLabel>
                      <ChipGroup value={form.accessToWater} onChange={(v) => setField("accessToWater", v)} options={CHIP_YES_NO} />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <FieldLabel>Parking?</FieldLabel>
                      <ChipGroup value={form.parkingAvailable} onChange={(v) => setField("parkingAvailable", v)} options={CHIP_YES_NO_LTD} />
                    </div>
                    <div>
                      <FieldLabel>Canopy / tent OK?</FieldLabel>
                      <ChipGroup value={form.canopyAllowed} onChange={(v) => setField("canopyAllowed", v)} options={CHIP_YES_NO} />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <FieldLabel>Wi-Fi available?</FieldLabel>
                      <ChipGroup value={form.wifiAvailability} onChange={(v) => setField("wifiAvailability", v)} options={CHIP_YES_NO} />
                    </div>
                    <div>
                      <FieldLabel>Security on site?</FieldLabel>
                      <ChipGroup value={form.securityPresence} onChange={(v) => setField("securityPresence", v)} options={CHIP_YES_NO} />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <FieldLabel hint="Can be a different day than the event.">Vendor load-in</FieldLabel>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input
                          type="date"
                          value={form.vendorLoadInDate}
                          onChange={(e) => setField("vendorLoadInDate", e.target.value)}
                          className="input !rounded-[14px] !bg-white/80 !border-white/70"
                        />
                        <select
                          value={form.vendorLoadIn}
                          onChange={(e) => setField("vendorLoadIn", e.target.value)}
                          className="input !rounded-[14px] !bg-white/80 !border-white/70"
                        >
                          <option value="">Not set</option>
                          {loadTimeOptions(form.vendorLoadIn).map((label) => (
                            <option key={label} value={label}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div>
                      <FieldLabel hint="Can be a different day than the event.">Vendor load-out</FieldLabel>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input
                          type="date"
                          value={form.vendorLoadOutDate}
                          onChange={(e) => setField("vendorLoadOutDate", e.target.value)}
                          className="input !rounded-[14px] !bg-white/80 !border-white/70"
                        />
                        <select
                          value={form.vendorLoadOut}
                          onChange={(e) => setField("vendorLoadOut", e.target.value)}
                          className="input !rounded-[14px] !bg-white/80 !border-white/70"
                        >
                          <option value="">Not set</option>
                          {loadTimeOptions(form.vendorLoadOut).map((label) => (
                            <option key={label} value={label}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  <div>
                    <FieldLabel>Vendor requirements</FieldLabel>
                    <textarea
                      rows={3}
                      value={form.vendorRequirements}
                      onChange={(e) => setField("vendorRequirements", e.target.value)}
                      placeholder="What's included and what vendors need to bring…"
                      className="w-full resize-none rounded-[18px] border border-white/70 bg-white/80 px-4 py-3 text-sm leading-relaxed text-[var(--gray-900)] placeholder:text-[var(--gray-400)] outline-none"
                    />
                  </div>

                  <div
                    className={`flex cursor-pointer items-start justify-between gap-4 rounded-[18px] border p-4 transition-all ${
                      form.requiresCoi
                        ? "border-[var(--gray-900)] bg-white/80"
                        : "border-white/70 bg-white/60 hover:border-[var(--gray-300)]"
                    }`}
                    onClick={() => setField("requiresCoi", !form.requiresCoi)}
                  >
                    <div>
                      <p className="text-sm font-semibold text-[var(--gray-800)]">Certificate of Insurance required</p>
                      <p className="mt-0.5 text-xs leading-snug text-[var(--gray-400)]">
                        Vendors need proof of liability insurance.
                      </p>
                    </div>
                    <Toggle checked={form.requiresCoi} onChange={(v) => setField("requiresCoi", v)} />
                  </div>

                </div>
              ) : null}
            </section>
          ) : null}

          {canDeleteEvent ? (
            <div className="flex justify-start">
              <EventDeleteButton
                eventId={initialEvent.id}
                eventName={form.name || initialEvent.name}
                className="rounded-full px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
              />
            </div>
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
