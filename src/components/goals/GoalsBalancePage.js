"use client";

import { useCallback, useEffect, useState } from "react";
import GoalsActionToast from "./GoalsActionToast";
import { colorForFocusArea } from "./goalsPalette";
import { getGoalsBalance, saveGoalsBalanceCheckIns } from "../../services/goals";

export default function GoalsBalancePage({ context }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    getGoalsBalance(context)
      .then((res) => setData(res))
      .catch((err) => setError(err?.message || "Could not load balance."))
      .finally(() => setLoading(false));
  }, [context]);

  useEffect(() => {
    load();
  }, [load]);

  function activityTotal(area) {
    return (area.littleGoalCompletions || 0) + (area.habitCheckIns || 0) + (area.bigGoalsCount || 0);
  }

  const maxActivity = Math.max(1, ...(data?.areas || []).map(activityTotal));

  async function clearScore(area) {
    setBusy(true);
    try {
      const res = await saveGoalsBalanceCheckIns(context, [
        { focus_area_id: area.focusAreaId, clear: true },
      ]);
      setData(res);
      setToast("Rating cleared.");
    } catch (err) {
      setError(err?.message || "Could not clear.");
    } finally {
      setBusy(false);
    }
  }

  async function saveScore(area, score) {
    if (area.checkInScore === score) {
      clearScore(area);
      return;
    }
    setBusy(true);
    try {
      const res = await saveGoalsBalanceCheckIns(context, [
        {
          focus_area_id: area.focusAreaId,
          score,
          note: area.checkInNote || "",
        },
      ]);
      setData(res);
      setToast("Saved.");
    } catch (err) {
      setError(err?.message || "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="text-sm text-[#28231e]/60">Loading balance…</p>;
  if (!data?.stage2Ready) {
    return <p className="text-sm text-[#28231e]/70">Balance view is still updating on the server. Try again in a few minutes.</p>;
  }

  return (
    <div className="space-y-4 pb-28">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Balance</p>
        <h1 className="font-display text-2xl font-bold">{data.monthLabel || "This month"}</h1>
        <p className="mt-1 text-sm text-[#28231e]/65">{data.disclaimer}</p>
      </div>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}

      <ul className="space-y-3">
        {(data.areas || []).map((area) => {
          const total = activityTotal(area);
          const pct = Math.round((total / maxActivity) * 100);
          return (
            <li key={area.focusAreaId} className="rounded-[20px] bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold">{area.name}</p>
                <p className="text-[10px] text-[#28231e]/50">
                  {area.littleGoalCompletions || 0} little · {area.habitCheckIns || 0} habits · {area.bigGoalsCount || 0}{" "}
                  big
                </p>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/5">
                <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: colorForFocusArea(area) }} />
              </div>
              <p className="mt-3 text-xs text-[#28231e]/60">
                Optional: How nourished does this area feel? (1–5). Tap again to clear.
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    disabled={busy}
                    onClick={() => saveScore(area, n)}
                    className={`h-9 w-9 rounded-full text-xs font-semibold ${
                      area.checkInScore === n ? "bg-[#ff4bb1] text-white" : "bg-[#ffe3f2] text-[#28231e]"
                    }`}
                  >
                    {n}
                  </button>
                ))}
                {area.checkInScore ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => clearScore(area)}
                    className="ml-1 text-xs font-semibold text-[#28231e]/55 underline"
                  >
                    Clear
                  </button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
      <GoalsActionToast message={toast} onDismiss={() => setToast("")} />
    </div>
  );
}