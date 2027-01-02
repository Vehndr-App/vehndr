"use client";

import AuthGate from "../../../components/AuthGate";
import GoalsShell from "../../../components/goals/GoalsShell";

export default function VendorGoalsLayout({ children }) {
  return (
    <AuthGate allowedRoles={["vendor"]}>
      <GoalsShell basePath="/dashboard/goals" context="vendor">
        {children}
      </GoalsShell>
    </AuthGate>
  );
}