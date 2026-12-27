"use client";

import { useMemo, useState } from "react";

const ZONES = [
  { id: "eastern", label: "Eastern", short: "ET", timeZone: "America/New_York" },
  { id: "central", label: "Central", short: "CT", timeZone: "America/Chicago" },
  { id: "pacific", label: "Pacific", short: "PT", timeZone: "America/Los_Angeles" },
];

function defaultZoneId() {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  if (zone.includes("New_York") || zone.includes("Detroit") || zone.includes("Toronto")) return "eastern";
  if (zone.includes("Los_Angeles") || zone.includes("Vancouver")) return "pacific";
  return "central";
}

function parseInstant(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatInZone(date, timeZone, options) {
  return new Intl.DateTimeFormat("en-US", { timeZone, ...options }).format(date);
}

function calendarStamp(date) {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function escapeIcs(value) {
  return String(value || "")
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

export default function EventWhenCard({ event }) {
  const startMs = parseInstant(event?.startDate)?.getTime() ?? null;
  const endMs = parseInstant(event?.endDate)?.getTime() ?? null;
  const start = startMs ? new Date(startMs) : null;
  const end = endMs ? new Date(endMs) : startMs ? new Date(startMs + 2 * 60 * 60 * 1000) : null;
  const [zoneId, setZoneId] = useState(defaultZoneId);
  const zone = ZONES.find((item) => item.id === zoneId) || ZONES[1];

  const dateLabel = start
    ? formatInZone(start, zone.timeZone, { weekday: "long", month: "long", day: "numeric", year: "numeric" })
    : "";
  const startTime = start
    ? formatInZone(start, zone.timeZone, { hour: "numeric", minute: "2-digit" })
    : "";
  const endTime = end
    ? formatInZone(end, zone.timeZone, { hour: "numeric", minute: "2-digit" })
    : "";
  const sameDay =
    start && end
      ? formatInZone(start, zone.timeZone, { year: "numeric", month: "numeric", day: "numeric" }) ===
        formatInZone(end, zone.timeZone, { year: "numeric", month: "numeric", day: "numeric" })
      : true;
  const endDateLabel =
    end && !sameDay
      ? formatInZone(end, zone.timeZone, { weekday: "long", month: "long", day: "numeric", year: "numeric" })
      : "";

  const calendar = useMemo(() => {
    const start = startMs ? new Date(startMs) : null;
    const end = endMs ? new Date(endMs) : startMs ? new Date(startMs + 2 * 60 * 60 * 1000) : null;
    if (!start || !end) return null;
    const title = event?.name || "Vehndr event";
    const location = event?.streetAddress || event?.location || "";
    const details = event?.description || "";
    const dates = `${calendarStamp(start)}/${calendarStamp(end)}`;
    const google = new URL("https://calendar.google.com/calendar/render");
    google.searchParams.set("action", "TEMPLATE");
    google.searchParams.set("text", title);
    google.searchParams.set("dates", dates);
    if (details) google.searchParams.set("details", details);
    if (location) google.searchParams.set("location", location);

    const outlook = new URL("https://outlook.live.com/calendar/0/deeplink/compose");
    outlook.searchParams.set("path", "/calendar/action/compose");
    outlook.searchParams.set("rru", "addevent");
    outlook.searchParams.set("subject", title);
    outlook.searchParams.set("startdt", start.toISOString());
    outlook.searchParams.set("enddt", end.toISOString());
    if (details) outlook.searchParams.set("body", details);
    if (location) outlook.searchParams.set("location", location);

    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Vehndr//Event//EN",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "BEGIN:VEVENT",
      `UID:vehndr-event-${event?.id || "event"}@vehndr.com`,
      `DTSTAMP:${calendarStamp(new Date())}`,
      `DTSTART:${calendarStamp(start)}`,
      `DTEND:${calendarStamp(end)}`,
      `SUMMARY:${escapeIcs(title)}`,
      location ? `LOCATION:${escapeIcs(location)}` : null,
      details ? `DESCRIPTION:${escapeIcs(details)}` : null,
      "END:VEVENT",
      "END:VCALENDAR",
    ]
      .filter(Boolean)
      .join("\r\n");

    return { google: google.toString(), outlook: outlook.toString(), ics, title };
  }, [startMs, endMs, event]);

  if (!start) return null;

  const downloadIcs = () => {
    if (!calendar) return;
    const blob = new Blob([calendar.ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${(calendar.title || "event").replace(/[^\w]+/g, "-").toLowerCase()}.ics`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="vehndr-glass-panel relative !rounded-[14px] p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--gray-500)]">When</p>
          <p className="mt-1 text-[17px] font-bold text-[var(--gray-900)]">{dateLabel}</p>
          {endDateLabel ? (
            <p className="text-[15px] font-semibold text-[var(--gray-700)]">to {endDateLabel}</p>
          ) : null}
          <p className="mt-1 text-[15px] text-[var(--gray-700)]">
            Starts at {startTime} {zone.short}
            {endTime ? ` · Ends at ${endTime} ${zone.short}` : ""}
          </p>
        </div>

        <div className="inline-flex self-start rounded-full border border-black/10 bg-white/80 p-1">
          {ZONES.map((item) => {
            const active = item.id === zone.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setZoneId(item.id)}
                className={`rounded-full px-3 py-1.5 text-[12px] font-semibold transition ${
                  active ? "bg-[var(--gray-900)] text-white" : "text-[var(--gray-600)] hover:text-[var(--gray-900)]"
                }`}
                aria-pressed={active}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {calendar ? (
        <div className="mt-4 border-t border-black/5 pt-4">
          <p className="mb-2 text-[12px] font-semibold text-[var(--gray-500)]">Add to calendar</p>
          <div className="flex flex-wrap gap-2">
            <a
              href={calendar.google}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white/85 px-3.5 py-2 text-[13px] font-semibold text-[var(--gray-800)] hover:bg-white"
            >
              <CalendarMark label="G" />
              Google
            </a>
            <button
              type="button"
              onClick={downloadIcs}
              className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white/85 px-3.5 py-2 text-[13px] font-semibold text-[var(--gray-800)] hover:bg-white"
            >
              <CalendarMark label="A" />
              Apple
            </button>
            <a
              href={calendar.outlook}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white/85 px-3.5 py-2 text-[13px] font-semibold text-[var(--gray-800)] hover:bg-white"
            >
              <CalendarMark label="O" />
              Outlook
            </a>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function CalendarMark({ label }) {
  return (
    <span className="inline-flex h-6 w-6 items-center justify-center rounded-[7px] bg-[var(--gray-900)] text-[11px] font-bold text-white">
      {label}
    </span>
  );
}
