import GoalsSetup from "../../../../components/goals/GoalsSetup";

export default function CoordinatorGoalsSetupPage() {
  return (
    <GoalsSetup
      context="coordinator"
      todayPath="/coordinator-dashboard/goals/today"
      title="Coordinator focus areas"
    />
  );
}