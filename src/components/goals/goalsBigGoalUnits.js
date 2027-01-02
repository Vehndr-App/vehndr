export const PRESET_UNIT_KEYS = ["USD", "events", "bookings", "vendors", "contacts", "releases", "%"];

/** Select value when user picks “Custom unit…” */
export const UNIT_SELECT_CUSTOM = "custom";

const PLACEHOLDER_KEYS = new Set(["other", "custom"]);

export function isPresetMetricKey(key) {
  if (!key) return true;
  if (PLACEHOLDER_KEYS.has(String(key).toLowerCase())) return false;
  return PRESET_UNIT_KEYS.includes(key);
}

export function metricKeyToFormState(metricKey) {
  if (!metricKey || PLACEHOLDER_KEYS.has(String(metricKey).toLowerCase())) {
    return { metricKey: UNIT_SELECT_CUSTOM, customUnitLabel: "" };
  }
  if (PRESET_UNIT_KEYS.includes(metricKey)) {
    return { metricKey, customUnitLabel: "" };
  }
  return { metricKey: UNIT_SELECT_CUSTOM, customUnitLabel: String(metricKey) };
}

export function resolveMetricKeyForSave(metricKey, customUnitLabel) {
  if (metricKey === UNIT_SELECT_CUSTOM || metricKey === "other") {
    const label = (customUnitLabel || "").trim();
    return label || null;
  }
  return metricKey;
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

/** Display numbers without trailing .00 unless the value has meaningful decimals. */
export function formatGoalNumber(value) {
  if (value == null || value === "") return "—";
  const n = Number(value);
  if (Number.isNaN(n)) return String(value);
  const raw = String(value).trim();
  if (!raw.includes(".")) return String(Math.round(n));
  if (Math.abs(n - Math.round(n)) < 1e-9) return String(Math.round(n));
  return raw.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
}

export function formatProgressPair(current, target, metricKey) {
  const unit = formatUnitLabel(metricKey);
  const c = formatGoalNumber(current);
  const t = target == null || target === "" ? "—" : formatGoalNumber(target);
  return unit ? `${c} / ${t} ${unit}` : `${c} / ${t}`;
}