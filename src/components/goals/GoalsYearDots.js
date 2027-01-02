"use client";

const TOTAL = 365;

export default function GoalsYearDots({ completedCount = 0, ringPercentage = 0 }) {
  const filled = Math.min(TOTAL, Math.max(0, completedCount ?? 0));
  const pct = ringPercentage ?? Math.round((filled / TOTAL) * 100);

  return (
    <div>
      <p className="text-sm text-[#28231e]/70">{pct}% of your year — {filled} of {TOTAL} dots</p>
      <div
        className="mt-3 grid gap-[3px]"
        style={{ gridTemplateColumns: "repeat(15, minmax(0, 1fr))" }}
        aria-hidden
      >
        {Array.from({ length: TOTAL }, (_, i) => (
          <span
            key={i}
            className="aspect-square rounded-[2px]"
            style={{ backgroundColor: i < filled ? "#ff4bb1" : "rgba(40,35,30,0.08)" }}
          />
        ))}
      </div>
    </div>
  );
}