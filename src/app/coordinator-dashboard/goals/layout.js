"use client";

import AuthGate from "../../../components/AuthGate";
import GoalsShell from "../../../components/goals/GoalsShell";

export default function CoordinatorGoalsLayout({ children }) {
  return (
    <AuthGate allowedRoles={["coordinator", "admin"]}>
      <GoalsShell basePath="/coordinator-dashboard/goals" context="coordinator">
        {children}
      </GoalsShell>
    </AuthGate>
  );
}