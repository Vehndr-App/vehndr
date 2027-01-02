"use client";

import { useCallback, useEffect, useState } from "react";
import GoalsActionToast from "./GoalsActionToast";
import GoalsConfirmRemoveModal from "./GoalsConfirmRemoveModal";
import { colorForFocusArea } from "./goalsPalette";
import {
  createBigGoal,
  deleteBigGoal,
  getBigGoalTemplates,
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

const UNITS = ["USD", "events", "bookings", "vendors", "contacts", "releases", "%", "other"];

export default function GoalsBigGoalsPage({ context }) {
  const [goals, setGoals] = useState([]);
  const [focusAreas, setFocusAreas] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [removeTarget, setRemoveTarget] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [draft, setDraft] = useState({
    title: "",
    note: "",
    horizon: "year",
    focusAreaId: "",
    targetValue: "",
    currentValue: "0",
    metricKey: "USD",
    dueDate: "",
  });

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([listGoals(context), listFocusAreas(context), getBigGoalTemplates(context)])
      .then(([goalsRes, areasRes, tmpl]) => {
        setGoals(goalsRes.goals || []);
        const areas = areasRes.focusAreas || [];
        setFocusAreas(areas);
        setTemplates(tmpl.bigGoals || tmpl.big_goals || []);
        if (areas[0] && !draft.focusAreaId) {
          setDraft((d) => ({ ...d, focusAreaId: String(areas[0].id) }));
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
    setDraft({
      title: tmpl.title || "",
      note: tmpl.note || "",
      horizon: tmpl.horizon || "year",
      focusAreaId: area ? String(area.id) : "",
      targetValue: (tmpl.targetValue ?? tmpl.target_value)?.toString() || "",
      currentValue: "0",
      metricKey: tmpl.metricKey || tmpl.metric_key || "USD",
      dueDate: "",
    });
    setToast("Template loaded — review and save to add.");
  }

  async function saveNew(e) {
    e.preventDefault();
    if (!draft.title.trim()) return;
    setBusyId("new");
    try {
      const res = await createBigGoal(context, {
        title: draft.title.trim(),
        note: draft.note,
        horizon: draft.horizon,
        focus_area_id: Number(draft.focusAreaId) || undefined,
        target_value: draft.targetValue === "" ? null : Number(draft.targetValue),
        current_value: Number(draft.currentValue) || 0,
        metric_key: draft.metricKey,
        due_date: draft.horizon === "custom" ? draft.dueDate || null : null,
        goal_type: draft.metricKey === "USD" ? "money" : "manual_numeric",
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
        dueDate: "",
      });
      setToast("Big goal saved.");
    } catch (err) {
      setError(err?.message || "Could not save.");
    } finally {
      setBusyId(null);
    }
  }

  async function patchGoal(goal, body) {
    setBusyId(goal.id);
    try {
      const res = await updateBigGoal(context, goal.id, body);
      setGoals((prev) => prev.map((g) => (g.id === goal.id ? res.goal : g)));
      setToast("Saved.");
    } catch (err) {
      setError(err?.message || "Could not save.");
    } finally {
      setBusyId(null);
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

  function progressPct(goal) {
    const t = Number(goal.targetValue) || 0;
    const c = Number(goal.currentValue) || 0;
    if (t <= 0) return 0;
    return Math.min(100, Math.round((c / t) * 100));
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
            className="rounded-xl border border-black/10 px-3 py-2 text-sm"
          >
            {focusAreas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <select
            value={draft.metricKey}
            onChange={(e) => setDraft({ ...draft, metricKey: e.target.value })}
            className="rounded-xl border border-black/10 px-3 py-2 text-sm"
          >
            {UNITS.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </div>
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
          disabled={busyId === "new"}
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
              <p className="text-sm font-bold">{goal.title}</p>
              <p className="text-xs text-[#28231e]/55">
                {goal.horizon}
                {goal.dueDate ? ` · due ${goal.dueDate}` : ""}
                {area ? ` · ${area.name}` : ""}
              </p>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/5">
                <div className="h-full rounded-full" style={{ width: `${progressPct(goal)}%`, backgroundColor: color }} />
              </div>
              <p className="mt-1 text-xs text-[#28231e]/60">
                {goal.currentValue ?? 0} / {goal.targetValue ?? "—"} {goal.metricKey || ""}
              </p>
              <div className="mt-2 flex flex-wrap gap-2 text-xs">
                <input
                  type="number"
                  defaultValue={goal.currentValue ?? 0}
                  disabled={busyId === goal.id}
                  onBlur={(e) => {
                    const v = Number(e.target.value);
                    if (v !== Number(goal.currentValue)) patchGoal(goal, { current_value: v });
                  }}
                  className="w-24 rounded-lg border border-black/10 px-2 py-1"
                />
                <select
                  defaultValue={goal.horizon}
                  disabled={busyId === goal.id}
                  onChange={(e) => patchGoal(goal, { horizon: e.target.value })}
                  className="rounded-lg border border-black/10 px-2 py-1"
                >
                  {HORIZONS.map((h) => (
                    <option key={h.value} value={h.value}>
                      {h.label}
                    </option>
                  ))}
                </select>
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