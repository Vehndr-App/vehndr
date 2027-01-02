import { api } from "./api";
import { goalsSetupFallback } from "./goalsSetupFallback";

export const GOALS_DASHBOARD_CONTEXTS = {
  vendor: "vendor",
  coordinator: "coordinator",
  admin: "admin",
};

export const DAILY_GOALS_MAX = 6;

function goalsBase(context) {
  return `/api/goals/${context}`;
}

export async function getGoalsWorkspace(context) {
  return api(`${goalsBase(context)}/workspace`, { cache: "no-store" });
}

export async function getGoalsYearInsights(context) {
  return api(`${goalsBase(context)}/year_insights`, { cache: "no-store" });
}

export async function listGoals(context, { featured } = {}) {
  const q = featured ? "?featured=1" : "";
  return api(`${goalsBase(context)}/goals${q}`);
}

export async function getBigGoalTemplates(context) {
  return api(`${goalsBase(context)}/goals/templates`);
}

export async function createBigGoal(context, body) {
  return api(`${goalsBase(context)}/goals`, { method: "POST", body });
}

export async function updateBigGoal(context, id, body) {
  return api(`${goalsBase(context)}/goals/${id}`, { method: "PATCH", body });
}

export async function deleteBigGoal(context, id) {
  return api(`${goalsBase(context)}/goals/${id}`, { method: "DELETE" });
}

export async function getFeaturedRings(context) {
  return api(`${goalsBase(context)}/featured_rings`, { cache: "no-store" });
}

export async function saveFeaturedRings(context, slots) {
  return api(`${goalsBase(context)}/featured_rings`, { method: "PUT", body: { slots } });
}

export async function listVisionBoardTiles(context) {
  return api(`${goalsBase(context)}/vision_board_tiles`, { cache: "no-store" });
}

export async function createVisionBoardTile(context, body) {
  return api(`${goalsBase(context)}/vision_board_tiles`, {
    method: "POST",
    body: { tile_type: "text", ...body },
  });
}

export async function updateVisionBoardTile(context, id, body) {
  return api(`${goalsBase(context)}/vision_board_tiles/${id}`, { method: "PATCH", body });
}

export async function deleteVisionBoardTile(context, id) {
  return api(`${goalsBase(context)}/vision_board_tiles/${id}`, { method: "DELETE" });
}

export async function reorderVisionBoardTiles(context, ids) {
  return api(`${goalsBase(context)}/vision_board_tiles/reorder`, { method: "POST", body: { ids } });
}

export async function createVisionPhotoTile(context, { file, caption, imageAltText, sortOrder }) {
  const fd = new FormData();
  fd.append("image", file);
  fd.append("tile_type", "photo");
  if (caption) fd.append("caption", caption);
  if (imageAltText) fd.append("image_alt_text", imageAltText);
  if (sortOrder != null) fd.append("sort_order", String(sortOrder));
  return api(`${goalsBase(context)}/vision_board_tiles`, { method: "POST", body: fd });
}

export async function updateVisionPhotoTile(context, id, { file, caption, imageAltText, removeImage }) {
  const fd = new FormData();
  if (file) fd.append("image", file);
  if (caption != null) fd.append("caption", caption);
  if (imageAltText != null) fd.append("image_alt_text", imageAltText);
  if (removeImage) fd.append("remove_image", "true");
  return api(`${goalsBase(context)}/vision_board_tiles/${id}`, { method: "PATCH", body: fd });
}

export async function listHabits(context) {
  return api(`${goalsBase(context)}/habits`, { cache: "no-store" });
}

export async function createHabit(context, body) {
  return api(`${goalsBase(context)}/habits`, { method: "POST", body });
}

export async function updateHabit(context, id, body) {
  return api(`${goalsBase(context)}/habits/${id}`, { method: "PATCH", body });
}

export async function deleteHabit(context, id) {
  return api(`${goalsBase(context)}/habits/${id}`, { method: "DELETE" });
}

export async function toggleHabitCheckIn(context, id) {
  return api(`${goalsBase(context)}/habits/${id}/check_in`, { method: "POST" });
}

export async function getGoalsBalance(context) {
  return api(`${goalsBase(context)}/balance`, { cache: "no-store" });
}

