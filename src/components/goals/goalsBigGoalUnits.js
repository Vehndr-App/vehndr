export const PRESET_UNIT_KEYS = ["USD", "events", "bookings", "vendors", "contacts", "releases", "%"];

export const UNIT_SELECT_CUSTOM = "custom";

const PLACEHOLDER_KEYS = new Set(["other", "custom"]);

export function usesCustomUnit(unitMode) {
  return unitMode === UNIT_SELECT_CUSTOM || unitMode === "other";
}

export function isPresetMetricKey(key) {
  if (!key) return true;
  if (PLACEHOLDER_KEYS.has(String(key).toLowerCase())) return false;
  return PRESET_UNIT_KEYS.includes(key);
}

/** Map stored metric_key → form fields */
export function metricKeyToFormState(metricKey) {
  if (!metricKey || PLACEHOLDER_KEYS.has(String(metricKey).toLowerCase())) {
    return { unitMode: UNIT_SELECT_CUSTOM, customUnitLabel: "" };
  }
  if (PRESET_UNIT_KEYS.includes(metricKey)) {
    return { unitMode: metricKey, customUnitLabel: "" };
  }
  return { unitMode: UNIT_SELECT_CUSTOM, customUnitLabel: String(metricKey) };
}

export function resolveMetricKeyForSave(unitMode, customUnitLabel) {
  if (usesCustomUnit(unitMode)) {
    const label = (customUnitLabel || "").trim();
    return label || null;
  }
  return unitMode || "USD";
}

export function formatUnitLabel(metricKey) {
  if (!metricKey || PLACEHOLDER_KEYS.has(String(metricKey).toLowerCase())) return "";
  if (metricKey === "USD") return "USD";
  if (metricKey === "%") return "%";
  if (isPresetMetricKey(metricKey)) return metricKey;
  const label = String(metricKey).trim();
  if (!label) return "";
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function formatGoalNumber(value) {
  if (value == null || value === "") return "—";
  const n = Number(value);
  if (Number.isNaN(n)) return String(value);
  const raw = String(value).trim();
  if (!raw.includes(".")) return String(Math.round(n));
  if (Math.abs(n - Math.round(n)) < 1e-9) return String(Math.round(n));
  return raw.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
}

export function splitProgressDisplay(current, target, metricKey) {
  const t = target == null || target === "" ? "—" : formatGoalNumber(target);
  return {
    numbers: `${formatGoalNumber(current ?? 0)} / ${t}`,
    unit: formatUnitLabel(metricKey),
  };
}

export function formatProgressPair(current, target, metricKey) {
  const { numbers, unit } = splitProgressDisplay(current, target, metricKey);
  return unit ? `${numbers} ${unit}` : numbers;
}