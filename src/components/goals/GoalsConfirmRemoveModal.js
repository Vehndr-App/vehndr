"use client";

import { useEffect, useRef } from "react";

export default function GoalsConfirmRemoveModal({
  open,
  busy,
  goalTitle,
  onClose,
  onConfirm,
  variant = "littleGoal",
}) {
  const isReminder = variant === "reminder";
  const isBigGoal = variant === "bigGoal";
  const isHabit = variant === "habit";
  const eyebrow = isReminder
    ? "Remove reminder"
    : isBigGoal
      ? "Remove big goal"
      : isHabit
        ? "Remove habit"
        : "Remove goal";
  const titled = goalTitle?.trim();
  const heading = isReminder
    ? "Remove this reminder?"
    : isBigGoal
      ? "Remove this big goal?"
      : isHabit
        ? titled
          ? `Remove “${titled}”?`
          : "Remove this habit?"
        : titled
          ? `Remove “${titled}”?`
          : "Remove this little goal?";
  const confirmLabel = isReminder
    ? "Remove reminder"
    : isBigGoal
      ? "Remove big goal"
      : isHabit
        ? "Remove habit"
        : "Remove";
  const cancelRef = useRef(null);
  const lastFocus = useRef(null);

  useEffect(() => {
    if (open) {
      lastFocus.current = document.activeElement;
      cancelRef.current?.focus();
    } else if (lastFocus.current && typeof lastFocus.current.focus === "function") {
      lastFocus.current.focus();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    function onKey(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[150] flex items-end justify-center bg-black/40 p-4 sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="goals-remove-title"
        className="w-full max-w-md rounded-[20px] border border-black/10 bg-white p-5 shadow-xl"
      >
        <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">{eyebrow}</p>
        <h2 id="goals-remove-title" className="mt-1 font-display text-lg font-bold text-[#28231e]">
          {heading}
        </h2>
        <p className="mt-2 text-sm text-[#28231e]/75">
          {titled && (isHabit || variant === "littleGoal") ? (
            <>
              {isHabit ? "This habit" : "This little goal"} will be removed from your list. This cannot be undone.
            </>
          ) : (
            <>
              {titled ? <span className="font-semibold text-[#28231e]">{goalTitle}</span> : "This item"} will be removed
              from your list. This cannot be undone.
            </>
          )}
        </p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            ref={cancelRef}
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-full border border-black/10 px-4 py-2 text-sm font-semibold text-[#28231e]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="rounded-full bg-[#28231e] px-5 py-2 text-sm font-semibold text-white disabled:opacity-40"
          >
            {busy ? "Removing…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}