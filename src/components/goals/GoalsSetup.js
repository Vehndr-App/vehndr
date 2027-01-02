"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { confirmGoalsSetup, getGoalsSetupSuggestions } from "../../services/goals";

export default function GoalsSetup({ context, todayPath, title = "Six focus areas" }) {
  const router = useRouter();
  const [focusAreas, setFocusAreas] = useState([]);
  const [littleGoals, setLittleGoals] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    getGoalsSetupSuggestions(context)
      .then((data) => {
        setFocusAreas(data.focus_areas || data.focusAreas || []);
        setLittleGoals(data.little_goals || data.littleGoals || []);
      })
      .catch((err) => {
        const msg = err?.message || "Could not load suggestions.";
        if (/internal server error/i.test(msg)) {
          setError("Suggestions loaded offline. You can edit and save once the server database finishes updating.");
        } else {
          setError(msg);
        }
      });
  }, [context]);

  async function handleConfirm() {
    setBusy(true);
    setError("");
    try {
      await confirmGoalsSetup(context, {
        focus_areas: focusAreas,
        little_goals: littleGoals.slice(0, 6),
      });
      router.replace(todayPath);
    } catch (err) {
      const msg = err?.message || "";
      if (err?.status === 503 || err?.status === 500 || /internal server error/i.test(msg)) {
        setError("The Goals database on the server is still updating. Wait about 10 minutes, refresh, and try confirm again.");
      } else {
        setError(msg || "Setup failed.");
      }
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-[20px] bg-white p-6 shadow-sm">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Setup</p>
        <h1 className="mt-1 font-display text-2xl font-bold">{title}</h1>
        <ul className="mt-4 space-y-2">
          {focusAreas.map((area, idx) => (
            <li key={idx}>
              <input
                value={area.name}
                onChange={(e) => {
                  const next = [...focusAreas];
                  next[idx] = { ...area, name: e.target.value };
                  setFocusAreas(next);
                }}
                className="w-full rounded-xl border border-black/10 px-3 py-2 text-sm"
              />
            </li>
          ))}
        </ul>
      </div>
      <div className="rounded-[20px] bg-white p-6 shadow-sm">
        <h2 className="font-display text-lg font-bold">Today&apos;s six little goals</h2>
        <ul className="mt-3 space-y-2">
          {littleGoals.slice(0, 6).map((titleRow, idx) => (
            <li key={idx}>
              <input
                value={titleRow}
                onChange={(e) => {
                  const next = [...littleGoals];
                  next[idx] = e.target.value;
                  setLittleGoals(next);
                }}
                className="w-full rounded-xl border border-black/10 px-3 py-2 text-sm"
              />
            </li>
          ))}
        </ul>
      </div>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <button
        type="button"
        disabled={busy || focusAreas.length !== 6}
        onClick={handleConfirm}
        className="w-full rounded-full bg-[#ff4bb1] py-3 text-sm font-semibold text-white disabled:opacity-40"
      >
        {busy ? "Saving…" : "Confirm & save"}
      </button>
    </div>
  );
}