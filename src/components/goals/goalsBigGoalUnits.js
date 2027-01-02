export const PRESET_UNIT_KEYS = ["USD", "events", "bookings", "vendors", "contacts", "releases", "%", "other"];

export function isPresetMetricKey(key) {
  if (!key) return true;
  return PRESET_UNIT_KEYS.includes(key) && key !== "other";
}

export function metricKeyToFormState(metricKey) {
  if (!metricKey || PRESET_UNIT_KEYS.includes(metricKey)) {
    return { metricKey: metricKey || "USD", customUnitLabel: "" };
  }
  return { metricKey: "other", customUnitLabel: metricKey };
}

export function resolveMetricKeyForSave(metricKey, customUnitLabel) {
  if (metricKey === "other") {
    const label = (customUnitLabel || "").trim();
    return label || "other";
  }
  return metricKey;
}

export function formatUnitLabel(metricKey) {
  if (!metricKey || metricKey === "other") return "";
  if (metricKey === "USD") return "USD";
  if (metricKey === "%") return "%";
  if (isPresetMetricKey(metricKey)) return metricKey;
  const label = String(metricKey).trim();
  if (!label) return "";
  return label.charAt(0).toUpperCase() + label.slice(1);
}