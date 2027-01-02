"use client";

import { useMemo } from "react";
import { colorForFocusArea } from "./goalsPalette";

const TOTAL = 365;

function buildFillColors(filled, focusAreas, focusAreaCounts) {
  if (filled <= 0) return [];
  const segments = [];
  focusAreas.forEach((area) => {
    const c = focusAreaCounts?.[area.id] ?? focusAreaCounts?.[String(area.id)] ?? 0;
    if (c > 0) segments.push({ count: c, color: colorForFocusArea(area) });
  });
  const segTotal = segments.reduce((s, x) => s + x.count, 0) || filled;
  const colors = [];
  let i = 0;
  segments.forEach((seg) => {
    const n = Math.round((seg.count / segTotal) * filled);
    for (let k = 0; k < n && colors.length < filled; k += 1) colors.push(seg.color);
    i += n;
  });
  while (colors.length < filled) colors.push("#ff4bb1");
  return colors.slice(0, filled);
}

export default function GoalsYearRingHero({
  completedCount = 0,
  ringPercentage = 0,
  focusAreas = [],
  focusAreaCounts = {},
}) {
  const filled = Math.min(TOTAL, Math.max(0, completedCount ?? 0));
  const pct = ringPercentage ?? Math.min(100, Math.round((filled / TOTAL) * 100));
  const fillColors = useMemo(
    () => buildFillColors(filled, focusAreas, focusAreaCounts),
    [filled, focusAreas, focusAreaCounts]
  );

  const size = 300;
  const cx = size / 2;
  const cy = size / 2;
  const ringR = size * 0.42;
  const dotR = 3.2;

  const dots = useMemo(() => {
    return Array.from({ length: TOTAL }, (_, i) => {
      const angle = (i / TOTAL) * Math.PI * 2 - Math.PI / 2;
      const x = cx + ringR * Math.cos(angle);
      const y = cy + ringR * Math.sin(angle);
      const on = i < filled;
      return {
        x,
        y,
        fill: on ? fillColors[i] || "#ff4bb1" : "rgba(40,35,30,0.09)",
        on,
      };
    });
  }, [filled, fillColors, cx, cy, ringR]);

  return (
    <div className="flex flex-col items-center gap-4 lg:flex-row lg:items-start lg:gap-8">
      <div className="relative mx-auto shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="goals-ring-hero" aria-hidden>
          {dots.map((d, i) => (
            <circle
              key={i}
              cx={d.x}
              cy={d.y}
              r={dotR}
              fill={d.fill}
              className={d.on ? "goals-ring-dot-on" : ""}
              style={{ transition: "fill 0.35s ease" }}
            />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <p className="font-display text-4xl font-bold leading-none text-[#28231e]">{pct}%</p>
          <p className="mt-1 max-w-[8rem] text-xs font-medium leading-snug text-[#28231e]/65">
            {filled} of {TOTAL} little goals
          </p>
        </div>
      </div>

      <ul className="w-full max-w-sm space-y-2 lg:pt-6">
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
    </div>
  );
}