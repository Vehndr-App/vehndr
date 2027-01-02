"use client";

import { useCallback, useEffect, useState } from "react";
import DailyLittleGoalsManager from "./DailyLittleGoalsManager";
import { normalizeGoalsColor } from "./goalsPalette";
import GoalsUndoToast from "./GoalsUndoToast";
import GoalsUpcomingSection from "./GoalsUpcomingSection";
import {
  addDaysIso,
  formatGoalsDate,
  getGoalsWorkspace,
  listDailyLittleGoals,
  listFocusAreas,
  updateDailyLittleGoal,
} from "../../services/goals";

const UPCOMING_DAYS = 21;

function normalizeDailyItem(item) {
  if (!item?.focusArea) return item;
  return {
    ...item,
    focusArea: {
      ...item.focusArea,
      color: normalizeGoalsColor(item.focusArea.color, item.focusArea.name),
    },
  };
}

export default function GoalsToday({ context }) {
  const [items, setItems] = useState([]);
  const [upcoming, setUpcoming] = useState([]);
  const [upcomingLoading, setUpcomingLoading] = useState(false);
  const [focusAreas, setFocusAreas] = useState([]);
  const [todayDate, setTodayDate] = useState(null);
  const [viewDate, setViewDate] = useState(null);
  const [timeZone, setTimeZone] = useState(null);
  const [yearProgress, setYearProgress] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [undo, setUndo] = useState(null);

  const loadUpcoming = useCallback(
    async (today) => {
      if (!today) return;
      setUpcomingLoading(true);
      try {
        const jobs = [];
        for (let i = 1; i <= UPCOMING_DAYS; i += 1) {
          const d = addDaysIso(today, i);
          jobs.push(
            listDailyLittleGoals(context, { plannedDate: d }).then((res) =>
              (res.dailyLittleGoals || []).map((g) => ({ ...g, plannedDate: d }))
            )
          );
        }
        const groups = await Promise.all(jobs);
        setUpcoming(groups.flat());
      } catch {
        setUpcoming([]);
      } finally {
        setUpcomingLoading(false);
      }
    },
    [context]
  );

  const loadDay = useCallback(
    (date) => {
      setLoading(true);
      return listDailyLittleGoals(context, { plannedDate: date })
        .then((dailyRes) => {
          setItems((dailyRes.dailyLittleGoals || []).map(normalizeDailyItem));
          setViewDate(dailyRes.plannedDate || date);
        })
        .catch((err) => setError(err?.message || "Could not load goals."))
        .finally(() => setLoading(false));
    },
    [context]
  );

  const refreshAll = useCallback(() => {
    if (!todayDate) return;
    loadDay(viewDate || todayDate);
    loadUpcoming(todayDate);
  }, [todayDate, viewDate, loadDay, loadUpcoming]);

  useEffect(() => {
    Promise.all([listFocusAreas(context), getGoalsWorkspace(context)])
      .then(([areasRes, workspace]) => {
        setFocusAreas(
          (areasRes.focusAreas || []).map((a) => ({
            ...a,
            color: normalizeGoalsColor(a.color, a.name),
          }))
        );
        setTimeZone(workspace.timeZone);
        const today = workspace.today;
        setTodayDate(today);
        setViewDate(today);
        if (workspace.yearProgress) setYearProgress(workspace.yearProgress);
        return Promise.all([loadDay(today), loadUpcoming(today)]);
      })
      .catch((err) => setError(err?.message || "Could not load today."));
  }, [context, loadDay, loadUpcoming]);

  async function handleUndo() {
    if (!undo) return;
    setError("");
    try {
      await updateDailyLittleGoal(context, undo.item.id, { planned_date: undo.previousDate });
      setUndo(null);
      refreshAll();
    } catch (err) {
      setError(err?.message || "Undo failed.");
    }
  }

  const viewingToday = viewDate && todayDate && viewDate === todayDate;

  return (
    <div className="space-y-4 pb-28">
      {yearProgress ? (
        <p className="text-sm font-semibold text-[#28231e]/80">
          Year: {yearProgress.completedCount ?? yearProgress.completed_count}{" "}
          {(yearProgress.completedCount ?? yearProgress.completed_count) === 1 ? "little goal" : "little goals"} filled
        </p>
      ) : null}
      {error ? <p className="text-sm text-red-700">{error}</p> : null}

      <div className="rounded-[20px] bg-white p-4 shadow-sm">
        <label className="text-[10px] font-semibold uppercase tracking-widest text-[#28231e]/50">
          View goals for
        </label>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={viewDate || ""}
            onChange={(e) => {
              const next = e.target.value;
              setViewDate(next);
              loadDay(next);
            }}
            className="rounded-xl border border-black/10 px-3 py-2 text-sm"
          />
          {!viewingToday ? (
            <button
              type="button"
              onClick={() => {
                setViewDate(todayDate);
                loadDay(todayDate);
              }}
              className="rounded-full bg-[#ffe3f2] px-4 py-2 text-xs font-semibold text-[#28231e]"
            >
              Back to today
            </button>
          ) : (
            <span className="text-xs text-[#28231e]/60">{formatGoalsDate(todayDate, timeZone)}</span>
          )}
        </div>
      </div>

      <DailyLittleGoalsManager
        context={context}
        items={items}
        setItems={setItems}
        focusAreas={focusAreas}
        plannedDate={viewDate}
        todayDate={todayDate}
        timeZone={timeZone}
        loading={loading}
        onYearProgress={(p) => {
          if (p) setYearProgress(p);
          else refreshAll();
        }}
        onScheduledAway={(payload) => {
          setUndo(payload);
          if (todayDate) loadUpcoming(todayDate);
        }}
      />

      <GoalsUpcomingSection
        context={context}
        items={upcoming}
        todayDate={todayDate}
        timeZone={timeZone}
        focusAreas={focusAreas}
        loading={upcomingLoading}
        onItemsChange={() => refreshAll()}
        onJumpToDate={(d) => {
          setViewDate(d);
          loadDay(d);
        }}
      />

      <GoalsUndoToast message={undo?.message} onUndo={handleUndo} onDismiss={() => setUndo(null)} />
    </div>
  );
}