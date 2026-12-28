"use client";

import { useState, useEffect, Suspense, useCallback, useRef } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useAuth } from "../../contexts/AuthContext";
import { useVendorProfileImage } from "../../hooks/useVendorProfileImage";
import { getInquiry, deleteInquiry } from "../../services/inquiries";
import { getEvent } from "../../services/events";
import { getCoordinatorStripeAccount } from "../../services/coordinators";
import { addMarketplaceTip, confirmMarketplaceTip, fetchMarketplaceTaxQuote } from "../../services/checkout";
import TipSelector from "../TipSelector";
import CancelBookingModal from "../CancelBookingModal";
import PayoutStatusCard from "../PayoutStatusCard";
import PaymentDeadlineNotice from "../PaymentDeadlineNotice";
import CancellationRequestBanner from "../CancellationRequestBanner";
import { marketplaceBreakdown, vendorBoothBreakdown } from "../../utils/marketplacePricing";
import { formatSalesTaxLabel, vendorTaxOptions } from "../../utils/salesTaxRates";
import {
  WALLET_FIRST_PAYMENT_METHOD_ORDER,
  WALLET_PAYMENT_ELEMENT_OPTIONS,
} from "../../utils/stripePaymentOptions";
import { loadStripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useStripe, useElements } from "@stripe/react-stripe-js";
import ClayHomeChrome from "../ClayHomeChrome";
import CoordinatorProposalChat from "../inquiries/CoordinatorProposalChat";
import ProposalNumberLabel from "../inquiries/ProposalNumberLabel";

const BTN_PRIMARY =
  "inline-flex shrink-0 items-center justify-center gap-2 h-10 px-4 rounded-full bg-[var(--gray-900)] text-white text-sm font-semibold hover:bg-[var(--gray-800)] transition-colors";
const BTN_SECONDARY =
  "inline-flex shrink-0 items-center justify-center gap-2 h-10 px-4 rounded-full border border-[var(--gray-200)] bg-white/90 text-[var(--gray-700)] text-sm font-semibold hover:bg-[var(--gray-50)] transition-colors";
const BTN_DANGER =
  "inline-flex shrink-0 items-center justify-center gap-2 h-10 px-4 rounded-full border border-red-200 bg-white text-red-600 text-sm font-medium hover:bg-red-50 transition-colors";
const BTN_PRIMARY_FULL = "w-full h-12 rounded-full bg-[var(--gray-900)] text-white text-sm font-semibold disabled:opacity-40";

const stripePromise = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
  ? loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY)
  : null;

// ─── Constants ────────────────────────────────────────────────────────────────

const STATUS_STEPS = [
  { key: "submitted",      label: "Sent" },
  { key: "viewed",         label: "Viewed" },
  { key: "discussed",      label: "Discussing" },
  { key: "actions_needed", label: "Offer Received" },
  { key: "scheduled",      label: "Booked" },
  { key: "completed",      label: "Completed" },
];

const STATUS_ORDER = STATUS_STEPS.map((s) => s.key);

/** True until the event has real venue logistics (age/COI alone is not enough). */
function eventDetailsNeedAttention(raw) {
  const e = raw?.event ?? raw;
  if (!e?.id) return false;
  const hasVenueBasics = !!(
    e.indoorOutdoor || e.indoor_outdoor ||
    e.accessToPower || e.access_to_power ||
    e.parkingAvailable || e.parking_available ||
    e.accessToWater || e.access_to_water ||
    e.wifiAvailability || e.wifi_availability ||
    e.canopyAllowed || e.canopy_allowed ||
    e.securityPresence || e.security_presence ||
    e.vendorLoadIn || e.vendor_load_in ||
    e.vendorLoadOut || e.vendor_load_out
  );
  return !hasVenueBasics;
}

const STATUS_LABEL = {
  submitted:      "Proposal Sent",
  viewed:         "Viewed by Vendor",
  discussed:      "In Discussion",
  actions_needed: "Offer Received",
  offer_updated:  "Offer Revised",
  scheduled:      "Booked",
  completed:      "Completed",
  expired:        "Expired",
};

function statusBadgeClasses(status, { hasOffer, isBooked } = {}) {
  const emphasis =
    hasOffer ||
    isBooked ||
    status === "actions_needed" ||
    status === "offer_updated" ||
    status === "scheduled";
  return emphasis
    ? "bg-[var(--gray-900)] text-white ring-1 ring-[var(--gray-900)]"
    : "bg-white/95 text-[var(--gray-600)] ring-1 ring-[var(--gray-200)]";
}

const fmtC = (c) => new Intl.NumberFormat("en-US", {
  style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2,
}).format(c / 100);

function displayTipCents(inquiry) {
  const booking = inquiry?.marketplaceBooking;
  if (!booking) return inquiry?.tipCents ?? 0;
  return booking.paymentStatus === "fully_paid" ? (booking.tipCents ?? 0) : (inquiry?.tipCents ?? 0);
}

function formatLoadTime(stored) {
  if (!stored) return stored;
  const m = stored.match(/^(\d{4}-\d{2}-\d{2}) (.+)$/);
  if (!m) return stored;
  const d = new Date(m[1] + "T00:00:00");
  return `${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })} at ${m[2]}`;
}

function isCoordinatorPaysOffer(offer, coordinatorType) {
  return offer?.proposalType === "cash" ||
    (coordinatorType === "hiring_vendor" && offer?.proposalType !== "product" && offer?.proposalType !== "both");
}

// ─── Proposal details card (pre-offer) ────────────────────────────────────────

