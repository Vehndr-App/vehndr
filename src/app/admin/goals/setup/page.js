import GoalsSetup from "../../../../components/goals/GoalsSetup";

export default function AdminGoalsSetupPage() {
  return (
    <GoalsSetup context="admin" todayPath="/admin/goals/today" title="Admin focus areas" />
  );
}