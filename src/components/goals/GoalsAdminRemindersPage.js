"use client";

import { useCallback, useEffect, useState } from "react";
import GoalsActionToast from "./GoalsActionToast";
import GoalsConfirmRemoveModal from "./GoalsConfirmRemoveModal";
import {
  completeAdminGoalItem,
  createAdminGoalItem,
  deleteAdminGoalItem,
  formatGoalsDate,
  listAdminGoalItems,
  snoozeAdminGoalItem,
  updateAdminGoalItem,
} from "../../services/goals";

const CATEGORIES = [
  "Insurance",
  "Taxes",
  "Permits",
  "Contracts",
  "Trademark",
  "Compliance",
  "Other",
];

const RECURRENCE = [
  { value: "none", label: "One-time" },
  { value: "monthly", label: "Monthly" },
  { value: "quarterly", label: "Quarterly" },
  { value: "yearly", label: "Yearly" },
];

function recurrenceLabel(value) {
  return RECURRENCE.find((r) => r.value === value)?.label || "One-time";
}

export default function GoalsAdminRemindersPage({ context }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [removeTarget, setRemoveTarget] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [draft, setDraft] = useState({
    title: "",
    category: "Insurance",
    dueDate: "",
    notes: "",
    recurrence: "none",
  });

  if (context !== "admin") {
    return <p className="text-sm text-[#28231e]/70">Admin reminders are only in admin Goals.</p>;
  }

  const load = useCallback(() => {
    setLoading(true);
    listAdminGoalItems(context)
      .then((res) => setItems(res.adminItems || []))
      .catch((err) => setError(err?.message || "Could not load reminders."))
      .finally(() => setLoading(false));
  }, [context]);

  useEffect(() => {
    load();
  }, [load]);

  function applyItemUpdate(updated) {
    if (!updated) return;
    if (updated.status && updated.status !== "active") {
      setItems((prev) => prev.filter((row) => row.id !== updated.id));
      return;
    }
    setItems((prev) => prev.map((row) => (row.id === updated.id ? { ...row, ...updated } : row)));
  }

  async function createItem(e) {
    e.preventDefault();
    if (!draft.title.trim()) return;
    setError("");
    try {
      const res = await createAdminGoalItem(context, {
        title: draft.title.trim(),
        category: draft.category,
        due_date: draft.dueDate || null,
        notes: draft.notes,
        recurrence: draft.recurrence,
      });
      setItems((prev) => [...prev, res.adminItem]);
      setDraft({ title: "", category: "Insurance", dueDate: "", notes: "", recurrence: "none" });
      setToast("Reminder saved.");
    } catch (err) {
      setError(err?.message || "Could not create reminder.");
    }
  }

  async function saveItem(item, patch) {
    setBusyId(item.id);
    try {
      const res = await updateAdminGoalItem(context, item.id, patch);
      applyItemUpdate(res.adminItem);
      setToast("Reminder saved.");
    } catch (err) {
      setError(err?.message || "Could not save.");
    } finally {
      setBusyId(null);
    }
  }

  async function markComplete(item) {
    setBusyId(item.id);
    setError("");
    try {
      const res = await completeAdminGoalItem(context, item.id);
      if (res.removed || res.adminItem?.status !== "active") {
        setItems((prev) => prev.filter((row) => row.id !== item.id));
      } else {
        applyItemUpdate(res.adminItem);
      }
      setToast(res.message || "Reminder completed.");
    } catch (err) {
      setError(err?.message || "Could not complete.");
    } finally {
      setBusyId(null);
    }
  }

  async function snooze(item) {
    setBusyId(item.id);
    setError("");
    try {
      const res = await snoozeAdminGoalItem(context, item.id, { days: 7 });
      applyItemUpdate(res.adminItem);
      setToast(res.message || `Snoozed to ${res.adminItem?.dueDate || "later"}.`);
    } catch (err) {
      setError(err?.message || "Could not snooze.");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmRemove() {
    if (!removeTarget) return;
    setBusyId(removeTarget.id);
    try {
      await deleteAdminGoalItem(context, removeTarget.id);
      setItems((prev) => prev.filter((row) => row.id !== removeTarget.id));
      setRemoveTarget(null);
      setToast("Reminder removed.");
    } catch (err) {
      setError(err?.message || "Could not delete.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4 pb-28">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Admin reminders</p>
        <h1 className="font-display text-2xl font-bold">Business admin dates</h1>
        <p className="mt-1 text-sm text-[#28231e]/65">
          Insurance, taxes, permits, contracts, and similar — admin Goals only.
        </p>
      </div>

      {error ? <p className="text-sm text-red-700">{error}</p> : null}

      <form onSubmit={createItem} className="space-y-3 rounded-[20px] bg-white p-5 shadow-sm">
        <p className="text-sm font-semibold">Add reminder</p>
        <input
          value={draft.title}
          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          placeholder="Title"
          className="w-full rounded-xl border border-black/10 px-3 py-2 text-sm"
        />
        <div className="flex flex-wrap gap-2">
          <select
            value={draft.category}
            onChange={(e) => setDraft({ ...draft, category: e.target.value })}
            className="rounded-xl border border-black/10 px-3 py-2 text-sm"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={draft.dueDate}
            onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })}
            className="rounded-xl border border-black/10 px-3 py-2 text-sm"
          />
          <select
            value={draft.recurrence}
            onChange={(e) => setDraft({ ...draft, recurrence: e.target.value })}
            className="rounded-xl border border-black/10 px-3 py-2 text-sm"
          >
            {RECURRENCE.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
        <textarea
          value={draft.notes}
          onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
          placeholder="Notes (optional)"
          className="w-full rounded-xl border border-black/10 px-3 py-2 text-sm"
          rows={2}
        />
        <button type="submit" className="rounded-full bg-[#ff4bb1] px-5 py-2 text-sm font-semibold text-white">
          Save reminder
        </button>
      </form>

      {loading ? <p className="text-sm text-[#28231e]/60">Loading…</p> : null}
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.id} className="rounded-[20px] bg-white p-4 shadow-sm">
            <input
              value={item.title}
              disabled={busyId === item.id}
              onChange={(e) =>
                setItems((prev) => prev.map((row) => (row.id === item.id ? { ...row, title: e.target.value } : row)))
              }
              onBlur={(e) => {
                if (e.target.value.trim() !== item.title) saveItem(item, { title: e.target.value.trim() });
              }}
              className="w-full text-sm font-semibold outline-none"
            />
            <p className="mt-1 text-xs text-[#28231e]/55">
              {item.category}
              {item.dueDate ? ` · Due ${formatGoalsDate(item.dueDate)}` : " · No due date"}
              {` · ${recurrenceLabel(item.recurrence)}`}
            </p>
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              <select
                value={item.category}
                disabled={busyId === item.id}
                onChange={(e) => saveItem(item, { category: e.target.value })}
                className="rounded-lg border border-black/10 px-2 py-1"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={item.dueDate || ""}
                disabled={busyId === item.id}
                onChange={(e) => saveItem(item, { due_date: e.target.value })}
                className="rounded-lg border border-black/10 px-2 py-1"
              />
              <select
                value={item.recurrence || "none"}
                disabled={busyId === item.id}
                onChange={(e) => saveItem(item, { recurrence: e.target.value })}
                className="rounded-lg border border-black/10 px-2 py-1"
              >
                {RECURRENCE.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="mt-3 flex flex-wrap gap-1">
              <button
                type="button"
                disabled={busyId === item.id}
                onClick={() => markComplete(item)}
                className="rounded-full bg-[#28231e] px-3 py-1 text-[10px] font-semibold text-white"
              >
                Complete
              </button>
              <button
                type="button"
                disabled={busyId === item.id}
                onClick={() => snooze(item)}
                className="rounded-full bg-[#fffdf8] px-3 py-1 text-[10px] font-semibold text-[#28231e]/75"
              >
                Snooze 1 week
              </button>
              <button
                type="button"
                disabled={busyId === item.id}
                onClick={() => setRemoveTarget(item)}
                className="rounded-full bg-[#ffe3f2] px-3 py-1 text-[10px] font-semibold text-[#28231e]"
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>

      <GoalsConfirmRemoveModal
        open={!!removeTarget}
        busy={busyId === removeTarget?.id}
        goalTitle={removeTarget?.title || ""}
        variant="reminder"
        onClose={() => setRemoveTarget(null)}
        onConfirm={confirmRemove}
      />
      <GoalsActionToast message={toast} onDismiss={() => setToast("")} />
    </div>
  );
}