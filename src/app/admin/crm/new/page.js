"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { checkCrmDuplicates, createCrmContact } from "../../../../services/crm";
import { useCrmAdminOwners } from "../../../../hooks/useCrmAdminOwners";
import CrmDuplicateModal from "../../../../components/admin/crm/CrmDuplicateModal";
import {
  CRM_PIPELINES,
  CRM_STAGES,
  CRM_SOURCES,
  CRM_PRIORITIES,
  CRM_MARKET_PRESETS,
  CRM_VENDOR_CATEGORIES,
  CRM_COORDINATOR_CATEGORY,
  CRM_LOST_REASONS,
  tomorrowDateInput,
} from "../../../../constants/crm";

export default function NewCrmLeadPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pipelineParam = searchParams.get("pipeline") === "event_coordinator" ? "event_coordinator" : "vendor";

  const owners = useCrmAdminOwners();
  const [duplicateWarn, setDuplicateWarn] = useState(null);
  const [createBusy, setCreateBusy] = useState(false);
  const [marketPreset, setMarketPreset] = useState("");
  const [marketOther, setMarketOther] = useState("");
  const [pipeline, setPipeline] = useState(pipelineParam);
  const [form, setForm] = useState({
    business_name: "",
    contact_name: "",
    contact_email: "",
    contact_phone: "",
    stage: "lead",
    category: pipelineParam === "event_coordinator" ? CRM_COORDINATOR_CATEGORY : "",
    source: "instagram_outreach",
    owner_id: "",
    priority: "normal",
    next_follow_up_at: tomorrowDateInput(),
    next_follow_up_note: "",
    lost_reason: "",
    website_url: "",
    instagram_url: "",
    notes: "",
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const set = (key, val) => setForm((f) => ({ ...f, [key]: val }));

  function buildPayload() {
    const city =
      marketPreset === "Other" ? marketOther.trim() : marketPreset || marketOther.trim() || null;
    return {
      ...form,
      pipeline,
      owner_id: form.owner_id || null,
      city,
      lost_reason: form.stage === "lost" ? form.lost_reason : null,
      category:
        pipeline === "event_coordinator" ? CRM_COORDINATOR_CATEGORY : form.category || null,
    };
  }

  async function createLead(force = false) {
    setSaving(true);
    setError("");
    const payload = buildPayload();
    try {
      if (!force) {
        const dupRes = await checkCrmDuplicates({
          business_name: payload.business_name,
          contact_email: payload.contact_email,
          instagram_url: payload.instagram_url,
          city: payload.city,
        });
        const dup = dupRes.duplicates?.[0];
        if (dup) {
          setDuplicateWarn(dup);
          setSaving(false);
          return;
        }
      }
      const res = await createCrmContact(payload);
      router.push(`/admin/crm/${res.contact.id}`);
    } catch (err) {
      setError(err?.message || "Could not create lead.");
      setSaving(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    await createLead(false);
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6">
      <Link href={`/admin/crm?pipeline=${pipeline}`} className="text-sm font-semibold text-[var(--gray-600)] hover:text-black">
        ← Back to pipeline
      </Link>
      <h1 className="mt-3 font-display text-2xl font-bold text-[var(--gray-900)]">Add lead</h1>
      <p className="mt-1 text-sm text-[var(--gray-500)]">
        Pipeline: {CRM_PIPELINES.find((p) => p.id === pipeline)?.label || "Vendors"}
      </p>

      {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4 vehndr-glass-panel !rounded-[18px] p-5">
        <Field label="Type">
          <select
            value={pipeline}
            onChange={(e) => {
              const next = e.target.value;
              setPipeline(next);
              if (next === "event_coordinator") {
                set("category", CRM_COORDINATOR_CATEGORY);
              }
            }}
            className="input w-full"
          >
            {CRM_PIPELINES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Stage">
          <select value={form.stage} onChange={(e) => set("stage", e.target.value)} className="input w-full">
            {CRM_STAGES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>

        {form.stage === "lost" ? (
          <Field label="Lost reason *">
            <select
              required
              value={form.lost_reason}
              onChange={(e) => set("lost_reason", e.target.value)}
              className="input w-full"
            >
              <option value="">Select…</option>
              {CRM_LOST_REASONS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </Field>
        ) : null}

        <Field label="Business name *">
          <input required value={form.business_name} onChange={(e) => set("business_name", e.target.value)} className="input w-full" />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Contact name">
            <input value={form.contact_name} onChange={(e) => set("contact_name", e.target.value)} className="input w-full" />
          </Field>
          <Field label="Email">
            <input type="email" value={form.contact_email} onChange={(e) => set("contact_email", e.target.value)} className="input w-full" />
          </Field>
        </div>
        <Field label="Phone">
          <input value={form.contact_phone} onChange={(e) => set("contact_phone", e.target.value)} className="input w-full" />
        </Field>

        {pipeline === "vendor" ? (
          <Field label="Category">
            <select value={form.category} onChange={(e) => set("category", e.target.value)} className="input w-full">
              <option value="">Select…</option>
              {CRM_VENDOR_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Field>
        ) : (
          <p className="text-sm text-[var(--gray-600)]">Category: {CRM_COORDINATOR_CATEGORY}</p>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="City / market">
            <select value={marketPreset} onChange={(e) => setMarketPreset(e.target.value)} className="input w-full">
              <option value="">Select…</option>
              {CRM_MARKET_PRESETS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Field>
          {marketPreset === "Other" || !marketPreset ? (
            <Field label={marketPreset === "Other" ? "City name" : "Or type city"}>
              <input value={marketOther} onChange={(e) => setMarketOther(e.target.value)} className="input w-full" />
            </Field>
          ) : null}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Source *">
            <select required value={form.source} onChange={(e) => set("source", e.target.value)} className="input w-full">
              {CRM_SOURCES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Owner">
            <select value={form.owner_id} onChange={(e) => set("owner_id", e.target.value)} className="input w-full">
              <option value="">Unassigned</option>
              {owners.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name || u.email}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="Priority">
          <select value={form.priority} onChange={(e) => set("priority", e.target.value)} className="input w-full">
            {CRM_PRIORITIES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </Field>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Next follow-up date">
            <input
              type="date"
              value={form.next_follow_up_at}
              onChange={(e) => set("next_follow_up_at", e.target.value)}
              className="input w-full"
            />
          </Field>
          <Field label="Follow-up note">
            <input
              value={form.next_follow_up_note}
              onChange={(e) => set("next_follow_up_note", e.target.value)}
              placeholder="e.g. Send intro DM"
              className="input w-full"
            />
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Website">
            <input value={form.website_url} onChange={(e) => set("website_url", e.target.value)} className="input w-full" />
          </Field>
          <Field label="Instagram">
            <input value={form.instagram_url} onChange={(e) => set("instagram_url", e.target.value)} className="input w-full" />
          </Field>
        </div>

        <Field label="Notes">
          <textarea rows={3} value={form.notes} onChange={(e) => set("notes", e.target.value)} className="input w-full" />
        </Field>

        <button
          type="submit"
          disabled={saving}
          className="rounded-full bg-[var(--gray-900)] px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
        >
          {saving ? "Creating…" : "Create lead"}
        </button>
      </form>

      <CrmDuplicateModal
        open={Boolean(duplicateWarn)}
        duplicate={duplicateWarn}
        busy={createBusy || saving}
        onCancel={() => setDuplicateWarn(null)}
        onView={() => setDuplicateWarn(null)}
        onCreateAnyway={async () => {
          setCreateBusy(true);
          setDuplicateWarn(null);
          await createLead(true);
          setCreateBusy(false);
        }}
      />
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-semibold uppercase tracking-wide text-[var(--gray-500)]">{label}</span>
      {children}
    </label>
  );
}