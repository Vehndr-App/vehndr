"use client";

import GoalsProgressRing from "./GoalsProgressRing";
import { colorForFocusArea, normalizeGoalsColor } from "./goalsPalette";
import { splitProgressDisplay } from "./goalsBigGoalUnits";

function progressPct(goal) {
  const target = Number(goal?.targetValue) || 0;
  const current = Number(goal?.currentValue) || 0;
  if (target <= 0) return 0;
  return Math.min(100, Math.round((current / target) * 100));
}

export default function GoalsManualFeaturedRings({ rings = [], focusAreas = [], alwaysShow = false }) {
  const slots = [1, 2, 3].map((position) => rings.find((r) => r.position === position) || { position, goal: null });
  const anyGoal = slots.some((s) => s.goal);
  if (!anyGoal && !alwaysShow) return null;

  return (
    <div className={alwaysShow ? "" : "mt-4 space-y-2"}>
      {!alwaysShow ? (
        <p className="text-[10px] font-semibold uppercase tracking-widest text-[#28231e]/50">Featured goals</p>
      ) : null}
      <ul className="flex flex-wrap justify-center gap-4 sm:justify-start">
        {slots.map((slot) => {
          const goal = slot.goal;
          if (!goal) {
            return (
              <li key={slot.position}>
                <GoalsProgressRing
                  pct={0}
                  color="#d6ccc2"
                  label="Empty slot"
                  progressText="Optional"
                />
              </li>
            );
          }
          const area = focusAreas.find((a) => a.id === goal.focusAreaId);
          const color = colorForFocusArea(area ? { ...area, color: normalizeGoalsColor(area.color, area.name) } : area);
          const { numbers, unit } = splitProgressDisplay(goal.currentValue, goal.targetValue, goal.metricKey);
          return (
            <li key={slot.position}>
              <GoalsProgressRing
                pct={progressPct(goal)}
                color={color}
                label={goal.title}
                progressText={numbers}
                unitText={unit || undefined}
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
}