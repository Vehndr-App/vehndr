"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  compareCrmFollowUpPriority,
  crmFollowUpBadge,
  crmPipelineLabel,
  crmSourceLabel,
  crmStageLabel,
  formatCrmDate,
} from "../../../constants/crm";

const DESKTOP_COLUMNS = [
  { id: "businessName", label: "Business" },
  { id: "pipeline", label: "Type" },
  { id: "contactName", label: "Contact" },
  { id: "stage", label: "Stage" },
  { id: "ownerName", label: "Owner" },
  { id: "lastContactedAt", label: "Last contacted" },
  { id: "nextFollowUpAt", label: "Follow-up" },
  { id: "updatedAt", label: "Updated" },
];

function sortValue(contact, key) {
  switch (key) {
    case "stage":
      return crmStageLabel(contact.stage);
    case "pipeline":
      return crmPipelineLabel(contact.pipeline);
    case "source":
      return crmSourceLabel(contact.source);
    case "nextFollowUpAt":
    case "lastContactedAt":
    case "updatedAt":
      return contact[key] ? new Date(contact[key]).getTime() : 0;
    default:
      return (contact[key] || "").toString().toLowerCase();
  }
}

function sortContacts(contacts, sortKey, sortDir) {
  if (sortKey === "nextFollowUpAt" && sortDir === "asc") {
    return [...contacts].sort(compareCrmFollowUpPriority);
  }
  const dir = sortDir === "asc" ? 1 : -1;
  return [...contacts].sort((a, b) => {
    const av = sortValue(a, sortKey);
    const bv = sortValue(b, sortKey);
    if (av < bv) return -1 * dir;
    if (av > bv) return 1 * dir;
    return 0;
  });
}

function StageChip({ stage }) {
  return (
    <span className="inline-flex rounded-full border border-black/10 bg-white/80 px-2 py-0.5 text-[10px] font-semibold">
      {crmStageLabel(stage)}
    </span>
  );
}

