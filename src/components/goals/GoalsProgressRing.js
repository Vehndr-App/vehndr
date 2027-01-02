"use client";

export default function GoalsProgressRing({
  pct = 0,
  size = 72,
  stroke = 7,
  color = "#2aa9ff",
  label,
  progressText,
  unitText,
  /** @deprecated use progressText + unitText */
  sublabel,
}) {
  const clamped = Math.min(100, Math.max(0, Number(pct) || 0));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;
  const numbers = progressText ?? sublabel;
  const unit = unitText;

  return (
    <div className="flex w-[5.5rem] shrink-0 flex-col items-center gap-1.5 text-center sm:w-[6.25rem]">
      <svg width={size} height={size} className="shrink-0 -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(0,0,0,0.06)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
        />
      </svg>
      {label ? (
        <p className="line-clamp-2 w-full text-[11px] font-semibold leading-snug text-[#28231e]">{label}</p>
      ) : null}
      {numbers ? (
        <p className="w-full text-[10px] font-medium leading-tight text-[#28231e]/70">{numbers}</p>
      ) : null}
      {unit ? (
        <p className="w-full truncate text-[9px] leading-tight text-[#28231e]/50">{unit}</p>
      ) : null}
    </div>
  );
}