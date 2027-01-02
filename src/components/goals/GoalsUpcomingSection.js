"use client";

import { useState } from "react";
import GoalsConfirmRemoveModal from "./GoalsConfirmRemoveModal";
import { colorForFocusArea } from "./goalsPalette";
import {
  deleteDailyLittleGoal,
  formatGoalsDate,
  updateDailyLittleGoal,
} from "../../services/goals";

export default function GoalsUpcomingSection({
  context,
  items,
  todayDate,
  timeZone,
  focusAreas,
  loading,
  onItemsChange,
  onJumpToDate,
}) {
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [removeTarget, setRemoveTarget] = useState(null);

  async function moveToToday(item) {
    setBusyId(item.id);
    setError("");
    try {
      await updateDailyLittleGoal(context, item.id, { planned_date: todayDate });
      onItemsChange?.();
    } catch (err) {
      setError(err?.message || "Could not move to today.");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmRemove() {
    if (!removeTarget) return;
    setBusyId(removeTarget.id);
    setError("");
    try {
      await deleteDailyLittleGoal(context, removeTarget.id);
      setRemoveTarget(null);
      onItemsChange?.();
    } catch (err) {
      setError(err?.message || "Could not remove.");
    } finally {
      setBusyId(null);
    }
  }

  if (!loading && items.length === 0) {
    return (
      <div className="rounded-[20px] bg-white p-5 shadow-sm">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Upcoming</p>
        <p className="mt-2 text-sm text-[#28231e]/60">No goals scheduled on future dates.</p>
      </div>
    );
  }

  return (
    <>
      <div className="rounded-[20px] bg-white p-5 shadow-sm">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Upcoming & snoozed</p>
        <p className="mt-1 text-sm text-[#28231e]/65">Goals moved or snoozed to future dates.</p>
        {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}
        {loading ? <p className="mt-3 text-sm text-[#28231e]/60">Loading upcoming…</p> : null}
        <ul className="mt-3 space-y-2">
          {items.map((item) => {
            const area =
              item.focusArea ||
              focusAreas.find((a) => a.id === item.focusAreaId) ||
              focusAreas[0];
            const color = colorForFocusArea(area);
            return (
              <li key={`${item.id}-${item.plannedDate}`} className="rounded-2xl border border-black/5 px-3 py-2.5">
                <p className="text-sm font-semibold text-[#28231e]">{item.title}</p>
                <button
                  type="button"
                  onClick={() => onJumpToDate?.(item.plannedDate)}
                  className="mt-0.5 text-xs font-semibold text-[#ff4bb1] underline"
                >
                  {formatGoalsDate(item.plannedDate, timeZone)}
                </button>
                {area?.name ? (
                  <span
                    className="ml-2 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold"
                    style={{ backgroundColor: `${color}33`, color: "#28231e" }}
                  >
                    {area.name}
                  </span>
                ) : null}
                <div className="mt-2 flex flex-wrap gap-1">
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => moveToToday(item)}
                    className="rounded-full bg-[#fffdf8] px-2 py-1 text-[10px] font-semibold text-[#28231e]/70"
                  >
                    Move to today
                  </button>
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => onJumpToDate?.(item.plannedDate)}
                    className="rounded-full bg-[#fffdf8] px-2 py-1 text-[10px] font-semibold text-[#28231e]/70"
                  >
                    Open date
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
              </li>
            );
          })}
        </ul>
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