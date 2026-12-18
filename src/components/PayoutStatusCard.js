"use client";

import { useState } from "react";
import { reportMarketplaceProblem, cancelMarketplaceProblem } from "../services/checkout";

function formatShortDate(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function formatMoney(cents) {
  if (cents == null || cents <= 0) return null;
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

const STATUS_BADGE = {
  holding:  { label: "Held until after event", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  on_hold:  { label: "Payout on hold",         cls: "bg-rose-50 text-rose-800 border-rose-200" },
  paid_out: { label: "Paid out",               cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  refunded: { label: "Refunded",               cls: "bg-stone-100 text-stone-700 border-stone-200" },
};

export default function PayoutStatusCard({ booking, role = "coordinator", onUpdated }) {
  const [showForm, setShowForm] = useState(false);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!booking?.heldInPlatform || !booking?.payoutStatus || booking.payoutStatus === "not_applicable") {
    return null;
  }

  const badge = STATUS_BADGE[booking.payoutStatus] || STATUS_BADGE.holding;
  const releaseDate = formatShortDate(booking.payoutReleaseAt);
  const releasedDate = formatShortDate(booking.payoutReleasedAt);
  const payoutAmount = formatMoney(booking.vendorPayoutCents);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError("Please describe the problem briefly.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await reportMarketplaceProblem({ bookingId: booking.id, reason: reason.trim() });
      setShowForm(false);
      setReason("");
      if (onUpdated) await onUpdated();
    } catch (err) {
      setError(err.message || "Could not submit report. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelReport = async () => {
    if (!confirm("Cancel your problem report? The payout will return to the normal schedule (3 days after the event).")) {
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await cancelMarketplaceProblem({ bookingId: booking.id });
      if (onUpdated) await onUpdated();
    } catch (err) {
      setError(err.message || "Could not cancel report. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[var(--gray-200)] bg-white p-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--gray-500)]">
          Payout Status
        </span>
        <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}>
          {badge.label}
        </span>
      </div>

      {booking.payoutStatus === "holding" && (
        <p className="text-sm text-[var(--gray-700)]">
          {role === "vendor"
            ? `Vehndr is holding ${payoutAmount || "your payout"} safely until 3 days after the event ends${releaseDate ? ` (scheduled ${releaseDate})` : ""}.`
            : `Vehndr is holding the payment safely and will release it to the vendor 3 days after the event ends${releaseDate ? ` (${releaseDate})` : ""}.`}
        </p>
      )}

      {booking.payoutStatus === "on_hold" && (
        <div className="space-y-1.5">
          <p className="text-sm text-rose-800 font-medium">
            Payout is paused while Vehndr support reviews a reported problem.
          </p>
          {booking.disputeReason && (
            <p className="text-xs text-[var(--gray-600)] bg-[var(--gray-50)] rounded-xl p-2.5 border border-[var(--gray-100)]">
              <span className="font-semibold capitalize">{booking.disputeReportedByRole || "User"}:</span>{" "}
              {booking.disputeReason}
            </p>
          )}
          {booking.disputeReportedByRole === role && (
            <div className="pt-0.5">
              <button
                type="button"
                disabled={submitting}
                onClick={handleCancelReport}
                className="text-xs font-semibold text-[var(--gray-700)] hover:text-black underline underline-offset-2 disabled:opacity-50"
              >
                {submitting ? "Cancelling..." : "Cancel report"}
              </button>
              {error && <p className="text-xs text-rose-600 mt-1">{error}</p>}
            </div>
          )}
        </div>
      )}

      {booking.payoutStatus === "paid_out" && (
        <p className="text-sm text-emerald-800">
          {payoutAmount ? `${payoutAmount} was` : "Payout was"} sent to the vendor
          {releasedDate ? ` on ${releasedDate}` : ""}.
        </p>
      )}

      {booking.payoutStatus === "refunded" && (
        <p className="text-sm text-[var(--gray-600)]">
          This payment was refunded to the coordinator.
        </p>
      )}

      {booking.payoutStatus === "holding" && !showForm && (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="text-xs font-semibold text-rose-700 hover:text-rose-800 underline underline-offset-2"
          >
            Report a problem (pause payout)
          </button>
        </div>
      )}

      {booking.payoutStatus === "holding" && showForm && (
        <form onSubmit={handleSubmit} className="pt-2 space-y-2 border-t border-[var(--gray-100)]">
          <label className="block text-xs font-medium text-[var(--gray-700)]">
            What happened? This pauses the automatic payout and alerts Vehndr support.
          </label>
          <textarea
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Describe the issue..."
            className="w-full rounded-xl border border-[var(--gray-200)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black/10"
          />
          {error && <p className="text-xs text-rose-600">{error}</p>}
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              {submitting ? "Pausing..." : "Pause payout & report"}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setError("");
              }}
              className="rounded-xl px-3 py-1.5 text-xs font-medium text-[var(--gray-600)] hover:bg-[var(--gray-100)]"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
