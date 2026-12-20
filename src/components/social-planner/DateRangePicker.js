"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  MONTH_NAMES,
  addDays,
  dateFromKey,
  formatDateNumeric,
  generateCalendarDays,
  toLocalDateKey,
  weekKeys,
} from "./constants";

function monthRange(monthDate) {
  const start = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
  const end = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0);
  return { from: toLocalDateKey(start), to: toLocalDateKey(end) };
}

export function rangeLabel(from, to) {
  if (!from) return "All dates";
  if (!to || from === to) return formatDateNumeric(from);
  const a = dateFromKey(from);
  const b = dateFromKey(to);
  const lastOfMonth = new Date(a.getFullYear(), a.getMonth() + 1, 0).getDate();
  if (a.getDate() === 1 && b.getFullYear() === a.getFullYear() && b.getMonth() === a.getMonth() && b.getDate() === lastOfMonth) {
    return `${MONTH_NAMES[a.getMonth()].slice(0, 3)} ${a.getFullYear()}`;
  }
  return `${formatDateNumeric(from)} – ${formatDateNumeric(to)}`;
}

/** Pick one day, a start and end day, or a whole month by tapping its name. */
export default function DateRangePicker({ from, to, onChange }) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => {
    const d = from ? dateFromKey(from) : new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [pendingStart, setPendingStart] = useState(null);
  const [hoverKey, setHoverKey] = useState(null);
  const [popPos, setPopPos] = useState({ top: 0, left: 0 });
  const ref = useRef(null);
  const popRef = useRef(null);
  const buttonRef = useRef(null);
  const days = useMemo(() => generateCalendarDays(month), [month]);
  const todayKey = toLocalDateKey(new Date());

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (ref.current?.contains(e.target) || popRef.current?.contains(e.target)) return;
      setOpen(false);
      setPendingStart(null);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
    };
  }, [open]);

  const apply = (nextFrom, nextTo) => {
    onChange(nextFrom, nextTo);
    setPendingStart(null);
    setOpen(false);
  };

  const pickDay = (key) => {
    if (!pendingStart) {
      setPendingStart(key);
      onChange(key, key);
      return;
    }
    const [a, b] = pendingStart <= key ? [pendingStart, key] : [key, pendingStart];
    apply(a, b);
  };

  const previewFrom = pendingStart && hoverKey ? (pendingStart <= hoverKey ? pendingStart : hoverKey) : from;
  const previewTo = pendingStart && hoverKey ? (pendingStart <= hoverKey ? hoverKey : pendingStart) : to;

  const thisWeek = weekKeys(todayKey);
  const presets = [
    { label: "Today", range: [todayKey, todayKey] },
    { label: "This week", range: [thisWeek[0], thisWeek[6]] },
    { label: "Next 7 days", range: [todayKey, addDays(todayKey, 6)] },
    { label: "This month", range: Object.values(monthRange(new Date())) },
    {
      label: "Next month",
      range: Object.values(monthRange(new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1))),
    },
  ];

  return (
    <div ref={ref} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          const rect = buttonRef.current?.getBoundingClientRect();
          if (rect) {
            setPopPos({
              top: rect.bottom + 6,
              left: Math.max(8, Math.min(rect.left, window.innerWidth - 298)),
            });
          }
          setOpen((o) => !o);
        }}
        className={`box-border flex h-8 w-full items-center justify-between gap-1 rounded-[10px] border border-black/10 px-2 text-left text-[11px] font-semibold normal-case tracking-normal outline-none ${
          from ? "bg-[var(--gray-900)] text-white" : "bg-white/85 text-[var(--gray-800)]"
        }`}
      >
        <span className="truncate">{rangeLabel(from, to)}</span>
        <svg className="h-3.5 w-3.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      </button>

      {open && typeof document !== "undefined" ? createPortal(
        <div
          ref={popRef}
          onClick={(e) => e.stopPropagation()}
          style={{ position: "fixed", top: popPos.top, left: popPos.left }}
          className="z-[60] w-[290px] rounded-[16px] border border-black/10 bg-white p-3 normal-case tracking-normal shadow-[0_12px_32px_rgba(40,35,30,0.18)]"
        >
          <div className="mb-2 flex flex-wrap gap-1.5">
            {presets.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  const d = dateFromKey(p.range[0]);
                  setMonth(new Date(d.getFullYear(), d.getMonth(), 1));
                  apply(p.range[0], p.range[1]);
                }}
                className="rounded-full bg-[var(--gray-100)] px-2.5 py-1 text-[11px] font-semibold text-[var(--gray-700)] hover:bg-[var(--gray-200)]"
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => setMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[15px] text-[var(--gray-700)] hover:bg-[var(--gray-100)]"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => {
                const r = monthRange(month);
                apply(r.from, r.to);
              }}
              title="Show the whole month"
              className="rounded-full px-3 py-1 text-[13px] font-bold text-[var(--gray-900)] hover:bg-[var(--gray-100)]"
            >
              {MONTH_NAMES[month.getMonth()]} {month.getFullYear()}
            </button>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[15px] text-[var(--gray-700)] hover:bg-[var(--gray-100)]"
            >
              ›
            </button>
          </div>

          <div className="mb-1 grid grid-cols-7">
            {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
              <div key={`${d}-${i}`} className="py-1 text-center text-[10px] font-bold text-[var(--gray-400)]">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-y-0.5" onMouseLeave={() => setHoverKey(null)}>
            {days.map((day, i) => {
              if (!day) return <div key={`e-${i}`} className="h-8" />;
              const key = toLocalDateKey(day);
              const isEdge = key === previewFrom || key === previewTo;
              const inRange = previewFrom && previewTo && key > previewFrom && key < previewTo;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => pickDay(key)}
                  onMouseEnter={() => setHoverKey(key)}
                  className={`h-8 text-[12px] font-semibold transition ${
                    isEdge
                      ? "rounded-full bg-[var(--gray-900)] text-white"
                      : inRange
                        ? "bg-[var(--gray-100)] text-[var(--gray-900)]"
                        : key === todayKey
                          ? "rounded-full text-[var(--gray-900)] ring-1 ring-[var(--gray-400)]"
                          : "rounded-full text-[var(--gray-700)] hover:bg-[var(--gray-100)]"
                  }`}
                >
                  {day.getDate()}
                </button>
              );
            })}
          </div>

          <div className="mt-2 flex items-center justify-between border-t border-black/5 pt-2">
            <p className="text-[10px] text-[var(--gray-500)]">
              {pendingStart ? "Now tap an end date" : "Tap a day, then an end day · tap the month for all of it"}
            </p>
            {from ? (
              <button
                type="button"
                onClick={() => apply("", "")}
                className="text-[11px] font-semibold text-red-600"
              >
                Clear
              </button>
            ) : null}
          </div>
        </div>,
        document.body
      ) : null}
    </div>
  );
}