export default function CrmListView({
  contacts,
  sortKey,
  sortDir,
  onSort,
  selectedIds,
  onToggleRow,
  onToggleAll,
  totalCount,
  pipelineCounts,
}) {
  const sorted = useMemo(() => sortContacts(contacts, sortKey, sortDir), [contacts, sortKey, sortDir]);

  const allSelected = contacts.length > 0 && contacts.every((c) => selectedIds.has(c.id));
  const someSelected = contacts.some((c) => selectedIds.has(c.id));

  const countLine =
    typeof totalCount === "number"
      ? `${totalCount} lead${totalCount === 1 ? "" : "s"}${
          pipelineCounts
            ? ` · ${crmPipelineLabel("vendor")} ${pipelineCounts.vendor ?? 0} · ${crmPipelineLabel("event_coordinator")} ${pipelineCounts.event_coordinator ?? 0}`
            : ""
        }`
      : null;

  return (
    <div className="space-y-3 pb-28 md:pb-8">
      {countLine ? (
        <p className="text-sm font-semibold text-[var(--gray-700)]">{countLine}</p>
      ) : null}

      <div className="md:hidden space-y-2">
        {sorted.map((contact) => {
          const badge = crmFollowUpBadge(contact);
          return (
            <motionCard key={contact.id} className="vehndr-glass-panel !rounded-[14px] p-3">
              <div className="flex gap-3">
                <input
                  type="checkbox"
                  className="mt-1 shrink-0"
                  checked={selectedIds.has(contact.id)}
                  onChange={() => onToggleRow(contact.id)}
                  aria-label={`Select ${contact.businessName}`}
                />
                <Link href={`/admin/crm/${contact.id}`} className="min-w-0 flex-1">
                  <p className="text-sm font-bold leading-snug text-[var(--gray-900)]">{contact.businessName}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <StageChip stage={contact.stage} />
                    <span className="text-[11px] text-[var(--gray-600)]">
                      {crmPipelineLabel(contact.pipeline)}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--gray-600)]">
                    {contact.ownerName || "Unassigned"}
                    {contact.city ? ` · ${contact.city}` : ""}
                    {contact.category ? ` · ${contact.category}` : ""}
                  </p>
                  <p className="mt-1 text-[11px] text-[var(--gray-600)]">
                    Last contacted: {contact.lastContactedAt ? formatCrmDate(contact.lastContactedAt) : "—"}
                  </p>
                  {badge ? (
                    <p
                      className={`mt-1 text-[11px] font-semibold ${
                        badge.kind === "overdue" ? "text-red-700" : "text-amber-900"
                      }`}
                    >
                      {badge.text}
                    </p>
                  ) : contact.nextFollowUpAt ? (
                    <p className="mt-1 text-[11px] text-[var(--gray-600)]">
                      Follow-up {formatCrmDate(contact.nextFollowUpAt)}
                    </p>
                  ) : null}
                </Link>
              </div>
            </motionCard>
          );
        })}
        {!sorted.length ? (
          <p className="py-8 text-center text-sm text-[var(--gray-500)]">No leads match these filters.</p>
        ) : null}
      </div>

      <div className="hidden vehndr-glass-panel overflow-hidden !rounded-[16px] md:block">
        <div className="overflow-x-auto">
          <table className="min-w-[960px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-black/10 bg-white/60 text-[11px] font-semibold uppercase tracking-wide text-[var(--gray-600)]">
                <th className="sticky left-0 z-10 w-10 bg-white/90 px-3 py-3">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = someSelected && !allSelected;
                    }}
                    onChange={(e) => onToggleAll(e.target.checked)}
                    aria-label="Select all"
                  />
                </th>
                {DESKTOP_COLUMNS.map((col) => {
                  const active = sortKey === col.id;
                  return (
                    <th
                      key={col.id}
                      className={`whitespace-nowrap px-3 py-3 ${col.id === "businessName" ? "sticky left-10 z-10 bg-white/90 min-w-[180px]" : ""}`}
                    >
                      <button
                        type="button"
                        className={`inline-flex items-center gap-1 ${active ? "text-[var(--gray-900)]" : ""}`}
                        onClick={() => onSort(col.id)}
                      >
                        {col.label}
                        {active ? (
                          <span className="text-[10px]" aria-hidden>
                            {sortDir === "asc" ? "▲" : "▼"}
                          </span>
                        ) : null}
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {sorted.map((contact) => {
                const badge = crmFollowUpBadge(contact);
                return (
                  <tr key={contact.id} className="border-b border-black/5 hover:bg-white/50">
                    <td className="sticky left-0 z-[1] bg-white/95 px-3 py-2.5">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(contact.id)}
                        onChange={() => onToggleRow(contact.id)}
                        aria-label={`Select ${contact.businessName}`}
                      />
                    </td>
                    <td className="sticky left-10 z-[1] max-w-[220px] bg-white/95 px-3 py-2.5">
                      <Link
                        href={`/admin/crm/${contact.id}`}
                        className="font-semibold leading-snug text-[var(--gray-900)] hover:underline"
                      >
                        {contact.businessName}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-[var(--gray-700)]">
                      {crmPipelineLabel(contact.pipeline)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-[var(--gray-700)]">
                      {contact.contactName || "—"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">{crmStageLabel(contact.stage)}</td>
                    <td className="whitespace-nowrap px-3 py-2.5">{contact.ownerName || "Unassigned"}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-[var(--gray-600)]">
                      {contact.lastContactedAt ? formatCrmDate(contact.lastContactedAt) : "—"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      {contact.nextFollowUpAt ? (
                        <span className={badge?.kind === "overdue" ? "font-semibold text-red-700" : ""}>
                          {formatCrmDate(contact.nextFollowUpAt)}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-[var(--gray-600)]">
                      {formatCrmDate(contact.updatedAt?.slice?.(0, 10) || contact.updatedAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!sorted.length ? (
          <p className="px-4 py-8 text-center text-sm text-[var(--gray-500)]">No leads match these filters.</p>
        ) : null}
      </div>
    </div>
  );
}

function motionCard({ className, children }) {
  return <div className={className}>{children}</div>;
}