"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  crmFollowUpBadge,
  crmSourceLabel,
  crmStageLabel,
  formatCrmDate,
} from "../../../constants/crm";

const COLUMNS = [
  { id: "businessName", label: "Business" },
  { id: "contactName", label: "Contact" },
  { id: "stage", label: "Stage" },
  { id: "ownerName", label: "Owner" },
  { id: "city", label: "City" },
  { id: "category", label: "Category" },
  { id: "source", label: "Source" },
  { id: "nextFollowUpAt", label: "Follow-up" },
  { id: "updatedAt", label: "Updated" },
];

function sortValue(contact, key) {
  switch (key) {
    case "stage":
      return crmStageLabel(contact.stage);
    case "source":
      return crmSourceLabel(contact.source);
    case "nextFollowUpAt":
    case "updatedAt":
      return contact[key] ? new Date(contact[key]).getTime() : 0;
    default:
      return (contact[key] || "").toString().toLowerCase();
  }
}

export default function CrmListView({
  contacts,
  sortKey,
  sortDir,
  onSort,
  selectedIds,
  onToggleRow,
  onToggleAll,
}) {
  const sorted = useMemo(() => {
    const dir = sortDir === "asc" ? 1 : -1;
    return [...contacts].sort((a, b) => {
      const av = sortValue(a, sortKey);
      const bv = sortValue(b, sortKey);
      if (av < bv) return -1 * dir;
      if (av > bv) return 1 * dir;
      return 0;
    });
  }, [contacts, sortKey, sortDir]);

  const allSelected = contacts.length > 0 && contacts.every((c) => selectedIds.has(c.id));
  const someSelected = contacts.some((c) => selectedIds.has(c.id));

  return (
    <div className="vehndr-glass-panel overflow-hidden !rounded-[16px]">
      <div className="overflow-x-auto">
        <table className="min-w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-black/10 bg-white/60 text-[11px] font-semibold uppercase tracking-wide text-[var(--gray-600)]">
              <th className="w-10 px-3 py-3">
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
              {COLUMNS.map((col) => {
                const active = sortKey === col.id;
                return (
                  <th key={col.id} className="whitespace-nowrap px-3 py-3">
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
                <tr
                  key={contact.id}
                  className="border-b border-black/5 hover:bg-white/50"
                >
                  <td className="px-3 py-2.5">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(contact.id)}
                      onChange={() => onToggleRow(contact.id)}
                      aria-label={`Select ${contact.businessName}`}
                    />
                  </td>
                  <td className="max-w-[200px] px-3 py-2.5">
                    <Link
                      href={`/admin/crm/${contact.id}`}
                      className="font-semibold text-[var(--gray-900)] hover:underline"
                    >
                      {contact.businessName}
                    </Link>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-[var(--gray-700)]">
                    {contact.contactName || "—"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-[var(--gray-800)]">
                    {crmStageLabel(contact.stage)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-[var(--gray-700)]">
                    {contact.ownerName || "Unassigned"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">{contact.city || "—"}</td>
                  <td className="max-w-[140px] truncate px-3 py-2.5" title={contact.category || ""}>
                    {contact.category || "—"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">{crmSourceLabel(contact.source)}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    {contact.nextFollowUpAt ? (
                      <span className={badge?.tone === "danger" ? "font-semibold text-red-700" : ""}>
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
  );
}