"use client";

import { useEffect, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { api } from "../../services/api";

export default function EventHostedBy({ eventId, hostedBy }) {
  const { user, loading } = useAuth();
  const [hostName, setHostName] = useState(hostedBy || "");

  useEffect(() => {
    if (hostedBy) {
      setHostName(hostedBy);
      return;
    }
    if (loading || !user?.name) {
      setHostName("");
      return;
    }
    let active = true;
    api("/api/events/my_events")
      .then((data) => {
        if (!active) return;
        const events = Array.isArray(data) ? data : data?.events || [];
        const mine = events.some((event) => String(event.id) === String(eventId));
        setHostName(mine ? (user.role === "admin" ? "VEHNDR" : user.name) : "");
      })
      .catch(() => {
        if (active) setHostName("");
      });
    return () => {
      active = false;
    };
  }, [eventId, hostedBy, user, loading]);

  if (!hostName) return null;

  return (
    <p className="text-[14px] text-[var(--gray-600)]">
      Hosted by <span className="font-semibold text-[var(--gray-900)]">{hostName}</span>
    </p>
  );
}
