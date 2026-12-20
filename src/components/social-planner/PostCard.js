"use client";

import StickyNote from "./StickyNote";
import { isPublishedStatus } from "./constants";

const ACTION_BTN =
  "inline-flex h-8 w-full items-center justify-center rounded-[10px] border border-black/10 bg-white/70 px-2 text-[11px] font-semibold text-[var(--gray-800)] shadow-[0_1px_2px_rgba(40,35,30,0.06)] backdrop-blur-sm transition hover:bg-white disabled:opacity-50";

/** Sticky note with Edit / Copy / Mark published / Delete underneath. */
export default function PostCard({ post, saving, cardStyle = "sticky", onEdit, onCopy, onPublish, onDelete, showDate = true }) {
  const published = isPublishedStatus(post.status);
  return (
    <div className={`${cardStyle === "classic" ? "w-[260px]" : "w-[200px]"} flex-shrink-0 space-y-2`}>
      <StickyNote
        post={post}
        showDate={showDate}
        cardStyle={cardStyle}
        onClick={() => onEdit(post)}
        className={cardStyle === "classic" ? "!max-w-none" : "!max-w-none rounded-[4px]"}
      />
      <div className="grid grid-cols-2 gap-1.5 px-0.5">
        <button type="button" onClick={() => onEdit(post)} className={ACTION_BTN}>
          Edit
        </button>
        <button type="button" onClick={() => onCopy(post)} disabled={saving} className={ACTION_BTN}>
          Copy
        </button>
        {!published ? (
          <button
            type="button"
            onClick={() => onPublish(post)}
            className="inline-flex h-8 w-full items-center justify-center rounded-[10px] border border-black/15 bg-[var(--gray-900)] px-2 text-[11px] font-semibold text-white shadow-[0_1px_2px_rgba(40,35,30,0.1)] transition hover:bg-black"
          >
            Publish
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => onDelete(post)}
          className={`${ACTION_BTN} text-red-600 hover:bg-red-50 ${published ? "col-span-2" : ""}`}
        >
          Delete
        </button>
      </div>
    </div>
  );
}
