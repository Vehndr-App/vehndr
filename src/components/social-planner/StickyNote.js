"use client";

import {
  formatDateNumeric,
  formatOf,
  formatTime,
  linkDisplayText,
  noteColorOf,
  platformLabel,
  postDateKey,
  postLinks,
  postTimeKey,
  postTitle,
  statusOf,
  stickyTilt,
} from "./constants";

export default function StickyNote({
  post,
  compact = false,
  showDate = false,
  cardStyle = "sticky",
  onClick,
  draggable = false,
  onDragStart,
  onDragEnd,
  className = "",
}) {
  const color = noteColorOf(post);
  const timeLabel = formatTime(postTimeKey(post), { compact });
  const fullTimeLabel = formatTime(postTimeKey(post));
  const dateLabel = showDate ? formatDateNumeric(postDateKey(post)) : "";
  const tilt = stickyTilt(post);
  const status = statusOf(post);
  const links = postLinks(post);
  const isClassic = cardStyle === "classic";
  const Tag = onClick && !draggable ? "button" : "div";

  if (isClassic) {
    return (
      <Tag
        type={Tag === "button" ? "button" : undefined}
        role={onClick && draggable ? "button" : undefined}
        tabIndex={onClick && draggable ? 0 : undefined}
        draggable={draggable || undefined}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onClick={onClick}
        onKeyDown={
          onClick && draggable
            ? (e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onClick(e);
                }
              }
            : undefined
        }
        className={`sticky-note relative flex overflow-hidden rounded-[14px] border border-black/[0.07] bg-white text-left select-none shadow-[0_1px_2px_rgba(16,24,40,0.05),0_4px_14px_rgba(16,24,40,0.06)] ${
          draggable ? "cursor-grab active:cursor-grabbing" : onClick ? "cursor-pointer" : ""
        } ${onClick ? "transition hover:-translate-y-0.5 hover:shadow-[0_2px_4px_rgba(16,24,40,0.06),0_10px_24px_rgba(16,24,40,0.10)]" : ""} ${
          compact ? "w-full !rounded-[8px]" : "w-full"
        } ${className}`}
        title={`${postTitle(post)}${dateLabel ? ` · ${dateLabel}` : ""}${fullTimeLabel ? ` · ${fullTimeLabel}` : ""}`}
      >
        <span
          className={`${compact ? "w-[3px]" : "w-[5px]"} flex-shrink-0 self-stretch`}
          style={{ backgroundColor: color.accent || color.swatch }}
          aria-hidden
        />
        {compact ? (
          <div className="min-w-0 flex-1 px-1.5 py-1 text-left sm:px-2 sm:py-1.5">
            {timeLabel ? (
              <span className="block truncate text-[8px] font-semibold leading-none text-[var(--gray-500)] sm:text-[9px] xl:text-[10px]">
                {timeLabel}
              </span>
            ) : null}
            <p className="mt-0.5 line-clamp-2 break-words text-[9px] font-bold leading-tight text-[var(--gray-900)] sm:text-[10px] xl:text-[12px]">
              {postTitle(post)}
            </p>
          </div>
        ) : (
          <div className="flex min-h-[150px] min-w-0 flex-1 flex-col p-3.5 text-left">
            <span className="truncate text-[11px] font-semibold text-[var(--gray-500)]">
              {[dateLabel, fullTimeLabel].filter(Boolean).join(" · ") || "No time set"}
            </span>
            <p className="mt-1.5 line-clamp-2 break-words text-[15px] font-bold leading-snug text-[var(--gray-900)]">
              {postTitle(post)}
            </p>
            {post.caption && post.caption !== post.title ? (
              <p className="mt-1 line-clamp-3 break-words text-[12px] leading-relaxed text-[var(--gray-600)]">
                {post.caption}
              </p>
            ) : null}
            <div className="mt-auto flex flex-wrap items-center gap-1 pt-3">
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                style={{ backgroundColor: status.bg, color: status.ink }}
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: status.dot }} aria-hidden />
                {status.label}
              </span>
              {formatOf(post) ? (
                <span
                  className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                  style={{ backgroundColor: formatOf(post).bg, color: formatOf(post).ink }}
                >
                  {formatOf(post).label}
                </span>
              ) : null}
              {(Array.isArray(post.platforms) ? post.platforms : []).slice(0, 3).map((p) => (
                <span
                  key={p}
                  className="rounded-full border border-black/10 px-2 py-0.5 text-[10px] font-semibold text-[var(--gray-600)]"
                >
                  {platformLabel(p)}
                </span>
              ))}
              {links.length > 0 ? (
                <span className="truncate text-[10px] font-semibold text-[var(--gray-400)]">
                  🔗 {linkDisplayText(links[0])}
                  {links.length > 1 ? ` +${links.length - 1}` : ""}
                </span>
              ) : null}
            </div>
          </div>
        )}
      </Tag>
    );
  }

  return (
    <Tag
      type={Tag === "button" ? "button" : undefined}
      role={onClick && draggable ? "button" : undefined}
      tabIndex={onClick && draggable ? 0 : undefined}
      draggable={draggable || undefined}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={onClick}
      onKeyDown={
        onClick && draggable
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick(e);
              }
            }
          : undefined
      }
      className={`sticky-note relative block text-left select-none ${
        draggable ? "cursor-grab active:cursor-grabbing" : onClick ? "cursor-pointer" : ""
      } ${onClick ? "transition-transform hover:scale-[1.04] hover:z-10" : ""} ${
        compact ? "w-full" : "w-full max-w-[220px]"
      } ${className}`}
      style={{
        transform: `rotate(${tilt}deg)`,
        filter: "drop-shadow(3px 6px 8px rgba(40,35,30,0.22))",
        color: color.ink,
      }}
      title={`${postTitle(post)}${dateLabel ? ` · ${dateLabel}` : ""}${fullTimeLabel ? ` · ${fullTimeLabel}` : ""}`}
    >
      <div className="relative aspect-[1199/1128]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={color.src}
          alt=""
          draggable={false}
          className="pointer-events-none absolute inset-0 h-full w-full object-contain select-none"
        />
        {compact ? (
          <div className="absolute inset-[20%_12%_26%_12%] flex flex-col items-center justify-center text-center">
            {timeLabel ? (
              <p className="w-full whitespace-nowrap text-[6.5px] font-extrabold leading-none tracking-tight opacity-90">
                {timeLabel}
              </p>
            ) : null}
            <p className="mt-0.5 w-full truncate text-[8px] font-extrabold leading-tight">
              {postTitle(post)}
            </p>
          </div>
        ) : (
          <div
            className={`absolute ${
              showDate ? "inset-[26%_14%_24%_14%]" : "inset-[22%_14%_24%_14%]"
            } flex min-h-0 flex-col overflow-hidden text-center`}
          >
            {dateLabel ? (
              <p className="shrink-0 text-[10px] font-extrabold leading-tight tracking-wide opacity-85">
                {dateLabel}
              </p>
            ) : null}
            {fullTimeLabel ? (
              <p
                className={`shrink-0 text-[11px] font-bold leading-tight opacity-80 ${
                  dateLabel ? "mt-0.5" : ""
                }`}
              >
                {fullTimeLabel}
              </p>
            ) : null}
            <p className="mt-1 shrink-0 line-clamp-2 text-[14px] font-extrabold leading-snug">
              {postTitle(post)}
            </p>
            <p className="mt-1 shrink-0 truncate text-[10px] font-semibold opacity-70">
              {status.label}
              {formatOf(post) ? ` · ${formatOf(post).label}` : ""}
            </p>
            {links.length > 0 ? (
              <p className="mt-1 shrink-0 truncate text-[9px] font-semibold opacity-65">
                {linkDisplayText(links[0])}
                {links.length > 1 ? ` +${links.length - 1}` : ""}
              </p>
            ) : null}
            {post.caption && post.caption !== post.title ? (
              <p className="mt-1.5 min-h-0 line-clamp-2 overflow-hidden text-ellipsis text-[11px] leading-snug opacity-85">
                {post.caption}
              </p>
            ) : null}
          </div>
        )}
      </div>
    </Tag>
  );
}

export function StatusPill({ post, size = "sm" }) {
  const status = statusOf(post);
  const small = size === "xs";
  return (
    <span
      className={`inline-flex max-w-full items-center truncate rounded-full font-semibold ${
        small ? "gap-0.5 px-1 py-0.5 text-[6px] font-bold leading-none" : "gap-1.5 px-2 py-0.5 text-[11px]"
      }`}
      style={{ backgroundColor: status.bg, color: status.ink }}
      title={status.label}
    >
      <span
        className={`${small ? "h-1.5 w-1.5" : "h-1.5 w-1.5"} flex-shrink-0 rounded-full`}
        style={{ backgroundColor: status.dot }}
        aria-hidden
      />
      <span className="truncate">{status.label}</span>
    </span>
  );
}
