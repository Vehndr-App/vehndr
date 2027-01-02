import GoalsSetup from "../../../../components/goals/GoalsSetup";

export default function VendorGoalsSetupPage() {
  return (
    <GoalsSetup
      context="vendor"
      todayPath="/dashboard/goals/today"
      title="Six focus areas"
    />
  );
}