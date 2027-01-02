"use client";

import Link from "next/link";
import { completeAdminGoalItem } from "../../services/goals";

export default function GoalsAdminReminders({ context, items, onChange, basePath }) {
  if (context !== "admin") return null;

  async function markDone(id) {
    await completeAdminGoalItem(context, id);
    onChange?.();
  }

  return (
    <div className="rounded-[20px] bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Admin reminders</p>
        <Link href={`${basePath}/reminders`} className="text-xs font-semibold text-[#ff4bb1] underline">
          Manage
        </Link>
      </div>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-[#28231e]/60">Add insurance, taxes, permits, and other admin dates.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {items.slice(0, 5).map((item) => (
            <li key={item.id} className="flex items-start justify-between gap-2 rounded-xl border border-black/5 px-3 py-2">
              <div>
                <p className="text-sm font-semibold">{item.title}</p>
                <p className="text-xs text-[#28231e]/55">
                  {item.category}
                  {item.dueDate ? ` · due ${item.dueDate}` : ""}
                </p>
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
      )}
    </div>
  );
}