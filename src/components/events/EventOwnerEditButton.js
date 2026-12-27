"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "../../contexts/AuthContext";
import { api } from "../../services/api";

export default function EventOwnerEditButton({ eventId }) {
  const { user, loading } = useAuth();
  const [isCreator, setIsCreator] = useState(false);

  useEffect(() => {
    if (loading || !user) {
      setIsCreator(false);
      return;
    }
    let active = true;
    api("/api/events/my_events")
      .then((data) => {
        if (!active) return;
        const events = Array.isArray(data) ? data : data?.events || [];
        setIsCreator(events.some((event) => String(event.id) === String(eventId)));
      })
      .catch(() => {
        if (active) setIsCreator(false);
      });
    return () => {
      active = false;
    };
  }, [eventId, user, loading]);

  if (!isCreator) return null;

  return (
    <Link
      href={`/events/${eventId}/edit`}
      className="inline-flex items-center rounded-full bg-[var(--gray-900)] px-4 py-2 text-sm font-semibold text-white hover:bg-black"
    >
      Edit event
    </Link>
  );
}
