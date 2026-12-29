"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { listCrmContacts } from "../../../services/crm";
import {
  CRM_PIPELINES,
  CRM_SOURCES,
  CRM_MARKET_PRESETS,
  CRM_VENDOR_CATEGORIES,
  CRM_COORDINATOR_CATEGORY,
} from "../../../constants/crm";
import CrmKanbanBoard from "../../../components/admin/crm/CrmKanbanBoard";
import CrmListView from "../../../components/admin/crm/CrmListView";
import CrmBoardSkeleton from "../../../components/admin/crm/CrmBoardSkeleton";
import CrmMarkLostModal from "../../../components/admin/crm/CrmMarkLostModal";
import CrmImportModal from "../../../components/admin/crm/CrmImportModal";
import CrmDeleteModal from "../../../components/admin/crm/CrmDeleteModal";
import { useCrmToast } from "../../../components/admin/crm/CrmToast";
import { useCrmAdminOwners } from "../../../hooks/useCrmAdminOwners";
import {
  bulkArchiveCrmContacts,
  bulkDeleteCrmContacts,
  bulkUpdateCrmContacts,
  createCrmActivity,
  exportCrmContactsCsv,
  updateCrmContact,
} from "../../../services/crm";
import { CRM_STAGES, crmLostReasonLabel } from "../../../constants/crm";

