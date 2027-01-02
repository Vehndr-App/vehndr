"use client";

import GoalsProgressRing from "./GoalsProgressRing";
import { colorForFocusArea, normalizeGoalsColor } from "./goalsPalette";
import { formatUnitLabel } from "./goalsBigGoalUnits";

function progressPct(goal) {
  const target = Number(goal?.targetValue) || 0;
  const current = Number(goal?.currentValue) || 0;
  if (target <= 0) return 0;
  return Math.min(100, Math.round((current / target) * 100));
}

function sublabelFor(goal) {
  const unit = formatUnitLabel(goal?.metricKey);
  const c = goal?.currentValue ?? 0;
  const t = goal?.targetValue;
  if (t == null || t === "") return unit ? `${c} ${unit}` : `${c}`;
  return unit ? `${c} / ${t} ${unit}` : `${c} / ${t}`;
}

export default function GoalsManualFeaturedRings({ rings = [], focusAreas = [] }) {
  const filled = rings.filter((r) => r.goal);
  if (filled.length === 0) return null;

  return (
    <div className="mt-4 space-y-2">
      <p className="text-[10px] font-semibold uppercase tracking-widest text-[#28231e]/50">Featured goals</p>
      <ul className="flex flex-wrap justify-center gap-4 sm:justify-start">
        {filled.map((ring) => {
          const goal = ring.goal;
          const area = focusAreas.find((a) => a.id === goal.focusAreaId);
          const color = colorForFocusArea(area ? { ...area, color: normalizeGoalsColor(area.color, area.name) } : area);
          return (
            <li key={ring.position}>
              <GoalsProgressRing
                pct={progressPct(goal)}
                color={color}
                label={goal.title}
                sublabel={sublabelFor(goal)}
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
}