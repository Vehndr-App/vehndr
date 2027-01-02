"use client";

import { PRESET_UNIT_KEYS, UNIT_SELECT_CUSTOM, usesCustomUnit } from "./goalsBigGoalUnits";

export default function GoalsBigGoalUnitFields({ idPrefix = "big-goal-unit", unitMode, customUnitLabel, onChange }) {
  const showCustom = usesCustomUnit(unitMode);

  return (
    <div className="space-y-2">
      <label className="block text-xs font-semibold text-[#28231e]/70" htmlFor={`${idPrefix}-preset`}>
        Unit
      </label>
      <select
        id={`${idPrefix}-preset`}
        value={usesCustomUnit(unitMode) ? UNIT_SELECT_CUSTOM : unitMode || "USD"}
        onChange={(e) => {
          const next = e.target.value;
          onChange({
            unitMode: next,
            customUnitLabel: next === UNIT_SELECT_CUSTOM ? customUnitLabel : "",
          });
        }}
        className="w-full rounded-xl border border-black/10 px-3 py-2 text-sm"
      >
        {PRESET_UNIT_KEYS.map((u) => (
          <option key={u} value={u}>
            {u}
          </option>
        ))}
        <option value={UNIT_SELECT_CUSTOM}>Custom unit…</option>
      </select>
      {showCustom ? (
        <div className="rounded-xl border border-[#2aa9ff]/35 bg-[#2aa9ff]/[0.07] p-3">
          <label className="block text-xs font-semibold text-[#28231e]" htmlFor={`${idPrefix}-custom`}>
            Custom unit label
          </label>
          <p className="mt-0.5 text-[11px] text-[#28231e]/55">Required when using a custom unit.</p>
          <input
            id={`${idPrefix}-custom`}
            value={customUnitLabel}
            onChange={(e) => onChange({ unitMode: UNIT_SELECT_CUSTOM, customUnitLabel: e.target.value })}
            placeholder="e.g. Pods, Tables, Hours"
            className="mt-2 w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-sm"
            required
            autoComplete="off"
          />
        </div>
      ) : null}
    </div>
  );
}