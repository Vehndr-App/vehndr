"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  archiveCrmContact,
  checkCrmDuplicates,
  createCrmActivity,
  deleteCrmContact,
  getCrmContact,
  unarchiveCrmContact,
  updateCrmContact,
} from "../../../../services/crm";
import { useCrmAdminOwners } from "../../../../hooks/useCrmAdminOwners";
import CrmDeleteModal from "../../../../components/admin/crm/CrmDeleteModal";
import CrmDuplicateModal from "../../../../components/admin/crm/CrmDuplicateModal";
import {
  CRM_STAGES,
  CRM_SOURCES,
  CRM_PRIORITIES,
  CRM_LOST_REASONS,
  CRM_MARKET_PRESETS,
  CRM_VENDOR_CATEGORIES,
  CRM_COORDINATOR_CATEGORY,
  CRM_ACTIVITY_TYPES,
  crmFollowUpBadge,
  crmLostReasonLabel,
  crmStageLabel,
  formatCrmDate,
} from "../../../../constants/crm";
import { useCrmToast } from "../../../../components/admin/crm/CrmToast";
import CrmMarkLostModal from "../../../../components/admin/crm/CrmMarkLostModal";

export default function CrmContactDetailPage() {
  const { contactId } = useParams();
  const router = useRouter();
  const [contact, setContact] = useState(null);
  const [activities, setActivities] = useState([]);
  const owners = useCrmAdminOwners();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [duplicateWarn, setDuplicateWarn] = useState(null);
  const [form, setForm] = useState(null);
  const [marketPreset, setMarketPreset] = useState("");
  const [marketOther, setMarketOther] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [activityType, setActivityType] = useState("note");
  const [activityBody, setActivityBody] = useState("");
  const [markLostOpen, setMarkLostOpen] = useState(false);
  const [markLostBusy, setMarkLostBusy] = useState(false);
  const { showToast } = useCrmToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getCrmContact(contactId);
      setContact(data.contact);
      setActivities(data.activities || []);
      setForm(flattenContact(data.contact));
      syncMarketFields(data.contact?.city);
    } catch (err) {
      setError(err?.message || "Could not load record.");
    } finally {
      setLoading(false);
    }
  }, [contactId]);

  useEffect(() => {
    load();
  }, [load]);

  function syncMarketFields(city) {
    if (!city) {
      setMarketPreset("");
      setMarketOther("");
      return;
    }
    if (CRM_MARKET_PRESETS.includes(city)) {
      setMarketPreset(city);
      setMarketOther("");
    } else if (CRM_MARKET_PRESETS.includes("Other")) {
      setMarketPreset("Other");
      setMarketOther(city);
    }
  }

  const set = (key, val) => setForm((f) => ({ ...f, [key]: val }));

  async function save(patch = {}, { forceDuplicate = false } = {}) {
    setSaving(true);
    setError("");
    const city =
      marketPreset === "Other" ? marketOther.trim() : marketPreset || marketOther.trim() || form.city;
    const payload = { ...form, ...patch, city, owner_id: form.owner_id || null };
    if (form.pipeline === "event_coordinator") payload.category = CRM_COORDINATOR_CATEGORY;
    try {
      if (!forceDuplicate) {
        const dupRes = await checkCrmDuplicates({
          business_name: payload.business_name,
          contact_email: payload.contact_email,
          instagram_url: payload.instagram_url,
          city: payload.city,
          excludeId: contactId,
        });
        const dup = dupRes.duplicates?.[0];
        if (dup) {
          setDuplicateWarn(dup);
          setSaving(false);
          return;
        }
      }
      const res = await updateCrmContact(contactId, payload);
      setContact(res.contact);
      setForm(flattenContact(res.contact));
      showToast("Saved");
      await load();
    } catch (err) {
      const msg = err?.message || "Could not save.";
      setError(msg);
      showToast(msg, "error");
    } finally {
      setSaving(false);
    }
  }

  async function addActivity(e) {
    e.preventDefault();
    try {
      const res = await createCrmActivity(contactId, {
        activityType,
        body: activityBody,
      });
      setActivities((prev) => [res.activity, ...prev]);
      if (res.contact) setContact((c) => ({ ...c, ...res.contact }));
      setActivityBody("");
      showToast("Activity added");
      load();
    } catch (err) {
      const msg = err?.message || "Could not add activity.";
      setError(msg);
      showToast(msg, "error");
    }
  }

  async function logFollowUpDone() {
    await createCrmActivity(contactId, { activityType: "follow_up_completed", body: "Follow-up completed." });
    const nextDate = window.prompt("Next follow-up date (YYYY-MM-DD)? Leave blank to set later.");
    const next_note = window.prompt("Next follow-up note (optional)?") || "";
    await save({
      next_follow_up_at: nextDate?.trim() || null,
      next_follow_up_note: next_note,
    });
    load();
  }

  if (loading || !form) {
    return <p className="p-6 text-sm text-[var(--gray-500)]">Loading…</p>;
  }

  const pipeline = contact.pipeline;
  const followBadge = crmFollowUpBadge(contact);

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 pb-20">
      <Link href={`/admin/crm?pipeline=${pipeline}`} className="text-sm font-semibold text-[var(--gray-600)] hover:text-black">
        ← Back to pipeline
      </Link>

      <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-[var(--gray-500)]">{crmStageLabel(contact.stage)}</p>
      <h1 className="font-display text-2xl font-bold text-[var(--gray-900)]">{contact.businessName}</h1>

      {contact.archivedAt ? (
        <p className="mt-2 text-sm font-semibold text-[var(--gray-600)]">Archived</p>
      ) : null}

      {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}

      <div className="mt-4 flex flex-wrap gap-2 text-sm">
        {contact.websiteUrl ? (
          <a href={contact.websiteUrl} target="_blank" rel="noopener noreferrer" className="rounded-full border border-black/10 px-3 py-1 font-semibold">
            Website ↗
          </a>
        ) : null}
        {contact.instagramUrl ? (
          <a href={contact.instagramUrl} target="_blank" rel="noopener noreferrer" className="rounded-full border border-black/10 px-3 py-1 font-semibold">
            Instagram ↗
          </a>
        ) : null}
        {contact.contactEmail ? (
          <a href={`mailto:${contact.contactEmail}`} className="rounded-full border border-black/10 px-3 py-1 font-semibold">
            Email
          </a>
        ) : null}
        {contact.contactPhone ? (
          <a href={`tel:${contact.contactPhone}`} className="rounded-full border border-black/10 px-3 py-1 font-semibold">
            Call
          </a>
        ) : null}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_320px]">
        <form
          className="vehndr-glass-panel space-y-3 !rounded-[18px] p-5"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <h2 className="text-sm font-bold text-[var(--gray-900)]">Details</h2>

          <Row label="Business name">
            <input required className="input w-full" value={form.business_name} onChange={(e) => set("business_name", e.target.value)} />
          </Row>
          <Row label="Contact">
            <input className="input w-full" value={form.contact_name} onChange={(e) => set("contact_name", e.target.value)} />
          </Row>
          <Row label="Email">
            <input className="input w-full" value={form.contact_email} onChange={(e) => set("contact_email", e.target.value)} />
          </Row>
          <Row label="Phone">
            <input className="input w-full" value={form.contact_phone} onChange={(e) => set("contact_phone", e.target.value)} />
          </Row>

          {pipeline === "vendor" ? (
            <Row label="Category">
              <select className="input w-full" value={form.category} onChange={(e) => set("category", e.target.value)}>
                <option value="">—</option>
                {CRM_VENDOR_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Row>
          ) : (
            <p className="text-sm text-[var(--gray-600)]">{CRM_COORDINATOR_CATEGORY}</p>
          )}

          <Row label="Stage">
            <select className="input w-full" value={form.stage} onChange={(e) => set("stage", e.target.value)}>
              {CRM_STAGES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </Row>

          {form.stage === "lost" ? (
            <Row label="Lost reason *">
              <select required className="input w-full" value={form.lost_reason || ""} onChange={(e) => set("lost_reason", e.target.value)}>
                <option value="">Select…</option>
                {CRM_LOST_REASONS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </Row>
          ) : null}

          <Row label="Owner">
            <select className="input w-full" value={form.owner_id} onChange={(e) => set("owner_id", e.target.value)}>
              <option value="">Unassigned</option>
              {owners.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name || u.email}
                </option>
              ))}
            </select>
          </Row>

          <Row label="Source">
            <select className="input w-full" value={form.source} onChange={(e) => set("source", e.target.value)}>
              {CRM_SOURCES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </Row>

          <Row label="Priority">
            <select className="input w-full" value={form.priority} onChange={(e) => set("priority", e.target.value)}>
              {CRM_PRIORITIES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </Row>

          <Row label="City">
            <select className="input w-full mb-2" value={marketPreset} onChange={(e) => setMarketPreset(e.target.value)}>
              <option value="">Select…</option>
              {CRM_MARKET_PRESETS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {(marketPreset === "Other" || !marketPreset) && (
              <input className="input w-full" value={marketOther} onChange={(e) => setMarketOther(e.target.value)} placeholder="Type city" />
            )}
          </Row>

          <Row label="Next follow-up">
            {followBadge ? (
              <span
                className={`mb-2 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  followBadge.kind === "overdue"
                    ? "bg-red-100 text-red-800"
                    : followBadge.kind === "today"
                      ? "bg-amber-100 text-amber-900"
                      : "bg-amber-50 text-amber-900"
                }`}
              >
                {followBadge.text}
              </span>
            ) : null}
            <input
              type="date"
              className="input w-full mb-2"
              value={form.next_follow_up_at || ""}
              onChange={(e) => set("next_follow_up_at", e.target.value)}
            />
            <input
              className="input w-full"
              placeholder="Note (e.g. Send pricing one-pager)"
              value={form.next_follow_up_note || ""}
              onChange={(e) => set("next_follow_up_note", e.target.value)}
            />
          </Row>

          <Row label="Notes">
            <textarea rows={4} className="input w-full" value={form.notes || ""} onChange={(e) => set("notes", e.target.value)} />
          </Row>

          <button type="submit" disabled={saving} className="rounded-full bg-[var(--gray-900)] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">
            {saving ? "Saving…" : "Save changes"}
          </button>
        </form>

        <aside className="space-y-4">
          <div className="vehndr-glass-panel !rounded-[18px] p-4 space-y-2">
            <h2 className="text-sm font-bold">Quick actions</h2>
            <button type="button" onClick={logFollowUpDone} className="w-full rounded-full border border-black/10 py-2 text-xs font-semibold">
              Log follow-up done
            </button>
            {contact.stage !== "lost" ? (
              <button
                type="button"
                onClick={() => setMarkLostOpen(true)}
                className="w-full rounded-full border border-black/10 py-2 text-xs font-semibold"
              >
                Mark lost
              </button>
            ) : null}
            {contact.archivedAt ? (
              <button
                type="button"
                onClick={async () => {
                  await unarchiveCrmContact(contactId);
                  load();
                }}
                className="w-full rounded-full border border-black/10 py-2 text-xs font-semibold"
              >
                Unarchive
              </button>
            ) : (
              <button
                type="button"
                onClick={async () => {
                  await archiveCrmContact(contactId);
                  load();
                }}
                className="w-full rounded-full border border-black/10 py-2 text-xs font-semibold"
              >
                Archive
              </button>
            )}
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="w-full rounded-full border border-red-200 py-2 text-xs font-semibold text-red-700"
            >
              Delete permanently
            </button>
          </div>

          <div className="vehndr-glass-panel !rounded-[18px] p-4">
            <p className="text-[11px] text-[var(--gray-500)]">
              Created {contact.createdByName || "—"} · {new Date(contact.createdAt).toLocaleString()}
            </p>
            <p className="mt-1 text-[11px] text-[var(--gray-500)]">
              Updated {contact.updatedByName || "—"} · {new Date(contact.updatedAt).toLocaleString()}
            </p>
            {contact.lastContactedAt ? (
              <p className="mt-2 text-xs font-semibold">Last contacted {formatCrmDate(contact.lastContactedAt)}</p>
            ) : null}
          </div>
        </aside>
      </div>

      <section className="mt-8 vehndr-glass-panel !rounded-[18px] p-5">
        <h2 className="text-sm font-bold text-[var(--gray-900)]">Activity timeline</h2>
        <form onSubmit={addActivity} className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
          <label className="text-xs font-semibold text-[var(--gray-600)]">
            Type
            <select value={activityType} onChange={(e) => setActivityType(e.target.value)} className="mt-1 input w-full sm:w-auto">
              {CRM_ACTIVITY_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex-1 text-xs font-semibold text-[var(--gray-600)]">
            Note
            <input
              value={activityBody}
              onChange={(e) => setActivityBody(e.target.value)}
              className="mt-1 input w-full"
              placeholder="What happened?"
            />
          </label>
          <button type="submit" className="rounded-full bg-[var(--gray-900)] px-4 py-2 text-xs font-semibold text-white">
            Add
          </button>
        </form>

        <ul className="mt-5 space-y-3">
          {activities.map((a) => (
            <li key={a.id} className="border-l-2 border-black/10 pl-3">
              <p className="text-[11px] font-semibold uppercase text-[var(--gray-500)]">
                {a.activityType.replace(/_/g, " ")} · {a.createdByName || "System"} · {new Date(a.createdAt).toLocaleString()}
              </p>
              {a.body ? <p className="mt-1 text-sm text-[var(--gray-800)]">{a.body}</p> : null}
            </li>
          ))}
        </ul>
      </section>

      <CrmDeleteModal
        open={deleteOpen}
        busy={deleteBusy}
        description={`Delete "${contact.businessName}" permanently?`}
        onClose={() => setDeleteOpen(false)}
        onConfirm={async () => {
          setDeleteBusy(true);
          try {
            await deleteCrmContact(contactId);
            router.push(`/admin/crm?pipeline=${pipeline}`);
          } catch (err) {
            showToast(err?.message || "Delete failed.", "error");
            setDeleteBusy(false);
          }
        }}
      />

      <CrmDuplicateModal
        open={Boolean(duplicateWarn)}
        duplicate={duplicateWarn}
        busy={saving}
        onCancel={() => setDuplicateWarn(null)}
        onView={() => setDuplicateWarn(null)}
        confirmLabel="Save anyway"
        onCreateAnyway={async () => {
          setDuplicateWarn(null);
          await save({}, { forceDuplicate: true });
        }}
      />

      <CrmMarkLostModal
        open={markLostOpen}
        busy={markLostBusy}
        onClose={() => setMarkLostOpen(false)}
        onConfirm={async ({ lost_reason, note }) => {
          setMarkLostBusy(true);
          try {
            const res = await updateCrmContact(contactId, { stage: "lost", lost_reason });
            setContact(res.contact);
            setForm(flattenContact(res.contact));
            const label = crmLostReasonLabel(lost_reason);
            const body = note
              ? `Marked lost (${label}). ${note}`
              : `Marked lost (${label}).`;
            await createCrmActivity(contactId, { activityType: "note", body });
            showToast("Marked as lost");
            setMarkLostOpen(false);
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

function flattenContact(c) {
  return {
    business_name: c.businessName || "",
    contact_name: c.contactName || "",
    contact_email: c.contactEmail || "",
    contact_phone: c.contactPhone || "",
    pipeline: c.pipeline,
    category: c.category || "",
    city: c.city || "",
    website_url: c.websiteUrl || "",
    instagram_url: c.instagramUrl || "",
    source: c.source,
    stage: c.stage,
    owner_id: c.ownerId || "",
    priority: c.priority,
    next_follow_up_at: c.nextFollowUpAt || "",
    next_follow_up_note: c.nextFollowUpNote || "",
    lost_reason: c.lostReason || "",
    notes: c.notes || "",
  };
}

function Row({ label, children }) {
  return (
    <label className="block space-y-1">
      <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--gray-500)]">{label}</span>
      {children}
    </label>
  );
}