"use client";

import { useCallback, useEffect, useState } from "react";
import DailyLittleGoalsManager from "./DailyLittleGoalsManager";
import {
  getGoalsWorkspace,
  listDailyLittleGoals,
  listFocusAreas,
} from "../../services/goals";

export default function GoalsToday({ context }) {
  const [items, setItems] = useState([]);
  const [focusAreas, setFocusAreas] = useState([]);
  const [plannedDate, setPlannedDate] = useState(null);
  const [timeZone, setTimeZone] = useState(null);
  const [yearProgress, setYearProgress] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      listDailyLittleGoals(context),
      listFocusAreas(context),
      getGoalsWorkspace(context),
    ])
      .then(([dailyRes, areasRes, workspace]) => {
        setItems(dailyRes.dailyLittleGoals || []);
        setPlannedDate(dailyRes.plannedDate || workspace.today);
        setFocusAreas(areasRes.focusAreas || []);
        setTimeZone(workspace.timeZone);
        if (!yearProgress && workspace.yearProgress) setYearProgress(workspace.yearProgress);
      })
      .catch((err) => setError(err?.message || "Could not load today."))
      .finally(() => setLoading(false));
  }, [context]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-4 pb-24">
      {yearProgress ? (
        <p className="text-sm font-semibold text-[#28231e]/80">
          Year: {yearProgress.completedCount ?? yearProgress.completed_count} little goals filled
        </p>
      ) : null}
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <DailyLittleGoalsManager
        context={context}
        items={items}
        setItems={setItems}
        focusAreas={focusAreas}
        plannedDate={plannedDate}
        timeZone={timeZone}
        loading={loading}
        onYearProgress={(p) => {
          if (p) setYearProgress(p);
          else load();
        }}
      />
    </div>
  );
}