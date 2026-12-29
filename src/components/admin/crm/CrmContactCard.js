import Link from "next/link";
import { useState } from "react";
import { CRM_STAGES, crmFollowUpBadge, crmSourceLabel, formatCrmDate } from "../../../constants/crm";

export default function CrmContactCard({ contact, dragHandleProps, onMoveStage }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const badge = crmFollowUpBadge(contact);

  return (
    <div className="vehndr-glass-panel relative !rounded-[14px] p-3 shadow-sm">
      <div className="flex items-start gap-2">
        <button
          type="button"
          className="mt-0.5 flex min-h-[44px] min-w-[36px] shrink-0 cursor-grab touch-manipulation items-center justify-center rounded-lg text-lg text-[var(--gray-500)] active:bg-black/5"
          title="Drag to change stage"
          {...dragHandleProps}
        >
          ⠿
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <Link href={`/admin/crm/${contact.id}`} className="block min-w-0 flex-1 group">
              <p className="text-sm font-bold text-[var(--gray-900)] group-hover:underline line-clamp-2">
                {contact.businessName}
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--gray-500)] line-clamp-1">
                {[contact.category, contact.city].filter(Boolean).join(" · ")}
              </p>
            </Link>
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                className="min-h-[36px] rounded-full border border-black/10 px-2.5 text-[11px] font-semibold text-[var(--gray-800)]"
              >
                Move…
              </button>
              {menuOpen ? (
                <>
                  <button
                    type="button"
                    className="fixed inset-0 z-10 cursor-default"
                    aria-label="Close menu"
                    onClick={() => setMenuOpen(false)}
                  />
                  <ul className="absolute right-0 z-20 mt-1 max-h-48 w-44 overflow-y-auto rounded-xl border border-black/10 bg-white py-1 shadow-lg">
                    {CRM_STAGES.filter((s) => s.id !== contact.stage).map((s) => (
                      <li key={s.id}>
                        <button
                          type="button"
                          className="w-full px-3 py-2 text-left text-xs font-semibold hover:bg-black/5"
                          onClick={() => {
                            setMenuOpen(false);
                            onMoveStage?.(contact, s.id);
                          }}
                        >
                          {s.label}
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
            <span className="rounded-full bg-black/5 px-2 py-0.5 font-medium text-[var(--gray-700)]">
              {crmSourceLabel(contact.source)}
            </span>
            {contact.ownerName ? (
              <span className="rounded-full bg-[var(--gray-900)] px-2 py-0.5 font-semibold text-white">
                {initials(contact.ownerName)}
              </span>
            ) : (
              <span className="rounded-full border border-dashed border-black/20 px-2 py-0.5 text-[var(--gray-500)]">
                Unassigned
              </span>
            )}
            {contact.priority === "high" ? (
              <span className="text-red-600" title="High priority">
                ●
              </span>
            ) : null}
          </div>

          {badge ? (
            <p
              className={`mt-2 text-[10px] font-semibold ${
                badge.kind === "overdue"
                  ? "text-red-600"
                  : badge.kind === "today"
                    ? "text-amber-800"
                    : "text-amber-800"
              }`}
            >
              {badge.text}
            </p>
          ) : contact.nextFollowUpAt ? (
            <p className="mt-2 text-[10px] text-[var(--gray-500)]">
              Next: {formatCrmDate(contact.nextFollowUpAt)}
              {contact.nextFollowUpNote ? ` — ${contact.nextFollowUpNote}` : ""}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function initials(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}