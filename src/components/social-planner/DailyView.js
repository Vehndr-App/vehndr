"use client";

import { useMemo, useState } from "react";
import PostCard from "./PostCard";
import {
  GLASS_PANEL_STYLE,
  STATUSES,
  addDays,
  formatLongDate,
  postDateKey,
  postMatchesSearch,
  sortPosts,
  statusOf,
  toLocalDateKey,
} from "./constants";

export default function DailyView({ posts, selectedKey, setSelectedKey, onCreate, cardActions }) {
  const [query, setQuery] = useState("");
  const todayKey = toLocalDateKey(new Date());
  const searching = query.trim().length > 0;

  const statusCounts = useMemo(() => {
    const counts = Object.fromEntries(STATUSES.map((s) => [s.id, 0]));
    posts.forEach((p) => {
      counts[statusOf(p).id] += 1;
    });
    return counts;
  }, [posts]);

  const dayPosts = useMemo(
    () => sortPosts(posts.filter((p) => postDateKey(p) === selectedKey)),
    [posts, selectedKey]
  );

  const searchResults = useMemo(
    () => (searching ? sortPosts(posts.filter((p) => postMatchesSearch(p, query))) : []),
    [posts, query, searching]
  );

  const list = searching ? searchResults : dayPosts;

  return (
    <div className="space-y-4">
      <div className="relative">
        <svg
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--gray-400)]"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          aria-hidden
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z" />
        </svg>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search posts by keyword, caption, link, or platform…"
          className="h-11 w-full rounded-full border border-white/70 bg-white/70 pl-10 pr-20 text-[14px] text-[var(--gray-900)] outline-none backdrop-blur-md placeholder:text-[var(--gray-400)]"
        />
        {searching ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-[var(--gray-900)] px-3 py-1 text-[11px] font-semibold text-white"
          >
            Clear
          </button>
        ) : null}
      </div>

      <div className="grid gap-4 md:grid-cols-[240px_1fr] xl:grid-cols-[280px_1fr]">
        <section className="rounded-[22px] border border-white/60 p-4" style={GLASS_PANEL_STYLE}>
          <h2 className="mb-3 text-[15px] font-bold text-[var(--gray-900)]">Post status</h2>
          <div className="space-y-2">
            {STATUSES.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-[14px] px-3 py-2.5"
                style={{ backgroundColor: s.bg, color: s.ink }}
              >
                <span className="flex items-center gap-2 text-[13px] font-semibold">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.dot }} aria-hidden />
                  {s.label}
                </span>
                <span className="text-[13px] font-bold">{statusCounts[s.id]}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="min-w-0 rounded-[22px] border border-white/60 p-4" style={GLASS_PANEL_STYLE}>
          {searching ? (
            <div className="mb-4">
              <h2 className="text-[15px] font-bold text-[var(--gray-900)]">Search results</h2>
              <p className="text-[12px] text-[var(--gray-500)]">
                {searchResults.length} post{searchResults.length === 1 ? "" : "s"} match “{query.trim()}”
              </p>
            </div>
          ) : (
            <>
              <h2 className="mb-2 text-[15px] font-bold text-[var(--gray-900)]">In the pipeline</h2>
              <div className="mb-4 flex items-center justify-between gap-2 border-b border-black/10 pb-3">
                <button
                  type="button"
                  onClick={() => setSelectedKey(addDays(selectedKey, -1))}
                  className="rounded-full px-2 py-1 text-[13px] font-semibold text-[var(--gray-600)] hover:bg-white/50"
                >
                  ‹ Prev
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedKey(todayKey)}
                  className="text-center"
                >
                  <span className="block text-[14px] font-bold text-[var(--gray-900)]">
                    {selectedKey === todayKey ? "Today" : formatLongDate(selectedKey)}
                  </span>
                  {selectedKey === todayKey ? (
                    <span className="block text-[11px] text-[var(--gray-500)]">{formatLongDate(selectedKey)}</span>
                  ) : (
                    <span className="block text-[11px] font-semibold text-[var(--gray-500)] underline">Back to today</span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedKey(addDays(selectedKey, 1))}
                  className="rounded-full px-2 py-1 text-[13px] font-semibold text-[var(--gray-600)] hover:bg-white/50"
                >
                  Next ›
                </button>
              </div>
            </>
          )}

          {list.length === 0 ? (
            <div className="py-8 text-center">
              <p className="mb-4 text-[13px] text-[var(--gray-500)]">
                {searching ? "No posts match that search." : "Nothing planned for this day yet."}
              </p>
              {!searching ? (
                <button
                  type="button"
                  onClick={() => onCreate({ plannedOn: selectedKey })}
                  className="clay-login-submit !h-10 !px-5 !rounded-full text-[13px] font-semibold"
                >
                  <span className="relative z-[1]">Add a post on this day</span>
                </button>
              ) : null}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap justify-center gap-6 pb-2">
                {list.map((post) => (
                  <PostCard key={post.id} post={post} showDate={searching} {...cardActions} />
                ))}
              </div>
              {!searching ? (
                <div className="mt-3 text-center">
                  <button
                    type="button"
                    onClick={() => onCreate({ plannedOn: selectedKey })}
                    className="clay-btn !h-9 !rounded-full !px-4 text-[12px] font-semibold"
                  >
                    <span className="relative z-[1]">+ Add another post</span>
                  </button>
                </div>
              ) : null}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
