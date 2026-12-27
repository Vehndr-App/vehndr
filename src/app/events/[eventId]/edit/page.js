"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import AuthGate from "../../../../components/AuthGate";
import EventForm from "../../../../components/events/EventForm";
import { api } from "../../../../services/api";
import { unpackEventLinks } from "../../../../utils/eventLinks";

function EditEventInner() {
  const { eventId } = useParams();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api(`/api/events/${eventId}`)
      .then((data) => {
        if (active) setEvent(unpackEventLinks(data));
      })
      .catch((err) => {
        if (active) setError(err?.message || "Could not load event.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [eventId]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-sm font-medium text-[var(--gray-500)]">Loading event…</p>
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <p className="text-sm font-medium text-red-600">{error || "Event not found."}</p>
      </div>
    );
  }

  return (
    <EventForm
      initialEvent={event}
      backHref={`/events/${eventId}`}
      backLabel="Back to Event"
    />
  );
}

export default function EditEventPage() {
  return (
    <AuthGate allowedRoles={["coordinator", "customer", "admin"]}>
      <EditEventInner />
    </AuthGate>
  );
}
