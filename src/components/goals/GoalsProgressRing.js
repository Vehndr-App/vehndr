"use client";

export default function GoalsProgressRing({
  pct = 0,
  size = 72,
  stroke = 7,
  color = "#2aa9ff",
  label,
  sublabel,
}) {
  const clamped = Math.min(100, Math.max(0, Number(pct) || 0));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <div className="flex flex-col items-center gap-1 text-center" style={{ minWidth: size }}>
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
        <p className="max-w-[5.5rem] text-[11px] font-semibold leading-tight text-[#28231e]">{label}</p>
      ) : null}
      {sublabel ? <p className="text-[10px] text-[#28231e]/55">{sublabel}</p> : null}
    </div>
  );
}