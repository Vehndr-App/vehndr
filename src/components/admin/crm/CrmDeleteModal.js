"use client";

export default function CrmDeleteModal({
  open,
  busy,
  title = "Delete permanently",
  description,
  confirmLabel = "Delete permanently",
  onClose,
  onConfirm,
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[150] flex items-end justify-center bg-black/40 p-4 sm:items-center">
      <div
        role="dialog"
        aria-labelledby="crm-delete-title"
        className="w-full max-w-md rounded-[22px] border border-black/10 bg-white p-5 shadow-xl"
      >
        <h2 id="crm-delete-title" className="text-lg font-bold text-[var(--gray-900)]">
          {title}
        </h2>
        <p className="mt-2 text-sm text-[var(--gray-600)]">{description}</p>
        <p className="mt-2 text-sm font-semibold text-red-800">This cannot be undone.</p>

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-full border border-black/10 px-4 py-2 text-sm font-semibold"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="rounded-full bg-red-700 px-5 py-2 text-sm font-semibold text-white disabled:opacity-40"
          >
            {busy ? "Deleting…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}