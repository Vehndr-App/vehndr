"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import GoalsActionToast from "./GoalsActionToast";
import GoalsBigGoalEditModal from "./GoalsBigGoalEditModal";
import GoalsConfirmRemoveModal from "./GoalsConfirmRemoveModal";
import { colorForFocusArea } from "./goalsPalette";
import {
  PRESET_UNIT_KEYS,
  UNIT_SELECT_CUSTOM,
  formatGoalNumber,
  formatUnitLabel,
  metricKeyToFormState,
  resolveMetricKeyForSave,
} from "./goalsBigGoalUnits";
import {
  createBigGoal,
  deleteBigGoal,
  getBigGoalTemplates,
  getGoalsSetupState,
  listFocusAreas,
  listGoals,
  updateBigGoal,
} from "../../services/goals";

const HORIZONS = [
  { value: "week", label: "This week" },
  { value: "month", label: "This month" },
  { value: "quarter", label: "This quarter" },
  { value: "year", label: "This year" },
  { value: "custom", label: "Custom date" },
];

function horizonLabel(value) {
  return HORIZONS.find((h) => h.value === value)?.label || value;
}

function progressPct(goal) {
  const t = Number(goal.targetValue) || 0;
  const c = Number(goal.currentValue) || 0;
  if (t <= 0) return 0;
  return Math.min(100, Math.round((c / t) * 100));
}

function ProgressLine({ goal }) {
  const unit = formatUnitLabel(goal.metricKey);
  const c = formatGoalNumber(goal.currentValue ?? 0);
  const t = goal.targetValue == null || goal.targetValue === "" ? "—" : formatGoalNumber(goal.targetValue);
  return (
    <p className="mt-1 flex flex-wrap items-baseline gap-x-1 text-xs text-[#28231e]/60">
      <span className="font-semibold text-[#28231e]/80">{c}</span>
      <span>/</span>
      <span>{t}</span>
      {unit ? <span className="rounded-full bg-black/[0.04] px-1.5 py-0.5 font-medium">{unit}</span> : null}
    </p>
  );
}

