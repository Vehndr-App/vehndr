import { api } from "./api";
import { goalsSetupFallback } from "./goalsSetupFallback";

export const GOALS_DASHBOARD_CONTEXTS = {
  vendor: "vendor",
  coordinator: "coordinator",
  admin: "admin",
};

function goalsBase(context) {
  return `/api/goals/${context}`;
}

export async function getGoalsWorkspace(context) {
  return api(`${goalsBase(context)}/workspace`);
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

export async function completeDailyLittleGoal(context, id) {
  return api(`${goalsBase(context)}/daily_little_goals/${id}/complete`, { method: "POST" });
}

export async function undoDailyLittleGoal(context, id) {
  return api(`${goalsBase(context)}/daily_little_goals/${id}/undo_complete`, { method: "POST" });
}