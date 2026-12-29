import Link from "next/link";
import { crmSourceLabel, formatCrmDate, CRM_TERMINAL_STAGES } from "../../../constants/crm";

export default function CrmContactCard({ contact, pipeline }) {
  const showFollowUpWarning = contact.needsFollowUp;
  const overdue = contact.followUpOverdue;
  const dueToday = contact.followUpDueToday;

  let followClass = "text-[var(--gray-500)]";
  if (overdue) followClass = "text-red-600 font-semibold";
  else if (dueToday) followClass = "text-amber-700 font-semibold";

  return (
    <div className="vehndr-glass-panel relative !rounded-[14px] p-3 shadow-sm">
      <div className="flex items-start gap-2">
        <span
          className="mt-0.5 cursor-grab touch-none select-none text-[var(--gray-400)]"
          data-drag-handle
          title="Drag to change stage"
        >
          ⠿
        </span>
        <div className="min-w-0 flex-1">
          <Link href={`/admin/crm/${contact.id}`} className="block group">
            <p className="text-sm font-bold text-[var(--gray-900)] group-hover:underline line-clamp-2">
              {contact.businessName}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--gray-500)] line-clamp-1">
              {[contact.category, contact.city].filter(Boolean).join(" · ")}
            </p>
          </Link>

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

          {showFollowUpWarning ? (
            <p className="mt-2 text-[10px] font-semibold text-amber-800">⚠ Set a next follow-up</p>
          ) : contact.nextFollowUpAt && !CRM_TERMINAL_STAGES.has(contact.stage) ? (
            <p className={`mt-2 text-[10px] ${followClass}`}>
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