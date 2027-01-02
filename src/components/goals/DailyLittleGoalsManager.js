"use client";

import { useState } from "react";
import GoalsConfirmRemoveModal from "./GoalsConfirmRemoveModal";
import { colorForFocusArea } from "./goalsPalette";
import {
  DAILY_GOALS_MAX,
  completeDailyLittleGoal,
  createDailyLittleGoal,
  deleteDailyLittleGoal,
  formatGoalsDate,
  reorderDailyLittleGoals,
  snoozeDailyLittleGoal,
  undoDailyLittleGoal,
  updateDailyLittleGoal,
} from "../../services/goals";

export default function DailyLittleGoalsManager({
  context,
  items,
  setItems,
  focusAreas,
  plannedDate,
  todayDate,
  timeZone,
  loading,
  onYearProgress,
  onScheduledAway,
  mode = "full",
}) {
  const homeMode = mode === "home";
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [moveId, setMoveId] = useState(null);
  const [moveDate, setMoveDate] = useState("");
  const [removeTarget, setRemoveTarget] = useState(null);
  const [newTitle, setNewTitle] = useState("");

  const activeCount = items.filter((i) => i.status !== "skipped").length;
  const done = items.filter((i) => i.status === "completed").length;
  const atCap = activeCount >= DAILY_GOALS_MAX;
  const viewingToday = plannedDate && todayDate && plannedDate === todayDate;

  async function onToggle(item) {
    setBusyId(item.id);
    setError("");
    try {
      const res =
        item.status === "completed"
          ? await undoDailyLittleGoal(context, item.id)
          : await completeDailyLittleGoal(context, item.id);
      setItems((prev) => prev.map((row) => (row.id === item.id ? res.dailyLittleGoal : row)));
      if (res.yearProgress) onYearProgress?.(res.yearProgress);
    } catch (err) {
      setError(err?.message || "Could not update.");
    } finally {
      setBusyId(null);
    }
  }

  function startEdit(item) {
    setEditingId(item.id);
    setEditTitle(item.title);
  }

  async function saveEdit(item) {
    const title = editTitle.trim();
    if (!title) return;
    setBusyId(item.id);
    setError("");
    try {
      const res = await updateDailyLittleGoal(context, item.id, { title });
      setItems((prev) => prev.map((row) => (row.id === item.id ? res.dailyLittleGoal : row)));
      setEditingId(null);
    } catch (err) {
      setError(err?.message || "Could not save.");
    } finally {
      setBusyId(null);
    }
  }

  async function changeFocus(item, focusAreaId) {
    setBusyId(item.id);
    setError("");
    try {
      const res = await updateDailyLittleGoal(context, item.id, { focus_area_id: focusAreaId });
      setItems((prev) => prev.map((row) => (row.id === item.id ? res.dailyLittleGoal : row)));
    } catch (err) {
      setError(err?.message || "Could not update focus area.");
    } finally {
      setBusyId(null);
    }
  }

  async function moveItem(item) {
    if (!moveDate) return;
    setBusyId(item.id);
    setError("");
    const previousDate = plannedDate;
    try {
      const res = await updateDailyLittleGoal(context, item.id, { planned_date: moveDate });
      setItems((prev) => prev.filter((row) => row.id !== item.id));
      setMoveId(null);
      setMoveDate("");
      onScheduledAway?.({
        item: res.dailyLittleGoal || item,
        previousDate,
        message: `Moved to ${formatGoalsDate(moveDate, timeZone)}`,
      });
      onYearProgress?.();
    } catch (err) {
      setError(err?.message || "Could not move.");
    } finally {
      setBusyId(null);
    }
  }

  async function snoozeItem(item) {
    setBusyId(item.id);
    setError("");
    const previousDate = plannedDate;
    try {
      const res = await snoozeDailyLittleGoal(context, item.id);
      setItems((prev) => prev.filter((row) => row.id !== item.id));
      const target = res.dailyLittleGoal?.plannedDate;
      onScheduledAway?.({
        item: res.dailyLittleGoal || item,
        previousDate,
        message: target
          ? `Snoozed to ${formatGoalsDate(target, timeZone)}`
          : "Snoozed to tomorrow",
      });
      onYearProgress?.();
    } catch (err) {
      setError(err?.message || "Could not snooze.");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmRemove() {
    if (!removeTarget) return;
    setBusyId(removeTarget.id);
    setError("");
    try {
      const res = await deleteDailyLittleGoal(context, removeTarget.id);
      setItems((prev) => prev.filter((row) => row.id !== removeTarget.id));
      setRemoveTarget(null);
      onYearProgress?.(res?.yearProgress);
    } catch (err) {
      setError(err?.message || "Could not remove.");
    } finally {
      setBusyId(null);
    }
  }

  async function shiftOrder(item, direction) {
    const idx = items.findIndex((r) => r.id === item.id);
    const next = idx + direction;
    if (next < 0 || next >= items.length) return;
    const reordered = [...items];
    const [removed] = reordered.splice(idx, 1);
    reordered.splice(next, 0, removed);
    setItems(reordered);
    try {
      await reorderDailyLittleGoals(context, {
        ids: reordered.map((r) => r.id),
        plannedDate,
      });
    } catch (err) {
      setError(err?.message || "Could not reorder.");
    }
  }

  async function addGoal(titleOverride) {
    if (atCap) return;
    const area = focusAreas[activeCount % focusAreas.length] || focusAreas[0];
    if (!area) {
      setError("Finish setup with six focus areas first.");
      return;
    }
    const title = (titleOverride ?? (homeMode ? newTitle : "New little goal")).trim();
    if (!title) {
      setError("Type a little goal first.");
      return;
    }
    setBusyId("new");
    setError("");
    try {
      const res = await createDailyLittleGoal(context, {
        title,
        focus_area_id: area.id,
        planned_date: plannedDate,
        sort_order: activeCount,
      });
      setItems((prev) => [...prev, res.dailyLittleGoal]);
      if (homeMode) {
        setNewTitle("");
      } else {
        setEditingId(res.dailyLittleGoal.id);
        setEditTitle(res.dailyLittleGoal.title);
      }
    } catch (err) {
      setError(err?.message || "Could not add.");
    } finally {
      setBusyId(null);
    }
  }

  const cardClass = homeMode
    ? "rounded-[22px] bg-white p-4 shadow-[0_8px_30px_rgba(40,35,30,0.06)] sm:p-5"
    : "rounded-[20px] bg-white p-5 shadow-sm";

  return (
    <>
      <div className={cardClass}>
        {!homeMode ? (
          <>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">
              {viewingToday ? "Today" : "Selected day"}
            </p>
            <h2 className="mt-1 font-display text-xl font-bold">Small counts</h2>
          </>
        ) : null}
        <p className={`text-sm text-[#28231e]/70 ${homeMode ? "" : ""}`}>
          {loading ? "Loading…" : `${done} of ${items.length || DAILY_GOALS_MAX} done`}
          {!homeMode && plannedDate ? (
            <span className="block text-xs text-[#28231e]/55">{formatGoalsDate(plannedDate, timeZone)}</span>
          ) : null}
        </p>

        {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}

        <ul className="mt-4 space-y-2">
          {!loading && items.length === 0 ? (
            <li className="rounded-2xl border border-dashed border-black/10 px-3 py-6 text-center text-sm text-[#28231e]/60">
              No little goals for this day. Add one below, pick another date, or check Upcoming.
            </li>
          ) : null}
          {items.map((item, idx) => {
            const checked = item.status === "completed";
            const area = item.focusArea || focusAreas.find((a) => a.id === item.focusAreaId);
            const color = colorForFocusArea(area);
            const isEdit = editingId === item.id;
            const pillLabel = area?.name;
            return (
              <li key={item.id} className="rounded-2xl border border-black/5 px-3 py-2.5">
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => onToggle(item)}
                    className="mt-0.5 flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full border-2 transition goals-check-pop"
                    style={{
                      borderColor: color,
                      backgroundColor: checked ? color : "transparent",
                    }}
                    aria-pressed={checked}
                  >
                    {checked ? <span className="text-sm font-bold text-white">✓</span> : null}
                  </button>
                  <div className="min-w-0 flex-1">
                    {isEdit ? (
                      <input
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        onBlur={() => saveEdit(item)}
                        onKeyDown={(e) => e.key === "Enter" && saveEdit(item)}
                        className="w-full rounded-lg border border-black/10 px-2 py-1 text-sm font-semibold"
                        autoFocus
                      />
                    ) : homeMode ? (
                      <p className={`text-sm font-semibold ${checked ? "text-[#28231e]/50 line-through" : ""}`}>{item.title}</p>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className={`w-full text-left text-sm font-semibold ${checked ? "text-[#28231e]/50 line-through" : ""}`}
                      >
                        {item.title}
                      </button>
                    )}
                    {homeMode && pillLabel ? (
                      <span
                        className="mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold"
                        style={{ backgroundColor: `${color}22`, color: "#28231e" }}
                      >
                        {pillLabel}
                      </span>
                    ) : (
                      <select
                        value={item.focusAreaId || ""}
                        disabled={busyId === item.id}
                        onChange={(e) => changeFocus(item, Number(e.target.value))}
                        className="mt-1 max-w-full rounded-lg border border-black/10 bg-white px-2 py-1 text-xs"
                      >
                        {focusAreas.map((fa) => (
                          <option key={fa.id} value={fa.id}>
                            {fa.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
                {homeMode ? null : (
                  <>
                    <div className="mt-2 flex flex-wrap gap-1">
                      <button
                        type="button"
                        disabled={idx === 0 || busyId === item.id}
                        onClick={() => shiftOrder(item, -1)}
                        className="rounded-full bg-[#fffdf8] px-2 py-1 text-[10px] font-semibold text-[#28231e]/70"
                      >
                        Up
                      </button>
                      <button
                        type="button"
                        disabled={idx === items.length - 1 || busyId === item.id}
                        onClick={() => shiftOrder(item, 1)}
                        className="rounded-full bg-[#fffdf8] px-2 py-1 text-[10px] font-semibold text-[#28231e]/70"
                      >
                        Down
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id || checked}
                        onClick={() => {
                          setMoveId(item.id);
                          setMoveDate(plannedDate || "");
                        }}
                        className="rounded-full bg-[#fffdf8] px-2 py-1 text-[10px] font-semibold text-[#28231e]/70"
                      >
                        Move to…
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id || checked}
                        onClick={() => snoozeItem(item)}
                        className="rounded-full bg-[#fffdf8] px-2 py-1 text-[10px] font-semibold text-[#28231e]/70"
                      >
                        Snooze to tomorrow
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => setRemoveTarget(item)}
                        className="rounded-full bg-[#ffe3f2] px-2 py-1 text-[10px] font-semibold text-[#28231e]"
                      >
                        Remove
                      </button>
                    </div>
                    {moveId === item.id ? (
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <input
                          type="date"
                          value={moveDate}
                          onChange={(e) => setMoveDate(e.target.value)}
                          className="rounded-lg border border-black/10 px-2 py-1 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => moveItem(item)}
                          className="rounded-full bg-[#28231e] px-3 py-1 text-[10px] font-semibold text-white"
                        >
                          Move
                        </button>
                        <button type="button" onClick={() => setMoveId(null)} className="text-[10px] text-[#28231e]/60">
                          Cancel
                        </button>
                      </div>
                    ) : null}
                  </>
                )}
              </li>
            );
          })}
        </ul>

        <div className="mt-4">
          {atCap ? (
            <p className="text-sm text-[#28231e]/70">
              You already have six little goals this day. Remove or move one to add another.
            </p>
          ) : homeMode ? (
            <form
              className="flex flex-col gap-2 sm:flex-row"
              onSubmit={(e) => {
                e.preventDefault();
                addGoal();
              }}
            >
              <input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Quick add a little goal…"
                className="min-h-[44px] flex-1 rounded-full border border-black/10 px-4 text-sm"
              />
              <button
                type="submit"
                disabled={loading || busyId === "new" || focusAreas.length < 6}
                className="min-h-[44px] shrink-0 rounded-full bg-[#ff4bb1] px-5 text-sm font-semibold text-white disabled:opacity-40"
              >
                Add
              </button>
            </form>
          ) : (
            <button
              type="button"
              disabled={loading || busyId === "new" || focusAreas.length < 6}
              onClick={() => addGoal()}
              className="w-full rounded-full border border-[#ff4bb1]/40 py-2.5 text-sm font-semibold text-[#ff4bb1] disabled:opacity-40"
            >
              Add little goal
            </button>
          )}
        </div>
      </div>

      <GoalsConfirmRemoveModal
        open={!!removeTarget}
        busy={busyId === removeTarget?.id}
        goalTitle={removeTarget?.title || ""}
        onClose={() => setRemoveTarget(null)}
        onConfirm={confirmRemove}
      />
    </>
  );
}