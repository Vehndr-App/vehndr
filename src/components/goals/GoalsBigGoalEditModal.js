"use client";

import { useEffect, useRef, useState } from "react";
import {
  PRESET_UNIT_KEYS,
  UNIT_SELECT_CUSTOM,
  formatUnitLabel,
  metricKeyToFormState,
  resolveMetricKeyForSave,
} from "./goalsBigGoalUnits";

const HORIZONS = [
  { value: "week", label: "This week" },
  { value: "month", label: "This month" },
  { value: "quarter", label: "This quarter" },
  { value: "year", label: "This year" },
  { value: "custom", label: "Custom date" },
];

function goalToForm(goal) {
  const units = metricKeyToFormState(goal?.metricKey);
  return {
    title: goal?.title || "",
    note: goal?.note || "",
    horizon: goal?.horizon || "year",
    focusAreaId: goal?.focusAreaId ? String(goal.focusAreaId) : "",
    targetValue: goal?.targetValue == null ? "" : String(goal.targetValue),
    currentValue: goal?.currentValue == null ? "0" : String(goal.currentValue),
    metricKey: units.metricKey,
    customUnitLabel: units.customUnitLabel,
    dueDate: goal?.dueDate || "",
  };
}

export default function GoalsBigGoalEditModal({ open, goal, focusAreas, busy, onClose, onSave }) {
  const cancelRef = useRef(null);
  const [form, setForm] = useState(() => goalToForm(goal));
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    if (open && goal) {
      setForm(goalToForm(goal));
      setLocalError("");
      cancelRef.current?.focus();
    }
  }, [open, goal]);

  useEffect(() => {
    if (!open) return undefined;
    function onKey(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || !goal) return null;

  function validate() {
    const c = Number(form.currentValue);
    if (Number.isNaN(c)) return "Current progress must be a number.";
    if (c < 0) return "Current progress cannot be negative.";
    const t = form.targetValue === "" ? null : Number(form.targetValue);
    if (t !== null && !Number.isNaN(t) && t < 0) return "Target cannot be negative.";
    if (form.horizon === "custom" && !form.dueDate) return "Pick a due date for a custom horizon.";
    if (
      (form.metricKey === UNIT_SELECT_CUSTOM || form.metricKey === "other") &&
      !form.customUnitLabel.trim()
    ) {
      return "Enter a custom unit label (for example “Pods”).";
    }
    if (!form.title.trim()) return "Title is required.";
    return "";
  }

  function submit(e) {
    e.preventDefault();
    const err = validate();
    if (err) {
      setLocalError(err);
      return;
    }
    const c = Number(form.currentValue) || 0;
    const metric = resolveMetricKeyForSave(form.metricKey, form.customUnitLabel);
    if (!metric) {
      setLocalError("Enter a custom unit label.");
      return;
    }
    onSave({
      title: form.title.trim(),
      note: form.note,
      horizon: form.horizon,
      focus_area_id: Number(form.focusAreaId) || undefined,
      target_value: form.targetValue === "" ? null : Number(form.targetValue),
      current_value: c,
      metric_key: metric,
      due_date: form.horizon === "custom" ? form.dueDate || null : null,
      goal_type: metric === "USD" ? "money" : "manual_numeric",
    });
  }

  return (
    <div className="fixed inset-0 z-[150] flex items-end justify-center bg-black/40 p-4 sm:items-center">
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="big-goal-edit-title"
        onSubmit={submit}
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-[20px] border border-black/10 bg-white p-5 shadow-xl"
      >
        <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Edit big goal</p>
        <h2 id="big-goal-edit-title" className="mt-1 font-display text-lg font-bold">
          {goal.title}
        </h2>

        {localError ? <p className="mt-2 text-sm text-red-700">{localError}</p> : null}

        <div className="mt-4 space-y-3">
          <input
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Title"
            className="w-full rounded-xl border border-black/10 px-3 py-2 text-sm"
            required
          />
          <select
            value={form.focusAreaId}
            onChange={(e) => setForm({ ...form, focusAreaId: e.target.value })}
            className="w-full rounded-xl border border-black/10 px-3 py-2 text-sm"
          >
            {focusAreas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <div className="flex flex-wrap gap-2">
            <select
              value={form.horizon}
              onChange={(e) => setForm({ ...form, horizon: e.target.value })}
              className="rounded-xl border border-black/10 px-3 py-2 text-sm"
            >
              {HORIZONS.map((h) => (
                <option key={h.value} value={h.value}>
                  {h.label}
                </option>
              ))}
            </select>
            <select
              value={form.metricKey}
              onChange={(e) =>
                setForm({
                  ...form,
                  metricKey: e.target.value,
                  customUnitLabel: e.target.value === UNIT_SELECT_CUSTOM ? form.customUnitLabel : "",
                })
              }
              className="rounded-xl border border-black/10 px-3 py-2 text-sm"
            >
              {PRESET_UNIT_KEYS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
              <option value={UNIT_SELECT_CUSTOM}>Custom unit…</option>
            </select>
          </div>
          {form.metricKey === UNIT_SELECT_CUSTOM || form.metricKey === "other" ? (
            <input
              value={form.customUnitLabel}
              onChange={(e) => setForm({ ...form, customUnitLabel: e.target.value })}
              placeholder="Custom unit label"
              className="w-full rounded-xl border border-black/10 px-3 py-2 text-sm"
            />
          ) : (
            <p className="text-xs text-[#28231e]/55">Unit: {formatUnitLabel(form.metricKey) || form.metricKey}</p>
          )}
          {form.horizon === "custom" ? (
            <input
              type="date"
              value={form.dueDate}
              onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
              className="w-full rounded-xl border border-black/10 px-3 py-2 text-sm"
              required
            />
          ) : null}
          <div className="flex flex-wrap gap-2">
            <input
              type="number"
              placeholder="Target"
              value={form.targetValue}
              onChange={(e) => setForm({ ...form, targetValue: e.target.value })}
              className="min-w-[6rem] flex-1 rounded-xl border border-black/10 px-3 py-2 text-sm"
            />
            <input
              type="number"
              placeholder="Current"
              value={form.currentValue}
              onChange={(e) => setForm({ ...form, currentValue: e.target.value })}
              className="min-w-[6rem] flex-1 rounded-xl border border-black/10 px-3 py-2 text-sm"
            />
          </div>
          <textarea
            value={form.note}
            onChange={(e) => setForm({ ...form, note: e.target.value })}
            placeholder="Notes"
            rows={3}
            className="w-full rounded-xl border border-black/10 px-3 py-2 text-sm"
          />
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            ref={cancelRef}
            onClick={onClose}
            className="rounded-full border border-black/10 px-4 py-2 text-sm font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-full bg-[#ff4bb1] px-5 py-2 text-sm font-semibold text-white disabled:opacity-40"
          >
            Save changes
          </button>
        </div>
      </form>
    </div>
  );
}