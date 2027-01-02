"use client";

import { useEffect, useMemo, useState } from "react";
import { colorForFocusArea } from "./goalsPalette";
import { formatLittleGoalsCount } from "./goalsPhrases";
import { getGoalsYearInsights, listFocusAreas } from "../../services/goals";

function monthLabel(month) {
  return new Date(2000, month - 1, 1).toLocaleString("en-US", { month: "short" });
}

export default function GoalsMyYearPage({ context }) {
  const [insights, setInsights] = useState(null);
  const [focusAreas, setFocusAreas] = useState([]);
  const [filterAreaId, setFilterAreaId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([getGoalsYearInsights(context), listFocusAreas(context)])
      .then(([data, areasRes]) => {
        setInsights(data);
        setFocusAreas(areasRes.focusAreas || []);
      })
      .catch((err) => setError(err?.message || "Could not load year view."));
  }, [context]);

  const summary = insights?.myYear?.summary || {};
  const filterId = filterAreaId ? Number(filterAreaId) : null;

  const months = useMemo(() => {
    if (!insights?.myYear?.months) return [];
    return insights.myYear.months;
  }, [insights]);

  if (error) return <p className="text-sm text-red-700">{error}</p>;
  if (!insights) return <p className="text-sm text-[#28231e]/60">Loading…</p>;

  return (
    <div className="space-y-5 pb-10">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">My year</p>
        <h1 className="font-display text-2xl font-bold">Twelve month view</h1>
        <p className="mt-1 text-sm text-[#28231e]/65">
          {formatLittleGoalsCount(summary.completionsTotal ?? 0)} · {summary.daysWithCompletions ?? 0} days touched ·{" "}
          {summary.daysRemainingInYear ?? 0} days left in the year
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="text-xs font-semibold text-[#28231e]/70">Focus area</label>
        <select
          value={filterAreaId}
          onChange={(e) => setFilterAreaId(e.target.value)}
          className="rounded-full border border-black/10 bg-white px-3 py-2 text-sm"
        >
          <option value="">All areas</option>
          {focusAreas.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {months.map((m) => {
          const year = insights.year;
          const start = new Date(year, m.month - 1, 1);
          const last = new Date(year, m.month, 0).getDate();
          const startWeekday = start.getDay();
          const cells = [];
          for (let pad = 0; pad < startWeekday; pad += 1) cells.push(null);
          for (let day = 1; day <= last; day += 1) {
            const iso = `${year}-${String(m.month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
            const ids = m.days[iso] || [];
            const filtered = filterId ? ids.filter((id) => id === filterId) : ids;
            cells.push({ day, iso, ids: filtered, allIds: ids });
          }
          return (
            <div key={m.month} className="rounded-[20px] bg-white p-3 shadow-[0_8px_30px_rgba(40,35,30,0.06)]">
              <p className="text-xs font-bold uppercase tracking-wide text-[#28231e]/55">{monthLabel(m.month)}</p>
              <div className="mt-2 grid grid-cols-7 gap-0.5 text-[9px] text-[#28231e]/40">
                {["S", "M", "T", "W", "T", "F", "S"].map((d) => (
                  <span key={d} className="text-center">
                    {d}
                  </span>
                ))}
                {cells.map((cell, idx) => {
                  if (!cell) return <span key={`pad-${idx}`} />;
                  const has = cell.ids.length > 0;
                  const primary = cell.ids[0];
                  const area = focusAreas.find((a) => a.id === primary);
                  return (
                    <div
                      key={cell.iso}
                      className="flex min-h-[22px] flex-col items-center justify-center rounded-md"
                      title={has ? `${cell.ids.length} done` : undefined}
                    >
                      <span className={has ? "font-semibold text-[#28231e]" : ""}>{cell.day}</span>
                      {has ? (
                        <span className="flex gap-px">
                          {(filterId ? cell.ids : cell.allIds)
                            .slice(0, 3)
                            .map((id, i) => {
                              const fa = focusAreas.find((a) => a.id === id);
                              return (
                                <span
                                  key={`${cell.iso}-${i}`}
                                  className="h-1 w-1 rounded-full"
                                  style={{ backgroundColor: colorForFocusArea(fa) }}
                                />
                              );
                            })}
                        </span>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}