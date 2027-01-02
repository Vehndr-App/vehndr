"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import GoalsActionToast from "./GoalsActionToast";
import GoalsProgressRing from "./GoalsProgressRing";
import { colorForFocusArea } from "./goalsPalette";
import { splitProgressDisplay } from "./goalsBigGoalUnits";
import {
  getFeaturedRings,
  listFocusAreas,
  listGoals,
  saveFeaturedRings,
  updateBigGoal,
} from "../../services/goals";

const SLOT_COUNT = 3;

function progressPct(goal) {
  const t = Number(goal?.targetValue) || 0;
  const c = Number(goal?.currentValue) || 0;
  if (t <= 0) return 0;
  return Math.min(100, Math.round((c / t) * 100));
}

export default function GoalsFeaturedRingsPage({ context, basePath }) {
  const [goals, setGoals] = useState([]);
  const [focusAreas, setFocusAreas] = useState([]);
  const [slots, setSlots] = useState(["", "", ""]);
  const [savedSlots, setSavedSlots] = useState(["", "", ""]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [progressDraft, setProgressDraft] = useState({});

  const goalById = useMemo(() => {
    const map = {};
    goals.forEach((g) => {
      map[g.id] = g;
      map[String(g.id)] = g;
    });
    return map;
  }, [goals]);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([listGoals(context), listFocusAreas(context), getFeaturedRings(context)])
      .then(([goalsRes, areasRes, ringsRes]) => {
        setGoals(goalsRes.goals || []);
        setFocusAreas(areasRes.focusAreas || []);
        const rings = ringsRes.featuredRings || [];
        const next = ["", "", ""];
        rings.forEach((r) => {
          const pos = (r.position || 1) - 1;
          if (pos >= 0 && pos < SLOT_COUNT && r.goalId) next[pos] = String(r.goalId);
        });
        setSlots(next);
        setSavedSlots(next);
      })
      .catch((err) => setError(err?.message || "Could not load featured rings."))
      .finally(() => setLoading(false));
  }, [context]);

  useEffect(() => {
    load();
  }, [load]);

  const slotsDirty = slots.some((id, i) => id !== savedSlots[i]);

  function duplicateSlotIds() {
    const chosen = slots.filter(Boolean);
    return chosen.length !== new Set(chosen).size;
  }

  async function saveSlots() {
    if (duplicateSlotIds()) {
      setError("Each ring must be a different big goal.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const payload = slots.map((goalId, i) => ({
        position: i + 1,
        goalId: goalId ? Number(goalId) : null,
      }));
      const res = await saveFeaturedRings(context, payload);
      const rings = res.featuredRings || [];
      const next = ["", "", ""];
      rings.forEach((r) => {
        const pos = (r.position || 1) - 1;
        if (pos >= 0 && pos < SLOT_COUNT && r.goalId) next[pos] = String(r.goalId);
      });
      setSlots(next);
      setSavedSlots(next);
      setToast("Featured rings saved.");
    } catch (err) {
      setError(err?.message || "Could not save rings.");
    } finally {
      setBusy(false);
    }
  }

  function draftForGoal(goal) {
    if (!goal?.id) return { current: "", target: "" };
    if (progressDraft[goal.id]) return progressDraft[goal.id];
    return {
      current: goal.currentValue == null ? "" : String(goal.currentValue),
      target: goal.targetValue == null ? "" : String(goal.targetValue),
    };
  }

  function setDraft(goal, patch) {
    setProgressDraft((prev) => ({
      ...prev,
      [goal.id]: { ...draftForGoal(goal), ...patch },
    }));
  }

  function validateProgress(currentStr, targetStr) {
    const c = Number(currentStr);
    if (Number.isNaN(c)) return "Current must be a number.";
    if (c < 0) return "Current cannot be negative.";
    if (targetStr !== "") {
      const t = Number(targetStr);
      if (Number.isNaN(t)) return "Target must be a number.";
      if (t < 0) return "Target cannot be negative.";
    }
    return "";
  }

  async function saveProgressForGoal(goal) {
    const draft = draftForGoal(goal);
    const err = validateProgress(draft.current, draft.target);
    if (err) {
      setError(err);
      return;
    }
    const c = Number(draft.current) || 0;
    const t = draft.target === "" ? null : Number(draft.target);
    const prev = { ...goal };
    setGoals((g) => g.map((x) => (x.id === goal.id ? { ...x, currentValue: c, targetValue: t } : x)));
    setBusy(true);
    try {
      const res = await updateBigGoal(context, goal.id, {
        current_value: c,
        target_value: t,
      });
      setGoals((g) => g.map((x) => (x.id === goal.id ? res.goal : x)));
      setProgressDraft((p) => {
        const next = { ...p };
        delete next[goal.id];
        return next;
      });
      const over = t != null && t > 0 && c > t;
      setToast(over ? "Progress saved (above target)." : "Progress saved.");
    } catch (e) {
      setGoals((g) => g.map((x) => (x.id === goal.id ? prev : x)));
      setError(e?.message || "Could not save progress.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 pb-28">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Featured rings</p>
        <h1 className="font-display text-2xl font-bold">Up to three rings on Home</h1>
        <p className="mt-1 text-sm text-[#28231e]/65">
          Choose up to three different big goals. Empty slots are optional. Progress is manual only for now.
        </p>
        <Link href={`${basePath}/big-goals`} className="mt-2 inline-block text-xs font-semibold text-[#ff4bb1] underline">
          Manage big goals
        </Link>
      </div>

      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {loading ? <p className="text-sm text-[#28231e]/60">Loading…</p> : null}

      <ul className="space-y-4">
        {[0, 1, 2].map((idx) => {
          const goalId = slots[idx];
          const goal = goalId ? goalById[goalId] : null;
          const area = goal ? focusAreas.find((a) => a.id === goal.focusAreaId) : null;
          const color = colorForFocusArea(area);
          const draft = goal ? draftForGoal(goal) : null;
          const previewGoal = goal && draft
            ? { ...goal, currentValue: draft.current === "" ? 0 : Number(draft.current), targetValue: draft.target === "" ? null : Number(draft.target) }
            : goal;
          const progressDisplay = previewGoal
            ? splitProgressDisplay(previewGoal.currentValue, previewGoal.targetValue, previewGoal.metricKey)
            : null;

          return (
            <li key={idx} className="rounded-[20px] bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold text-[#28231e]/50">
                Ring <span className="tabular-nums">{idx + 1}</span>
              </p>
              <select
                value={goalId}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val && slots.some((id, i) => i !== idx && id === val)) {
                    setError("That goal is already chosen in another ring.");
                    return;
                  }
                  setError("");
                  const next = [...slots];
                  next[idx] = val;
                  setSlots(next);
                }}
                className="mt-2 w-full rounded-xl border border-black/10 px-3 py-2 text-sm"
              >
                <option value="">Optional — choose a big goal</option>
                {goals.map((g) => {
                  const takenElsewhere = slots.some((id, i) => i !== idx && id === String(g.id));
                  return (
                    <option key={g.id} value={g.id} disabled={takenElsewhere}>
                      {g.title}
                      {takenElsewhere ? " (in another ring)" : ""}
                    </option>
                  );
                })}
              </select>

              {goal ? (
                <div className="mt-4 flex flex-wrap items-start gap-4">
                  <GoalsProgressRing
                    pct={progressPct(previewGoal)}
                    color={color}
                    label={goal.title}
                    progressText={progressDisplay?.numbers}
                    unitText={progressDisplay?.unit || undefined}
                  />
                  <div className="min-w-[10rem] flex-1 space-y-2">
                    <div className="flex flex-wrap gap-2">
                      <label className="text-xs text-[#28231e]/60">
                        Current
                        <input
                          type="number"
                          value={draft.current}
                          onChange={(e) => setDraft(goal, { current: e.target.value })}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              saveProgressForGoal(goal);
                            }
                          }}
                          className="mt-0.5 block w-full min-w-[5rem] rounded-lg border border-black/10 px-2 py-1 text-sm"
                        />
                      </label>
                      <label className="text-xs text-[#28231e]/60">
                        Target
                        <input
                          type="number"
                          value={draft.target}
                          onChange={(e) => setDraft(goal, { target: e.target.value })}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              saveProgressForGoal(goal);
                            }
                          }}
                          className="mt-0.5 block w-full min-w-[5rem] rounded-lg border border-black/10 px-2 py-1 text-sm"
                        />
                      </label>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => saveProgressForGoal(goal)}
                      className="rounded-full bg-[#ffe3f2] px-3 py-1.5 text-xs font-semibold text-[#28231e] disabled:opacity-40"
                    >
                      Save progress
                    </button>
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-sm text-[#28231e]/55">This slot is optional — leave blank or pick a goal.</p>
              )}
            </li>
          );
        })}
      </ul>

      <button
        type="button"
        disabled={busy || !slotsDirty || duplicateSlotIds()}
        onClick={saveSlots}
        className="rounded-full bg-[#ff4bb1] px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
      >
        Save featured rings
      </button>

      <GoalsActionToast message={toast} onDismiss={() => setToast("")} />
    </div>
  );
}