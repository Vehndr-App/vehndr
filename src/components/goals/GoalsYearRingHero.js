"use client";

import { useMemo } from "react";
import { colorForFocusArea } from "./goalsPalette";
import { formatLittleGoalsOf365 } from "./goalsPhrases";

const TOTAL = 365;

export default function GoalsYearRingHero({
  completedCount = 0,
  ringPercentage = 0,
  focusAreas = [],
  focusAreaCounts = {},
  ringFocusAreaIds = [],
  legend = true,
  size = 300,
}) {
  const filled = Math.min(TOTAL, Math.max(0, completedCount ?? 0));
  const pct = ringPercentage ?? Math.min(100, Math.round((filled / TOTAL) * 100));

  const areaColorById = useMemo(() => {
    const map = {};
    focusAreas.forEach((a) => {
      map[a.id] = colorForFocusArea(a);
      map[String(a.id)] = colorForFocusArea(a);
    });
    return map;
  }, [focusAreas]);

  const cx = size / 2;
  const cy = size / 2;
  const ringR = size * 0.43;
  const step = (2 * Math.PI * ringR) / TOTAL;
  const dotR = Math.min(3.6, Math.max(2.1, step * 0.5));

  const dots = useMemo(() => {
    return Array.from({ length: TOTAL }, (_, i) => {
      const angle = (i / TOTAL) * Math.PI * 2 - Math.PI / 2;
      const x = cx + ringR * Math.cos(angle);
      const y = cy + ringR * Math.sin(angle);
      const on = i < filled;
      const areaId = ringFocusAreaIds[i];
      const fillColor = on ? areaColorById[areaId] || areaColorById[String(areaId)] || "#ff4bb1" : "#fffdf8";
      return { x, y, on, fillColor };
    });
  }, [filled, ringFocusAreaIds, areaColorById, cx, cy, ringR]);

  return (
    <div className={legend ? "flex flex-col gap-3 min-[720px]:flex-row min-[720px]:items-center min-[720px]:gap-5" : ""}>
      <div className="relative mx-auto w-full max-w-[300px] shrink-0" style={{ aspectRatio: "1 / 1" }}>
        <svg
          width="100%"
          height="100%"
          viewBox={`0 0 ${size} ${size}`}
          className="goals-ring-hero block"
          aria-hidden
        >
          {dots.map((d, i) => (
            <circle
              key={i}
              cx={d.x}
              cy={d.y}
              r={dotR}
              fill={d.fillColor}
              stroke={d.on ? "rgba(40,35,30,0.12)" : "rgba(40,35,30,0.38)"}
              strokeWidth={d.on ? 0.5 : 1.15}
              className={d.on ? "goals-ring-dot-on" : "goals-ring-dot-off"}
              style={{ transition: d.on ? "fill 0.35s ease" : undefined }}
            />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <p className="font-display text-4xl font-bold leading-none text-[#28231e]">{pct}%</p>
          <p className="mt-1 max-w-[9.5rem] text-xs font-medium leading-snug text-[#28231e]/65">
            {formatLittleGoalsOf365(filled)}
          </p>
        </div>
      </div>

      {legend ? (
        <ul className="min-w-0 flex-1 space-y-1.5">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Focus areas</p>
          {focusAreas.map((area) => {
            const count = focusAreaCounts?.[area.id] ?? focusAreaCounts?.[String(area.id)] ?? 0;
            return (
              <li key={area.id} className="flex items-center justify-between gap-2 text-sm">
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: colorForFocusArea(area) }}
                  />
                  <span className="truncate font-medium">{area.name}</span>
                </span>
                <span className="shrink-0 tabular-nums text-[#28231e]/55">{count}</span>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}