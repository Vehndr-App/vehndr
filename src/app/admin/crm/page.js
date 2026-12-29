"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "../../../services/api";
import { listCrmContacts } from "../../../services/crm";
import {
  CRM_PIPELINES,
  CRM_SOURCES,
  CRM_MARKET_PRESETS,
  CRM_VENDOR_CATEGORIES,
  CRM_COORDINATOR_CATEGORY,
} from "../../../constants/crm";
import CrmKanbanBoard from "../../../components/admin/crm/CrmKanbanBoard";
import CrmBoardSkeleton from "../../../components/admin/crm/CrmBoardSkeleton";
import CrmMarkLostModal from "../../../components/admin/crm/CrmMarkLostModal";
import { useCrmToast } from "../../../components/admin/crm/CrmToast";
import { createCrmActivity, updateCrmContact } from "../../../services/crm";
import { crmLostReasonLabel } from "../../../constants/crm";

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

  const [contacts, setContacts] = useState([]);
  const [stageCounts, setStageCounts] = useState({});
  const [owners, setOwners] = useState([]);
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
    api("/api/admin/users?role=admin&per_page=100")
      .then((res) => setOwners(res.users || res || []))
      .catch(() => {});
  }, []);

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

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--gray-900)]">CRM</h1>
          <p className="mt-1 text-sm text-[var(--gray-500)]">
            Track vendor and coordinator outreach — keep every active lead moving.
          </p>
        </div>
        <Link
          href={`/admin/crm/new?pipeline=${pipeline}`}
          className="rounded-full bg-[var(--gray-900)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-black"
        >
          + Add lead
        </Link>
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
          </div>
        )}
      </div>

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