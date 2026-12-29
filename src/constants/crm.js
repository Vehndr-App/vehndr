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
  { id: "no_response", label: "No response" },
  { id: "not_interested", label: "Not interested" },
  { id: "bad_timing", label: "Bad timing" },
  { id: "already_on_competitor", label: "Already on a competitor" },
  { id: "not_a_fit", label: "Not a fit" },
  { id: "unreachable", label: "Unreachable" },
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

export function tomorrowDateInput() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

function startOfDay(d) {
  const x = new Date(d);
  x.setHours(12, 0, 0, 0);
  return x;
}

export function followUpDaysOverdue(nextFollowUpAt) {
  if (!nextFollowUpAt) return 0;
  const due = startOfDay(new Date(`${nextFollowUpAt}T12:00:00`));
  const today = startOfDay(new Date());
  return Math.floor((today - due) / 86400000);
}

/** @returns {{ kind: 'warning'|'overdue'|'today', text: string } | null} */
export function crmFollowUpBadge(contact) {
  if (!contact || CRM_TERMINAL_STAGES.has(contact.stage)) return null;
  const next = contact.nextFollowUpAt;
  const needs = contact.needsFollowUp ?? !next;

  if (needs) {
    return { kind: "warning", text: "No follow-up set" };
  }
  const overdueDays = followUpDaysOverdue(next);
  if (overdueDays > 0) {
    return {
      kind: "overdue",
      text: `Overdue by ${overdueDays} day${overdueDays === 1 ? "" : "s"}`,
    };
  }
  if (overdueDays === 0) {
    return { kind: "today", text: "Due today" };
  }
  return null;
}

export function crmLostReasonLabel(id) {
  return CRM_LOST_REASONS.find((r) => r.id === id)?.label || id;
}

export function crmPipelineLabel(id) {
  return CRM_PIPELINES.find((p) => p.id === id)?.label || id;
}

/** Sort rank for list default: overdue → due today → no date → future → Live/Lost */
export function compareCrmFollowUpPriority(a, b) {
  const rank = (contact) => {
    if (CRM_TERMINAL_STAGES.has(contact.stage)) return { tier: 5, ts: 0 };
    const next = contact.nextFollowUpAt;
    if (contact.followUpOverdue && next) {
      return { tier: 0, ts: new Date(`${next}T12:00:00`).getTime() };
    }
    if (contact.followUpDueToday) return { tier: 1, ts: 0 };
    if (!next || contact.needsFollowUp) return { tier: 2, ts: 0 };
    return { tier: 3, ts: new Date(`${next}T12:00:00`).getTime() };
  };
  const ra = rank(a);
  const rb = rank(b);
  if (ra.tier !== rb.tier) return ra.tier - rb.tier;
  if (ra.ts !== rb.ts) return ra.ts - rb.ts;
  return (a.businessName || "").localeCompare(b.businessName || "");
}