"use client";

import { useCallback, useEffect, useState } from "react";
import {
  applyQuestionnaireTemplate,
  fetchEventApplicationForm,
  saveEventApplicationQuestions,
  saveQuestionnaireTemplate,
} from "../../services/eventApplications";

const QUESTION_TYPES = [
  { value: "paragraph", label: "Long answer" },
  { value: "short_text", label: "Short answer" },
  { value: "photos", label: "Photos" },
];

const PREFILL_OPTIONS = [
  { value: "", label: "No auto-fill" },
  { value: "storefront.description", label: "Vendor bio" },
  { value: "storefront.gallery", label: "Vendor photos" },
  { value: "storefront.social", label: "Social links" },
  { value: "storefront.website", label: "Website" },
];

const STARTER_PREVIEW = [
  "What will you sell?",
  "Booth / setup description",
  "Product photos",
  "Power needs",
  "Space needed",
  "Permits (optional)",
  "Insurance (optional)",
  "Links (optional)",
  "Anything else (optional)",
];

export default function EventQuestionnaireEditor({ eventId, enabled }) {
  const [questions, setQuestions] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const [messageTone, setMessageTone] = useState("neutral");
  const [templateName, setTemplateName] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);

  const load = useCallback(async () => {
    if (!eventId || !enabled) return;
    setLoading(true);
    try {
      const data = await fetchEventApplicationForm(eventId, { manage: true });
      setQuestions(
        (data.questions || []).map((q) => ({
          id: q.id,
          question_type: q.questionType,
          label: q.label,
          required: q.required,
          prefill_source: q.prefillSource || "",
        }))
      );
      setTemplates(data.templates || []);
      setDirty(false);
    } finally {
      setLoading(false);
    }
  }, [eventId, enabled]);

  useEffect(() => {
    load();
  }, [load]);

  if (!enabled) return null;

  function updateQuestion(index, patch) {
    setDirty(true);
    setQuestions((prev) => prev.map((q, i) => (i === index ? { ...q, ...patch } : q)));
  }

  function addQuestion() {
    setDirty(true);
    setQuestions((prev) => [
      ...prev,
      { question_type: "paragraph", label: "", required: true, prefill_source: "" },
    ]);
    setMessage(null);
  }

  function removeQuestion(index) {
    setDirty(true);
    setQuestions((prev) => prev.filter((_, i) => i !== index));
  }

  async function persist() {
    setBusy(true);
    setMessage(null);
    try {
      const emptyLabel = questions.find((q) => !q.label?.trim());
      if (emptyLabel) {
        setMessageTone("error");
        setMessage("Every question needs a title before you save.");
        return;
      }
      await saveEventApplicationQuestions(
        eventId,
        questions.map((q) => ({
          id: q.id,
          question_type: q.question_type,
          label: q.label.trim(),
          required: q.required,
          prefill_source: q.prefill_source || null,
        }))
      );
      setMessageTone("success");
      setMessage("Saved — vendors will see these questions when they apply.");
      await load();
    } catch (e) {
      setMessageTone("error");
      setMessage(e.message || "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  async function applyStarterPack({ force = false } = {}) {
    if (questions.length > 0 && !force) {
      setConfirmReplace(true);
      return;
    }
    setConfirmReplace(false);
    setBusy(true);
    setMessage(null);
    try {
      await applyQuestionnaireTemplate(eventId, null);
      setMessageTone("success");
      setMessage(
        "Standard questions are on this event now. You can edit them below — click Save questionnaire when you’re done."
      );
      await load();
    } catch (e) {
      setMessageTone("error");
      setMessage(e.message || "Could not add standard questions.");
    } finally {
      setBusy(false);
    }
  }

  async function useSavedTemplate(templateId, { force = false } = {}) {
    if (questions.length > 0 && !force) {
      setConfirmReplace({ templateId });
      return;
    }
    const id = templateId;
    setConfirmReplace(false);
    setBusy(true);
    try {
      await applyQuestionnaireTemplate(eventId, id);
      setMessageTone("success");
      setMessage("Your saved template is on this event. Edit if needed, then Save questionnaire.");
      await load();
    } catch (e) {
      setMessageTone("error");
      setMessage(e.message || "Could not apply template.");
    } finally {
      setBusy(false);
    }
  }

  async function saveAsTemplate() {
    if (!templateName.trim()) return;
    setBusy(true);
    try {
      await saveQuestionnaireTemplate({ name: templateName.trim(), eventId });
      setTemplateName("");
      setMessageTone("success");
      setMessage("Template saved — you can reuse it on other events.");
      load();
    } catch (e) {
      setMessageTone("error");
      setMessage(e.message || "Could not save template.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <p className="text-sm text-[var(--gray-500)]">Loading questionnaire…</p>;
  }

  const savedTemplates = templates.filter((t) => !t.systemDefault);
  const pendingReplaceName =
    typeof confirmReplace === "object"
      ? savedTemplates.find((t) => t.id === confirmReplace.templateId)?.name
      : null;

  return (
    <div className="mt-4 space-y-4 rounded-[18px] border border-black/10 bg-white/85 p-4 sm:p-5">
      <div>
        <h3 className="text-sm font-bold text-[var(--gray-900)]">Vendor application questions</h3>
        <p className="mt-1 text-xs leading-relaxed text-[var(--gray-500)]">
          Vendors answer these on Vehndr after they click Apply. Price and what&apos;s included are always asked
          separately.
        </p>
      </div>

      {confirmReplace ? (
        <div className="rounded-[14px] border border-amber-200 bg-amber-50/90 p-3.5 space-y-3">
          <p className="text-sm font-semibold text-amber-950">Replace current questions?</p>
          <p className="text-xs leading-relaxed text-amber-900/90">
            This removes the {questions.length} question{questions.length === 1 ? "" : "s"} on this event and loads{" "}
            {pendingReplaceName ? `“${pendingReplaceName}”` : "Vehndr’s standard set"} instead.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                pendingReplaceName
                  ? useSavedTemplate(confirmReplace.templateId, { force: true })
                  : applyStarterPack({ force: true })
              }
              className="rounded-full bg-[var(--gray-900)] px-4 py-2 text-xs font-semibold text-white"
            >
              Yes, replace
            </button>
            <button
              type="button"
              onClick={() => setConfirmReplace(false)}
              className="rounded-full border border-black/10 px-4 py-2 text-xs font-semibold text-[var(--gray-700)]"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      {questions.length === 0 ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={busy}
            onClick={applyStarterPack}
            className="rounded-[16px] border-2 border-[var(--gray-900)] bg-white p-4 text-left transition hover:bg-[var(--gray-50)]"
          >
            <p className="text-sm font-bold text-[var(--gray-900)]">Start with standard questions</p>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--gray-500)]">
              Adds {STARTER_PREVIEW.length} common questions (menu, booth, photos, power, space, etc.). Saves to this
              event right away — you can edit after.
            </p>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={addQuestion}
            className="rounded-[16px] border border-black/10 bg-white/90 p-4 text-left transition hover:border-[var(--gray-400)]"
          >
            <p className="text-sm font-bold text-[var(--gray-900)]">Start with one blank question</p>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--gray-500)]">
              Build your own list. Nothing is live for vendors until you click Save questionnaire below.
            </p>
          </button>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[var(--gray-700)]">
              {questions.length} question{questions.length === 1 ? "" : "s"} on this event
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={applyStarterPack}
                className="rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-semibold text-[var(--gray-800)] hover:bg-[var(--gray-50)]"
              >
                Load standard set…
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={addQuestion}
                className="rounded-full bg-[var(--gray-900)] px-3 py-1.5 text-xs font-semibold text-white"
              >
                Add question
              </button>
            </div>
          </div>

          {dirty ? (
            <p className="rounded-[12px] bg-[var(--gray-100)] px-3 py-2 text-xs font-medium text-[var(--gray-700)]">
              You have unsaved changes — click <strong>Save questionnaire</strong> so vendors see your updates.
            </p>
          ) : null}

          <div className="space-y-3">
            {questions.map((q, index) => (
              <div key={q.id || `new-${index}`} className="rounded-xl border border-black/10 bg-white p-3 space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-wide text-[var(--gray-400)]">
                  Question {index + 1}
                </label>
                <input
                  type="text"
                  value={q.label}
                  onChange={(e) => updateQuestion(index, { label: e.target.value })}
                  placeholder="What should the vendor answer?"
                  className="w-full rounded-lg border border-black/10 px-3 py-2 text-sm font-semibold"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={q.question_type}
                    onChange={(e) => updateQuestion(index, { question_type: e.target.value })}
                    className="rounded-lg border border-black/10 px-2 py-1.5 text-xs"
                    aria-label="Answer type"
                  >
                    {QUESTION_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={q.prefill_source || ""}
                    onChange={(e) => updateQuestion(index, { prefill_source: e.target.value })}
                    className="rounded-lg border border-black/10 px-2 py-1.5 text-xs max-w-[11rem]"
                    aria-label="Auto-fill from profile"
                    title="Vehndr can pre-fill this from the vendor's storefront"
                  >
                    {PREFILL_OPTIONS.map((o) => (
                      <option key={o.value || "none"} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                  <label className="flex items-center gap-1 text-xs font-medium text-[var(--gray-700)]">
                    <input
                      type="checkbox"
                      checked={q.required}
                      onChange={(e) => updateQuestion(index, { required: e.target.checked })}
                    />
                    Required
                  </label>
                  <button
                    type="button"
                    onClick={() => removeQuestion(index)}
                    className="ml-auto text-xs font-semibold text-red-600"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {questions.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 border-t border-black/5 pt-4">
          <button
            type="button"
            disabled={busy}
            onClick={persist}
            className="rounded-full bg-[var(--gray-900)] px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
          >
            {busy ? "Saving…" : "Save questionnaire"}
          </button>
          {savedTemplates.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-semibold uppercase text-[var(--gray-400)]">Or load:</span>
              {savedTemplates.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  disabled={busy}
                  onClick={() => useSavedTemplate(t.id)}
                  className="rounded-full border border-black/10 px-3 py-1 text-xs font-semibold hover:bg-white"
                >
                  {t.name}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="border-t border-black/5 pt-2">
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="text-xs font-semibold text-[var(--gray-600)] underline"
        >
          {showAdvanced ? "Hide" : "Reuse on other events"}
        </button>
        {showAdvanced ? (
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <p className="w-full text-xs text-[var(--gray-500)]">
              Save this event&apos;s questions as a template, then load them on future events.
            </p>
            <input
              type="text"
              placeholder="Template name"
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
              className="rounded-lg border border-black/10 px-3 py-2 text-xs min-w-[12rem]"
            />
            <button
              type="button"
              disabled={busy || !templateName.trim() || questions.length === 0}
              onClick={saveAsTemplate}
              className="rounded-full border border-black/10 px-4 py-2 text-xs font-semibold"
            >
              Save as template
            </button>
          </div>
        ) : null}
      </div>

      {message ? (
        <p
          className={`text-xs font-medium ${
            messageTone === "error" ? "text-red-600" : "text-[var(--gray-700)]"
          }`}
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}