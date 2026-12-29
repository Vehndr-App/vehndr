"use client";

import Link from "next/link";
import { crmStageLabel } from "../../../constants/crm";

export default function CrmDuplicateModal({
  open,
  duplicate,
  onView,
  onCreateAnyway,
  onCancel,
  busy,
  confirmLabel = "Create anyway",
}) {
  if (!open || !duplicate) return null;

  const owner = duplicate.ownerName || "Unassigned";
  const city = duplicate.city || "—";
  const stage = crmStageLabel(duplicate.stage);

  return (
    <div className="fixed inset-0 z-[150] flex items-end justify-center bg-black/40 p-4 sm:items-center">
      <div
        role="dialog"
        className="w-full max-w-md rounded-[22px] border border-amber-200 bg-white p-5 shadow-xl"
      >
        <h2 className="text-lg font-bold text-[var(--gray-900)]">Possible duplicate</h2>
        <p className="mt-2 text-sm text-[var(--gray-700)]">
          <span className="font-semibold">{duplicate.businessName}</span> ({city}, stage {stage}, owner {owner})
        </p>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
          <Link
            href={`/admin/crm/${duplicate.id}`}
            onClick={onView}
            className="rounded-full border border-black/10 px-4 py-2 text-center text-sm font-semibold"
          >
            View existing record
          </Link>
          <button
            type="button"
            onClick={onCreateAnyway}
            disabled={busy}
            className="rounded-full bg-[var(--gray-900)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
          >
            {confirmLabel}
          </button>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-full border border-black/10 px-4 py-2 text-sm font-semibold"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}