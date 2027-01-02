/** Flat VEHNDR goals colors — no lavender/purple decorative tones. */
const LEGACY_PURPLE = new Set(["#cdb4db", "#b4a0c7", "#d8bfd8", "#e6e6fa"]);

export const GOALS_OPERATIONS_CLAY = "#d6ccc2";

export function normalizeGoalsColor(hex, areaName) {
  const raw = (hex || "").trim().toLowerCase();
  if (areaName && areaName.toLowerCase() === "operations") {
    return GOALS_OPERATIONS_CLAY;
  }
  if (!raw) return "#ff4bb1";
  if (LEGACY_PURPLE.has(raw) || raw.includes("b4a") || raw.includes("cdb4")) {
    return GOALS_OPERATIONS_CLAY;
  }
  return hex;
}

export function colorForFocusArea(area) {
  if (!area) return "#ff4bb1";
  return normalizeGoalsColor(area.color, area.name);
}