function ProposalDetailsCard({
  budgetCents,
  vendingFeeCents,
  tipCents,
  coordinatorType,
  vendor,
  inquiryId,
  taxAddressKey,
  vendorLoadIn,
  vendorLoadOut,
}) {
  const [taxQuote, setTaxQuote] = useState(null);
  const budget = budgetCents ?? 0;
  const vendingFee = vendingFeeCents ?? 0;
  const tip    = tipCents ?? 0;
  const { collectTax, taxRate } = vendorTaxOptions(vendor);
  const pricing = budget > 0 ? marketplaceBreakdown(budget, tip, collectTax, taxRate) : null;
  const coordinatorFeeCents = taxQuote?.coordinatorFeeCents ?? pricing?.coordinatorFeeCents ?? 0;
  const taxCents = taxQuote?.taxCents ?? pricing?.taxCents ?? 0;
  const taxSource = taxQuote?.taxSource;
  const estimatedTotal = budget > 0
    ? (taxQuote?.amountCents ?? pricing.totalChargeCents)
    : tip;
  const boothPricing = coordinatorType === "charges_fees" && vendingFee > 0
    ? vendorBoothBreakdown(vendingFee)
    : null;
  const hasPricing   = budget > 0 || tip > 0 || Boolean(boothPricing);
  const hasLogistics = vendorLoadIn || vendorLoadOut;

  useEffect(() => {
    if (!inquiryId || budget <= 0 || !collectTax) {
      setTaxQuote(null);
      return;
    }
    let cancelled = false;
    fetchMarketplaceTaxQuote({ inquiryId, subtotalCents: budget, tipCents: tip })
      .then((data) => { if (!cancelled) setTaxQuote(data); })
      .catch(() => { if (!cancelled) setTaxQuote(null); });
    return () => { cancelled = true; };
  }, [inquiryId, budget, tip, collectTax, taxAddressKey]);

  return (
    <div className="clay-card bg-white overflow-hidden animate-spring-up">
      <div className="px-4 sm:px-6 py-4 border-b border-[var(--gray-100)]">
        <h3 className="font-semibold text-[var(--gray-900)] text-[15px]">Your Proposal</h3>
      </div>
      <div className="px-4 sm:px-6 py-5 space-y-3">
        {budget > 0 && (
          <>
            <div className="flex justify-between text-sm">
              <span className="text-[var(--gray-500)]">Budget</span>
              <span className="font-medium text-[var(--gray-800)]">{fmtC(budget)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-[var(--gray-500)]">VEHNDR fee (10%)</span>
              <span className="font-medium text-[var(--gray-800)]">+{fmtC(coordinatorFeeCents)}</span>
            </div>
            {taxCents > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-[var(--gray-500)]">
                  {formatSalesTaxLabel(vendor, {
                    taxSource,
                    taxCents,
                    taxableBaseCents: budget + coordinatorFeeCents,
                  })}
                </span>
                <span className="font-medium text-[var(--gray-800)]">+{fmtC(taxCents)}</span>
              </div>
            )}
          </>
        )}
        {tip > 0 && (
          <div className="flex justify-between text-sm">
            <span className="text-[var(--gray-500)]">Committed tip</span>
            <span className="font-medium text-[var(--gray-800)]">+{fmtC(tip)}</span>
          </div>
        )}
        {estimatedTotal > 0 && (
          <div className="flex justify-between text-sm pt-2.5 border-t border-[var(--gray-100)]">
            <span className="font-semibold text-[var(--gray-700)]">Estimated total</span>
            <span className="font-bold text-[var(--gray-900)]">{fmtC(estimatedTotal)}</span>
          </div>
        )}
        {boothPricing && (
          <div className={`space-y-2.5 ${budget > 0 || tip > 0 ? "pt-2.5 border-t border-[var(--gray-100)]" : ""}`}>
            <div className="flex justify-between text-sm">
              <span className="text-[var(--gray-500)]">Vending fee</span>
              <span className="font-medium text-[var(--gray-800)]">{fmtC(vendingFee)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-[var(--gray-500)]">VEHNDR fee (10%)</span>
              <span className="font-medium text-red-400">−{fmtC(boothPricing.ecRecipientFeeCents)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-[var(--gray-500)]">Processing fee (2.9% + $0.30)</span>
              <span className="font-medium text-red-400">−{fmtC(boothPricing.stripeFeeCents)}</span>
            </div>
            <div className="flex justify-between text-sm pt-2.5 border-t border-[var(--gray-100)]">
              <span className="font-semibold text-[var(--gray-700)]">Estimated payout</span>
              <span className="font-bold text-emerald-700">{fmtC(boothPricing.ecPayoutCents)}</span>
            </div>
          </div>
        )}
        {coordinatorType && (
          <div className={`flex justify-between text-sm ${hasPricing ? "pt-2.5 border-t border-[var(--gray-100)]" : ""}`}>
            <span className="text-[var(--gray-500)]">Coordinator type</span>
            <span className="font-medium text-[var(--gray-800)] capitalize">{coordinatorType.replace(/_/g, " ")}</span>
          </div>
        )}
        {hasLogistics && (
          <div className={`space-y-3 ${hasPricing || coordinatorType ? "pt-2.5 border-t border-[var(--gray-100)]" : ""}`}>
            {vendorLoadIn && (
              <div className="flex justify-between text-sm">
                <span className="text-[var(--gray-500)]">Vendor load-in</span>
                <span className="font-medium text-[var(--gray-800)]">{formatLoadTime(vendorLoadIn)}</span>
              </div>
            )}
            {vendorLoadOut && (
              <div className="flex justify-between text-sm">
                <span className="text-[var(--gray-500)]">Vendor load-out</span>
                <span className="font-medium text-[var(--gray-800)]">{formatLoadTime(vendorLoadOut)}</span>
              </div>
            )}
          </div>
        )}
        {!hasPricing && !coordinatorType && !hasLogistics && (
          <p className="text-sm text-[var(--gray-400)]">No details provided.</p>
        )}
      </div>
    </div>
  );
}

// ─── Pricing card (post-offer) ────────────────────────────────────────────────

function PricingCard({ offer, tipCents, booking, coordinatorType, vendor, inquiryId, taxAddressKey }) {
  const [youPayOpen, setYouPayOpen] = useState(false);
  const [taxQuote, setTaxQuote] = useState(null);

  const base         = offer.totalPriceCents;
  const committedTip = tipCents ?? 0;
  const extraTip     = Math.max(0, (booking?.tipCents ?? 0) - committedTip);
  const totalTip     = committedTip + extraTip;
  const isCash       = isCoordinatorPaysOffer(offer, coordinatorType);
  const { collectTax, taxRate } = vendorTaxOptions(vendor);
  const pricing      = marketplaceBreakdown(base, totalTip, collectTax, taxRate);
  const taxCents     = taxQuote?.taxCents ?? pricing.taxCents;
  const coordinatorFeeCents = taxQuote?.coordinatorFeeCents ?? pricing.coordinatorFeeCents;
  const taxSource    = taxQuote?.taxSource;
  const total        = isCash
    ? (taxQuote?.amountCents ?? pricing.totalChargeCents)
    : base + totalTip;

  useEffect(() => {
    if (!inquiryId || !isCash || !collectTax) {
      setTaxQuote(null);
      return;
    }
    let cancelled = false;
    fetchMarketplaceTaxQuote({ inquiryId, subtotalCents: base, tipCents: totalTip })
      .then((data) => { if (!cancelled) setTaxQuote(data); })
      .catch(() => { if (!cancelled) setTaxQuote(null); });
    return () => { cancelled = true; };
  }, [inquiryId, isCash, collectTax, base, totalTip, taxAddressKey]);

  const ChevronIcon = ({ open }) => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
      strokeLinecap="round" strokeLinejoin="round"
      className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`}>
      <polyline points="6 9 12 15 18 9"/>
    </svg>
  );

  return (
    <div className="clay-card bg-white overflow-hidden animate-spring-up">
      <div className="px-4 sm:px-6 py-4 border-b border-[var(--gray-100)]">
        <h3 className="font-semibold text-[var(--gray-900)] text-[15px]">Pricing</h3>
      </div>

      {/* You Pay */}
      <div>
        <button
          type="button"
          onClick={() => setYouPayOpen(v => !v)}
          className="w-full flex items-center justify-between px-4 sm:px-6 py-5 text-left hover:bg-[var(--gray-50)] transition-colors"
        >
          <div>
            <p className="text-[11px] font-bold text-[var(--gray-400)] uppercase tracking-widest mb-1">You Pay</p>
            <p className="text-[40px] font-bold text-[var(--gray-900)] leading-none tracking-tight">{fmtC(total)}</p>
          </div>
          <span className="text-[var(--gray-400)] flex-shrink-0 ml-3"><ChevronIcon open={youPayOpen} /></span>
        </button>
        {youPayOpen && (
          <div className="px-4 sm:px-6 pb-5 border-t border-[var(--gray-100)] space-y-2.5 pt-4">
            <div className="flex justify-between text-sm">
              <span className="text-[var(--gray-500)]">Base service</span>
              <span className="font-medium text-[var(--gray-800)]">{fmtC(base)}</span>
            </div>
            {isCash && (
              <>
                <div className="flex justify-between text-sm">
                  <span className="text-[var(--gray-500)]">VEHNDR fee (10%)</span>
                  <span className="font-medium text-[var(--gray-800)]">{fmtC(coordinatorFeeCents)}</span>
                </div>
                {taxCents > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-[var(--gray-500)]">
                      {formatSalesTaxLabel(vendor, {
                        taxSource,
                        taxCents,
                        taxableBaseCents: base + coordinatorFeeCents,
                      })}
                    </span>
                    <span className="font-medium text-[var(--gray-800)]">{fmtC(taxCents)}</span>
                  </div>
                )}
              </>
            )}
            {committedTip > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-[var(--gray-500)]">Tip</span>
                <span className="font-medium text-[var(--gray-800)]">+{fmtC(committedTip)}</span>
              </div>
            )}
            {extraTip > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-[var(--gray-500)]">Additional tip</span>
                <span className="font-medium text-[var(--gray-800)]">+{fmtC(extraTip)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm pt-2.5 border-t border-[var(--gray-100)]">
              <span className="font-semibold text-[var(--gray-700)]">Total</span>
              <span className="font-bold text-[var(--gray-900)]">{fmtC(total)}</span>
            </div>
          </div>
        )}
      </div>

      {offer.description && (
        <div className="px-4 sm:px-6 pb-4 pt-3 border-t border-[var(--gray-100)]">
          <p className="text-[11px] font-bold text-[var(--gray-400)] uppercase tracking-widest mb-1.5">Note from vendor</p>
          <p className="text-sm text-[var(--gray-600)] leading-relaxed whitespace-pre-wrap">{offer.description}</p>
        </div>
      )}
    </div>
  );
}

// ─── EC earnings card (charges_fees: vendor pays booth fee) ──────────────────

function ECEarningsCard({ offer }) {
  // Booth path: vendor pays booth + VEHNDR fee + tax; organizer payout is booth − VEHNDR
  // recipient fee − Stripe (same Connect pattern as cash bookings).
  const pricing = vendorBoothBreakdown(offer.totalPriceCents);

  return (
    <div className="clay-card bg-white overflow-hidden animate-spring-up">
      <div className="px-4 sm:px-6 py-4 border-b border-[var(--gray-100)]">
        <h3 className="font-semibold text-[var(--gray-900)] text-[15px]">Your Earnings</h3>
      </div>

      <div className="px-4 sm:px-6 py-5">
        <p className="text-[11px] font-bold text-[var(--gray-400)] uppercase tracking-widest mb-1">You receive</p>
        <p className="text-[40px] font-bold leading-none tracking-tight text-[var(--gray-900)]">
          {fmtC(pricing.ecPayoutCents)}
        </p>

        {/* What lands in the EC's account */}
        <div className="mt-5 pt-4 border-t border-[var(--gray-100)]">
          <p className="text-[11px] font-bold text-[var(--gray-400)] uppercase tracking-widest mb-2.5">Your payout</p>
          <div className="space-y-2.5">
            <div className="flex justify-between text-sm">
              <span className="text-[var(--gray-500)]">Vending fee</span>
              <span className="font-medium text-[var(--gray-800)]">{fmtC(pricing.baseCents)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-[var(--gray-500)]">VEHNDR fee (10%)</span>
              <span className="font-medium text-[var(--gray-500)]">−{fmtC(pricing.ecRecipientFeeCents)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-[var(--gray-500)]">Processing fee (2.9% + $0.30)</span>
              <span className="font-medium text-[var(--gray-500)]">−{fmtC(pricing.stripeFeeCents)}</span>
            </div>
            <div className="flex justify-between text-sm pt-2.5 border-t border-[var(--gray-100)]">
              <span className="font-semibold text-[var(--gray-700)]">You receive</span>
              <span className="font-bold text-[var(--gray-900)]">{fmtC(pricing.ecPayoutCents)}</span>
            </div>
          </div>
        </div>

        {offer.description && (
          <div className="mt-4 pt-4 border-t border-[var(--gray-100)]">
            <p className="text-[11px] font-bold text-[var(--gray-400)] uppercase tracking-widest mb-1.5">Note from vendor</p>
            <p className="text-sm text-[var(--gray-600)] leading-relaxed whitespace-pre-wrap">{offer.description}</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmt(raw, opts = { month: "long", day: "numeric", year: "numeric" }) {
  if (!raw) return "—";
  return new Date(raw).toLocaleDateString("en-US", opts);
}

function fmtDateTime(raw) {
  if (!raw) return "—";
  const d = new Date(raw);
  const date = d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return `${date} at ${time}`;
}

function eventCoverImage(event) {
  if (!event) return null;
  const primary =
    event.image && !String(event.image).startsWith("data:") ? event.image : null;
  return event.coverImage || primary || event.carouselImages?.[0]?.url || null;
}

function eventDateLabel(event) {
  if (!event?.startDate) return null;
  const start = fmt(event.startDate, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
  if (!event.endDate || event.endDate === event.startDate) return start;
  const end = fmt(event.endDate, { month: "short", day: "numeric", year: "numeric" });
  return `${start} – ${end}`;
}

function ProposalEventPreview({ event, href }) {
  const cover = eventCoverImage(event);
  const dateLabel = eventDateLabel(event);
  const place = event.streetAddress || event.location || null;

  return (
    <Link
      href={href}
      className="group block clay-card bg-white overflow-hidden transition-shadow hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gray-900)] focus-visible:ring-offset-2"
    >
      <div className="flex flex-col sm:flex-row sm:min-h-[168px]">
        <div className="relative w-full sm:w-[38%] sm:max-w-[200px] flex-shrink-0 bg-[var(--gray-100)]">
          {cover ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={cover}
              alt=""
              className="w-full aspect-[4/5] sm:aspect-auto sm:absolute sm:inset-0 sm:h-full object-cover"
            />
          ) : (
            <div className="w-full aspect-[4/5] sm:aspect-auto sm:absolute sm:inset-0 sm:min-h-[140px] flex flex-col items-center justify-center gap-2 bg-[linear-gradient(160deg,#f8fafc_0%,#eef2ff_45%,#fdf4ff_100%)]">
              <span className="text-3xl" aria-hidden>
                📅
              </span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--gray-400)]">Event</span>
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-col justify-between p-4 sm:p-5 min-w-0">
          <div>
            <p className="text-[10px] font-bold text-[var(--gray-400)] uppercase tracking-widest mb-1.5">Your event</p>
            <p className="text-base sm:text-[17px] font-display font-bold text-[var(--gray-900)] leading-snug line-clamp-2 group-hover:text-[var(--gray-800)]">
              {event.name}
            </p>

            <ul className="mt-3 space-y-2">
              {dateLabel && (
                <li className="flex items-start gap-2 text-xs text-[var(--gray-600)]">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0 mt-0.5 text-[var(--gray-400)]" aria-hidden>
                    <rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
                  </svg>
                  <span>{dateLabel}</span>
                </li>
              )}
              {place && (
                <li className="flex items-start gap-2 text-xs text-[var(--gray-600)]">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0 mt-0.5 text-[var(--gray-400)]" aria-hidden>
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" /><circle cx="12" cy="10" r="3" />
                  </svg>
                  <span className="line-clamp-2">{place}</span>
                </li>
              )}
            </ul>
          </div>

          <p className="mt-4 text-xs font-semibold text-[var(--gray-800)] inline-flex items-center gap-1 group-hover:gap-2 transition-[gap]">
            View event
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </p>
        </div>
      </div>
    </Link>
  );
}

function formatPrice(cents) {
  if (!cents) return "$0.00";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(cents / 100);
}

function YesNo({ value }) {
  return value ? (
    <span className="flex items-center gap-1 text-[var(--gray-800)] font-medium text-sm">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
      Yes
    </span>
  ) : (
    <span className="flex items-center gap-1 text-[var(--gray-400)] text-sm">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      No
    </span>
  );
}

const CHIP_LABELS = {
  yes: "Yes", no: "No", na: "N/A",
  paid: "Paid Parking",
  indoor: "Indoor", outdoor: "Outdoor",
};

function LogisticChip({ value }) {
  if (!value) return <span className="text-sm text-[var(--gray-300)]">—</span>;
  const filled = value === "yes" || value === "indoor" || value === "outdoor" || value === "paid";
  return (
    <span
      className={`inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-full border ${
        filled
          ? "bg-[var(--gray-900)] text-white border-[var(--gray-900)]"
          : "bg-[var(--gray-50)] text-[var(--gray-600)] border-[var(--gray-200)]"
      }`}
    >
      {CHIP_LABELS[value] ?? value}
    </span>
  );
}

// ─── Status timeline ──────────────────────────────────────────────────────────

function Timeline({ status }) {
  const currentIdx = STATUS_ORDER.indexOf(status === "offer_updated" ? "actions_needed" : status);
  const isExpired  = status === "expired";
  const pct = isExpired ? 0 : Math.round((currentIdx / (STATUS_STEPS.length - 1)) * 100);

  return (
    <>
      {/* Mobile: compact progress bar */}
      <div className="sm:hidden">
        <div className="flex items-start justify-between mb-2.5 gap-2">
          <div>
            <p className="text-sm font-semibold text-[var(--gray-900)]">
              {isExpired ? "Expired" : (STATUS_STEPS[currentIdx]?.label ?? "—")}
            </p>
            {!isExpired && (
              <p className="text-[10px] text-[var(--gray-400)] mt-0.5">Step {currentIdx + 1} of {STATUS_STEPS.length}</p>
            )}
          </div>
        </div>
        <div className="relative h-1.5 w-full bg-[var(--gray-100)] rounded-full">
          <div
            className="absolute inset-y-0 left-0 bg-[var(--gray-900)] rounded-full transition-[width]"
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="flex justify-between mt-2">
          {STATUS_STEPS.map((step, i) => (
            <div
              key={step.key}
              className={`w-2 h-2 rounded-full flex-shrink-0 ${
                i <= currentIdx && !isExpired ? "bg-[var(--gray-900)]" : "bg-[var(--gray-100)]"
              }`}
            />
          ))}
        </div>
      </div>

      {/* Desktop: full horizontal timeline */}
      <div className="hidden sm:block overflow-x-auto pb-2">
        <div className="flex items-center gap-0 min-w-max">
          {STATUS_STEPS.map((step, i) => {
            const done    = i <= currentIdx && !isExpired;
            const current = i === currentIdx && !isExpired;
            const last    = i === STATUS_STEPS.length - 1;

            return (
              <div key={step.key} className="flex items-center flex-1">
                <div className="flex flex-col items-center">
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 transition-all ${
                      done
                        ? current
                          ? "bg-[var(--gray-900)] ring-4 ring-[var(--gray-200)] shadow-[0_0_0_2px_var(--gray-900)]"
                          : "bg-[var(--gray-900)]"
                        : isExpired
                        ? "bg-[var(--gray-200)]"
                        : "bg-[var(--gray-100)] ring-2 ring-[var(--gray-200)]"
                    }`}
                  >
                    {done && !current ? (
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    ) : current ? (
                      <div className="w-2.5 h-2.5 rounded-full bg-white" />
                    ) : null}
                  </div>
                  <p className={`mt-1.5 text-[10px] font-medium text-center leading-tight ${
                    done ? "text-[var(--gray-800)]" : "text-[var(--gray-300)]"
                  }`} style={{ width: 56 }}>
                    {step.label}
                  </p>
                </div>

                {!last && (
                  <div className={`flex-1 h-[2px] mx-1 rounded-full ${
                    i < currentIdx && !isExpired ? "bg-[var(--gray-900)]" : "bg-[var(--gray-200)]"
                  }`} />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}

// ─── Info row ─────────────────────────────────────────────────────────────────

function InfoRow({ label, value, children }) {
  return (
    <div className="flex items-start justify-between gap-3 py-3 border-b border-[var(--gray-50)] last:border-0">
      <span className="text-sm text-[var(--gray-500)] flex-shrink-0 min-w-[90px] sm:min-w-[140px]">{label}</span>
      <span className="text-sm font-medium text-[var(--gray-800)] text-right min-w-0">{children ?? value ?? "—"}</span>
    </div>
  );
}

// ─── Section card ─────────────────────────────────────────────────────────────

function Card({ title, icon, children, className = "" }) {
  return (
    <div className={`clay-card bg-white overflow-hidden ${className}`}>
      <div className="flex items-center gap-2.5 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[var(--gray-100)]">
        {icon && <span className="text-[var(--gray-400)]">{icon}</span>}
        <h3 className="font-semibold text-[var(--gray-900)] text-[15px]">{title}</h3>
      </div>
      <div className="px-4 sm:px-6 py-4 sm:py-5">{children}</div>
    </div>
  );
}

// ─── Tip modal ───────────────────────────────────────────────────────────────

function TipStripeForm({ amountCents, onSuccess, onError }) {
  const stripe   = useStripe();
  const elements = useElements();
  const [ready, setReady]           = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError]           = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!stripe || !elements || !ready || processing) return;
    setProcessing(true);
    setError(null);
    const { error: stripeError, paymentIntent } = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: window.location.href },
      redirect: "if_required",
    });
    if (stripeError) {
      setError(stripeError.message);
      setProcessing(false);
      if (onError) onError(stripeError);
    } else if (paymentIntent?.status === "succeeded") {
      onSuccess(paymentIntent.id);
    } else {
      setError("Payment did not complete. Please try again.");
      setProcessing(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <PaymentElement onReady={() => setReady(true)} options={WALLET_PAYMENT_ELEMENT_OPTIONS} />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        type="submit"
        disabled={!ready || processing}
        className={BTN_PRIMARY_FULL}
      >
        {!ready ? "Loading…" : processing ? "Processing…" : `Send ${formatPrice(amountCents)} tip`}
      </button>
    </form>
  );
}

