"use client";

import { useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import StickyNote, { StatusPill } from "./StickyNote";
import DateRangePicker from "./DateRangePicker";
import {
  FORMATS,
  GLASS_PANEL_STYLE,
  STATUSES,
  formatDateNumeric,
  formatOf,
  postDateKey,
  postMatchesSearch,
  postTimeKey,
  postTitle,
  sortPosts,
  statusOf,
} from "./constants";

const VIEWS = [
  { id: "board", label: "Board" },
  { id: "table", label: "Table" },
];

export default function IdeaLabView({ posts, cardStyle = "sticky", onCreate, onEdit, onMoveStatus }) {
  const [view, setView] = useState("board");
  const [query, setQuery] = useState("");
  const [dragOver, setDragOver] = useState(null);
  const [draggingId, setDraggingId] = useState(null);
  const [ghost, setGhost] = useState(null);
  const boardRef = useRef(null);
  const suppressClickRef = useRef(false);
  const [tableFilters, setTableFilters] = useState({
    status: "",
    dateFrom: "",
    dateTo: "",
    title: "",
    format: "",
    description: "",
    dateSort: "newest",
  });
  const [showDateSortMenu, setShowDateSortMenu] = useState(false);

  const columns = useMemo(() => {
    const map = Object.fromEntries(STATUSES.map((s) => [s.id, []]));
    posts
      .filter((p) => postMatchesSearch(p, query))
      .forEach((p) => map[statusOf(p).id].push(p));
    Object.keys(map).forEach((k) => {
      map[k] = sortPosts(map[k]);
    });
    return map;
  }, [posts, query]);

  const tableRows = useMemo(() => {
    const statusQ = tableFilters.status.trim().toLowerCase();
    const { dateFrom, dateTo } = tableFilters;
    const titleQ = tableFilters.title.trim().toLowerCase();
    const formatQ = tableFilters.format.trim().toLowerCase();
    const descQ = tableFilters.description.trim().toLowerCase();
    const newestFirst = tableFilters.dateSort !== "oldest";

    const filtered = posts.filter((post) => {
      if (!postMatchesSearch(post, query)) return false;
      const title = postTitle(post).toLowerCase();
      const formatLabel = (formatOf(post)?.label || post.format || "").toLowerCase();
      const statusLabel = statusOf(post).label.toLowerCase();
      const description = (post.caption || "").toLowerCase();
      const date = postDateKey(post) || "";

      if (statusQ && !statusLabel.includes(statusQ)) return false;
      if (dateFrom && (!date || date < dateFrom || date > (dateTo || dateFrom))) return false;
      if (titleQ && !title.includes(titleQ)) return false;
      if (formatQ && !formatLabel.includes(formatQ)) return false;
      if (descQ && !description.includes(descQ)) return false;
      return true;
    });

    return [...filtered].sort((a, b) => {
      const dateCmp = (postDateKey(a) || "").localeCompare(postDateKey(b) || "");
      if (dateCmp !== 0) return newestFirst ? -dateCmp : dateCmp;
      const timeCmp = (postTimeKey(a) || "00:00").localeCompare(postTimeKey(b) || "00:00");
      return newestFirst ? -timeCmp : timeCmp;
    });
  }, [posts, query, tableFilters]);

  const handleDrop = (statusId, id) => {
    setDragOver(null);
    setDraggingId(null);
    const post = posts.find((p) => String(p.id) === String(id));
    if (post && statusId && statusOf(post).id !== statusId) onMoveStatus(post, statusId);
  };

  const startPointerDrag = (e, post) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest("select")) return;

    const isTouch = e.pointerType === "touch";
    const startX = e.clientX;
    const startY = e.clientY;
    const id = String(post.id);
    const cardRect = e.currentTarget.getBoundingClientRect();
    const offsetX = startX - cardRect.left;
    const offsetY = startY - cardRect.top;
    let active = false;
    let holdTimer = null;

    const columnAt = (x, y) =>
      document.elementFromPoint(x, y)?.closest("[data-status-col]")?.getAttribute("data-status-col") || null;

    const activate = (x, y) => {
      active = true;
      setDraggingId(id);
      setGhost({ post, x: x - offsetX, y: y - offsetY, width: cardRect.width });
      setDragOver(columnAt(x, y));
    };

    const autoScroll = (x) => {
      const board = boardRef.current;
      if (!board) return;
      const r = board.getBoundingClientRect();
      if (x < r.left + 60) board.scrollLeft -= 14;
      else if (x > r.right - 60) board.scrollLeft += 14;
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
      setDragOver(columnAt(ev.clientX, ev.clientY));
      autoScroll(ev.clientX);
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
        handleDrop(columnAt(ev.clientX, ev.clientY), id);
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
      setDragOver(null);
    }

    if (isTouch) {
      holdTimer = setTimeout(() => activate(startX, startY), 300);
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", cleanup);
    window.addEventListener("touchmove", onTouchMove, { passive: false });
  };

  return (
    <div className="rounded-[22px] border border-white/60 p-3 sm:p-4" style={GLASS_PANEL_STYLE}>
      <div className="mb-4 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[17px] font-bold text-[var(--gray-900)]">Idea Lab</h2>
            <p className="text-[12px] text-[var(--gray-500)]">
              {view === "board"
                ? "Drag a sticky note to move it, or use the menu under it."
                : "Filter columns · tap any row to edit."}
            </p>
          </div>
          <div
            className="inline-flex flex-shrink-0 rounded-full border border-black/10 bg-white/55 p-0.5 backdrop-blur-md"
            role="group"
            aria-label="Idea Lab view"
          >
            {VIEWS.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setView(v.id)}
                className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition ${
                  view === v.id
                    ? "bg-[var(--gray-900)] text-white shadow-sm"
                    : "text-[var(--gray-600)] hover:text-[var(--gray-900)]"
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search posts…"
            className="h-10 w-full max-w-[240px] rounded-full border border-white/70 bg-white/70 px-4 text-[13px] text-[var(--gray-900)] outline-none placeholder:text-[var(--gray-400)]"
          />
          <button
            type="button"
            onClick={() => onCreate({ status: "draft" })}
            className="clay-login-submit !h-10 !px-4 !rounded-full text-[13px] font-semibold flex-shrink-0"
          >
            <span className="relative z-[1]">+ New Post</span>
          </button>
        </div>
      </div>

      {view === "board" ? (
        <div
          ref={boardRef}
          className="-mx-3 flex gap-3 overflow-x-auto px-3 pb-3 [-webkit-overflow-scrolling:touch] sm:-mx-4 sm:px-4"
        >
          {STATUSES.map((s) => {
            const list = columns[s.id];
            return (
              <div
                key={s.id}
                data-status-col={s.id}
                className={`flex min-w-[180px] flex-1 flex-shrink-0 flex-col rounded-[18px] p-2.5 transition ${
                  dragOver === s.id ? "ring-2 ring-[var(--gray-900)]" : ""
                }`}
                style={{ backgroundColor: `${s.bg}cc` }}
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[13px] font-bold" style={{ color: s.ink }}>
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.dot }} aria-hidden />
                    {s.label}
                    <span className="rounded-full bg-white/80 px-1.5 text-[11px] font-semibold text-[var(--gray-700)]">
                      {list.length}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onCreate({ status: s.id })}
                    aria-label={`New post in ${s.label}`}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[16px] text-[var(--gray-600)] hover:bg-white/70"
                  >
                    +
                  </button>
                </div>

                <div className="flex min-h-[120px] flex-1 flex-col items-center gap-4">
                  {list.map((post) => (
                    <div
                      key={post.id}
                      className={`flex w-full flex-col items-center gap-1.5 transition-opacity ${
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
                        onContextMenu={(e) => {
                          if (draggingId) e.preventDefault();
                        }}
                        className={`flex w-full cursor-grab select-none justify-center active:cursor-grabbing [-webkit-touch-callout:none] ${
                          cardStyle === "classic" ? "px-0.5" : ""
                        }`}
                      >
                        <StickyNote
                          post={post}
                          showDate
                          cardStyle={cardStyle}
                          onClick={() => onEdit(post)}
                          className={cardStyle === "classic" ? "!max-w-none" : "!max-w-[180px]"}
                        />
                      </div>
                      <select
                        value={s.id}
                        onChange={(e) => onMoveStatus(post, e.target.value)}
                        aria-label="Move to status"
                        className={`h-7 w-full rounded-full border border-black/10 bg-white/80 px-2 text-[11px] font-semibold text-[var(--gray-700)] outline-none ${
                          cardStyle === "classic" ? "" : "max-w-[180px]"
                        }`}
                      >
                        {STATUSES.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            Move to: {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => onCreate({ status: s.id })}
                    className="w-full rounded-[12px] bg-white/80 py-2 text-[12px] font-semibold text-[var(--gray-700)] hover:bg-white"
                  >
                    + New Post
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="w-full overflow-x-auto rounded-[14px] border border-black/5 bg-white/45 lg:overflow-visible">
          <table className="w-full min-w-[640px] table-fixed border-collapse text-left lg:min-w-0">
            <colgroup>
              <col className="w-[16%]" />
              <col className="w-[21%]" />
              <col className="w-[19%]" />
              <col className="w-[16%]" />
              <col className="w-[28%]" />
            </colgroup>
            <thead>
              <tr className="border-b border-black/5 bg-white/50">
                {[
                  { key: "status", label: "Status" },
                  { key: "date", label: "Date" },
                  { key: "title", label: "Title" },
                  { key: "format", label: "Format" },
                  { key: "description", label: "Description" },
                ].map((col) => (
                  <th
                    key={col.key}
                    className="box-border px-3 py-2.5 align-bottom text-[11px] font-bold uppercase tracking-wide text-[var(--gray-500)]"
                  >
                    <div className="mb-1.5 flex items-center gap-1 leading-none">
                      {col.key === "date" ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowDateSortMenu((open) => !open);
                          }}
                          className="inline-flex items-center gap-1 font-bold uppercase tracking-wide text-[var(--gray-500)] hover:text-[var(--gray-800)]"
                        >
                          {col.label}
                          <svg className="h-3 w-3" viewBox="0 0 16 16" fill="none" aria-hidden>
                            <path
                              d="M4 3v10M4 13l-2-2M4 13l2-2M8 4h6M8 8h4M8 12h2"
                              stroke="currentColor"
                              strokeWidth="1.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </button>
                      ) : (
                        col.label
                      )}
                    </div>
                    {col.key === "format" ? (
                      <select
                        value={tableFilters.format}
                        onChange={(e) => setTableFilters((prev) => ({ ...prev, format: e.target.value }))}
                        className="box-border h-8 w-full rounded-[10px] border border-black/10 bg-white/85 px-2 text-[12px] font-semibold normal-case tracking-normal text-[var(--gray-800)] outline-none"
                      >
                        <option value="">All</option>
                        {FORMATS.map((f) => (
                          <option key={f.id} value={f.label}>
                            {f.label}
                          </option>
                        ))}
                      </select>
                    ) : col.key === "status" ? (
                      <select
                        value={tableFilters.status}
                        onChange={(e) => setTableFilters((prev) => ({ ...prev, status: e.target.value }))}
                        className="box-border h-8 w-full rounded-[10px] border border-black/10 bg-white/85 px-2 text-[12px] font-semibold normal-case tracking-normal text-[var(--gray-800)] outline-none"
                      >
                        <option value="">All</option>
                        {STATUSES.map((s) => (
                          <option key={s.id} value={s.label}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    ) : col.key === "date" ? (
                      <div className="relative">
                        <DateRangePicker
                          from={tableFilters.dateFrom}
                          to={tableFilters.dateTo}
                          onChange={(dateFrom, dateTo) =>
                            setTableFilters((prev) => ({ ...prev, dateFrom, dateTo }))
                          }
                        />
                        {showDateSortMenu ? (
                          <div className="absolute left-0 top-[calc(100%+4px)] z-30 min-w-[10.5rem] overflow-hidden rounded-[12px] border border-black/10 bg-white shadow-[0_8px_24px_rgba(40,35,30,0.16)]">
                            {[
                              { id: "newest", label: "Newest first" },
                              { id: "oldest", label: "Oldest first" },
                            ].map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setTableFilters((prev) => ({ ...prev, dateSort: opt.id }));
                                  setShowDateSortMenu(false);
                                }}
                                className={`flex w-full items-center whitespace-nowrap px-3 py-2 text-left text-[12px] font-semibold normal-case tracking-normal ${
                                  tableFilters.dateSort === opt.id
                                    ? "bg-[var(--gray-100)] text-[var(--gray-900)]"
                                    : "text-[var(--gray-700)] hover:bg-[var(--gray-50)]"
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    ) : (
                      <input
                        type="search"
                        value={tableFilters[col.key]}
                        onChange={(e) => setTableFilters((prev) => ({ ...prev, [col.key]: e.target.value }))}
                        placeholder="Filter…"
                        className="box-border h-8 w-full rounded-[10px] border border-black/10 bg-white/85 px-2 text-[12px] font-medium normal-case tracking-normal text-[var(--gray-800)] outline-none placeholder:text-[var(--gray-400)]"
                      />
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tableRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-8 text-center text-[13px] text-[var(--gray-500)]">
                    No matching posts yet.
                  </td>
                </tr>
              ) : (
                tableRows.map((post) => {
                  const format = formatOf(post);
                  return (
                    <tr
                      key={`row-${post.id}`}
                      onClick={() => onEdit(post)}
                      className="cursor-pointer border-b border-black/5 hover:bg-white/50"
                    >
                      <td className="box-border px-3 py-2.5 align-middle text-[12px]">
                        <StatusPill post={post} />
                      </td>
                      <td className="box-border px-3 py-2.5 align-middle text-[12px] font-semibold text-[var(--gray-800)]">
                        <span className="block truncate">{formatDateNumeric(postDateKey(post)) || "-"}</span>
                      </td>
                      <td className="box-border px-3 py-2.5 align-middle text-[13px] font-semibold text-[var(--gray-900)]">
                        <span className="line-clamp-2 break-words">{postTitle(post)}</span>
                      </td>
                      <td className="box-border px-3 py-2.5 align-middle text-[12px]">
                        {format ? (
                          <span
                            className="inline-flex max-w-full truncate rounded-full px-2 py-0.5 text-[11px] font-semibold"
                            style={{ backgroundColor: format.bg, color: format.ink }}
                          >
                            {format.label}
                          </span>
                        ) : (
                          <span className="text-[var(--gray-400)]">-</span>
                        )}
                      </td>
                      <td className="box-border px-3 py-2.5 align-middle text-[12px] text-[var(--gray-600)]">
                        <span className="line-clamp-2 break-words">{(post.caption || "").trim() || "-"}</span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {ghost && typeof document !== "undefined"
        ? createPortal(
            <div
              className="pointer-events-none fixed left-0 top-0 z-[80]"
              style={{
                width: ghost.width,
                transform: `translate(${ghost.x}px, ${ghost.y}px) rotate(-3deg) scale(1.05)`,
              }}
            >
              <div className="flex justify-center">
                <StickyNote
                  post={ghost.post}
                  showDate
                  cardStyle={cardStyle}
                  className={cardStyle === "classic" ? "!max-w-none" : "!max-w-[180px]"}
                />
              </div>
            </div>,
            document.body
          )
        : null}
    </div>
  );
}
