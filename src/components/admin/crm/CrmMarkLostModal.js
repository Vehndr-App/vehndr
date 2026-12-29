"use client";

import { useState } from "react";
import { CRM_LOST_REASONS } from "../../../constants/crm";

export default function CrmMarkLostModal({ open, onClose, onConfirm, busy }) {
  const [lostReason, setLostReason] = useState("");
  const [note, setNote] = useState("");

  if (!open) return null;

  function handleClose() {
    setLostReason("");
    setNote("");
    onClose();
  }

  async function handleConfirm() {
    if (!lostReason) return;
    await onConfirm({ lost_reason: lostReason, note: note.trim() });
    setLostReason("");
    setNote("");
  }

  return (
    <div className="fixed inset-0 z-[150] flex items-end justify-center bg-black/40 p-4 sm:items-center">
      <motionSafe
        className="w-full max-w-md rounded-[22px] border border-black/10 bg-white p-5 shadow-xl"
        role="dialog"
        aria-labelledby="crm-mark-lost-title"
      >
        <h2 id="crm-mark-lost-title" className="text-lg font-bold text-[var(--gray-900)]">
          Mark as lost
        </h2>
        <p className="mt-1 text-sm text-[var(--gray-600)]">Choose why this lead didn&apos;t work out.</p>

        <label className="mt-4 block text-xs font-semibold uppercase tracking-wide text-[var(--gray-500)]">
          Lost reason *
          <select
            value={lostReason}
            onChange={(e) => setLostReason(e.target.value)}
            className="input mt-1 w-full !text-sm font-normal normal-case"
          >
            <option value="">Select a reason…</option>
            {CRM_LOST_REASONS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        </label>

        <label className="mt-3 block text-xs font-semibold uppercase tracking-wide text-[var(--gray-500)]">
          Note (optional)
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Anything to remember if we revisit them?"
            className="input mt-1 w-full !text-sm font-normal normal-case"
          />
        </label>

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={handleClose}
            disabled={busy}
            className="rounded-full border border-black/10 px-4 py-2 text-sm font-semibold"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={!lostReason || busy}
            className="rounded-full bg-[var(--gray-900)] px-5 py-2 text-sm font-semibold text-white disabled:opacity-40"
          >
            {busy ? "Saving…" : "Mark lost"}
          </button>
        </div>
      </motionSafe>
    </div>
  );
}

function motionSafe({ className, children, ...props }) {
  return (
    <div className={className} {...props}>
      {children}
    </div>
  );
}