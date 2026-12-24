"use client";

import AuthGate from "../../../components/AuthGate";
import EventForm from "../../../components/events/EventForm";

export default function CoordinatorCreateEventPage() {
  return (
    <AuthGate allowedRoles={["coordinator", "admin"]}>
      <EventForm backHref="/coordinator-dashboard" backLabel="Back to Dashboard" />
    </AuthGate>
  );
}
