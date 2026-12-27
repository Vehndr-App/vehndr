"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "../../services/api";

export default function EventDeleteButton({
  eventId,
  eventName,
  className = "",
  redirectTo = "/coordinator-dashboard",
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const handleDelete = async () => {
    setDeleting(true);
    setError("");
    try {
      await api(`/api/events/${eventId}`, { method: "DELETE" });
      setOpen(false);
      router.push(redirectTo);
    } catch (err) {
      setError(err?.message || "Could not delete this event. Please try again.");
      setDeleting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError("");
          setOpen(true);
        }}
        className={className || "inline-flex items-center rounded-full border border-black/10 bg-white px-4 py-2 text-sm font-semibold text-[var(--gray-800)] hover:bg-[var(--gray-50)]"}
      >
        Delete
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-event-title"
        >
          <div className="w-full max-w-sm rounded-[22px] border border-black/10 bg-white p-5 shadow-2xl">
            <h3 id="delete-event-title" className="text-base font-bold text-[var(--gray-900)]">
              Are you sure you want to delete this event?
            </h3>
            <p className="mt-2 text-sm text-[var(--gray-600)]">
              {eventName ? `${eventName} will be removed.` : "This event will be removed."} This can’t be undone.
            </p>
            {error ? (
              <p className="mt-3 text-sm font-medium text-red-600">{error}</p>
            ) : null}
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={deleting}
                className="flex-1 rounded-full border border-black/10 px-4 py-2 text-sm font-semibold text-[var(--gray-800)] hover:bg-[var(--gray-50)] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="flex-1 rounded-full bg-[var(--gray-900)] px-4 py-2 text-sm font-semibold text-white hover:bg-black disabled:opacity-50"
              >
                {deleting ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
