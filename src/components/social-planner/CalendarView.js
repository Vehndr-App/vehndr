"use client";

import { useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import PostCard from "./PostCard";
import StickyNote, { StatusPill } from "./StickyNote";
import {
  CAL_BAR_COLORS,
  GLASS_PANEL_STYLE,
  MONTH_NAMES,
  addDays,
  dateFromKey,
  formatLongDate,
  generateCalendarDays,
  postDateKey,
  sortPosts,
  toLocalDateKey,
  weekKeys,
} from "./constants";

const VIEWS = [
  { id: "day", label: "Day" },
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
];

function PlusButton({ label, onClick }) {
  return (
    <button
      type="button"
      aria-label={label}
      title="Add post"
      onClick={onClick}
      className="inline-flex h-[16px] w-[16px] items-center justify-center rounded-[5px] border border-black/15 bg-white/85 text-[var(--gray-700)] shadow-[0_1px_2px_rgba(40,35,30,0.06)] transition hover:bg-white hover:scale-105"
    >
      <svg className="h-[9px] w-[9px]" viewBox="0 0 12 12" fill="none" aria-hidden>
        <path d="M6 2.25v7.5M2.25 6h7.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    </button>
  );
}

export default function CalendarView({
  posts,
  selectedKey,
  setSelectedKey,
  cardStyle = "sticky",
  onCreate,
  onEdit,
  onMoveDate,
  cardActions,
}) {
  const [view, setView] = useState("month");
  /** Which sticky is showing when a month cell has more than one post */
  const [dayFlip, setDayFlip] = useState({});
  const [dragOverDate, setDragOverDate] = useState(null);
  const [draggingId, setDraggingId] = useState(null);
  const [ghost, setGhost] = useState(null);
  const suppressClickRef = useRef(false);
  const todayKey = toLocalDateKey(new Date());
  const selectedDate = dateFromKey(selectedKey);
  const currentMonth = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1);

  const startPointerDrag = (e, post) => {
    if (!onMoveDate) return;
    if (e.button !== undefined && e.button !== 0) return;

    const isTouch = e.pointerType === "touch";
    const startX = e.clientX;
    const startY = e.clientY;
    const id = String(post.id);
    const cardRect = e.currentTarget.getBoundingClientRect();
    const offsetX = startX - cardRect.left;
    const offsetY = startY - cardRect.top;
    let active = false;
    let holdTimer = null;

    const dateAt = (x, y) =>
      document.elementFromPoint(x, y)?.closest("[data-date-cell]")?.getAttribute("data-date-cell") || null;

    const activate = (x, y) => {
      active = true;
      setDraggingId(id);
      setGhost({ post, x: x - offsetX, y: y - offsetY, width: Math.max(cardRect.width, 64) });
      setDragOverDate(dateAt(x, y));
    };

    const onMove = (ev) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!active) {
        if (isTouch) {
          if (Math.hypot(dx, dy) > 10) cleanup();
          return;
        }
        if (Math.hypot(dx, dy) < 6) return;
        activate(ev.clientX, ev.clientY);
      }
      setGhost((g) => (g ? { ...g, x: ev.clientX - offsetX, y: ev.clientY - offsetY } : g));
      setDragOverDate(dateAt(ev.clientX, ev.clientY));
    };

    const onTouchMove = (ev) => {
      if (active) ev.preventDefault();
    };

    const onUp = (ev) => {
      if (active) {
        suppressClickRef.current = true;
        setTimeout(() => {
          suppressClickRef.current = false;
        }, 0);
        const targetDate = dateAt(ev.clientX, ev.clientY);
        if (targetDate && targetDate !== postDateKey(post)) {
          onMoveDate(post, targetDate);
          setSelectedKey(targetDate);
        }
      }
      cleanup();
    };

    function cleanup() {
      clearTimeout(holdTimer);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", cleanup);
      window.removeEventListener("touchmove", onTouchMove);
      setGhost(null);
      setDraggingId(null);
      setDragOverDate(null);
    }

    if (isTouch) {
      holdTimer = setTimeout(() => activate(startX, startY), 300);
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", cleanup);
    window.addEventListener("touchmove", onTouchMove, { passive: false });
  };

  const postsByDate = useMemo(() => {
    const map = new Map();
    posts.forEach((post) => {
      const key = postDateKey(post);
      if (!key) return;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(post);
    });
    map.forEach((list, key) => map.set(key, sortPosts(list)));
    return map;
  }, [posts]);

  const calendarDays = useMemo(
    () => generateCalendarDays(currentMonth),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentMonth.getTime()]
  );
  const week = useMemo(() => weekKeys(selectedKey), [selectedKey]);

  const shift = (dir) => {
    if (view === "day") setSelectedKey(addDays(selectedKey, dir));
    else if (view === "week") setSelectedKey(addDays(selectedKey, dir * 7));
    else setSelectedKey(toLocalDateKey(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + dir, 1)));
  };

  const heading =
    view === "day"
      ? formatLongDate(selectedKey)
      : view === "week"
        ? `${dateFromKey(week[0]).toLocaleDateString(undefined, { month: "short", day: "numeric" })} – ${dateFromKey(week[6]).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`
        : null;

  return (
    <div
      className="relative z-10 overflow-hidden rounded-[22px] border border-white/60 px-3 pb-4 pt-4 sm:px-4"
      style={GLASS_PANEL_STYLE}
    >
      <div className="mb-3 flex justify-center">
        <div className="inline-flex rounded-full border border-black/10 bg-white/55 p-0.5 backdrop-blur-md" role="group" aria-label="Calendar view">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => setView(v.id)}
              className={`rounded-full px-4 py-1.5 text-[12px] font-semibold transition ${
                view === v.id ? "bg-[var(--gray-900)] text-white shadow-sm" : "text-[var(--gray-600)] hover:text-[var(--gray-900)]"
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => shift(-1)}
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-black/10 bg-white/45 text-[var(--gray-700)] backdrop-blur-md"
          aria-label="Previous"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        {heading ? (
          <h2 className="text-center text-[16px] font-semibold tracking-tight text-[var(--gray-900)] sm:text-[20px]">
            {heading}
          </h2>
        ) : (
          <h2 className="text-center text-[22px] font-semibold tracking-tight text-[var(--gray-900)] sm:text-[26px]">
            {MONTH_NAMES[currentMonth.getMonth()].toUpperCase()}
            <span className="ml-2 text-[12px] font-medium tracking-wide text-[var(--gray-500)] sm:text-[13px]">
              {currentMonth.getFullYear()}
            </span>
          </h2>
        )}
        <button
          type="button"
          onClick={() => shift(1)}
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-black/10 bg-white/45 text-[var(--gray-700)] backdrop-blur-md"
          aria-label="Next"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>

      <div className="mb-3 flex h-1.5 overflow-hidden rounded-full">
        {CAL_BAR_COLORS.map((c) => (
          <div key={c} className="h-full flex-1" style={{ background: c }} />
        ))}
      </div>

      {view === "month" ? (
        <>
          <div className="mb-0 grid grid-cols-7 border-b border-black/10">
            {["S", "M", "T", "W", "Th", "F", "S"].map((day, i) => (
              <div key={`${day}-${i}`} className="py-1.5 text-center text-[10px] font-semibold tracking-wide text-[var(--gray-800)]">
                {day}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 border-l border-t border-black/10 auto-rows-[108px] sm:auto-rows-[128px] lg:auto-rows-[140px]">
            {calendarDays.map((day, index) => {
              if (!day) {
                return <div key={`empty-${index}`} className="h-full border-b border-r border-black/10 bg-transparent" />;
              }
              const dateStr = toLocalDateKey(day);
              const dayPosts = postsByDate.get(dateStr) || [];
              const isToday = dateStr === todayKey;
              const isSelected = dateStr === selectedKey;
              const flipIndex = dayPosts.length > 0 ? (dayFlip[dateStr] || 0) % dayPosts.length : 0;
              const activePost = dayPosts[flipIndex] || null;
              const peekCount = Math.min(2, Math.max(0, dayPosts.length - 1));

              const cycleDayNote = (e) => {
                e.stopPropagation();
                setDayFlip((prev) => {
                  const cur = (prev[dateStr] || 0) % dayPosts.length;
                  return { ...prev, [dateStr]: (cur + 1) % dayPosts.length };
                });
              };

              return (
                <div
                  key={dateStr}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedKey(dateStr)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedKey(dateStr);
                    }
                  }}
                  onDoubleClick={() => onCreate({ plannedOn: dateStr })}
                  data-date-cell={dateStr}
                  className={`relative h-full cursor-pointer overflow-hidden border-b border-r border-black/10 p-0.5 text-left transition sm:p-1 ${
                    dragOverDate === dateStr
                      ? "bg-white/70 ring-2 ring-inset ring-[var(--gray-900)]"
                      : isSelected
                        ? "bg-white/45"
                        : isToday
                          ? "bg-white/30"
                          : "bg-transparent hover:bg-white/25"
                  }`}
                >
                  <span className="absolute left-1 top-1 z-[8]">
                    <PlusButton
                      label={`Add post on ${dateStr}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedKey(dateStr);
                        onCreate({ plannedOn: dateStr });
                      }}
                    />
                  </span>
                  <span
                    className={`absolute right-1 top-1 z-[7] text-[11px] font-semibold leading-none ${
                      isToday
                        ? "inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--gray-900)] px-1 text-[10px] text-white"
                        : "text-[var(--gray-900)]"
                    }`}
                  >
                    {day.getDate()}
                  </span>

                  {activePost && cardStyle === "classic" ? (
                    <div className="absolute inset-x-1 bottom-1 top-[28px] z-[4] flex min-h-0 flex-col gap-1 overflow-hidden">
                      {dayPosts.slice(0, 3).map((post) => (
                        <div
                          key={post.id}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            startPointerDrag(e, post);
                          }}
                          onClickCapture={(e) => {
                            if (suppressClickRef.current) {
                              e.preventDefault();
                              e.stopPropagation();
                            }
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedKey(dateStr);
                            onEdit(post);
                          }}
                          className={`flex w-full flex-shrink-0 cursor-grab select-none flex-col items-start gap-0.5 active:cursor-grabbing [-webkit-touch-callout:none] ${
                            String(draggingId) === String(post.id) ? "opacity-40" : ""
                          }`}
                        >
                          <StickyNote post={post} compact cardStyle="classic" className="w-full !max-w-none" />
                          <StatusPill post={post} size="xs" />
                        </div>
                      ))}
                      {dayPosts.length > 3 ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedKey(dateStr);
                            setView("day");
                          }}
                          className="self-start rounded-full px-1 text-[9px] font-semibold text-[var(--gray-600)] hover:text-[var(--gray-900)] xl:text-[10px]"
                        >
                          +{dayPosts.length - 3} more
                        </button>
                      ) : null}
                    </div>
                  ) : null}

                  {activePost && cardStyle !== "classic" ? (
                    <div className="absolute inset-x-0.5 bottom-0.5 top-[22px] z-[4] flex min-h-0 flex-col items-center overflow-hidden">
                      <div
                        className="relative flex min-h-0 w-full flex-1 items-center justify-center overflow-visible px-0.5"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedKey(dateStr);
                          onEdit(activePost);
                        }}
                      >
                        {(cardStyle === "classic" ? [] : Array.from({ length: peekCount })).map((_, i) => {
                          const depth = peekCount - i;
                          return (
                            <div
                              key={`peek-${dateStr}-${depth}`}
                              aria-hidden
                              className="pointer-events-none absolute left-1/2 top-1/2 h-[66%] w-[66%] max-h-[44px] max-w-[48px] xl:max-h-[74px] xl:max-w-[84px] 2xl:max-h-[90px] 2xl:max-w-[100px] rounded-[4px] border border-black/10 bg-white/70"
                              style={{
                                transform: `translate(calc(-50% + ${depth * 3}px), calc(-54% + ${depth * 2}px)) rotate(${depth * 4}deg)`,
                                zIndex: depth,
                              }}
                            />
                          );
                        })}
                        <div
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            startPointerDrag(e, activePost);
                          }}
                          onClickCapture={(e) => {
                            if (suppressClickRef.current) {
                              e.preventDefault();
                              e.stopPropagation();
                            }
                          }}
                          className={`relative z-[5] mb-0.5 cursor-grab select-none active:cursor-grabbing [-webkit-touch-callout:none] ${
                            cardStyle === "classic"
                              ? "w-full"
                              : "w-[72%] max-h-[44px] max-w-[52px] sm:max-h-[52px] sm:max-w-[60px] lg:max-h-[58px] lg:max-w-[68px] xl:max-h-[80px] xl:max-w-[92px] 2xl:max-h-[96px] 2xl:max-w-[110px]"
                          } ${String(draggingId) === String(activePost.id) ? "opacity-40" : ""}`}
                          style={cardStyle === "classic" ? undefined : { filter: "drop-shadow(1px 2px 4px rgba(30,40,80,0.2))" }}
                        >
                          <StickyNote key={activePost.id} post={activePost} compact cardStyle={cardStyle} className="w-full !max-w-none" />
                          {dayPosts.length > 1 ? (
                            <span className="pointer-events-none absolute -right-0.5 -top-0.5 inline-flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-white/95 px-1 text-[7px] font-bold text-[var(--gray-800)] shadow-sm">
                              {flipIndex + 1}/{dayPosts.length}
                            </span>
                          ) : null}
                        </div>
                      </div>
                      <div className="relative z-[6] mt-0.5 flex w-full flex-shrink-0 flex-col items-center gap-0.5 px-0.5">
                        <StatusPill post={activePost} size="xs" />
                        {dayPosts.length > 1 ? (
                          <button
                            type="button"
                            aria-label="Show next sticky note"
                            onClick={cycleDayNote}
                            className="inline-flex items-center gap-1 rounded-full bg-white/85 px-1.5 py-0.5 text-[7px] font-semibold text-[var(--gray-700)]"
                          >
                            Next note
                          </button>
                        ) : (
                          <span className="h-[14px] w-px opacity-0" aria-hidden />
                        )}
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-center text-[11px] text-[var(--gray-500)]">
            Tap + to add · tap a sticky to edit · drag a sticky to move days · Next note to flip a stack
          </p>
        </>
      ) : null}

      {view === "week" ? (
        <div className="-mx-1 overflow-x-auto px-1 pb-1">
          <div className="grid min-w-[720px] grid-cols-7 border-l border-t border-black/10">
            {week.map((key) => {
              const d = dateFromKey(key);
              const dayPosts = postsByDate.get(key) || [];
              const isToday = key === todayKey;
              return (
                <div
                  key={key}
                  data-date-cell={key}
                  className={`flex min-h-[320px] flex-col border-b border-r border-black/10 p-1.5 transition ${
                    dragOverDate === key
                      ? "bg-white/70 ring-2 ring-inset ring-[var(--gray-900)]"
                      : key === selectedKey
                        ? "bg-white/45"
                        : isToday
                          ? "bg-white/30"
                          : ""
                  }`}
                >
                  <div className="mb-2 flex items-center justify-between">
                    <PlusButton label={`Add post on ${key}`} onClick={() => onCreate({ plannedOn: key })} />
                    <button type="button" onClick={() => setSelectedKey(key)} className="text-right">
                      <span className="block text-[10px] font-semibold uppercase text-[var(--gray-500)]">
                        {d.toLocaleDateString(undefined, { weekday: "short" })}
                      </span>
                      <span
                        className={`text-[13px] font-bold ${
                          isToday
                            ? "inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-[var(--gray-900)] px-1 text-white"
                            : "text-[var(--gray-900)]"
                        }`}
                      >
                        {d.getDate()}
                      </span>
                    </button>
                  </div>
                  <div className="flex flex-1 flex-col items-center gap-3">
                    {dayPosts.map((post) => (
                      <div
                        key={post.id}
                        className={`flex w-full flex-col items-center gap-1 transition-opacity ${
                          String(draggingId) === String(post.id) ? "opacity-40" : ""
                        }`}
                      >
                        <div
                          onPointerDown={(e) => startPointerDrag(e, post)}
                          onClickCapture={(e) => {
                            if (suppressClickRef.current) {
                              e.preventDefault();
                              e.stopPropagation();
                            }
                          }}
                          className={`${
                            cardStyle === "classic" ? "w-full" : "w-[88%] max-w-[96px]"
                          } cursor-grab select-none active:cursor-grabbing [-webkit-touch-callout:none]`}
                        >
                          <StickyNote post={post} compact cardStyle={cardStyle} onClick={() => onEdit(post)} className="!max-w-none" />
                        </div>
                        <StatusPill post={post} size="xs" />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {view === "day" ? (
        (() => {
          const dayPosts = postsByDate.get(selectedKey) || [];
          return dayPosts.length === 0 ? (
            <div className="py-10 text-center">
              <p className="mb-4 text-[13px] text-[var(--gray-500)]">Nothing planned for this day yet.</p>
              <button
                type="button"
                onClick={() => onCreate({ plannedOn: selectedKey })}
                className="clay-login-submit !h-10 !px-5 !rounded-full text-[13px] font-semibold"
              >
                <span className="relative z-[1]">Add a post on this day</span>
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap justify-center gap-6 pb-2 pt-2">
                {dayPosts.map((post) => (
                  <PostCard key={post.id} post={post} showDate={false} {...cardActions} />
                ))}
              </div>
              <div className="mt-3 text-center">
                <button
                  type="button"
                  onClick={() => onCreate({ plannedOn: selectedKey })}
                  className="clay-btn !h-9 !rounded-full !px-4 text-[12px] font-semibold"
                >
                  <span className="relative z-[1]">+ Add another post</span>
                </button>
              </div>
            </>
          );
        })()
      ) : null}

      {ghost && typeof document !== "undefined"
        ? createPortal(
            <div
              className="pointer-events-none fixed left-0 top-0 z-[80]"
              style={{
                width: ghost.width,
                transform: `translate(${ghost.x}px, ${ghost.y}px) rotate(-3deg) scale(1.06)`,
              }}
            >
              <StickyNote post={ghost.post} compact cardStyle={cardStyle} className="w-full !max-w-none" />
            </div>,
            document.body
          )
        : null}
    </div>
  );
}
