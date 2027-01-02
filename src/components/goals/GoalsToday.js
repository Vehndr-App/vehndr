"use client";

import { useCallback, useEffect, useState } from "react";
import DailyLittleGoalsList from "./DailyLittleGoalsList";
import {
  completeDailyLittleGoal,
  listDailyLittleGoals,
  undoDailyLittleGoal,
} from "../../services/goals";

export default function GoalsToday({ context }) {
  const [items, setItems] = useState([]);
  const [yearProgress, setYearProgress] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    listDailyLittleGoals(context)
      .then((res) => setItems(res.dailyLittleGoals || []))
      .catch((err) => setError(err?.message || "Could not load today."));
  }, [context]);

  useEffect(() => {
    load();
  }, [load]);

  async function onToggle(item) {
    setBusyId(item.id);
    setError("");
    try {
      const res =
        item.status === "completed"
          ? await undoDailyLittleGoal(context, item.id)
          : await completeDailyLittleGoal(context, item.id);
      setItems((prev) =>
        prev.map((row) => (row.id === item.id ? res.dailyLittleGoal : row))
      );
      if (res.yearProgress) setYearProgress(res.yearProgress);
    } catch (err) {
      setError(err?.message || "Could not update.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4 pb-24">
      {yearProgress ? (
        <p className="text-sm font-semibold text-[#28231e]/80">
          Year: {yearProgress.completed_count ?? yearProgress.completedCount} little goals filled
        </p>
      ) : null}
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <DailyLittleGoalsList items={items} busyId={busyId} onToggle={onToggle} />
    </div>
  );
}