function TipModal({ booking, inquiry, onClose, onTipPaid }) {
  const [phase, setPhase]           = useState("idle");
  const [selectedTip, setSelectedTip] = useState(0);
  const [intentData, setIntentData] = useState(null);
  const [loading, setLoading]       = useState(false);
  const [error, setError]           = useState(null);

  const baseCents = inquiry?.activeOffer?.totalPriceCents ?? 0;

  async function handleProceed() {
    if (selectedTip <= 0) return;
    setLoading(true);
    setError(null);
    try {
      const data = await addMarketplaceTip({ bookingId: booking.id, tipCents: selectedTip });
      setIntentData(data);
      setPhase("paying");
    } catch (err) {
      setError(err.message ?? "Failed to start tip payment.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSuccess(paymentIntentId) {
    try {
      await confirmMarketplaceTip({
        paymentIntentId: paymentIntentId ?? intentData?.paymentIntentId,
        bookingId:       intentData?.bookingId,
        tipCents:        intentData?.tipCents,
      });
      setPhase("done");
      if (onTipPaid) onTipPaid();
    } catch (err) {
      setError(err.message ?? "Tip confirmed but not recorded. Contact support.");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--gray-100)]">
          <p className="font-semibold text-[var(--gray-900)]">Tip {inquiry?.vendor?.name}</p>
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-[var(--gray-100)] text-[var(--gray-400)]"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        <div className="p-5">
          {phase === "done" ? (
            <div className="text-center py-4 space-y-3">
              <div className="w-12 h-12 rounded-full bg-[var(--gray-900)] flex items-center justify-center mx-auto">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
              </div>
              <div>
                <p className="font-semibold text-[var(--gray-900)]">Tip sent!</p>
                <p className="text-sm text-[var(--gray-500)] mt-0.5">
                  {formatPrice(intentData?.tipCents)} tip payment completed.
                </p>
              </div>
              <button
                onClick={onClose}
                className="w-full py-3 rounded-xl border border-[var(--gray-200)] text-sm font-semibold text-[var(--gray-700)] hover:bg-[var(--gray-50)]"
              >
                Done
              </button>
            </div>
          ) : phase === "paying" && intentData ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-[var(--gray-700)]">Complete tip payment</p>
                <p className="text-lg font-bold text-[var(--gray-900)]">{formatPrice(intentData.tipCents)}</p>
              </div>
              {intentData.devMode ? (
                <DevTipForm amountCents={intentData.tipCents} onSuccess={() => handleSuccess(null)} />
              ) : intentData.clientSecret ? (
                <Elements
                  stripe={stripePromise}
                  options={{
                    clientSecret: intentData.clientSecret,
                    appearance: { theme: "stripe", variables: { colorPrimary: "#111111", borderRadius: "12px", fontFamily: "inherit" } },
                    loader: "auto",
                    paymentMethodOrder: WALLET_FIRST_PAYMENT_METHOD_ORDER,
                  }}
                >
                  <TipStripeForm
                    amountCents={intentData.tipCents}
                    onSuccess={(id) => handleSuccess(id)}
                    onError={(err) => setError(err.message)}
                  />
                </Elements>
              ) : null}
              {error && <p className="text-sm text-red-600">{error}</p>}
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-xs text-[var(--gray-400)]">Processed securely by Stripe.</p>
              <TipSelector subtotalCents={baseCents} onTipChange={(c) => setSelectedTip(c)} />
              {error && <p className="text-sm text-red-600">{error}</p>}
              <button
                onClick={handleProceed}
                disabled={loading || selectedTip <= 0}
                className={BTN_PRIMARY_FULL}
              >
                {loading ? "Preparing…" : selectedTip > 0 ? `Send ${formatPrice(selectedTip)} tip` : "Select a tip amount"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function DevTipForm({ amountCents, onSuccess }) {
  const [processing, setProcessing] = useState(false);
  async function handle() {
    setProcessing(true);
    await new Promise((r) => setTimeout(r, 600));
    onSuccess();
  }
  return (
    <button
      onClick={handle}
      disabled={processing}
      className={BTN_PRIMARY_FULL}
    >
      {processing ? "Simulating…" : `Simulate tip · ${formatPrice(amountCents)}`}
    </button>
  );
}

function ProposalViewToggle({ view, onSelect }) {
  const isChat = view === "chat";
  return (
    <div
      className="clay-mode-toggle clay-mode-toggle--light clay-mode-toggle--ink clay-mode-toggle--2 flex w-full max-w-md"
      style={{ "--toggle-index": isChat ? 1 : 0 }}
      role="tablist"
      aria-label="Proposal or messages"
    >
      <button
        type="button"
        role="tab"
        aria-selected={!isChat}
        onClick={() => onSelect("proposal")}
        className={`py-2.5 px-4 rounded-full text-sm font-semibold transition-colors ${
          !isChat ? "clay-mode-toggle-active" : "clay-mode-toggle-idle"
        }`}
      >
        Proposal
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={isChat}
        onClick={() => onSelect("chat")}
        className={`py-2.5 px-4 rounded-full text-sm font-semibold transition-colors ${
          isChat ? "clay-mode-toggle-active" : "clay-mode-toggle-idle"
        }`}
      >
        Messages
      </button>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

function ProposalDetailViewContent({
  proposalId: proposalIdProp,
  embedded = false,
  view: controlledView,
  onViewChange,
  onBack,
}) {
  const params = useParams();
  const proposalId = proposalIdProp || params?.proposalId;
  const router = useRouter();
  const searchParams = useSearchParams();
  const viewFromUrl =
    controlledView ?? (searchParams.get("view") === "chat" ? "chat" : "proposal");
  const [view, setView] = useState(viewFromUrl);
  const toggleAnchorRef = useRef(null);
  const { user, loading: authLoading } = useAuth();

  useEffect(() => {
    setView(viewFromUrl);
  }, [viewFromUrl]);

  const selectView = useCallback(
    (next) => {
      const nextView = next === "chat" ? "chat" : "proposal";
      setView(nextView);
      if (onViewChange) {
        onViewChange(nextView);
        return;
      }
      const base = `/buyer-dashboard/proposals/${proposalId}`;
      const url = nextView === "chat" ? `${base}?view=chat` : base;
      router.replace(url, { scroll: false });
    },
    [proposalId, router, onViewChange]
  );
  const [inquiry, setInquiry] = useState(null);
  const [event, setEvent]     = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);
  const [showTipModal, setShowTipModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [stripeReady, setStripeReady] = useState(null); // null=loading, true=ready, false=needs onboarding

  async function refreshInquiry() {
    try {
      const inq = await getInquiry(proposalId);
      setInquiry(inq);
    } catch { /* ignore */ }
  }

  useEffect(() => {
    if (authLoading) return;
    if (!user) { router.push("/login"); return; }

    getInquiry(proposalId)
      .then(async (inq) => {
        setInquiry(inq);
        // Prefer full event from inquiry (when API includes it); otherwise fetch
        if (inq?.event?.id && (inq.event.indoorOutdoor !== undefined || inq.event.accessToPower !== undefined || inq.event.description !== undefined)) {
          setEvent(inq.event);
        } else if (inq?.event?.id) {
          try {
            const evt = await getEvent(inq.event.id);
            const resolved = evt?.event ?? evt;
            // Ignore mock fallback objects that aren't this event
            if (resolved?.id && String(resolved.id) === String(inq.event.id)) {
              setEvent(resolved);
            } else {
              setEvent(inq.event);
            }
          } catch {
            setEvent(inq.event);
          }
        }
        getCoordinatorStripeAccount()
          .then((res) => {
            const needsOnboarding = !res?.connected || !!res?.needsOnboarding;
            setStripeReady(!needsOnboarding);
          })
          .catch(() => setStripeReady(false));
      })
      .catch(() => setError("Proposal not found."))
      .finally(() => setLoading(false));
  }, [proposalId, user, authLoading, router]);

  const vendorProfileImage = useVendorProfileImage(inquiry?.vendor?.id, inquiry?.vendor?.profileImage);

  const pageShell = embedded
    ? `flex flex-col flex-1 min-h-0 ${view === "chat" ? "pb-1" : "pb-4"}`
    : `clay-home-experiment min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)] ${
        view === "chat" ? "pb-3" : "pb-24"
      }`;

  if (loading || authLoading) {
    return (
      <div className={pageShell}>
        {!embedded && <ClayHomeChrome />}
        <div className={`${embedded ? "px-4 py-4" : "max-w-4xl mx-auto px-4 py-5 sm:py-8"} space-y-4`}>
          <div className="h-8 bg-[var(--gray-100)] rounded w-48 animate-pulse" />
          <div className="clay-card bg-white h-40 animate-pulse" />
          <div className="clay-card bg-white h-56 animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !inquiry) {
    return (
      <div className={pageShell}>
        {!embedded && <ClayHomeChrome />}
        <div className={`${embedded ? "px-4 py-8" : "max-w-4xl mx-auto px-4 py-12"} text-center`}>
          <p className="text-[var(--error)] mb-4">{error ?? "Proposal not found."}</p>
          {embedded ? (
            <button type="button" onClick={onBack} className="text-sm text-[var(--gray-700)] hover:underline">← Back</button>
          ) : (
            <Link href="/buyer-dashboard" className="text-sm text-[var(--gray-700)] hover:underline">← Back to proposals</Link>
          )}
        </div>
      </div>
    );
  }

  const { vendor, status, activeOffer, initialMessage, createdAt, budgetCents, tipCents, coordinatorType } = inquiry;
  const initial   = vendor?.name?.charAt(0)?.toUpperCase() ?? "V";
  const hasOffer    = activeOffer?.status === "pending";
  const isCancelled = inquiry.marketplaceBooking?.status === "cancelled" || status === "cancelled";
  const isBooked    = (status === "scheduled" || activeOffer?.status === "accepted") && !isCancelled;
  const isExpired = status === "expired";
  const isPaid    = activeOffer?.paymentStatus === "deposit_paid" || activeOffer?.paymentStatus === "fully_paid" || status === "scheduled";
  const canEdit   = !activeOffer && !isPaid && status !== "scheduled" && status !== "completed" && status !== "expired";
  const booking          = inquiry.marketplaceBooking;
  const depositPaid       = booking?.paymentStatus === "deposit_paid";
  const remainingBalanceCents = (activeOffer?.remainingBalanceCents ?? 0) > 0
    ? activeOffer.remainingBalanceCents
    : booking?.securedWithoutDeposit
      ? (activeOffer?.totalPriceCents ?? 0)
      : Math.max((activeOffer?.totalPriceCents ?? 0) - (activeOffer?.depositCents ?? 0), 0);
  const remainingBalanceDue = depositPaid && remainingBalanceCents > 0 && !isCancelled;
  const isCash           = isCoordinatorPaysOffer(activeOffer, coordinatorType);
  const displayTip       = displayTipCents(inquiry);
  const hasPostPaymentTip = (booking?.tipCents ?? 0) > (tipCents ?? 0);
  const canTip           = isPaid && isCash && !!booking && !hasPostPaymentTip && !isCancelled;
  // Deletable only until the vendor views it; cancellable once viewed (any non-terminal state).
  const TERMINAL_STATUSES = ["completed", "expired", "vendor_declined", "cancelled"];
  const canDelete = status === "submitted" && !isCancelled;
  // A booked cancellation is a two-party request; hide the trigger while one is pending.
  const cancelPending = booking?.cancellationState === "requested";
  const canCancel = !canDelete && !isCancelled && !cancelPending && !TERMINAL_STATUSES.includes(status);
  const cancelLabel = booking ? "Request cancellation" : "Cancel proposal";
  const proposalPath = embedded
    ? `/buyer-dashboard?p=${proposalId}`
    : `/buyer-dashboard/proposals/${proposalId}`;
  const payCheckoutHref = `/messages/${inquiry.id}/checkout?returnTo=${encodeURIComponent(proposalPath)}`;
  const payCheckoutLabel = remainingBalanceDue
    ? `Pay ${formatPrice(remainingBalanceCents)}`
    : "Pay now";
  const showPayCheckout =
    remainingBalanceDue || (isBooked && activeOffer?.proposalType === "cash" && !isPaid);
  const hasSecondaryActions = canEdit || canTip || Boolean(vendor?.id);
  const awaitingVendorPay =
    isBooked && activeOffer?.proposalType === "product" && !isPaid && status !== "scheduled";

  async function handleDelete() {
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteInquiry(proposalId);
      if (onBack) onBack();
      else router.push("/buyer-dashboard");
    } catch (err) {
      setDeleteError(err.message ?? "Failed to delete proposal.");
      setDeleting(false);
    }
  }

  return (
    <div className={pageShell}>
      {!embedded && <ClayHomeChrome />}
    <div className={`${embedded ? "flex-1 min-h-0 overflow-y-auto px-4 py-4" : "max-w-4xl mx-auto px-4 py-5 sm:py-8"} space-y-4 sm:space-y-6`}>

      {embedded ? (
        <button
          type="button"
          onClick={onBack}
          className="md:hidden flex items-center gap-1.5 text-sm font-semibold text-[var(--gray-600)] -mt-1 mb-1"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
          All proposals
        </button>
      ) : (
        <div className="flex items-center gap-2 text-sm text-[var(--gray-400)]">
          <Link href="/buyer-dashboard" className="hover:text-[var(--gray-800)] transition-colors">
            Proposals
          </Link>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="9 18 15 12 9 6" />
          </svg>
          <span className="text-[var(--gray-600)] font-medium truncate">{vendor?.name}</span>
        </div>
      )}

      <div ref={toggleAnchorRef} className="scroll-mt-20">
        <ProposalViewToggle view={view} onSelect={selectView} />
      </div>

      <div className={view === "chat" ? "" : "hidden"} aria-hidden={view !== "chat"}>
        <CoordinatorProposalChat
          active={view === "chat"}
          inquiryId={inquiry.id}
          proposalNumber={inquiry.proposalNumber}
          vendorName={vendor?.name}
          vendorId={vendor?.id}
          vendorAvatar={vendor?.profileImage}
          initialMessage={initialMessage}
          submittedAt={createdAt}
        />
      </div>

      <div
        className={`space-y-4 sm:space-y-6 ${view === "proposal" ? "" : "hidden"}`}
        aria-hidden={view !== "proposal"}
      >
      {/* ── Hero card: vendor + status ── */}
      <div className="clay-card bg-white overflow-hidden">
        <div className="p-4 sm:p-6">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center bg-[var(--gray-900)] text-white font-bold text-base sm:text-xl flex-shrink-0 overflow-hidden shadow-xs">
                {vendorProfileImage
                  ? <img src={vendorProfileImage} alt="" className="w-full h-full object-cover" />
                  : initial
                }
              </div>
              <div>
                <h1 className="text-[16px] sm:text-lg font-display font-bold text-[var(--gray-900)] leading-tight">{vendor?.name}</h1>
                {event && <p className="text-[13px] text-[var(--gray-500)] mt-0.5">for {event.name}</p>}
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  {inquiry.origin === "event_application" ? (
                    <>
                      <span className="text-[10px] font-bold uppercase tracking-wide text-[var(--gray-500)]">Application</span>
                      {inquiry.applicationNumber != null && (
                        <span className="text-[11px] font-medium text-[var(--gray-400)] tabular-nums">
                          Application #{inquiry.applicationNumber}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-[10px] font-bold uppercase tracking-wide text-[var(--gray-500)]">Proposal</span>
                  )}
                  <ProposalNumberLabel number={inquiry.proposalNumber} />
                </div>
                <p className="text-[11px] text-[var(--gray-400)] mt-0.5">Submitted {fmtDateTime(createdAt)}</p>
              </div>
            </div>
            <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-3 py-1.5 rounded-full ${statusBadgeClasses(status, { hasOffer, isBooked })}`}>
              <span className="w-1.5 h-1.5 rounded-full bg-current opacity-80" />
              {STATUS_LABEL[status] ?? status}
            </span>
          </div>

          {/* Timeline */}
          {!isExpired && !isCancelled && (
            <div className="mt-5 sm:mt-8 mb-2">
              <Timeline status={status} />
            </div>
          )}

          {isExpired && (
            <div className="mt-5 p-3 rounded-xl bg-[var(--gray-50)] text-sm text-[var(--gray-500)] text-center">
              This proposal has expired with no response from the vendor.
            </div>
          )}
        </div>

        {/* Action bar — compact pills that wrap */}
        <div className="px-4 sm:px-6 pb-4 sm:pb-5 mt-5 pt-4 border-t border-[var(--gray-100)]">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => selectView("chat")} className={BTN_PRIMARY}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>
              </svg>
              Message vendor
            </button>

            {hasOffer && (
              <Link href={`/messages/${inquiry.id}/offer?returnTo=${encodeURIComponent(proposalPath)}`} className={BTN_PRIMARY}>
                Review offer · {formatPrice(activeOffer.totalPriceCents + displayTip)}
              </Link>
            )}

            {showPayCheckout && (
              <Link href={payCheckoutHref} className={BTN_PRIMARY}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/>
                </svg>
                {payCheckoutLabel}
              </Link>
            )}

            {awaitingVendorPay && (
              <span className="inline-flex shrink-0 items-center gap-1.5 h-10 px-3 rounded-full border border-[var(--gray-200)] bg-[var(--gray-50)] text-[var(--gray-600)] text-xs font-semibold">
                Waiting on vendor
              </span>
            )}
          </div>

          {(hasSecondaryActions || canDelete || canCancel) && (
            <div className="flex flex-wrap items-center gap-2 mt-2.5">
              {canEdit && (
                <Link href={`/buyer-dashboard/proposals/${proposalId}/edit`} className={BTN_SECONDARY}>
                  Edit
                </Link>
              )}
              {canTip && (
                <button type="button" onClick={() => setShowTipModal(true)} className={BTN_SECONDARY}>
                  Tip vendor
                </button>
              )}
              {vendor?.id && (
                <Link href={`/store/${vendor.id}`} className={BTN_SECONDARY}>
                  Storefront
                </Link>
              )}
              {canDelete && (
                <button type="button" onClick={() => setShowDeleteModal(true)} className={BTN_DANGER}>
                  Delete
                </button>
              )}
              {canCancel && (
                <button type="button" onClick={() => setShowCancelModal(true)} className={BTN_DANGER}>
                  {cancelLabel}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Finish event details — right under the proposal card so it’s hard to miss ── */}
      {!isCancelled && eventDetailsNeedAttention(event ?? inquiry?.event) && (
        <div className="clay-card bg-white px-4 py-4 flex items-start gap-3">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--gray-700)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0 mt-0.5">
            <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-[var(--gray-900)]">Finish your event details</p>
            <p className="text-xs text-[var(--gray-500)] mt-0.5 leading-relaxed">
              Strongly recommended — power, parking, age group, and similar info help vendors prepare and cut down back-and-forth after booking is confirmed. This reminder stays until those details are added.
            </p>
            <Link
              href={`/events/${(event ?? inquiry?.event).id}/edit?returnTo=${encodeURIComponent(`/buyer-dashboard/proposals/${proposalId}`)}`}
              className="mt-3 inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[var(--gray-900)] text-white text-xs font-semibold hover:bg-[var(--gray-800)] transition-colors"
            >
              Complete event details
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="9 18 15 12 9 6"/>
              </svg>
            </Link>
          </div>
        </div>
      )}

      {/* ── Delete confirmation modal ── */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6">
            <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-4">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/>
              </svg>
            </div>
            <h2 className="text-base font-bold text-[var(--gray-900)] text-center mb-1">Delete this proposal?</h2>
            <p className="text-sm text-[var(--gray-500)] text-center mb-5">
              This will permanently remove your proposal to <strong>{vendor?.name}</strong>. This cannot be undone.
            </p>
            {deleteError && (
              <p className="text-sm text-red-600 text-center mb-4">{deleteError}</p>
            )}
            <div className="flex gap-3">
              <button
                onClick={() => { setShowDeleteModal(false); setDeleteError(null); }}
                disabled={deleting}
                className="flex-1 py-2.5 rounded-xl border border-[var(--gray-200)] text-sm font-semibold text-[var(--gray-700)] hover:bg-[var(--gray-50)] transition-colors disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="flex-1 py-2.5 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 transition-colors disabled:opacity-40"
              >
                {deleting ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Cancel booking modal ── */}
      {showCancelModal && (
        <CancelBookingModal
          inquiry={inquiry}
          booking={booking}
          role="coordinator"
          onClose={() => setShowCancelModal(false)}
          onCancelled={() => { setShowCancelModal(false); refreshInquiry(); }}
        />
      )}

      {/* ── Payout status (held until 3 days after event) ── */}
      {booking && (
        <PaymentDeadlineNotice
          booking={booking}
          role="coordinator"
          payHref={isCash && !isCancelled ? `/messages/${inquiry.id}/checkout` : null}
        />
      )}
      {booking && (
        <PayoutStatusCard booking={booking} role="coordinator" onUpdated={refreshInquiry} />
      )}

      {/* ── Cancellation request banner (pending / declined) ── */}
      {!isCancelled && (
        <CancellationRequestBanner
          inquiry={inquiry}
          booking={booking}
          role="coordinator"
          onChange={refreshInquiry}
        />
      )}

      {/* ── Cancelled banner ── */}
      {isCancelled && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 flex items-start gap-3">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0 mt-0.5">
            <circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>
          </svg>
          <div className="text-sm text-red-700">
            <p className="font-semibold">This {booking ? "booking" : "proposal"} was cancelled{booking?.cancelledByRole ? ` by the ${booking.cancelledByRole}` : ""}.</p>
            {(booking?.refundAmountCents ?? 0) > 0 && (
              <p className="mt-0.5">A refund of {formatPrice(booking.refundAmountCents)} {booking?.refundStatus === "full_refund" ? "(full)" : "(partial)"} is being processed.</p>
            )}
          </div>
        </div>
      )}

      {/* ── Stripe onboarding banner ── */}
      {stripeReady === false && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-4 flex items-start gap-3">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#d97706" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0 mt-0.5">
            <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
          </svg>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-amber-800">Stripe payout account required</p>
            <p className="text-xs text-amber-700 mt-0.5 leading-relaxed">
              To collect vending fees from vendors, you need to complete Stripe onboarding. Fees won&apos;t be paid out until your account is connected.
            </p>
            <Link
              href="/buyer-dashboard/payments"
              className="mt-3 inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 transition-colors"
            >
              Complete Stripe Setup
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="9 18 15 12 9 6"/>
              </svg>
            </Link>
          </div>
        </div>
      )}

      {/* ── Pricing summary ── */}
      {activeOffer?.totalPriceCents > 0 ? (
        activeOffer.proposalType === "product" ? (
          <ECEarningsCard offer={activeOffer} />
        ) : (
          <PricingCard
            offer={activeOffer}
            tipCents={tipCents}
            booking={booking}
            coordinatorType={coordinatorType}
            vendor={vendor}
            inquiryId={proposalId}
            taxAddressKey={`${event?.streetAddress ?? inquiry?.event?.streetAddress ?? ""}|${event?.location ?? inquiry?.event?.location ?? ""}`}
          />
        )
      ) : (budgetCents > 0 || inquiry?.vendingFeeCents > 0 || tipCents > 0 || coordinatorType || event?.vendorLoadIn || event?.vendorLoadOut) && (
        <ProposalDetailsCard
          budgetCents={budgetCents}
          vendingFeeCents={inquiry?.vendingFeeCents}
          tipCents={tipCents}
          coordinatorType={coordinatorType}
          vendor={vendor}
          inquiryId={proposalId}
          taxAddressKey={`${event?.streetAddress ?? inquiry?.event?.streetAddress ?? ""}|${event?.location ?? inquiry?.event?.location ?? ""}`}
          vendorLoadIn={event?.vendorLoadIn}
          vendorLoadOut={event?.vendorLoadOut}
        />
      )}

      {event && (
        <ProposalEventPreview
          event={event}
          href={`/events/${event.id}?returnTo=${encodeURIComponent(`/buyer-dashboard/proposals/${proposalId}`)}`}
        />
      )}

      </div>

      {/* ── Tip modal ── */}
      {showTipModal && (
        <TipModal
          booking={booking}
          inquiry={inquiry}
          onClose={() => setShowTipModal(false)}
          onTipPaid={refreshInquiry}
        />
      )}
    </div>
    </div>
  );
}

function ProposalDetailFallback({ embedded }) {
  const shell = embedded
    ? "flex flex-col flex-1 min-h-0 px-4 py-4"
    : "clay-home-experiment min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)] pb-24";
  return (
    <div className={shell}>
      {!embedded && <ClayHomeChrome />}
      <div className="clay-card bg-white h-40 animate-pulse max-w-4xl mx-auto" />
    </div>
  );
}

export function ProposalDetailView(props) {
  return (
    <Suspense fallback={<ProposalDetailFallback embedded={props.embedded} />}>
      <ProposalDetailViewContent {...props} />
    </Suspense>
  );
}
