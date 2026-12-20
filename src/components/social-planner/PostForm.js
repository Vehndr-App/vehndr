"use client";

import { useMemo, useState } from "react";
import StickyNote from "./StickyNote";
import {
  CAPTION_EMOJIS,
  FORMATS,
  MONTH_NAMES,
  NOTE_COLORS,
  PLATFORMS,
  STATUSES,
  copyCaptionText,
  dateFromKey,
  emptyLinkRow,
  formatDate,
  formatTime,
  generateCalendarDays,
  parseTypedTime,
  toLocalDateKey,
} from "./constants";

function makeTimes(startH, endH) {
  const opts = [];
  for (let h = startH; h < endH; h++) {
    for (const m of [0, 30]) {
      opts.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
    }
  }
  return opts;
}

const TIME_SECTIONS = [
  { id: "morning", label: "Morning", times: makeTimes(6, 12) },
  { id: "afternoon", label: "Afternoon", times: makeTimes(12, 17) },
  { id: "evening", label: "Evening", times: makeTimes(17, 22) },
  { id: "night", label: "Night / early", times: [...makeTimes(22, 24), ...makeTimes(0, 6)] },
];

/**
 * The sticky-note post form used everywhere (New Post tab, Idea Lab, Calendar, Daily).
 * `inline` renders it as a page card instead of a pop-up.
 */
