"use client";

import { useMemo, useState } from "react";
import {
  MARKETPLACE_RECIPIENT_FEE_RATE,
  STRIPE_FEE_RATE,
  STRIPE_FEE_FIXED_CENTS,
  marketplaceBreakdown,
} from "../utils/marketplacePricing";

const POS_FEE_PERCENT = 10;
const POS_FEE_FIXED_CENTS = 30;

function moneyFromCents(cents) {
  return `$${(Number(cents || 0) / 100).toFixed(2)}`;
}

function percentLabel(rate) {
  const pct = Number(rate || 0) * 100;
  if (!Number.isFinite(pct)) return "0%";
  const rounded = Math.round(pct * 100) / 100;
  return `${Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(2)}%`;
}

function dollarsToCents(value) {
  const n = parseFloat(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n * 100);
}

export default function VendorEarningsCalculator({ collectTax = true }) {
  const [mode, setMode] = useState("pos"); // pos | bookings
  const [amountDollars, setAmountDollars] = useState("100");
  const [tipDollars, setTipDollars] = useState("0");

  const amountCents = dollarsToCents(amountDollars);
  const tipCents = dollarsToCents(tipDollars);

  // Matches POS checkout: FeeService.calculate_application_fee(subtotal) only —
  // tip is excluded from the Vehndr % and added to what the vendor keeps.
  const posResult = useMemo(() => {
    const vehndrFeeCents = Math.round(amountCents * (POS_FEE_PERCENT / 100)) + POS_FEE_FIXED_CENTS;
    const cappedFee = Math.min(vehndrFeeCents, amountCents);
    const youKeepCents = Math.max(amountCents - cappedFee + tipCents, 0);
    return {
      saleCents: amountCents,
      tipCents,
      vehndrFeeCents: cappedFee,
      youKeepCents,
    };
  }, [amountCents, tipCents]);

  const bookingResult = useMemo(
    () => marketplaceBreakdown(amountCents, tipCents, collectTax),
    [amountCents, tipCents, collectTax]
  );

  const youKeep =
    mode === "pos" ? posResult.youKeepCents : bookingResult.vendorPayoutCents;

  return (
    <div className="clay-card !rounded-[28px] p-5 space-y-4 bg-white/90">
      <div className="relative z-[1]">
        <h3 className="text-h4">Your potential earnings</h3>
        <p className="text-sm text-[var(--gray-500)] mt-1">
          Play with a sample sale to see about how much you&apos;d take home after fees.
        </p>
      </div>

      <div
        className="relative z-[1] flex gap-1 clay-card !rounded-full p-1.5 bg-white/80"
        role="tablist"
        aria-label="Earnings calculator mode"
      >
        {[
          { id: "pos", label: "Point of Sale" },
          { id: "bookings", label: "Bookings & proposals" },
        ].map((tab) => {
          const active = mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setMode(tab.id)}
              className={`relative z-[1] flex-1 rounded-full px-2 py-2.5 text-center text-xs font-semibold transition-colors sm:text-sm ${
                active
                  ? "clay-btn clay-btn-active text-[var(--violet-700)]"
                  : "text-[var(--gray-600)] hover:text-[var(--gray-900)]"
              }`}
            >
              <span className="relative z-[1]">{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div className="relative z-[1] flex flex-wrap gap-3">
        <label className="flex flex-col gap-1 min-w-[8rem] flex-1">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--gray-400)]">
            {mode === "pos" ? "Sale amount" : "Booking amount"}
          </span>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--gray-400)] text-sm">
              $
            </span>
            <input
              type="number"
              min="0"
              step="1"
              inputMode="decimal"
              value={amountDollars}
              onChange={(e) => setAmountDollars(e.target.value)}
              className="input w-full !pl-7"
            />
          </div>
        </label>

        <label className="relative z-[1] flex flex-col gap-1 min-w-[8rem] flex-1">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--gray-400)]">
            Tip
          </span>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--gray-400)] text-sm">
              $
            </span>
            <input
              type="number"
              min="0"
              step="1"
              inputMode="decimal"
              value={tipDollars}
              onChange={(e) => setTipDollars(e.target.value)}
              className="input w-full !pl-7"
            />
          </div>
        </label>
      </div>

      <div className="relative z-[1] clay-card !rounded-[24px] overflow-hidden px-5 py-5 bg-[linear-gradient(165deg,#ffffff_0%,#f3fbf7_45%,#e8f7ef_100%)]">
        <div
          className="pointer-events-none absolute inset-x-6 top-0 h-10 rounded-b-full bg-white/70 blur-md"
          aria-hidden
        />
        <div className="relative z-[1]">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--mint-700)]">
            You could take home
          </p>
          <p className="mt-1.5 text-[2rem] leading-none font-bold tabular-nums tracking-tight text-[var(--gray-900)]">
            {moneyFromCents(youKeep)}
          </p>
        </div>
        <p className="relative z-[1] mt-3 text-xs text-[var(--gray-500)] leading-relaxed">
          Estimate only — real sales may vary slightly (tax settings, custom rates, tips).
        </p>
      </div>

      {mode === "pos" ? (
        <div className="relative z-[1] space-y-2">
          <p className="text-xs text-[var(--gray-500)]">
            POS fee is typically {POS_FEE_PERCENT}% + {moneyFromCents(POS_FEE_FIXED_CENTS)} on the sale
            amount only (not the tip). Tips have no Vehndr %. Some vendors have a custom percent.
          </p>
          <BreakdownRow label="Sale amount" value={moneyFromCents(posResult.saleCents)} />
          <BreakdownRow
            label={`Vehndr fee (${POS_FEE_PERCENT}% + ${moneyFromCents(POS_FEE_FIXED_CENTS)})`}
            value={`− ${moneyFromCents(posResult.vehndrFeeCents)}`}
          />
          {tipCents > 0 && (
            <BreakdownRow label="Tip added" value={`+ ${moneyFromCents(posResult.tipCents)}`} />
          )}
          <BreakdownRow label="You keep" value={moneyFromCents(posResult.youKeepCents)} strong />
        </div>
      ) : (
        <div className="relative z-[1] space-y-3">
          <p className="text-xs text-[var(--gray-500)]">
            On bookings, Vehndr takes {percentLabel(MARKETPLACE_RECIPIENT_FEE_RATE)} from your payout.
            Tips have no Vehndr %. Stripe card fees also come out of your payout.
          </p>

          <div className="space-y-2">
            <BreakdownRow label="Booking amount" value={moneyFromCents(bookingResult.subtotalCents)} />
            <BreakdownRow
              label={`Your Vehndr fee (${percentLabel(MARKETPLACE_RECIPIENT_FEE_RATE)})`}
              value={`− ${moneyFromCents(bookingResult.recipientFeeCents)}`}
            />
            <BreakdownRow
              label={`Stripe (${(STRIPE_FEE_RATE * 100).toFixed(1)}% + ${moneyFromCents(STRIPE_FEE_FIXED_CENTS)})`}
              value={`− ${moneyFromCents(bookingResult.stripeFeeCents)}`}
            />
            {tipCents > 0 && (
              <BreakdownRow label="Tip added" value={`+ ${moneyFromCents(bookingResult.tipCents)}`} />
            )}
            <BreakdownRow
              label="You keep"
              value={moneyFromCents(bookingResult.vendorPayoutCents)}
              strong
            />
          </div>
        </div>
      )}
    </div>
  );
}

function BreakdownRow({ label, value, strong = false }) {
  return (
    <div
      className={`flex items-center justify-between gap-3 !rounded-[14px] px-3 py-2 ${
        strong
          ? "bg-[var(--gray-900)] text-white"
          : "clay-chip"
      }`}
    >
      <span className={`relative z-[1] text-xs ${strong ? "font-semibold text-white" : "text-[var(--gray-600)]"}`}>
        {label}
      </span>
      <span
        className={`relative z-[1] text-xs font-semibold tabular-nums ${
          strong ? "text-white" : "text-[var(--foreground)]"
        }`}
      >
        {value}
      </span>
    </div>
  );
}
