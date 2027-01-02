"use client";

export default function DailyLittleGoalsList({ items, busyId, onToggle }) {
  const done = items.filter((i) => i.status === "completed").length;

  return (
    <div className="rounded-[20px] bg-white p-5 shadow-sm">
      <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Today</p>
      <h2 className="mt-1 font-display text-xl font-bold">Small counts</h2>
      <p className="text-sm text-[#28231e]/70">{done} of {items.length} done</p>

      <ul className="mt-4 space-y-2">
        {items.map((item) => {
          const checked = item.status === "completed";
          const color = item.focusArea?.color || "#ff4bb1";
          return (
            <li key={item.id} className="flex items-center gap-3 rounded-2xl border border-black/5 px-3 py-2.5">
              <button
                type="button"
                disabled={busyId === item.id}
                onClick={() => onToggle(item)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 transition"
                style={{
                  borderColor: color,
                  backgroundColor: checked ? color : "transparent",
                }}
                aria-pressed={checked}
                aria-label={checked ? `Mark ${item.title} not done` : `Mark ${item.title} done`}
              >
                {checked ? <span className="text-sm font-bold text-white">✓</span> : null}
              </button>
              <div className="min-w-0 flex-1">
                <p className={`text-sm font-semibold ${checked ? "text-[#28231e]/50 line-through" : ""}`}>
                  {item.title}
                </p>
                {item.focusArea?.name ? (
                  <span
                    className="mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold"
                    style={{ backgroundColor: `${color}33`, color: "#28231e" }}
                  >
                    {item.focusArea.name}
                  </span>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}