export default function PostForm({
  form,
  setForm,
  editingId,
  saving,
  heading,
  inline = false,
  cardStyle = "sticky",
  onSubmit,
  onClose,
  onCopy,
  onDelete,
  onError,
}) {
  const [pickerPanel, setPickerPanel] = useState(null); // "date" | "time" | null
  const [pickerMonth, setPickerMonth] = useState(() => {
    const d = form.plannedOn ? dateFromKey(form.plannedOn) : new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [typedTime, setTypedTime] = useState("");
  const [typedTimeError, setTypedTimeError] = useState(null);
  const [captionCopied, setCaptionCopied] = useState(false);

  const pickerDays = useMemo(() => generateCalendarDays(pickerMonth), [pickerMonth]);

  const togglePlatform = (id) => {
    setForm((prev) => {
      const has = prev.platforms.includes(id);
      return {
        ...prev,
        platforms: has ? prev.platforms.filter((p) => p !== id) : [...prev.platforms, id],
      };
    });
  };

  const copyFormCaption = async () => {
    const ok = await copyCaptionText(form.caption);
    if (!ok) {
      onError?.("Couldn’t copy caption. Try selecting the text instead.");
      return;
    }
    setCaptionCopied(true);
    window.setTimeout(() => setCaptionCopied(false), 1800);
  };

  const insertCaptionEmoji = (emoji) => {
    setForm((prev) => ({ ...prev, caption: `${prev.caption || ""}${emoji}` }));
  };

  const applyTypedTime = () => {
    const parsed = parseTypedTime(typedTime);
    if (!parsed) {
      setTypedTimeError("Try 2:30 PM or 14:30");
      return;
    }
    setForm((prev) => ({ ...prev, plannedTime: parsed }));
    setTypedTime(formatTime(parsed));
    setTypedTimeError(null);
    setPickerPanel(null);
  };

  const formEl = (
    <form
      onSubmit={onSubmit}
      className={`vehndr-glass-panel relative flex w-full flex-col !rounded-[28px] ${
        inline ? "mx-auto max-w-xl" : "max-w-md"
      }`}
      style={inline ? undefined : { maxHeight: "min(86dvh, 720px)", overflow: "hidden" }}
    >
      <div className="relative z-[1] flex min-h-0 flex-1 flex-col">
        <div className="flex flex-shrink-0 items-start justify-between gap-3 border-b border-black/5 px-5 pb-3 pt-5">
          <h2 className="text-[18px] font-bold text-[var(--gray-900)]">
            {heading || (editingId ? "Edit post" : "New post")}
          </h2>
          <div className="mt-0.5 flex items-center gap-3">
            <button
              type="button"
              onClick={onCopy}
              disabled={saving}
              className="text-[12px] font-semibold text-[var(--gray-700)] disabled:opacity-50"
            >
              Copy
            </button>
            {editingId ? (
              <button
                type="button"
                onClick={onDelete}
                className="text-[12px] font-semibold text-red-600"
              >
                Delete
              </button>
            ) : null}
          </div>
        </div>

        <div
          className={`px-5 py-4 ${
            inline ? "" : "min-h-0 flex-1 overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch]"
          }`}
        >
          <label className="mb-1.5 block text-[12px] font-semibold text-[var(--gray-500)]">
            Title
          </label>
          <input
            type="text"
            autoFocus={!inline}
            value={form.title}
            onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
            placeholder="Short name for this post"
            className="w-full px-3.5 py-3 text-[14px] text-[var(--gray-900)] outline-none placeholder:text-[var(--gray-400)]"
          />
          <div className="mb-1.5 mt-3 flex items-center justify-between gap-2">
            <label className="text-[12px] font-semibold text-[var(--gray-500)]">Caption</label>
            <button
              type="button"
              onClick={copyFormCaption}
              disabled={!form.caption.trim()}
              className="clay-btn !h-8 !rounded-full !px-3 text-[11px] font-semibold disabled:opacity-40"
            >
              <span className="relative z-[1]">{captionCopied ? "Copied!" : "Copy caption"}</span>
            </button>
          </div>
          <div className="-mx-1 mb-2 flex gap-1.5 overflow-x-auto px-1 pb-1 [-webkit-overflow-scrolling:touch] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {CAPTION_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => insertCaptionEmoji(emoji)}
                className="inline-flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full border border-black/8 bg-white/70 text-[16px] transition hover:bg-white hover:scale-105"
                aria-label={`Add ${emoji} to caption`}
              >
                {emoji}
              </button>
            ))}
          </div>
          <textarea
            value={form.caption}
            onChange={(e) => setForm((prev) => ({ ...prev, caption: e.target.value }))}
            rows={4}
            placeholder="What do you want to say? (optional if you added a title)"
            className="w-full min-h-[88px] resize-y whitespace-pre-wrap px-3.5 py-3 text-[14px] leading-relaxed text-[var(--gray-900)] outline-none placeholder:text-[var(--gray-400)]"
          />
          <p className="mt-1.5 text-[11px] text-[var(--gray-400)]">
            Swipe emojis · tap to add · line breaks stay when you copy
          </p>

          <label className="mb-1.5 mt-3 block text-[12px] font-semibold text-[var(--gray-500)]">
            Notes &amp; ideas
          </label>
          <textarea
            value={form.notes || ""}
            onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
            rows={3}
            placeholder="Jot down rough ideas, shot lists, hashtags, or reminders…"
            className="w-full min-h-[76px] resize-y whitespace-pre-wrap px-3.5 py-3 text-[14px] leading-relaxed text-[var(--gray-900)] outline-none placeholder:text-[var(--gray-400)]"
          />

          <p className="mb-1.5 mt-3 text-[12px] font-semibold text-[var(--gray-500)]">Website links</p>
          <div className="space-y-2">
            {(form.links.length > 0 ? form.links : [emptyLinkRow()]).map((link, index) => {
              const row = link && typeof link === "object" ? link : emptyLinkRow();
              const hasContent = Boolean(
                String(row.label || "").trim() || String(row.url || "").trim()
              );
              const updateLink = (patch) =>
                setForm((prev) => {
                  const base = prev.links.length ? prev.links : [emptyLinkRow()];
                  const next = base.map((item, i) => {
                    if (i !== index) return item;
                    const cur = item && typeof item === "object" ? item : emptyLinkRow();
                    return { label: cur.label || "", url: cur.url || "", ...patch };
                  });
                  return { ...prev, links: next };
                });
              return (
                <div key={`link-${index}`} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={row.label || ""}
                    onChange={(e) => updateLink({ label: e.target.value })}
                    placeholder="Label"
                    className="w-[30%] min-w-[72px] flex-shrink-0 px-2.5 py-2.5 text-[13px] font-semibold text-[var(--gray-900)] outline-none placeholder:text-[var(--gray-400)]"
                  />
                  <input
                    type="url"
                    value={row.url || ""}
                    onChange={(e) => updateLink({ url: e.target.value })}
                    placeholder="https://…"
                    className="min-w-0 flex-1 px-2.5 py-2.5 text-[14px] text-[var(--gray-900)] outline-none placeholder:text-[var(--gray-400)]"
                  />
                  {(form.links.length > 1 || hasContent) && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => {
                          const next = prev.links.filter((_, i) => i !== index);
                          return { ...prev, links: next.length ? next : [emptyLinkRow()] };
                        })
                      }
                      className="clay-btn !h-9 !rounded-full !px-2.5 text-[11px] font-semibold"
                      aria-label="Remove link"
                    >
                      <span className="relative z-[1]">×</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() =>
              setForm((prev) => ({
                ...prev,
                links: [...(prev.links.length ? prev.links : [emptyLinkRow()]), emptyLinkRow()],
              }))
            }
            className="clay-btn mt-2 !h-9 !rounded-full !px-3 text-[12px] font-semibold"
          >
            <span className="relative z-[1]">Add another link</span>
          </button>

          <p className="mb-1.5 mt-3 text-[12px] font-semibold text-[var(--gray-500)]">When</p>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setPickerPanel((p) => (p === "date" ? null : "date"))}
              className={`clay-btn !h-auto !rounded-[18px] px-3 py-2.5 text-left ${
                pickerPanel === "date" ? "clay-btn-active" : ""
              }`}
            >
              <span className="relative z-[1] block">
                <span className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--gray-500)]">
                  Date
                </span>
                <span className="mt-0.5 block text-[13px] font-bold text-[var(--gray-900)]">
                  {form.plannedOn ? formatDate(form.plannedOn) : "Pick a day"}
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() =>
                setPickerPanel((p) => {
                  const next = p === "time" ? null : "time";
                  if (next === "time") {
                    setTypedTime(form.plannedTime ? formatTime(form.plannedTime) : "");
                    setTypedTimeError(null);
                  }
                  return next;
                })
              }
              className={`clay-btn !h-auto !rounded-[18px] px-3 py-2.5 text-left ${
                pickerPanel === "time" ? "clay-btn-active" : ""
              }`}
            >
              <span className="relative z-[1] block">
                <span className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--gray-500)]">
                  Time
                </span>
                <span className="mt-0.5 block text-[13px] font-bold text-[var(--gray-900)]">
                  {form.plannedTime ? formatTime(form.plannedTime) : "Pick a time"}
                </span>
              </span>
            </button>
          </div>

          {pickerPanel === "date" ? (
            <div className="clay-calendar-glass relative mt-2.5 !rounded-[22px] p-3">
              <div className="relative z-[1]">
                <div className="mb-2 flex items-center justify-between">
                  <button
                    type="button"
                    aria-label="Previous month"
                    onClick={() =>
                      setPickerMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
                    }
                    className="clay-btn clay-icon-btn !h-8 !w-8 !rounded-full inline-flex items-center justify-center"
                  >
                    <span className="relative z-[1] text-[14px]">‹</span>
                  </button>
                  <p className="text-[13px] font-bold text-[var(--gray-900)]">
                    {MONTH_NAMES[pickerMonth.getMonth()]} {pickerMonth.getFullYear()}
                  </p>
                  <button
                    type="button"
                    aria-label="Next month"
                    onClick={() =>
                      setPickerMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))
                    }
                    className="clay-btn clay-icon-btn !h-8 !w-8 !rounded-full inline-flex items-center justify-center"
                  >
                    <span className="relative z-[1] text-[14px]">›</span>
                  </button>
                </div>
                <div className="mb-1 grid grid-cols-7 gap-0.5">
                  {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
                    <div
                      key={`${d}-${i}`}
                      className="py-1 text-center text-[9px] font-bold text-[var(--gray-400)]"
                    >
                      {d}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-0.5">
                  {pickerDays.map((day, index) => {
                    if (!day) return <div key={`p-empty-${index}`} className="aspect-square" />;
                    const key = toLocalDateKey(day);
                    const selected = key === form.plannedOn;
                    const isToday = key === toLocalDateKey(new Date());
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setForm((prev) => ({ ...prev, plannedOn: key }));
                          setPickerPanel(null);
                        }}
                        className={`clay-btn aspect-square !h-auto !rounded-[12px] !p-0 text-[12px] font-semibold ${
                          selected ? "clay-btn-active" : isToday ? "clay-btn-active opacity-80" : ""
                        }`}
                      >
                        <span className="relative z-[1]">{day.getDate()}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}

          {pickerPanel === "time" ? (
            <div className="clay-calendar-glass relative mt-2.5 overflow-hidden !rounded-[22px]">
              <div className="relative z-[1] border-b border-white/50 px-4 py-3">
                <p className="text-center text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--gray-400)]">
                  Post at
                </p>
                <p className="mt-0.5 text-center text-[22px] font-bold text-[var(--gray-900)]">
                  {form.plannedTime ? formatTime(form.plannedTime) : "Pick a time"}
                </p>
                <label className="mb-1 mt-3 block text-[11px] font-semibold text-[var(--gray-500)]">
                  Or type a time
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    inputMode="text"
                    value={typedTime}
                    onChange={(e) => {
                      setTypedTime(e.target.value);
                      setTypedTimeError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key !== "Enter") return;
                      e.preventDefault();
                      applyTypedTime();
                    }}
                    placeholder="e.g. 2:30 PM"
                    className="min-w-0 flex-1 !rounded-[14px] px-3 py-2.5 text-[14px] font-semibold text-[var(--gray-900)] placeholder:font-normal placeholder:text-[var(--gray-400)]"
                  />
                  <button
                    type="button"
                    onClick={applyTypedTime}
                    className="clay-search-submit !h-auto flex-shrink-0 !rounded-[14px] px-3.5 py-2.5 text-[12px] font-bold"
                  >
                    <span className="relative z-[1]">Set</span>
                  </button>
                </div>
                {typedTimeError ? (
                  <p className="mt-1.5 text-[11px] font-medium text-red-600">{typedTimeError}</p>
                ) : (
                  <p className="mt-1.5 text-[10px] text-[var(--gray-400)]">
                    Type like 2:30 PM or 14:30, then Set
                  </p>
                )}
              </div>
              <div className="relative z-[1] max-h-[180px] overflow-y-auto overscroll-contain px-2 py-2">
                {TIME_SECTIONS.map((section) => (
                  <div key={section.id} className="mb-2">
                    <p className="sticky top-0 z-[1] bg-white/80 px-2 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--gray-500)] backdrop-blur-sm">
                      {section.label}
                    </p>
                    <div className="grid grid-cols-3 gap-1.5 px-1 pb-1">
                      {section.times.map((t) => {
                        const on = form.plannedTime === t;
                        return (
                          <button
                            key={t}
                            type="button"
                            onClick={() => {
                              setForm((prev) => ({ ...prev, plannedTime: t }));
                              setTypedTime(formatTime(t));
                              setTypedTimeError(null);
                              setPickerPanel(null);
                            }}
                            className={`clay-btn !h-10 !rounded-[14px] text-[12px] font-semibold ${
                              on ? "clay-btn-active" : ""
                            }`}
                          >
                            <span className="relative z-[1]">{formatTime(t)}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <p className="mb-1.5 mt-3 text-[12px] font-semibold text-[var(--gray-500)]">
            {cardStyle === "classic" ? "Classic card color" : "Sticky note color"}
          </p>
          <div className="flex flex-wrap gap-2">
            {NOTE_COLORS.map((c) => {
              const on = form.noteColor === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, noteColor: c.id }))}
                  className={`h-11 w-11 overflow-hidden rounded-[10px] border-2 bg-white/50 p-0.5 transition ${
                    on
                      ? "scale-110 border-[var(--gray-900)] shadow-[0_4px_12px_rgba(40,35,30,0.25)]"
                      : "border-white/80"
                  }`}
                  aria-label={c.label}
                  title={c.label}
                >
                  {cardStyle === "classic" ? (
                    <span className="flex h-full w-full overflow-hidden rounded-[6px] border border-black/10 bg-white shadow-xs">
                      <span
                        className="h-full w-[5px] flex-shrink-0"
                        style={{ backgroundColor: c.accent || c.swatch }}
                        aria-hidden
                      />
                      <span className="flex flex-1 flex-col justify-center gap-1 px-1.5" aria-hidden>
                        <span className="h-1 w-4 rounded-full bg-black/15" />
                        <span className="h-1.5 w-6 rounded-full bg-black/30" />
                        <span className="h-1 w-5 rounded-full bg-black/10" />
                      </span>
                    </span>
                  ) : (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={c.src} alt="" className="h-full w-full object-contain" draggable={false} />
                  )}
                </button>
              );
            })}
          </div>
          <div className="mt-4 flex justify-center overflow-visible py-2">
            <StickyNote
              post={{
                id: "preview",
                title: form.title.trim() || form.caption.trim() || (cardStyle === "classic" ? "Your classic card" : "Your sticky note"),
                caption: form.caption.trim(),
                plannedTime: form.plannedTime,
                noteColor: form.noteColor,
                format: form.format,
                status: form.status,
                platforms: form.platforms,
              }}
              cardStyle={cardStyle}
              className={`${cardStyle === "classic" ? "!max-w-[280px]" : "!max-w-[180px]"} pointer-events-none`}
            />
          </div>

          <p className="mb-1.5 mt-3 text-[12px] font-semibold text-[var(--gray-500)]">Format</p>
          <div className="flex flex-wrap gap-2">
            {FORMATS.map((f) => {
              const on = form.format === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({ ...prev, format: prev.format === f.id ? "" : f.id }))
                  }
                  className={`rounded-full px-3 py-1.5 text-[12px] font-semibold transition ${
                    on
                      ? "scale-105 shadow-[0_3px_10px_rgba(40,35,30,0.18)] ring-2 ring-[var(--gray-900)] ring-offset-1"
                      : "opacity-90 hover:opacity-100"
                  }`}
                  style={{ backgroundColor: f.bg, color: f.ink }}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          <p className="mb-1.5 mt-3 text-[12px] font-semibold text-[var(--gray-500)]">Platforms</p>
          <div className="flex flex-wrap gap-2">
            {PLATFORMS.map((p) => {
              const on = form.platforms.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => togglePlatform(p.id)}
                  className={`clay-btn !h-9 !rounded-full !px-3 text-[12px] font-semibold ${
                    on ? "clay-btn-active" : ""
                  }`}
                >
                  <span className="relative z-[1]">{p.label}</span>
                </button>
              );
            })}
          </div>

          <p className="mb-1.5 mt-3 text-[12px] font-semibold text-[var(--gray-500)]">Status</p>
          <div className="flex flex-wrap gap-2 pb-2">
            {STATUSES.map((s) => {
              const on = form.status === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, status: s.id }))}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-semibold transition ${
                    on
                      ? "scale-105 shadow-[0_3px_10px_rgba(40,35,30,0.18)] ring-2 ring-[var(--gray-900)] ring-offset-1"
                      : "opacity-90 hover:opacity-100"
                  }`}
                  style={{ backgroundColor: s.bg, color: s.ink }}
                >
                  <span
                    className="h-2 w-2 flex-shrink-0 rounded-full"
                    style={{ backgroundColor: s.dot }}
                    aria-hidden
                  />
                  {s.label}
                </button>
              );
            })}
          </div>
        </div>

        <div
          className={`flex flex-shrink-0 gap-2 border-t border-black/5 bg-white/70 px-5 pt-3 backdrop-blur-md ${
            inline ? "rounded-b-[28px] pb-4" : "pb-[max(0.85rem,env(safe-area-inset-bottom,0px))]"
          }`}
        >
          <button
            type="button"
            onClick={onClose}
            className="clay-btn !h-11 flex-1 !rounded-full text-[13px] font-semibold"
          >
            <span className="relative z-[1]">{inline ? "Clear" : "Cancel"}</span>
          </button>
          <button
            type="submit"
            disabled={(!form.caption.trim() && !form.title.trim()) || !form.plannedOn || saving}
            className="clay-login-submit !h-11 flex-1 !rounded-full text-[13px] font-semibold disabled:opacity-50"
          >
            <span className="relative z-[1]">
              {saving ? "Saving…" : editingId ? "Save" : "Add"}
            </span>
          </button>
        </div>
      </div>
    </form>
  );

  if (inline) return formEl;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] pt-[max(2.5rem,env(safe-area-inset-top,0px))] backdrop-blur-sm sm:items-center sm:px-5 sm:pb-6 sm:pt-10">
      {formEl}
    </div>
  );
}
