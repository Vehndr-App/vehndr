"use client";

import { useCallback, useEffect, useState } from "react";
import {
  applyQuestionnaireTemplate,
  fetchEventApplicationForm,
  saveEventApplicationQuestions,
  saveQuestionnaireTemplate,
} from "../../services/eventApplications";

const QUESTION_TYPES = [
  { value: "paragraph", label: "Paragraph" },
  { value: "short_text", label: "Short answer" },
  { value: "photos", label: "Photo upload" },
];

const PREFILL_OPTIONS = [
  { value: "", label: "None" },
  { value: "storefront.description", label: "Storefront bio" },
  { value: "storefront.gallery", label: "Storefront photos" },
  { value: "storefront.social", label: "Social links" },
  { value: "storefront.website", label: "Website" },
];

export default function EventQuestionnaireEditor({ eventId, enabled }) {
  const [questions, setQuestions] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const [templateName, setTemplateName] = useState("");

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
    } finally {
      setLoading(false);
    }
  }, [eventId, enabled]);

  useEffect(() => {
    load();
  }, [load]);

  if (!enabled) return null;

  function updateQuestion(index, patch) {
    setQuestions((prev) => prev.map((q, i) => (i === index ? { ...q, ...patch } : q)));
  }

  function addQuestion() {
    setQuestions((prev) => [
      ...prev,
      { question_type: "paragraph", label: "New question", required: true, prefill_source: "" },
    ]);
  }

  function removeQuestion(index) {
    setQuestions((prev) => prev.filter((_, i) => i !== index));
  }

  async function persist() {
    setBusy(true);
    setMessage(null);
    try {
      await saveEventApplicationQuestions(
        eventId,
        questions.map((q) => ({
          id: q.id,
          question_type: q.question_type,
          label: q.label,
          required: q.required,
          prefill_source: q.prefill_source || null,
        }))
      );
      setMessage("Questionnaire saved.");
      load();
    } catch (e) {
      setMessage(e.message || "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  async function useTemplate(templateId) {
    setBusy(true);
    try {
      await applyQuestionnaireTemplate(eventId, templateId || null);
      await load();
      setMessage("Template applied.");
    } catch (e) {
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
      setMessage("Template saved for reuse.");
      load();
    } catch (e) {
      setMessage(e.message || "Could not save template.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <p className="text-sm text-[var(--gray-500)]">Loading questionnaire…</p>;
  }

  return (
    <div className="mt-4 space-y-4 rounded-2xl border border-black/10 bg-white/80 p-4">
      <div className="flex flex-wrap gap-2 items-center">
        <p className="text-sm font-bold text-[var(--gray-900)]">Application questionnaire</p>
        <button type="button" onClick={() => useTemplate(null)} disabled={busy} className="text-xs font-semibold underline">
          Use Vehndr default
        </button>
        <button type="button" onClick={addQuestion} className="text-xs font-semibold underline">
          Add question
        </button>
      </div>

      {templates.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {templates.filter((t) => !t.systemDefault).map((t) => (
            <button
              key={t.id}
              type="button"
              disabled={busy}
              onClick={() => useTemplate(t.id)}
              className="rounded-full border border-black/10 px-3 py-1 text-xs font-semibold"
            >
              {t.name}
            </button>
          ))}
        </div>
      )}

      <div className="space-y-3">
        {questions.map((q, index) => (
          <div key={q.id || index} className="rounded-xl border border-black/10 p-3 space-y-2">
            <input
              type="text"
              value={q.label}
              onChange={(e) => updateQuestion(index, { label: e.target.value })}
              className="w-full rounded-lg border border-black/10 px-3 py-2 text-sm font-semibold"
            />
            <div className="flex flex-wrap gap-2">
              <select
                value={q.question_type}
                onChange={(e) => updateQuestion(index, { question_type: e.target.value })}
                className="rounded-lg border border-black/10 px-2 py-1 text-xs"
              >
                {QUESTION_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
              <select
                value={q.prefill_source || ""}
                onChange={(e) => updateQuestion(index, { prefill_source: e.target.value })}
                className="rounded-lg border border-black/10 px-2 py-1 text-xs"
              >
                {PREFILL_OPTIONS.map((o) => (
                  <option key={o.value || "none"} value={o.value}>{o.label}</option>
                ))}
              </select>
              <label className="text-xs flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={q.required}
                  onChange={(e) => updateQuestion(index, { required: e.target.checked })}
                />
                Required
              </label>
              <button type="button" onClick={() => removeQuestion(index)} className="text-xs text-red-600 font-semibold">
                Remove
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 items-end">
        <button
          type="button"
          disabled={busy}
          onClick={persist}
          className="rounded-full bg-[var(--gray-900)] px-4 py-2 text-xs font-semibold text-white"
        >
          Save questionnaire
        </button>
        <input
          type="text"
          placeholder="My template name"
          value={templateName}
          onChange={(e) => setTemplateName(e.target.value)}
          className="rounded-lg border border-black/10 px-3 py-2 text-xs"
        />
        <button type="button" disabled={busy || !templateName.trim()} onClick={saveAsTemplate} className="text-xs font-semibold underline">
          Save as template
        </button>
      </div>
      {message && <p className="text-xs text-[var(--gray-600)]">{message}</p>}
    </div>
  );
}