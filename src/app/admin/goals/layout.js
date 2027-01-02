"use client";

import GoalsShell from "../../../components/goals/GoalsShell";

export default function AdminGoalsLayout({ children }) {
  return (
    <GoalsShell basePath="/admin/goals" context="admin">
      {children}
    </GoalsShell>
  );
}