export async function saveGoalsBalanceCheckIns(context, checkIns) {
  return api(`${goalsBase(context)}/balance`, { method: "PUT", body: { check_ins: checkIns } });
}

export async function listAdminGoalItems(context) {
  return api(`${goalsBase(context)}/admin_items`);
}

export async function createAdminGoalItem(context, body) {
  return api(`${goalsBase(context)}/admin_items`, { method: "POST", body });
}

export async function completeAdminGoalItem(context, id) {
  return api(`${goalsBase(context)}/admin_items/${id}/complete`, { method: "POST" });
}

export async function updateAdminGoalItem(context, id, body) {
  return api(`${goalsBase(context)}/admin_items/${id}`, { method: "PATCH", body });
}

export async function deleteAdminGoalItem(context, id) {
  return api(`${goalsBase(context)}/admin_items/${id}`, { method: "DELETE" });
}

export async function snoozeAdminGoalItem(context, id, { days = 7 } = {}) {
  return api(`${goalsBase(context)}/admin_items/${id}/snooze`, { method: "POST", body: { days } });
}

export async function getGoalsSetupState(context) {
  return api(`${goalsBase(context)}/setup/state`);
}

export async function getGoalsSetupSuggestions(context) {
  try {
    return await api(`${goalsBase(context)}/setup/suggestions`);
  } catch (err) {
    const msg = err?.message || "";
    if (err?.status === 500 || msg.includes("500") || msg.toLowerCase().includes("internal server")) {
      return goalsSetupFallback(context);
    }
    throw err;
  }
}

export async function confirmGoalsSetup(context, body) {
  return api(`${goalsBase(context)}/setup/confirm`, { method: "POST", body });
}

export async function listFocusAreas(context) {
  return api(`${goalsBase(context)}/focus_areas`);
}

export async function listDailyLittleGoals(context, { plannedDate } = {}) {
  const q = plannedDate ? `?planned_date=${plannedDate}` : "";
  return api(`${goalsBase(context)}/daily_little_goals${q}`);
}

export async function createDailyLittleGoal(context, body) {
  return api(`${goalsBase(context)}/daily_little_goals`, { method: "POST", body });
}

export async function updateDailyLittleGoal(context, id, body) {
  return api(`${goalsBase(context)}/daily_little_goals/${id}`, { method: "PATCH", body });
}

export async function deleteDailyLittleGoal(context, id) {
  return api(`${goalsBase(context)}/daily_little_goals/${id}`, { method: "DELETE" });
}

export async function reorderDailyLittleGoals(context, { ids, plannedDate }) {
  return api(`${goalsBase(context)}/daily_little_goals/reorder`, {
    method: "POST",
    body: { ids, planned_date: plannedDate },
  });
}

export async function snoozeDailyLittleGoal(context, id) {
  return api(`${goalsBase(context)}/daily_little_goals/${id}/snooze`, { method: "POST" });
}

export async function completeDailyLittleGoal(context, id) {
  return api(`${goalsBase(context)}/daily_little_goals/${id}/complete`, { method: "POST" });
}

export async function undoDailyLittleGoal(context, id) {
  return api(`${goalsBase(context)}/daily_little_goals/${id}/undo_complete`, { method: "POST" });
}

export function addDaysIso(isoDate, days) {
  if (!isoDate) return "";
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function formatGoalsWeekRange(weekStart, weekEnd, timeZone) {
  if (!weekStart || !weekEnd) return "";
  try {
    const parse = (iso) => {
      const [y, m, d] = iso.split("-").map(Number);
      return new Date(y, m - 1, d);
    };
    const start = parse(weekStart);
    const end = parse(weekEnd);
    const opts = { month: "short", day: "numeric" };
    const startStr = start.toLocaleDateString(undefined, { ...opts, weekday: "short" });
    const endStr = end.toLocaleDateString(undefined, { ...opts, weekday: "short" });
    const tz = timeZone ? ` · ${timeZone}` : "";
    return `${startStr}–${endStr}${tz}`;
  } catch {
    return `${weekStart}–${weekEnd}`;
  }
}

export function formatGoalsDate(isoDate, timeZone) {
  if (!isoDate) return "";
  try {
    const [y, m, d] = isoDate.split("-").map(Number);
    const local = new Date(y, m - 1, d);
    return local.toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      timeZone: timeZone || undefined,
    });
  } catch {
    return isoDate;
  }
}