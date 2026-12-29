import { VENDOR_CATEGORY_TREE } from "./categories";

export const CRM_COORDINATOR_CATEGORY = "Event planning / coordinator";

export const CRM_PIPELINES = [
  { id: "vendor", label: "Vendors" },
  { id: "event_coordinator", label: "Event Coordinators" },
];

export const CRM_STAGES = [
  { id: "lead", label: "Lead" },
  { id: "contacted", label: "Contacted" },
  { id: "replied", label: "Replied" },
  { id: "call_demo", label: "Call / Demo" },
  { id: "setting_up", label: "Setting Up" },
  { id: "live", label: "Live" },
  { id: "lost", label: "Lost" },
];

export const CRM_TERMINAL_STAGES = new Set(["live", "lost"]);

export const CRM_SOURCES = [
  { id: "instagram_outreach", label: "Instagram outreach" },
  { id: "referral", label: "Referral" },
  { id: "event", label: "Event" },
  { id: "inbound_signup", label: "Inbound signup" },
  { id: "website", label: "Website" },
  { id: "other", label: "Other" },
];

export const CRM_PRIORITIES = [
  { id: "low", label: "Low" },
  { id: "normal", label: "Normal" },
  { id: "high", label: "High" },
];

export const CRM_LOST_REASONS = [
  { id: "not_interested", label: "Not interested" },
  { id: "no_response", label: "No response" },
  { id: "bad_timing", label: "Bad timing" },
  { id: "already_on_competitor", label: "On a competitor" },
  { id: "not_a_fit", label: "Not a fit" },
  { id: "other", label: "Other" },
];

export const CRM_MARKET_PRESETS = [
  "Austin",
  "Dallas",
  "Houston",
  "San Antonio",
  "Phoenix",
  "Other",
];

export const CRM_VENDOR_CATEGORIES = VENDOR_CATEGORY_TREE.filter((c) => !c.parent).map((c) => c.label);

export const CRM_ACTIVITY_TYPES = [
  { id: "note", label: "Note" },
  { id: "call", label: "Call" },
  { id: "email", label: "Email" },
  { id: "dm", label: "DM" },
  { id: "meeting", label: "Meeting" },
];

export function crmSourceLabel(id) {
  return CRM_SOURCES.find((s) => s.id === id)?.label || id;
}

export function crmStageLabel(id) {
  return CRM_STAGES.find((s) => s.id === id)?.label || id;
}

export function formatCrmDate(value) {
  if (!value) return "";
  const d = new Date(`${value}T12:00:00`);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function parseLocalDateInput(value) {
  if (!value) return null;
  return value;
}