"use client";

const TOTAL = 365;

export default function GoalsYearDots({ completedCount = 0, ringPercentage = 0 }) {
  const filled = Math.min(TOTAL, Math.max(0, completedCount ?? 0));
  const pct = ringPercentage ?? Math.round((filled / TOTAL) * 100);

  return (
    <div>
      <p className="text-sm text-[#28231e]/70">{pct}% of your year — {filled} of {TOTAL} dots</p>
      <div
        className="mt-3 grid w-full max-w-[18rem] gap-[2px] grid-cols-[repeat(26,minmax(0,1fr))] sm:max-w-[21rem] sm:grid-cols-[repeat(53,minmax(0,1fr))]"
        aria-hidden
      >
        {Array.from({ length: TOTAL }, (_, i) => (
          <span
            key={i}
            className="aspect-square max-h-[5px] max-w-[5px] justify-self-center rounded-[1px] sm:max-h-[4px] sm:max-w-[4px]"
            style={{ backgroundColor: i < filled ? "#ff4bb1" : "rgba(40,35,30,0.1)" }}
          />
        ))}
      </div>
    </div>
  );
}