export default function AdminCrmPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pipeline = searchParams.get("pipeline") || "vendor";
  const archived = searchParams.get("archived") === "true";
  const ownerId = searchParams.get("owner_id") || "";
  const city = searchParams.get("city") || "";
  const source = searchParams.get("source") || "";
  const category = searchParams.get("category") || "";
  const q = searchParams.get("q") || "";
  const view = searchParams.get("view") === "list" ? "list" : "board";
  const sortKey = searchParams.get("sort") || "nextFollowUpAt";
  const sortDir =
    searchParams.get("dir") || (sortKey === "nextFollowUpAt" ? "asc" : "desc");

  const [contacts, setContacts] = useState([]);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [importOpen, setImportOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkMarkLostOpen, setBulkMarkLostOpen] = useState(false);
  const [stageCounts, setStageCounts] = useState({});
  const [totalCount, setTotalCount] = useState(0);
  const [pipelineCounts, setPipelineCounts] = useState(null);
  const owners = useCrmAdminOwners();
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [initialLoad, setInitialLoad] = useState(true);
  const [error, setError] = useState("");
  const [markLostTarget, setMarkLostTarget] = useState(null);
  const [markLostBusy, setMarkLostBusy] = useState(false);
  const { showToast } = useCrmToast();

  const setParams = useCallback(
    (patch) => {
      const next = new URLSearchParams(searchParams.toString());
      Object.entries(patch).forEach(([key, val]) => {
        if (val === "" || val == null) next.delete(key);
        else next.set(key, String(val));
      });
      router.replace(`/admin/crm?${next.toString()}`);
    },
    [router, searchParams]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await listCrmContacts({
        pipeline,
        archived,
        owner_id: ownerId,
        city,
        source,
        category,
        q,
      });
      setContacts(data.contacts || []);
      setStageCounts(data.stageCounts || {});
      setTotalCount(data.totalCount ?? (data.contacts || []).length);
      setPipelineCounts(data.pipelineCounts || null);
    } catch (err) {
      setError(err?.message || "Could not load CRM.");
    } finally {
      setLoading(false);
      setInitialLoad(false);
    }
  }, [pipeline, archived, ownerId, city, source, category, q]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    setSelectedIds(new Set());
  }, [pipeline, archived, ownerId, city, source, category, q, view]);

  const overdueCount = useMemo(
    () => contacts.filter((c) => c.followUpOverdue).length,
    [contacts]
  );
  const needsActionCount = useMemo(
    () => contacts.filter((c) => c.needsFollowUp).length,
    [contacts]
  );

  const categoryOptions =
    pipeline === "event_coordinator" ? [CRM_COORDINATOR_CATEGORY] : CRM_VENDOR_CATEGORIES;

  const filterParams = useMemo(() => {
    const p = { pipeline, owner_id: ownerId, city, source, category, q };
    if (archived) p.archived = true;
    return p;
  }, [pipeline, archived, ownerId, city, source, category, q]);

  const toggleRow = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = (on) => {
    setSelectedIds(on ? new Set(contacts.map((c) => c.id)) : new Set());
  };

  const onSort = (key) => {
    if (sortKey !== key) {
      const dir = key === "nextFollowUpAt" ? "asc" : "desc";
      setParams({ sort: key, dir, view: "list" });
      return;
    }
    setParams({ sort: key, dir: sortDir === "asc" ? "desc" : "asc", view: "list" });
  };

  const runBulk = async (body, { successMessage }) => {
    const ids = [...selectedIds];
    if (!ids.length) return;
    setBulkBusy(true);
    try {
      const res = await bulkUpdateCrmContacts({ ids, ...body }, filterParams);
      const n = res?.updated ?? ids.length;
      showToast(successMessage || `Updated ${n} leads`);
      setSelectedIds(new Set());
      setBulkMarkLostOpen(false);
      await load();
    } catch (err) {
      showToast(err?.message || "Bulk update failed.", "error");
    } finally {
      setBulkBusy(false);
    }
  };

  return (
    <div className={`mx-auto max-w-[1600px] px-4 py-6 sm:px-6 ${view === "list" ? "pb-24 md:pb-8" : ""}`}>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--gray-900)]">CRM</h1>
          <p className="mt-1 text-sm text-[var(--gray-500)]">
            Track vendor and coordinator outreach — keep every active lead moving.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-full border border-black/10 bg-white/80 p-0.5">
            <button
              type="button"
              onClick={() => setParams({ view: "board" })}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                view === "board" ? "bg-[var(--gray-900)] text-white" : "text-[var(--gray-700)]"
              }`}
            >
              Board
            </button>
            <button
              type="button"
              onClick={() => setParams({ view: "list" })}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                view === "list" ? "bg-[var(--gray-900)] text-white" : "text-[var(--gray-700)]"
              }`}
            >
              List
            </button>
          </div>
          <button
            type="button"
            disabled={exportBusy}
            onClick={async () => {
              setExportBusy(true);
              try {
                await exportCrmContactsCsv(filterParams);
              } catch (err) {
                showToast(err?.message || "Export failed.", "error");
              } finally {
                setExportBusy(false);
              }
            }}
            className="rounded-full border border-black/15 px-4 py-2.5 text-sm font-semibold disabled:opacity-50"
          >
            {exportBusy ? "Exporting…" : "Export CSV"}
          </button>
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="rounded-full border border-black/15 px-4 py-2.5 text-sm font-semibold"
          >
            Import
          </button>
          <Link
            href={`/admin/crm/new?pipeline=${pipeline}`}
            className="rounded-full bg-[var(--gray-900)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-black"
          >
            + Add lead
          </Link>
        </div>
      </div>

      {(overdueCount > 0 || needsActionCount > 0) && !archived ? (
        <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-sm text-amber-950">
          {overdueCount > 0 ? (
            <p className="font-semibold">{overdueCount} overdue follow-up{overdueCount === 1 ? "" : "s"}</p>
          ) : null}
          {needsActionCount > 0 ? (
            <p className={overdueCount > 0 ? "mt-1 text-amber-900" : "font-semibold"}>
              {needsActionCount} active lead{needsActionCount === 1 ? "" : "s"} missing a next follow-up date
            </p>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      ) : null}

      <div className="vehndr-glass-panel mb-4 flex flex-wrap items-center gap-2 !rounded-[16px] p-3">
        <div className="flex rounded-full border border-black/10 bg-white/80 p-0.5">
          {CRM_PIPELINES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setParams({ pipeline: p.id, category: "" })}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold ${
                pipeline === p.id ? "bg-[var(--gray-900)] text-white" : "text-[var(--gray-700)]"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <input
          type="search"
          placeholder="Search name…"
          value={q}
          onChange={(e) => setParams({ q: e.target.value })}
          className="min-w-[140px] flex-1 rounded-full border border-black/10 bg-white/90 px-3 py-1.5 text-sm"
        />

        <select
          value={ownerId}
          onChange={(e) => setParams({ owner_id: e.target.value })}
          className="rounded-full border border-black/10 bg-white/90 px-3 py-1.5 text-xs font-semibold"
        >
          <option value="">All owners</option>
          <option value="unassigned">Unassigned</option>
          {owners.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name || u.email}
            </option>
          ))}
        </select>

        <select
          value={city}
          onChange={(e) => setParams({ city: e.target.value })}
          className="rounded-full border border-black/10 bg-white/90 px-3 py-1.5 text-xs font-semibold"
        >
          <option value="">All cities</option>
          {CRM_MARKET_PRESETS.filter((c) => c !== "Other").map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={category}
          onChange={(e) => setParams({ category: e.target.value })}
          className="max-w-[160px] rounded-full border border-black/10 bg-white/90 px-3 py-1.5 text-xs font-semibold"
        >
          <option value="">All categories</option>
          {categoryOptions.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={source}
          onChange={(e) => setParams({ source: e.target.value })}
          className="rounded-full border border-black/10 bg-white/90 px-3 py-1.5 text-xs font-semibold"
        >
          <option value="">All sources</option>
          {CRM_SOURCES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>

        <label className="flex items-center gap-2 rounded-full border border-black/10 bg-white/90 px-3 py-1.5 text-xs font-semibold">
          <input
            type="checkbox"
            checked={archived}
            onChange={(e) => setParams({ archived: e.target.checked ? "true" : "" })}
          />
          Show archived
        </label>
      </div>

      {view === "list" && selectedIds.size > 0 ? (
        <div className="vehndr-glass-panel mb-3 flex flex-wrap items-center gap-2 !rounded-[14px] px-4 py-3 md:sticky md:top-2 md:z-20">
          <span className="text-sm font-semibold text-[var(--gray-800)]">{selectedIds.size} selected</span>
          <select
            className="rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-semibold"
            defaultValue=""
            disabled={bulkBusy}
            onChange={async (e) => {
              const val = e.target.value;
              e.target.value = "";
              if (!val) return;
              if (val === "lost") {
                setBulkMarkLostOpen(true);
                return;
              }
              await runBulk({ stage: val }, { successMessage: "Stage updated" });
            }}
          >
            <option value="">Move to stage…</option>
            {CRM_STAGES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          <select
            className="rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-semibold"
            defaultValue=""
            disabled={bulkBusy}
            onChange={async (e) => {
              const val = e.target.value;
              e.target.value = "";
              if (val === "") return;
              await runBulk(
                { assign_owner_id: val === "unassigned" ? "unassigned" : val },
                { successMessage: "Owner updated" }
              );
            }}
          >
            <option value="">Assign owner…</option>
            <option value="unassigned">Unassigned</option>
            {owners.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name || u.email}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={bulkBusy}
            onClick={async () => {
              const ids = [...selectedIds];
              setBulkBusy(true);
              try {
                await bulkArchiveCrmContacts(ids, filterParams);
                showToast(`Archived ${ids.length} leads`);
                setSelectedIds(new Set());
                await load();
              } catch (err) {
                showToast(err?.message || "Archive failed.", "error");
              } finally {
                setBulkBusy(false);
              }
            }}
            className="rounded-full border border-black/10 px-3 py-1.5 text-xs font-semibold"
          >
            Archive
          </button>
          <button
            type="button"
            disabled={bulkBusy}
            onClick={() => setBulkDeleteOpen(true)}
            className="rounded-full border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-800"
          >
            Delete
          </button>
          <button
            type="button"
            className="text-xs font-semibold text-[var(--gray-600)]"
            onClick={() => setSelectedIds(new Set())}
          >
            Clear
          </button>
        </div>
      ) : null}

      <div className="relative">
        {loading && !initialLoad ? (
          <div className="pointer-events-none absolute right-2 top-0 z-10 rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold text-[var(--gray-600)] shadow-sm">
            Updating…
          </div>
        ) : null}
        {initialLoad && loading ? (
          <CrmBoardSkeleton />
        ) : (
          <div className={loading && !initialLoad ? "opacity-60 transition-opacity" : ""}>
            {view === "list" ? (
              <CrmListView
                contacts={contacts}
                sortKey={sortKey}
                sortDir={sortDir}
                onSort={onSort}
                selectedIds={selectedIds}
                onToggleRow={toggleRow}
                onToggleAll={toggleAll}
                totalCount={totalCount}
                pipelineCounts={pipelineCounts}
              />
            ) : (
              <CrmKanbanBoard
                contacts={contacts}
                pipeline={pipeline}
                stageCounts={stageCounts}
                onRequestMarkLost={(contact) => setMarkLostTarget(contact)}
                onStageChangeResult={(ok, msg) => showToast(msg, ok ? "success" : "error")}
                onContactUpdated={(updated) => {
                  setContacts((prev) => prev.map((c) => (c.id === updated.id ? { ...c, ...updated } : c)));
                  load();
                }}
              />
            )}
          </div>
        )}
      </div>

      <CrmImportModal
        open={importOpen}
        pipeline={pipeline}
        onClose={() => setImportOpen(false)}
        onImported={(result) => {
          const created = result?.summary?.created ?? 0;
          showToast(`Imported ${created} lead${created === 1 ? "" : "s"}`);
          load();
        }}
      />

      <CrmDeleteModal
        open={bulkDeleteOpen}
        busy={bulkBusy}
        title="Delete leads permanently"
        description={`Delete ${selectedIds.size} selected lead${selectedIds.size === 1 ? "" : "s"} permanently?`}
        onClose={() => setBulkDeleteOpen(false)}
        onConfirm={async () => {
          const ids = [...selectedIds];
          setBulkBusy(true);
          try {
            await bulkDeleteCrmContacts(ids, filterParams);
            showToast(`Deleted ${ids.length} leads`);
            setBulkDeleteOpen(false);
            setSelectedIds(new Set());
            await load();
          } catch (err) {
            showToast(err?.message || "Delete failed.", "error");
          } finally {
            setBulkBusy(false);
          }
        }}
      />

      <CrmMarkLostModal
        open={bulkMarkLostOpen}
        busy={bulkBusy}
        onClose={() => setBulkMarkLostOpen(false)}
        onConfirm={async ({ lost_reason }) => {
          await runBulk({ stage: "lost", lost_reason }, { successMessage: "Marked selected as lost" });
        }}
      />

      <CrmMarkLostModal
        open={Boolean(markLostTarget)}
        busy={markLostBusy}
        onClose={() => setMarkLostTarget(null)}
        onConfirm={async ({ lost_reason, note }) => {
          if (!markLostTarget) return;
          setMarkLostBusy(true);
          try {
            await updateCrmContact(markLostTarget.id, {
              stage: "lost",
              lost_reason,
            });
            const label = crmLostReasonLabel(lost_reason);
            const body = note
              ? `Marked lost (${label}). ${note}`
              : `Marked lost (${label}).`;
            await createCrmActivity(markLostTarget.id, {
              activityType: "note",
              body,
            });
            setMarkLostTarget(null);
            showToast("Marked as lost");
            load();
          } catch (err) {
            showToast(err?.message || "Could not mark lost.", "error");
          } finally {
            setMarkLostBusy(false);
          }
        }}
      />
    </div>
  );
}