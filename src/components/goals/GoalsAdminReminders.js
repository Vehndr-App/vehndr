"use client";

import { completeAdminGoalItem } from "../../services/goals";

export default function GoalsAdminReminders({ context, items, onChange }) {
  if (context !== "admin" || items.length === 0) return null;

  async function markDone(id) {
    await completeAdminGoalItem(context, id);
    onChange?.();
  }

  return (
    <div className="rounded-[20px] bg-white p-5 shadow-sm">
      <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Admin reminders</p>
      <ul className="mt-3 space-y-2">
        {items.slice(0, 5).map((item) => (
          <li key={item.id} className="flex items-start justify-between gap-2 rounded-xl border border-black/5 px-3 py-2">
            <div>
              <p className="text-sm font-semibold">{item.title}</p>
              <p className="text-xs text-[#28231e]/55">{item.category}</p>
            </div>
            <button
              type="button"
              onClick={() => markDone(item.id)}
              className="shrink-0 rounded-full bg-[#28231e] px-3 py-1 text-[10px] font-semibold text-white"
            >
              Done
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}