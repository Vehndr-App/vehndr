"use client";

import { useCallback, useEffect, useState } from "react";
import GoalsActionToast from "./GoalsActionToast";
import GoalsHabitPearlRow from "./GoalsHabitPearlRow";
import GoalsConfirmRemoveModal from "./GoalsConfirmRemoveModal";
import { colorForFocusArea } from "./goalsPalette";
import {
  createHabit,
  deleteHabit,
  getGoalsWorkspace,
  listFocusAreas,
  listHabits,
  toggleHabitCheckIn,
  updateHabit,
} from "../../services/goals";

export default function GoalsHabitsPage({ context }) {
  const [habits, setHabits] = useState([]);
  const [focusAreas, setFocusAreas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [title, setTitle] = useState("");
  const [focusAreaId, setFocusAreaId] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [removeTarget, setRemoveTarget] = useState(null);
  const [editId, setEditId] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editFocusId, setEditFocusId] = useState("");
  const [today, setToday] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([listHabits(context), listFocusAreas(context), getGoalsWorkspace(context)])
      .then(([hRes, aRes, ws]) => {
        setToday(ws.today || "");
        setHabits(hRes.habits || []);
        const areas = aRes.focusAreas || [];
        setFocusAreas(areas);
        if (areas[0]) setFocusAreaId((cur) => cur || String(areas[0].id));
      })
      .catch((err) => setError(err?.message || "Could not load habits."))
      .finally(() => setLoading(false));
  }, [context]);

  useEffect(() => {
    load();
  }, [load]);

  async function addHabit(e) {
    e.preventDefault();
    if (!title.trim()) return;
    setBusyId("new");
    try {
      const res = await createHabit(context, {
        title: title.trim(),
        focus_area_id: Number(focusAreaId) || undefined,
      });
      setHabits((prev) => [...prev, res.habit]);
      setTitle("");
      setToast("Habit added.");
    } catch (err) {
      setError(err?.message || "Could not add habit.");
    } finally {
      setBusyId(null);
    }
  }

  async function toggle(habit) {
    setBusyId(habit.id);
    try {
      const res = await toggleHabitCheckIn(context, habit.id);
      setHabits((prev) => prev.map((h) => (h.id === habit.id ? res.habit : h)));
    } catch (err) {
      setError(err?.message || "Could not update check-in.");
    } finally {
      setBusyId(null);
    }
  }

  function startEdit(habit) {
    setEditId(habit.id);
    setEditTitle(habit.title);
    setEditFocusId(String(habit.focusAreaId || ""));
  }

  async function saveEdit(habit) {
    setBusyId(habit.id);
    try {
      const res = await updateHabit(context, habit.id, {
        title: editTitle.trim(),
        focus_area_id: Number(editFocusId) || undefined,
      });
      setHabits((prev) => prev.map((h) => (h.id === habit.id ? res.habit : h)));
      setEditId(null);
      setToast("Habit updated.");
    } catch (err) {
      setError(err?.message || "Could not save.");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmRemove() {
    if (!removeTarget) return;
    setBusyId(removeTarget.id);
    try {
      await deleteHabit(context, removeTarget.id);
      setHabits((prev) => prev.filter((h) => h.id !== removeTarget.id));
      setRemoveTarget(null);
      setToast("Habit removed.");
    } catch (err) {
      setError(err?.message || "Could not remove.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4 pb-28">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Habits</p>
        <h1 className="font-display text-2xl font-bold">Gentle check-ins</h1>
        <p className="mt-1 text-sm text-[#28231e]/65">
          Tap a pearl when you did it today. No streaks, points, or badges — just a quiet note to yourself.
        </p>
      </div>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {loading ? <p className="text-sm text-[#28231e]/60">Loading…</p> : null}

      <ul className="flex flex-wrap gap-3">
        {habits.map((habit) => {
          const area = focusAreas.find((a) => a.id === habit.focusAreaId);
          const color = habit.color || colorForFocusArea(area);
          const on = habit.checkedInToday;
          const editing = editId === habit.id;
          return (
            <li key={habit.id} className="flex w-full max-w-xs flex-col items-center gap-2 rounded-[20px] bg-white p-4 shadow-sm">
              <button
                type="button"
                disabled={busyId === habit.id || editing}
                onClick={() => toggle(habit)}
                className="flex h-16 w-16 items-center justify-center rounded-full border-2 transition"
                style={{
                  borderColor: color,
                  backgroundColor: on ? `${color}33` : "#fffdf8",
                }}
                aria-pressed={on}
                aria-label={`${habit.title}${on ? ", checked in today" : ""}`}
              >
                <span className="h-8 w-8 rounded-full" style={{ backgroundColor: on ? color : "transparent" }} />
              </button>
              {editing ? (
                <div className="w-full space-y-2">
                  <input
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full rounded-lg border border-black/10 px-2 py-1 text-sm"
                  />
                  <select
                    value={editFocusId}
                    onChange={(e) => setEditFocusId(e.target.value)}
                    className="w-full rounded-lg border border-black/10 px-2 py-1 text-sm"
                  >
                    {focusAreas.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => saveEdit(habit)}
                      className="rounded-full bg-[#ff4bb1] px-3 py-1 text-xs font-semibold text-white"
                    >
                      Save
                    </button>
                    <button type="button" onClick={() => setEditId(null)} className="text-xs font-semibold underline">
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <p className="text-center text-sm font-semibold">{habit.title}</p>
                  {area ? <p className="text-[10px] text-[#28231e]/50">{area.name}</p> : null}
                  <GoalsHabitPearlRow
                    recentCheckInDates={habit.recentCheckInDates || []}
                    today={today}
                    color={color}
                  />
                  <div className="flex gap-3">
                    <button type="button" onClick={() => startEdit(habit)} className="text-[10px] font-semibold text-[#ff4bb1] underline">
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setRemoveTarget(habit)}
                      className="text-[10px] font-semibold text-[#28231e]/45 underline"
                    >
                      Remove
                    </button>
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ul>

      <form onSubmit={addHabit} className="space-y-2 rounded-[20px] bg-white p-4 shadow-sm">
        <p className="text-sm font-semibold">Add habit</p>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Stretch for five minutes"
          className="w-full rounded-xl border border-black/10 px-3 py-2 text-sm"
          required
        />
        <select
          value={focusAreaId}
          onChange={(e) => setFocusAreaId(e.target.value)}
          className="w-full rounded-xl border border-black/10 px-3 py-2 text-sm"
        >
          {focusAreas.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={busyId === "new"}
          className="rounded-full bg-[#ff4bb1] px-5 py-2 text-sm font-semibold text-white disabled:opacity-40"
        >
          Add habit
        </button>
      </form>

      <GoalsConfirmRemoveModal
        open={!!removeTarget}
        busy={busyId === removeTarget?.id}
        goalTitle={removeTarget?.title || ""}
        variant="habit"
        onClose={() => setRemoveTarget(null)}
        onConfirm={confirmRemove}
      />
      <GoalsActionToast message={toast} onDismiss={() => setToast("")} />
    </div>
  );
}