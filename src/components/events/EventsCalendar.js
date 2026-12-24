"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAuth } from "../../contexts/AuthContext";
import { api } from "../../services/api";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const CHIP_COLORS = ["#e0f2fe", "#ede7ff", "#ffe3f2", "#fff1d6", "#dcfce7"];
const MAX_SPAN_DAYS = 31;

function parseDate(value) {
  if (!value) return null;
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function dayKey(date) {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function colorFor(id) {
  const str = String(id ?? "");
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  return CHIP_COLORS[hash % CHIP_COLORS.length];
}

export default function EventsCalendar({ events = [] }) {
  const { user, loading: authLoading } = useAuth();
  const [myEvents, setMyEvents] = useState([]);
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [todayKey, setTodayKey] = useState(null);
  const [selectedKey, setSelectedKey] = useState(null);

  const isOrganizer = user?.role === "coordinator" || user?.role === "admin";

  useEffect(() => {
    setTodayKey(dayKey(new Date()));
  }, []);

  useEffect(() => {
    if (authLoading || !isOrganizer) return;
    let active = true;
    api("/api/events/my_events")
      .then((data) => {
        if (active) setMyEvents(Array.isArray(data) ? data : data?.events || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [authLoading, isOrganizer]);

  const eventsByDay = useMemo(() => {
    const mineIds = new Set(myEvents.map((e) => String(e.id)));
    const merged = new Map();
    [...events, ...myEvents].forEach((e) => {
      if (e?.id != null) merged.set(String(e.id), e);
    });

    const map = {};
    merged.forEach((event, id) => {
      const start = parseDate(event.startDate);
      if (!start) return;
      const end = parseDate(event.endDate) || start;
      const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
      for (let i = 0; i < MAX_SPAN_DAYS && cursor <= end; i += 1) {
        const key = dayKey(cursor);
        if (!map[key]) map[key] = [];
        map[key].push({ ...event, isMine: mineIds.has(id) });
        cursor.setDate(cursor.getDate() + 1);
      }
    });
    return map;
  }, [events, myEvents]);

  const cells = useMemo(() => {
    const year = month.getFullYear();
    const m = month.getMonth();
    const firstWeekday = new Date(year, m, 1).getDay();
    const daysInMonth = new Date(year, m + 1, 0).getDate();
    const list = [];
    for (let i = 0; i < firstWeekday; i += 1) list.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) list.push(new Date(year, m, d));
    while (list.length % 7 !== 0) list.push(null);
    return list;
  }, [month]);

  const monthEventCount = useMemo(() => {
    const ids = new Set();
    cells.forEach((day) => {
      if (!day) return;
      (eventsByDay[dayKey(day)] || []).forEach((e) => ids.add(e.id));
    });
    return ids.size;
  }, [cells, eventsByDay]);

  const selectedEvents = selectedKey ? eventsByDay[selectedKey] || [] : [];
  const selectedDate = selectedKey
    ? cells.find((day) => day && dayKey(day) === selectedKey)
    : null;

  const goMonth = (delta) => {
    setMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
    setSelectedKey(null);
  };

  const goToday = () => {
    const now = new Date();
    setMonth(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedKey(dayKey(now));
  };

  return (
    <section className="vehndr-glass-panel relative !rounded-[24px] p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[var(--gray-900)]">
            {month.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
          </h2>
          <p className="text-xs text-[var(--gray-500)]">
            {monthEventCount} event{monthEventCount === 1 ? "" : "s"} this month
            {isOrganizer ? " · yours are outlined" : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={goToday}
            className="rounded-full border border-black/10 bg-white/80 px-3 py-1.5 text-xs font-semibold text-[var(--gray-800)] hover:bg-white"
          >
            Today
          </button>
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => goMonth(-1)}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-black/10 bg-white/80 hover:bg-white"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => goMonth(1)}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-black/10 bg-white/80 hover:bg-white"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="pb-1 text-center text-[10px] font-semibold uppercase tracking-wide text-[var(--gray-500)] sm:text-xs"
          >
            {day}
          </div>
        ))}

        {cells.map((day, index) => {
          if (!day) return <div key={`empty-${index}`} className="min-h-[52px] sm:min-h-[96px]" />;
          const key = dayKey(day);
          const dayEvents = eventsByDay[key] || [];
          const isToday = key === todayKey;
          const isSelected = key === selectedKey;

          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelectedKey(isSelected ? null : key)}
              className={`flex min-h-[52px] flex-col items-stretch rounded-xl border p-1 text-left transition-colors sm:min-h-[96px] sm:p-1.5 ${
                isSelected
                  ? "border-[var(--gray-900)] bg-white"
                  : "border-white/70 bg-white/55 hover:bg-white/85"
              }`}
            >
              <span
                className={`mb-1 flex h-6 w-6 items-center justify-center self-center rounded-full text-xs font-semibold sm:self-start ${
                  isToday ? "bg-[var(--gray-900)] text-white" : "text-[var(--gray-800)]"
                }`}
              >
                {day.getDate()}
              </span>

              <span className="flex justify-center gap-0.5 sm:hidden">
                {dayEvents.slice(0, 3).map((e) => (
                  <span
                    key={e.id}
                    className="h-1.5 w-1.5 rounded-full bg-[var(--gray-900)]"
                  />
                ))}
              </span>

              <span className="hidden flex-col gap-1 sm:flex">
                {dayEvents.slice(0, 2).map((e) => (
                  <span
                    key={e.id}
                    className={`flex items-center gap-1 truncate rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-[var(--gray-900)] ${
                      e.isMine ? "ring-1 ring-[var(--gray-900)]" : ""
                    }`}
                    style={{ background: colorFor(e.id) }}
                  >
                    {e.image ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={e.image} alt="" className="h-3.5 w-3.5 flex-shrink-0 rounded-full object-cover" />
                    ) : null}
                    <span className="truncate">{e.name}</span>
                  </span>
                ))}
                {dayEvents.length > 2 ? (
                  <span className="px-1 text-[10px] font-semibold text-[var(--gray-500)]">
                    +{dayEvents.length - 2} more
                  </span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>

      {selectedDate ? (
        <div className="mt-4 rounded-2xl border border-white/70 bg-white/75 p-4">
          <p className="mb-3 text-sm font-bold text-[var(--gray-900)]">
            {selectedDate.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
          </p>
          {selectedEvents.length === 0 ? (
            <p className="text-sm text-[var(--gray-500)]">No events on this day.</p>
          ) : (
            <div className="space-y-2">
              {selectedEvents.map((e) => (
                <Link
                  key={e.id}
                  href={`/events/${e.id}`}
                  className="flex items-center gap-3 rounded-xl p-2 hover:bg-white"
                >
                  {e.image ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={e.image} alt={e.name} className="h-11 w-11 flex-shrink-0 rounded-lg object-cover" />
                  ) : (
                    <span
                      className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-lg text-lg"
                      style={{ background: colorFor(e.id) }}
                    >
                      📅
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-[var(--gray-900)]">{e.name}</span>
                    {e.location ? (
                      <span className="block truncate text-xs text-[var(--gray-500)]">{e.location}</span>
                    ) : null}
                  </span>
                  {e.isMine ? (
                    <span className="rounded-full bg-[var(--gray-900)] px-2 py-0.5 text-[10px] font-semibold text-white">
                      Yours
                    </span>
                  ) : null}
                </Link>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
