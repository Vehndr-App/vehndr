"use client";

import { useState, useEffect, useCallback } from "react";
import { api } from "../../../services/api";

function formatMoney(cents) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format((cents || 0) / 100);
}

function formatDate(dateStr) {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

const TABS = [
  { id: "on_hold",  label: "On Hold" },
  { id: "holding",  label: "Scheduled" },
  { id: "paid_out", label: "Paid Out" },
  { id: "refunded", label: "Refunded" },
  { id: "all",      label: "All" },
];

const BADGE_CLS = {
  on_hold:  "bg-rose-100 text-rose-800",
  holding:  "bg-amber-100 text-amber-800",
  paid_out: "bg-emerald-100 text-emerald-800",
  refunded: "bg-stone-100 text-stone-700",
};

const BADGE_LABEL = {
  on_hold:  "On Hold",
  holding:  "Holding",
  paid_out: "Paid Out",
  refunded: "Refunded",
};

export default function AdminPayoutsPage() {
  const [status, setStatus] = useState("on_hold");
  const [payouts, setPayouts] = useState([]);
  const [counts, setCounts] = useState({ onHold: 0, holding: 0, paidOut: 0, refunded: 0, all: 0 });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async (tab) => {
    setLoading(true);
    setError("");
    try {
      const res = await api(`/api/admin/payouts?status=${encodeURIComponent(tab)}`);
      setPayouts(res.payouts || []);
      if (res.counts) setCounts(res.counts);
    } catch (err) {
      setError(err.message || "Failed to load payouts");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(status);
  }, [status, load]);

  const handleRelease = async (p) => {
    const vendorName = p.vendor?.name || "the vendor";
    const ok = confirm(
      `Release payout of ${formatMoney(p.vendorPayoutCents)} to ${vendorName}?\n\n` +
        `This pays the vendor (sends their share to their Stripe account) and marks this booking as paid out.`
    );
    if (!ok) return;
    setBusyId(p.id);
    setError("");
    try {
      await api(`/api/admin/payouts/${p.id}/release`, { method: "POST" });
      await load(status);
    } catch (err) {
      setError(err.message || "Failed to release payout");
    } finally {
      setBusyId(null);
    }
  };

  const handleResume = async (p) => {
    const ok = confirm(
      `Resume normal payout schedule for this booking?\n\n` +
        `This unpauses the booking and clears the problem report. No money moves right now — the vendor will be paid normally 3 days after the event ends.`
    );
    if (!ok) return;
    setBusyId(p.id);
    setError("");
    try {
      await api(`/api/admin/payouts/${p.id}/resume`, { method: "POST" });
      await load(status);
    } catch (err) {
      setError(err.message || "Failed to resume payout");
    } finally {
      setBusyId(null);
    }
  };

  const handleRefund = async (p) => {
    const coordName = p.coordinator?.name || p.coordinator?.email || "the coordinator";
    const refundTotal = p.chargedAmountCents ?? ((p.totalAmountCents || 0) + (p.tipCents || 0));
    const estStripeFee = refundTotal > 0 ? Math.round(refundTotal * 0.029) + 30 : 0;
    const ok = confirm(
      `Refund ${formatMoney(refundTotal)} to ${coordName} and cancel this booking?\n\n` +
        `This returns the full payment to the event coordinator's card. The vendor will not be paid.\n\n` +
        `Note: Stripe does not return its original card fee — Vehndr absorbs about ${formatMoney(estStripeFee)} (2.9% + 30¢).`
    );
    if (!ok) return;
    setBusyId(p.id);
    setError("");
    try {
      await api(`/api/admin/payouts/${p.id}/refund`, { method: "POST" });
      await load(status);
    } catch (err) {
      setError(err.message || "Failed to refund booking");
    } finally {
      setBusyId(null);
    }
  };

  const tabCount = (id) => {
    if (id === "on_hold") return counts.onHold;
    if (id === "holding") return counts.holding;
    if (id === "paid_out") return counts.paidOut;
    if (id === "refunded") return counts.refunded;
    return counts.all;
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[var(--foreground)]">Proposal Payouts</h1>
        <p className="text-sm text-[var(--gray-500)] mt-1">
          Payments are held until 3 days after the event ends. Review paused payouts here to release or refund.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => {
          const active = status === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setStatus(t.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? "bg-black text-white"
                  : "bg-white/80 text-[var(--gray-600)] hover:bg-white border border-[var(--gray-200)]"
              }`}
            >
              {t.label} ({tabCount(t.id)})
            </button>
          );
        })}
      </div>

      {error && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="clay-card p-8 text-center text-sm text-[var(--gray-500)] bg-white/90">
          Loading payouts...
        </div>
      ) : payouts.length === 0 ? (
        <div className="clay-card p-8 text-center text-sm text-[var(--gray-500)] bg-white/90">
          No payouts in this tab.
        </div>
      ) : (
        <div className="space-y-3">
          {payouts.map((p) => {
            const canAct = p.payoutStatus === "holding" || p.payoutStatus === "on_hold";
            const busy = busyId === p.id;
            return (
              <div key={p.id} className="clay-card p-4 bg-white/95 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[var(--foreground)]">
                        {p.vendor?.name || "Vendor"}
                      </span>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${BADGE_CLS[p.payoutStatus] || "bg-stone-100 text-stone-700"}`}>
                        {BADGE_LABEL[p.payoutStatus] || p.payoutStatus}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--gray-500)] mt-0.5">
                      Coordinator: {p.coordinator?.name || p.coordinator?.email || "—"}
                      {p.event?.name ? ` • Event: ${p.event.name}` : ""}
                      {p.event?.endDate ? ` (ends ${formatDate(p.event.endDate)})` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-base font-bold text-[var(--foreground)]">
                      {formatMoney(p.vendorPayoutCents)}
                    </p>
                    <p className="text-[11px] text-[var(--gray-500)]">
                      Vendor payout • Paid by coordinator: {formatMoney(p.chargedAmountCents ?? ((p.totalAmountCents || 0) + (p.tipCents || 0)))}
                    </p>
                    <p className="text-[11px] text-[var(--gray-500)]">
                      {p.payoutStatus === "paid_out"
                        ? `Paid ${formatDate(p.payoutReleasedAt)}`
                        : p.payoutReleaseAt
                          ? `Scheduled ${formatDate(p.payoutReleaseAt)}`
                          : "Awaiting event end"}
                    </p>
                  </div>
                </div>

                {p.disputeReason && (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-900">
                    <span className="font-semibold capitalize">
                      Reported by {p.disputeReportedByRole || "user"} ({p.disputeReportedByName || "—"}):
                    </span>{" "}
                    {p.disputeReason}
                  </div>
                )}

                {canAct && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {p.payoutStatus === "on_hold" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleResume(p)}
                        className="rounded-xl bg-black px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
                      >
                        {busy ? "Working..." : "Resume payout"}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRelease(p)}
                      className="rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {busy ? "Working..." : "Release payout"}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRefund(p)}
                      className="rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                    >
                      {busy ? "Working..." : "Refund coordinator"}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