export default function GoalsBigGoalsPage({ context, basePath = "/dashboard/goals" }) {
  const [goals, setGoals] = useState([]);
  const [focusAreas, setFocusAreas] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [setupCompleted, setSetupCompleted] = useState(true);
  const [focusHint, setFocusHint] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [removeTarget, setRemoveTarget] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [progressDraft, setProgressDraft] = useState({});
  const [draft, setDraft] = useState({
    title: "",
    note: "",
    horizon: "year",
    focusAreaId: "",
    targetValue: "",
    currentValue: "0",
    metricKey: "USD",
    customUnitLabel: "",
    dueDate: "",
  });

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      listGoals(context),
      listFocusAreas(context),
      getBigGoalTemplates(context),
      getGoalsSetupState(context).catch(() => ({ setupCompleted: false })),
    ])
      .then(([goalsRes, areasRes, tmpl, setup]) => {
        setGoals(goalsRes.goals || []);
        const areas = areasRes.focusAreas || [];
        setFocusAreas(areas);
        setFocusHint(areasRes.setupHint || (areasRes.roleDefaultsApplied ? areasRes.setupHint : "") || "");
        setTemplates(tmpl.bigGoals || tmpl.big_goals || []);
        setSetupCompleted(setup.setupCompleted === true);
        if (areas[0]) {
          setDraft((d) => (d.focusAreaId ? d : { ...d, focusAreaId: String(areas[0].id) }));
        }
      })
      .catch((err) => setError(err?.message || "Could not load big goals."))
      .finally(() => setLoading(false));
  }, [context]);

  useEffect(() => {
    load();
  }, [load]);

  function applyTemplate(tmpl) {
    const sort = tmpl.focusSortOrder ?? tmpl.focus_sort_order ?? 0;
    const area = focusAreas[sort] || focusAreas[0];
    const metric = tmpl.metricKey || tmpl.metric_key || "USD";
    const units = metricKeyToFormState(metric);
    setDraft({
      title: tmpl.title || "",
      note: tmpl.note || "",
      horizon: tmpl.horizon || "year",
      focusAreaId: area ? String(area.id) : "",
      targetValue: (tmpl.targetValue ?? tmpl.target_value)?.toString() || "",
      currentValue: "0",
      metricKey: units.metricKey,
      customUnitLabel: units.customUnitLabel,
      dueDate: "",
    });
    setToast("Template loaded — review and save to add.");
  }

  function validateDraft(values, { isNew } = {}) {
    const c = Number(values.currentValue);
    if (Number.isNaN(c)) return "Current progress must be a number.";
    if (c < 0) return "Current progress cannot be negative.";
    const t = values.targetValue === "" ? null : Number(values.targetValue);
    if (t !== null && !Number.isNaN(t) && t < 0) return "Target cannot be negative.";
    if (values.horizon === "custom" && !values.dueDate) return "Pick a due date for a custom horizon.";
    if (
      (values.metricKey === UNIT_SELECT_CUSTOM || values.metricKey === "other") &&
      !values.customUnitLabel.trim()
    ) {
      return "Enter a custom unit label.";
    }
    if (isNew && !values.title.trim()) return "Title is required.";
    return "";
  }

  async function saveNew(e) {
    e.preventDefault();
    const err = validateDraft(draft, { isNew: true });
    if (err) {
      setError(err);
      return;
    }
    setError("");
    setBusyId("new");
    const metric = resolveMetricKeyForSave(draft.metricKey, draft.customUnitLabel);
    if (!metric) {
      setError("Enter a custom unit label.");
      setBusyId(null);
      return;
    }
    try {
      const res = await createBigGoal(context, {
        title: draft.title.trim(),
        note: draft.note,
        horizon: draft.horizon,
        focus_area_id: Number(draft.focusAreaId) || undefined,
        target_value: draft.targetValue === "" ? null : Number(draft.targetValue),
        current_value: Number(draft.currentValue) || 0,
        metric_key: metric,
        due_date: draft.horizon === "custom" ? draft.dueDate || null : null,
        goal_type: metric === "USD" ? "money" : "manual_numeric",
      });
      setGoals((prev) => [...prev, res.goal]);
      setDraft({
        title: "",
        note: "",
        horizon: "year",
        focusAreaId: focusAreas[0] ? String(focusAreas[0].id) : "",
        targetValue: "",
        currentValue: "0",
        metricKey: "USD",
        customUnitLabel: "",
        dueDate: "",
      });
      setToast("Big goal saved.");
    } catch (err) {
      setError(err?.message || "Could not save.");
    } finally {
      setBusyId(null);
    }
  }

  async function patchGoal(goal, body, toastMsg = "Saved.") {
    setBusyId(goal.id);
    setError("");
    try {
      const res = await updateBigGoal(context, goal.id, body);
      setGoals((prev) => prev.map((g) => (g.id === goal.id ? res.goal : g)));
      setToast(toastMsg);
      return res.goal;
    } catch (err) {
      setError(err?.message || "Could not save.");
      return null;
    } finally {
      setBusyId(null);
    }
  }

  async function saveEdit(body) {
    if (!editTarget) return;
    const updated = await patchGoal(editTarget, body, "Big goal updated.");
    if (updated) setEditTarget(null);
  }

  function progressInputValue(goal) {
    if (progressDraft[goal.id] != null) return progressDraft[goal.id];
    return goal.currentValue == null ? "" : String(goal.currentValue);
  }

  async function saveCurrentProgress(goal) {
    const raw = progressInputValue(goal);
    const c = raw === "" ? 0 : Number(raw);
    if (Number.isNaN(c)) {
      setError("Current progress must be a number.");
      return;
    }
    if (c < 0) {
      setError("Current progress cannot be negative.");
      return;
    }
    const t = Number(goal.targetValue);
    const over = t > 0 && c > t;
    const prev = goal.currentValue;
    setGoals((g) => g.map((x) => (x.id === goal.id ? { ...x, currentValue: c } : x)));
    setProgressDraft((p) => {
      const next = { ...p };
      delete next[goal.id];
      return next;
    });
    const updated = await patchGoal(goal, { current_value: c }, over ? "Progress saved (above target)." : "Progress saved.");
    if (!updated) {
      setGoals((g) => g.map((x) => (x.id === goal.id ? { ...x, currentValue: prev } : x)));
    }
  }

  async function removeGoal() {
    if (!removeTarget) return;
    setBusyId(removeTarget.id);
    try {
      await deleteBigGoal(context, removeTarget.id);
      setGoals((prev) => prev.filter((g) => g.id !== removeTarget.id));
      setRemoveTarget(null);
      setToast("Big goal removed.");
    } catch (err) {
      setError(err?.message || "Could not remove.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4 pb-28">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Big goals</p>
        <h1 className="font-display text-2xl font-bold">Horizons & manual progress</h1>
        <p className="mt-1 text-sm text-[#28231e]/65">
          Templates are suggestions only. Weekly Actions still counts daily little goals only.
        </p>
      </div>

      {!setupCompleted ? (
        <div className="rounded-[20px] border border-[#ffc24b]/40 bg-[#fff8eb] px-4 py-3 text-sm text-[#28231e]/85">
          Finish <Link href={`${basePath}/setup`} className="font-semibold text-[#ff4bb1] underline">Setup</Link> to
          personalize your six focus areas. You can still add big goals below.
        </div>
      ) : null}

      {focusHint ? (
        <div className="rounded-[20px] border border-black/10 bg-white px-4 py-3 text-sm text-[#28231e]/75">{focusHint}</div>
      ) : null}

      {error ? <p className="text-sm text-red-700">{error}</p> : null}

      {templates.length > 0 ? (
        <div className="rounded-[20px] bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#28231e]/50">Suggested templates</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {templates.map((t, i) => (
              <li key={i}>
                <button
                  type="button"
                  onClick={() => applyTemplate(t)}
                  className="rounded-full border border-black/10 bg-[#fffdf8] px-3 py-1.5 text-xs font-semibold text-[#28231e]"
                >
                  {t.title}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <form onSubmit={saveNew} className="space-y-3 rounded-[20px] bg-white p-5 shadow-sm">
        <p className="text-sm font-semibold">Add big goal</p>
        <input
          value={draft.title}
          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          placeholder="Title"
          className="w-full rounded-xl border border-black/10 px-3 py-2 text-sm"
          required
        />
        <div className="flex flex-wrap gap-2">
          <select
            value={draft.horizon}
            onChange={(e) => setDraft({ ...draft, horizon: e.target.value })}
            className="rounded-xl border border-black/10 px-3 py-2 text-sm"
          >
            {HORIZONS.map((h) => (
              <option key={h.value} value={h.value}>
                {h.label}
              </option>
            ))}
          </select>
          <select
            value={draft.focusAreaId}
            onChange={(e) => setDraft({ ...draft, focusAreaId: e.target.value })}
            className="max-w-full rounded-xl border border-black/10 px-3 py-2 text-sm"
            disabled={focusAreas.length === 0}
          >
            {focusAreas.length === 0 ? (
              <option value="">Loading focus areas…</option>
            ) : (
              focusAreas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))
            )}
          </select>
          <select
            value={draft.metricKey}
            onChange={(e) =>
              setDraft({
                ...draft,
                metricKey: e.target.value,
                customUnitLabel: e.target.value === UNIT_SELECT_CUSTOM ? draft.customUnitLabel : "",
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
        {draft.metricKey === UNIT_SELECT_CUSTOM || draft.metricKey === "other" ? (
          <input
            value={draft.customUnitLabel}
            onChange={(e) => setDraft({ ...draft, customUnitLabel: e.target.value })}
            placeholder="Custom unit label (e.g. Pods)"
            className="w-full rounded-xl border border-black/10 px-3 py-2 text-sm"
            required
          />
        ) : null}
        {draft.horizon === "custom" ? (
          <input
            type="date"
            value={draft.dueDate}
            onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })}
            className="rounded-xl border border-black/10 px-3 py-2 text-sm"
            required
          />
        ) : null}
        <div className="flex flex-wrap gap-2">
          <input
            type="number"
            placeholder="Target"
            value={draft.targetValue}
            onChange={(e) => setDraft({ ...draft, targetValue: e.target.value })}
            className="w-28 rounded-xl border border-black/10 px-3 py-2 text-sm"
          />
          <input
            type="number"
            placeholder="Current"
            value={draft.currentValue}
            onChange={(e) => setDraft({ ...draft, currentValue: e.target.value })}
            className="w-28 rounded-xl border border-black/10 px-3 py-2 text-sm"
          />
        </div>
        <textarea
          value={draft.note}
          onChange={(e) => setDraft({ ...draft, note: e.target.value })}
          placeholder="Notes"
          rows={2}
          className="w-full rounded-xl border border-black/10 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={busyId === "new" || focusAreas.length === 0}
          className="rounded-full bg-[#ff4bb1] px-5 py-2 text-sm font-semibold text-white disabled:opacity-40"
        >
          Save big goal
        </button>
      </form>

      {loading ? <p className="text-sm text-[#28231e]/60">Loading…</p> : null}
      <ul className="space-y-3">
        {goals.map((goal) => {
          const area = focusAreas.find((a) => a.id === goal.focusAreaId);
          const color = colorForFocusArea(area);
          return (
            <li key={goal.id} className="rounded-[20px] bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold">{goal.title}</p>
                  <p className="text-xs text-[#28231e]/55">
                    {horizonLabel(goal.horizon)}
                    {goal.dueDate ? ` · due ${goal.dueDate}` : ""}
                    {area ? ` · ${area.name}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditTarget(goal)}
                  className="shrink-0 rounded-full bg-[#ffe3f2] px-3 py-1 text-[10px] font-semibold"
                >
                  Edit
                </button>
              </div>
              {goal.note ? (
                <p className="mt-2 text-sm leading-snug text-[#28231e]/75">{goal.note}</p>
              ) : null}
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/5">
                <div className="h-full rounded-full" style={{ width: `${progressPct(goal)}%`, backgroundColor: color }} />
              </div>
              <ProgressLine goal={goal} />
              <div className="mt-3 flex flex-wrap items-end gap-2 text-xs">
                <label className="text-[#28231e]/60">
                  Current
                  <input
                    type="number"
                    value={progressInputValue(goal)}
                    disabled={busyId === goal.id}
                    onChange={(e) => setProgressDraft((p) => ({ ...p, [goal.id]: e.target.value }))}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        saveCurrentProgress(goal);
                      }
                    }}
                    className="mt-0.5 block w-24 rounded-lg border border-black/10 px-2 py-1 text-sm"
                  />
                </label>
                <button
                  type="button"
                  disabled={busyId === goal.id}
                  onClick={() => saveCurrentProgress(goal)}
                  className="rounded-full bg-[#2aa9ff]/15 px-3 py-1.5 text-[10px] font-semibold text-[#28231e]"
                >
                  Save progress
                </button>
                <button
                  type="button"
                  onClick={() => setRemoveTarget(goal)}
                  className="rounded-full bg-[#ffe3f2] px-3 py-1 text-[10px] font-semibold"
                >
                  Remove
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <GoalsBigGoalEditModal
        open={!!editTarget}
        goal={editTarget}
        focusAreas={focusAreas}
        busy={busyId === editTarget?.id}
        onClose={() => setEditTarget(null)}
        onSave={saveEdit}
      />
      <GoalsConfirmRemoveModal
        open={!!removeTarget}
        busy={busyId === removeTarget?.id}
        goalTitle={removeTarget?.title || ""}
        variant="bigGoal"
        onClose={() => setRemoveTarget(null)}
        onConfirm={removeGoal}
      />
      <GoalsActionToast message={toast} onDismiss={() => setToast("")} />
    </div>
  );
}