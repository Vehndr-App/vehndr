"use client";

import { useMemo } from "react";

/** Last 28 days (4 weeks), oldest left. */
export default function GoalsHabitPearlRow({ recentCheckInDates = [], today, color = "#ff4bb1", compact = false }) {
  const days = useMemo(() => {
    const set = new Set((recentCheckInDates || []).map((d) => d.slice(0, 10)));
    const end = today ? new Date(`${today}T12:00:00`) : new Date();
    const list = [];
    for (let i = 27; i >= 0; i -= 1) {
      const d = new Date(end);
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      list.push({ key, on: set.has(key) });
    }
    return list;
  }, [recentCheckInDates, today]);

  const pearl = compact ? "h-2 w-2" : "h-2.5 w-2.5";

  return (
    <div className="flex flex-wrap gap-1" aria-hidden>
      {days.map((d) => (
        <span
          key={d.key}
          className={`${pearl} rounded-full border`}
          style={{
            borderColor: d.on ? color : "rgba(40,35,30,0.18)",
            backgroundColor: d.on ? color : "transparent",
          }}
        />
      ))}
    </div>
  );
}