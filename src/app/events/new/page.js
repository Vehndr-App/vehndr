"use client";

import AuthGate from "../../../components/AuthGate";
import EventForm from "../../../components/events/EventForm";

export default function NewEventPage() {
  return (
    <AuthGate allowedRoles={["coordinator", "customer", "vendor", "admin"]}>
      <EventForm backHref="/" backLabel="Back to Home" />
    </AuthGate>
  );
}
