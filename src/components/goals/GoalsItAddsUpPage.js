"use client";

import { useEffect, useMemo, useState } from "react";
import { colorForFocusArea } from "./goalsPalette";
import { getGoalsYearInsights, listFocusAreas } from "../../services/goals";

export default function GoalsItAddsUpPage({ context }) {
  const [insights, setInsights] = useState(null);
  const [focusAreas, setFocusAreas] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([getGoalsYearInsights(context), listFocusAreas(context)])
      .then(([data, areasRes]) => {
        setInsights(data);
        setFocusAreas(areasRes.focusAreas || []);
      })
      .catch((err) => setError(err?.message || "Could not load totals."));
  }, [context]);

  const adds = insights?.itAddsUp;
  const series = adds?.cumulativeSeries || [];
  const maxTotal = series.length ? series[series.length - 1].total : adds?.total || 0;
  const projection = adds?.projectedDecemberTotal;

  const areaCards = useMemo(() => {
    const totals = adds?.focusAreaTotals || {};
    return focusAreas.map((a) => ({
      area: a,
      count: totals[a.id] ?? totals[String(a.id)] ?? 0,
    }));
  }, [adds, focusAreas]);

  if (error) return <p className="text-sm text-red-700">{error}</p>;
  if (!insights) return <p className="text-sm text-[#28231e]/60">Loading…</p>;

  return (
    <div className="space-y-5 pb-10">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">It adds up</p>
        <h1 className="font-display text-2xl font-bold">Little goals compound</h1>
      </div>

      <div className="rounded-[22px] bg-white p-6 text-center shadow-[0_8px_30px_rgba(40,35,30,0.06)]">
        <p className="font-display text-5xl font-bold tabular-nums text-[#28231e]">{adds?.total ?? 0}</p>
        <p className="mt-1 text-sm text-[#28231e]/65">little goals completed this year</p>
        {projection && projection > (adds?.total ?? 0) ? (
          <p className="mt-3 text-xs text-[#28231e]/50">
            Projection if you keep this pace:{" "}
            <span className="font-semibold text-[#28231e]/75">{projection}</span> by Dec 31 <span>(estimate)</span>
          </p>
        ) : null}
      </div>

      <ul className="grid gap-2 sm:grid-cols-2">
        {areaCards.map(({ area, count }) => (
          <li
            key={area.id}
            className="flex items-center justify-between rounded-2xl border border-black/5 bg-white px-4 py-3 shadow-sm"
          >
            <span className="flex items-center gap-2 text-sm font-semibold">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colorForFocusArea(area) }} />
              {area.name}
            </span>
            <span className="font-display text-lg font-bold tabular-nums">{count}</span>
          </li>
        ))}
      </ul>

      {series.length > 0 ? (
        <div className="rounded-[22px] bg-white p-4 shadow-[0_8px_30px_rgba(40,35,30,0.06)]">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Cumulative</p>
          <svg viewBox="0 0 320 120" className="mt-3 h-28 w-full" aria-hidden>
            <polyline
              fill="none"
              stroke="#ff4bb1"
              strokeWidth="2.5"
              points={series
                .map((pt, i) => {
                  const x = series.length === 1 ? 160 : (i / (series.length - 1)) * 300 + 10;
                  const y = 110 - (pt.total / Math.max(maxTotal, 1)) * 95;
                  return `${x},${y}`;
                })
                .join(" ")}
            />
          </svg>
        </div>
      ) : null}
    </div>
  );
}