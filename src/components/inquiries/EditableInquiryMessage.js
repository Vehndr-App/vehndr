"use client";

import { useRef, useCallback, useState } from "react";

function fmtRevisionTime(dateStr) {
  if (!dateStr) return "";
  return new Date(dateStr).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function useLongPress(callback, { delay = 480, disabled = false } = {}) {
  const timerRef = useRef(null);
  const firedRef = useRef(false);

  const clear = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const onTouchStart = useCallback(() => {
    if (disabled) return;
    firedRef.current = false;
    clear();
    timerRef.current = setTimeout(() => {
      firedRef.current = true;
      callback();
    }, delay);
  }, [callback, clear, delay, disabled]);

  const onTouchEnd = useCallback(() => {
    clear();
  }, [clear]);

  const onTouchMove = useCallback(() => {
    clear();
  }, [clear]);

  return { onTouchStart, onTouchEnd, onTouchMove, firedRef };
}

function MessageBubble({
  msg,
  isOwn,
  vendorAvatar,
  otherPartyInitial,
  isEditing,
  canOpenEditMenu,
  onRequestEdit,
  children,
}) {
  const hasImages = msg.images?.length > 0;
  const hasText = Boolean(msg.body?.trim());
  const longPress = useLongPress(onRequestEdit, { disabled: !canOpenEditMenu });

  function handleContextMenu(e) {
    if (!canOpenEditMenu) return;
    e.preventDefault();
    onRequestEdit();
  }

  const bubbleShellClass = `text-[14px] leading-relaxed whitespace-pre-wrap transition-opacity ${
    hasImages && !hasText ? "p-1.5" : hasText ? "px-4 py-2.5" : ""
  } ${
    isOwn
      ? "text-white rounded-[18px] rounded-br-[4px]"
      : "bg-white text-[var(--gray-800)] border border-[var(--gray-100)] rounded-[18px] rounded-bl-[4px]"
  } ${msg.optimistic ? "opacity-50" : ""} ${isEditing ? "opacity-55 ring-2 ring-[var(--gray-400)] ring-offset-2 ring-offset-[var(--gray-50)]" : ""}`;

  const bubbleStyle = isOwn
    ? { background: "var(--gray-900)", boxShadow: "0 1px 4px rgba(0,0,0,0.12)" }
    : { boxShadow: "0 1px 4px rgba(0,0,0,0.06)" };

  return (
    <div className={`flex items-end gap-2 mb-0.5 ${isOwn ? "flex-row-reverse" : "flex-row"}`}>
      {!isOwn && (
        <div className="w-7 h-7 rounded-full overflow-hidden flex items-center justify-center bg-[var(--gray-900)] text-white text-[10px] font-bold flex-shrink-0">
          {vendorAvatar ? (
            <img src={vendorAvatar} alt="" className="w-full h-full object-cover" />
          ) : (
            otherPartyInitial
          )}
        </div>
      )}
      <div className="max-w-[78%] flex flex-col gap-0.5 items-stretch">
        <div className={bubbleShellClass} style={bubbleStyle}>
          {hasImages && (
            <span className={`flex flex-col gap-1.5 ${hasText ? "mb-2" : ""}`} aria-hidden={false}>
              {msg.images.map((img) => (
                <span key={img.id} className="block select-none">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.url}
                    alt=""
                    draggable={false}
                    className="rounded-xl max-h-64 max-w-full w-auto object-cover pointer-events-none"
                  />
                </span>
              ))}
            </span>
          )}
          {hasText && (
            <div
              role={canOpenEditMenu ? "button" : undefined}
              tabIndex={canOpenEditMenu ? 0 : undefined}
              onContextMenu={handleContextMenu}
              onTouchStart={longPress.onTouchStart}
              onTouchEnd={longPress.onTouchEnd}
              onTouchMove={longPress.onTouchMove}
              onKeyDown={(e) => {
                if (!canOpenEditMenu) return;
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onRequestEdit();
                }
              }}
              className={canOpenEditMenu ? "cursor-text" : undefined}
            >
              {msg.body}
            </div>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}

export default function EditableInquiryMessage({
  msg,
  isOwn,
  canEdit,
  isEditing = false,
  onRequestEdit,
  vendorAvatar,
  otherPartyInitial,
}) {
  const [showHistory, setShowHistory] = useState(false);

  const revisions = msg.revisions || [];
  const hasHistory = revisions.length > 0 || msg.editedAt;
  const isOptimistic = String(msg.id).startsWith("optimistic-");
  const canOpenEditMenu =
    Boolean(onRequestEdit) && canEdit && !isOptimistic && Boolean(msg.body?.trim()) && !isEditing;
  const showEditButton = canOpenEditMenu;

  return (
    <div>
      <MessageBubble
        msg={msg}
        isOwn={isOwn}
        isEditing={isEditing}
        canOpenEditMenu={canOpenEditMenu}
        onRequestEdit={onRequestEdit}
        vendorAvatar={vendorAvatar}
        otherPartyInitial={otherPartyInitial}
      >
        {!isOptimistic && (showEditButton || msg.editedAt || hasHistory) && (
          <div className={`flex flex-wrap items-center gap-x-2.5 gap-y-0 ${isOwn ? "justify-end" : "justify-start"}`}>
            {isOwn && showEditButton && (
              <button
                type="button"
                onClick={onRequestEdit}
                className="text-[10px] font-semibold text-[var(--gray-400)] hover:text-[var(--gray-700)]"
              >
                Edit
              </button>
            )}
            {(msg.editedAt || hasHistory) && (
              <button
                type="button"
                onClick={() => hasHistory && setShowHistory((v) => !v)}
                disabled={!hasHistory}
                className={`text-[10px] font-medium ${
                  hasHistory
                    ? "text-[var(--gray-400)] hover:text-[var(--gray-600)]"
                    : "text-[var(--gray-400)] cursor-default opacity-80"
                }`}
              >
                Edited
              </button>
            )}
          </div>
        )}
      </MessageBubble>

      {showHistory && hasHistory && (
        <div
          className={`mt-1.5 mb-2 max-w-[85%] rounded-2xl border border-[var(--gray-100)] bg-white/95 p-3 text-xs shadow-sm ${
            isOwn ? "ml-auto mr-0" : "mr-auto ml-9"
          }`}
        >
          <p className="font-semibold text-[var(--gray-700)] mb-2 text-[11px]">Previous versions</p>
          <ul className="space-y-2">
            {revisions.map((rev, i) => (
              <li key={rev.id} className="border-l-2 border-[var(--gray-200)] pl-2.5">
                <p className="text-[10px] font-medium text-[var(--gray-400)]">
                  {i === 0 ? "Original" : fmtRevisionTime(rev.savedAt)}
                </p>
                <p className="text-[var(--gray-700)] whitespace-pre-wrap mt-0.5">{rev.body}</p>
              </li>
            ))}
            <li className="border-l-2 border-[var(--gray-900)] pl-2.5">
              <p className="text-[10px] font-medium text-[var(--gray-800)]">Current</p>
              <p className="text-[var(--gray-900)] whitespace-pre-wrap mt-0.5">{msg.body}</p>
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}