"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { normalizeGoalsColor } from "./goalsPalette";
import {
  confirmGoalsSetup,
  getGoalsSetupState,
  getGoalsSetupSuggestions,
} from "../../services/goals";

function normalizeAreas(areas) {
  return (areas || []).map((area) => ({
    ...area,
    color: normalizeGoalsColor(area.color, area.name),
  }));
}

export default function GoalsSetup({ context, todayPath, title = "Six focus areas" }) {
  const router = useRouter();
  const [focusAreas, setFocusAreas] = useState([]);
  const [littleGoals, setLittleGoals] = useState([]);
  const [littleMeta, setLittleMeta] = useState([]);
  const [fromSaved, setFromSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    setLoading(true);
    Promise.all([getGoalsSetupState(context), getGoalsSetupSuggestions(context)])
      .then(([state, suggestions]) => {
        if (state?.saved && (state.focusAreas || []).length === 6) {
          setFocusAreas(normalizeAreas(state.focusAreas));
          const rows = [...(state.littleGoals || [])];
          while (rows.length < 6) rows.push({ title: "" });
          setLittleGoals(rows.map((r) => r.title));
          setLittleMeta(rows);
          setFromSaved(true);
          setNotice(state.disclaimer || "Showing your saved setup.");
        } else {
          setFocusAreas(
            normalizeAreas(suggestions.focus_areas || suggestions.focusAreas || [])
          );
          setLittleGoals(suggestions.little_goals || suggestions.littleGoals || []);
          setLittleMeta([]);
          setFromSaved(false);
          setNotice(suggestions.disclaimer || "Suggestions only — nothing saves until you confirm.");
        }
      })
      .catch((err) => {
        const msg = err?.message || "Could not load setup.";
        if (/internal server error/i.test(msg)) {
          setError("Suggestions loaded offline. You can edit and save once the server database finishes updating.");
        } else {
          setError(msg);
        }
      })
      .finally(() => setLoading(false));
  }, [context]);

  async function handleConfirm() {
    setBusy(true);
    setError("");
    try {
      const littlePayload = littleGoals.slice(0, 6).map((title, idx) => {
        const meta = littleMeta[idx];
        if (meta?.id) return { id: meta.id, title };
        return title;
      });

      await confirmGoalsSetup(context, {
        focus_areas: focusAreas,
        little_goals: littlePayload,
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
      {loading ? <p className="text-sm text-[#28231e]/60">Loading setup…</p> : null}
      {notice && !loading ? (
        <p className="text-sm text-[#28231e]/70">{notice}</p>
      ) : null}
      <div className="rounded-[20px] bg-white p-6 shadow-sm">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Setup</p>
        <h1 className="mt-1 font-display text-2xl font-bold">{title}</h1>
        <ul className="mt-4 space-y-2">
          {focusAreas.map((area, idx) => (
            <li key={area.id || idx}>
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
        {fromSaved ? (
          <p className="mt-1 text-xs text-[#28231e]/60">These are your saved goals for today, not fresh suggestions.</p>
        ) : null}
        <ul className="mt-3 space-y-2">
          {littleGoals.slice(0, 6).map((titleRow, idx) => (
            <li key={littleMeta[idx]?.id || idx}>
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
        disabled={busy || loading || focusAreas.length !== 6}
        onClick={handleConfirm}
        className="w-full rounded-full bg-[#ff4bb1] py-3 text-sm font-semibold text-white disabled:opacity-40"
      >
        {busy ? "Saving…" : fromSaved ? "Save changes" : "Confirm & save"}
      </button>
    </div>
  );
}