"use client";

import { colorForFocusArea } from "./goalsPalette";

export default function GoalsFeaturedRings({ focusAreas = [], focusAreaCounts = {} }) {
  const ranked = [...focusAreas]
    .map((area) => ({
      ...area,
      count: focusAreaCounts[area.id] ?? focusAreaCounts[String(area.id)] ?? 0,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);

  if (ranked.length === 0) return null;

  return (
    <div className="mt-4 space-y-3">
      <p className="text-[10px] font-semibold uppercase tracking-widest text-[#28231e]/50">Featured focus</p>
      <ul className="space-y-2">
        {ranked.map((area) => {
          const pct = Math.min(100, Math.round((area.count / 365) * 100));
          const color = colorForFocusArea(area);
          return (
            <li key={area.id}>
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold">{area.name}</span>
                <span className="text-[#28231e]/60">{area.count} done</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-black/5">
                <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: color }} />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}