const AREA_COLORS = ["#ff4bb1", "#2aa9ff", "#ffc24b", "#ffe3f2", "#94d2bd", "#cdb4db"];

const DEFAULT_AREAS = {
  vendor: ["Bookings", "Money", "Marketing", "Craft / Services", "Relationships", "Operations"],
  coordinator: ["Vendors", "Budget", "Guests", "Design", "Logistics", "Admin"],
  admin: ["Vendors", "Coordinators", "Revenue", "Product", "Marketing", "Operations"],
};

const LITTLE_GOALS = {
  vendor: [
    "Reply to one inquiry",
    "Post one behind-the-scenes story",
    "Review tomorrow's schedule",
    "Tidy one operations task",
    "Reach out to one past client",
    "Save a little toward a goal",
  ],
  coordinator: [
    "Message one vendor",
    "Update budget notes",
    "Confirm one event detail",
    "Save one design inspo",
    "Check one contract status",
    "Plan one logistics step",
  ],
  admin: [
    "Recruit one vendor lead",
    "Review support inbox",
    "Post one piece of content",
    "Check funnel numbers",
    "Ship one small improvement",
    "Log one CRM touch",
  ],
};

export function goalsSetupFallback(context) {
  const key = DEFAULT_AREAS[context] ? context : "vendor";
  const names = DEFAULT_AREAS[key];
  return {
    focus_areas: names.map((name, idx) => ({
      name,
      color: AREA_COLORS[idx % AREA_COLORS.length],
      sort_order: idx,
      desired_outcome: "",
    })),
    little_goals: LITTLE_GOALS[key],
    big_goals: [],
    disclaimer: "Suggestions only — nothing is saved until you confirm.",
  };
}