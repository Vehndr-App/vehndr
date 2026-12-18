"use client";

import Link from "next/link";

function formatDue(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

function formatDay(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function PaymentDeadlineNotice({ booking, role = "coordinator", payHref = null }) {
  if (!booking || booking.status === "cancelled" || booking.paymentStatus === "fully_paid") return null;

  const isVendor = role === "vendor";
  let tone = "amber";
  let title = null;
  let body = null;

  if (booking.paymentStatus === "pending" && booking.initialPaymentDueAt) {
    const due = formatDue(booking.initialPaymentDueAt);
    title = booking.fullPaymentRequired ? `Full payment due by ${due}` : `Deposit due by ${due}`;
    body = isVendor
      ? "If the coordinator doesn't pay by then, the offer is released and your date is freed up."
      : "Pay by this time to lock in your booking, or the offer will be released.";
  } else if (booking.paymentStatus === "deposit_paid" && booking.balanceDueAt) {
    const due = formatDay(booking.balanceDueAt);
    if (booking.paymentOverdue) {
      tone = "rose";
      title = "Remaining balance is past due";
      body = isVendor
        ? "The coordinator hasn't paid. You can keep the booking or request to cancel it below."
        : `This was due ${due}. Please pay now — the vendor may cancel the booking.`;
    } else {
      title = `Remaining balance due by ${due}`;
      body = booking.securedWithoutDeposit
        ? (isVendor
            ? "Booking is secured with no deposit. The full amount is due 7 days before the event."
            : "Your booking is secured. The full amount is due 7 days before the event.")
        : "The rest of the payment is due 7 days before the event.";
    }
  } else {
    return null;
  }

  const cls = tone === "rose"
    ? "border-rose-200 bg-rose-50 text-rose-900"
    : "border-amber-200 bg-amber-50 text-amber-900";
  const btnCls = tone === "rose"
    ? "bg-rose-600 hover:bg-rose-700"
    : "bg-amber-600 hover:bg-amber-700";
  const payLabel = booking.paymentStatus === "pending"
    ? (booking.fullPaymentRequired ? "Pay now" : "Pay deposit now")
    : "Pay remaining balance";

  return (
    <div className={`rounded-2xl border px-4 py-3 ${cls}`}>
      <p className="text-sm font-semibold">{title}</p>
      <p className="text-xs mt-0.5 opacity-90">{body}</p>
      {!isVendor && payHref && (
        <Link
          href={payHref}
          className={`inline-flex items-center mt-2.5 rounded-xl px-4 py-2 text-xs font-bold text-white ${btnCls}`}
        >
          {payLabel} →
        </Link>
      )}
    </div>
  );
}
