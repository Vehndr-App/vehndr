"use client";

export default function GoalsManualFeaturedRings({ rings = [] }) {
  if (rings.length === 0) return null;

  return (
    <div className="mt-4 space-y-2">
      <p className="text-[10px] font-semibold uppercase tracking-widest text-[#28231e]/50">Featured goals</p>
      <ul className="space-y-2">
        {rings.map((ring) => {
          const goal = ring.goal;
          if (!goal) return null;
          const target = Number(goal.targetValue) || 0;
          const current = Number(goal.currentValue) || 0;
          const pct = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;
          return (
            <li key={ring.position}>
              <div className="flex justify-between text-sm">
                <span className="font-semibold">{goal.title}</span>
                <span className="text-[#28231e]/60">
                  {target > 0 ? `${current} / ${target}` : "Manual"}
                </span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-black/5">
                <div className="h-full rounded-full bg-[#2aa9ff]" style={{ width: `${pct}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}