"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "../../../contexts/AuthContext";
import { useVendorProfileImage } from "../../../hooks/useVendorProfileImage";
import { listMessages, sendMessage, updateInquiryTip } from "../../../services/inquiries";
import { listOffers, createOffer, updateOffer, acceptOffer, declineOffer } from "../../../services/offers";
import { getEvent } from "../../../services/events";
import Link from "next/link";
import {
  AgreementLink,
  AgreementNotice,
  DepositPolicyChoice,
  OfferAgreementSection,
  PolicySummary,
  SignAgreementModal,
  cancellationPolicyText,
  useOfferAgreementForm,
} from "../../../components/agreements/AgreementParts";
import {
  marketplaceChargeTotalCents,
  marketplacePayerFeeCents,
  marketplaceRecipientPayoutCents,
  marketplaceStripeFeeCents,
  marketplaceTaxCents,
} from "../../../utils/marketplacePricing";
import {
  OFFER_EXPIRY_ERROR,
  minimumOfferExpiryValue,
  offerExpiryToIso,
  offerExpiryTooSoon,
  toDatetimeLocalValue,
} from "../../../utils/offerExpiry";
import { prepareImageForUpload, validateFileSize } from "../../../utils/imageResize";

// ─── Constants ────────────────────────────────────────────────────────────────

const STATUS_STEPS = [
  { key: "submitted",      label: "Sent"    },
  { key: "viewed",         label: "Viewed"  },
  { key: "discussed",      label: "Chat"    },
  { key: "actions_needed", label: "Offer"   },
  { key: "offer_updated",  label: "Revised" },
  { key: "scheduled",      label: "Booked"  },
  { key: "completed",      label: "Done"    },
];

const STATUS_ORDER = STATUS_STEPS.map((s) => s.key);

// Photos per chat message, and max size per photo (after shrinking).
const MAX_PHOTOS_PER_MESSAGE = 5;
const MAX_PHOTO_SIZE_MB = 10;

const STATUS_LABELS = {
  submitted:      "Proposal Sent",
  viewed:         "Viewed by Vendor",
  discussed:      "In Discussion",
  actions_needed: "Offer Received",
  offer_updated:  "Offer Revised",
  offer_declined: "Offer Declined",
  scheduled:      "Booked",
  completed:      "Completed",
  expired:        "Expired",
};

const STATUS_LABELS_VENDOR = {
  submitted:      "New Proposal",
  viewed:         "Viewed",
  discussed:      "In Discussion",
  actions_needed: "Offer Sent",
  offer_updated:  "Offer Revised",
  offer_declined: "Offer Declined",
  scheduled:      "Booked",
  completed:      "Completed",
  expired:        "Expired",
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatTime(dateStr) {
  const date     = new Date(dateStr);
  const now      = new Date();
  const diffDays = Math.floor((now - date) / 86400000);
  if (diffDays === 0) return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7)   return date.toLocaleDateString("en-US", { weekday: "short" });
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function shouldShowTimestamp(messages, index) {
  if (index === 0) return true;
  const prev = new Date(messages[index - 1].createdAt);
  const curr = new Date(messages[index].createdAt);
  return curr - prev > 5 * 60 * 1000;
}

function formatPrice(cents) {
  if (!cents && cents !== 0) return "$0.00";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(cents / 100);
}

function dollarsToC(val) {
  const n = parseFloat(val);
  return isNaN(n) ? null : Math.round(n * 100);
}

// ─── Fee preview helpers (mirrors MarketplacePricing in the API) ──────────────
function mpTax(base, collectTax = true)          { return marketplaceTaxCents(base, collectTax); }
function mpCoordFee(base)     { return marketplacePayerFeeCents(base); }
function mpChargeTotal(base, tipCents = 0, collectTax = true) { return marketplaceChargeTotalCents(base, tipCents, collectTax); }
function mpStripeFee(total)   { return marketplaceStripeFeeCents(total); }
function mpVendorPayout(base, tipCents = 0, collectTax = true) { return marketplaceRecipientPayoutCents(base, tipCents, collectTax); }
function mpVendorPayoutWithTip(base, tipCents, collectTax = true) { return mpVendorPayout(base, tipCents, collectTax); }

// Buyer payloads carry vendor.collectTax; the vendor-inbox payload carries it top-level.
function inquiryCollectTax(inquiry) { return (inquiry?.vendor?.collectTax ?? inquiry?.collectTax) !== false; }

function fmtExact(cents) {
  return new Intl.NumberFormat("en-US", {
    style: "currency", currency: "USD",
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  }).format(cents / 100);
}

function fmtEventDate(startRaw, endRaw) {
  if (!startRaw) return null;
  const parse = (r) => new Date(r.includes("T") ? r : r + "T00:00:00");
  const fmt = (d) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  const start = parse(startRaw);
  if (!endRaw) return fmt(start);
  const end = parse(endRaw);
  if (start.toDateString() === end.toDateString()) return fmt(start);
  return `${fmt(start)} – ${fmt(end)}`;
}

// ─── Cost Preview Card — shown before buyer accepts a cash offer ───────────────

function CostPreviewCard({ offer, tipCents = 0, collectTax = true }) {
  const base      = offer.totalPriceCents;
  const coordFee  = mpCoordFee(base);
  const tax       = mpTax(base, collectTax);
  const estTotal  = mpChargeTotal(base, tipCents, collectTax);

  const hasDeposit = offer.depositCents > 0;
  const depositTotal = hasDeposit ? mpChargeTotal(offer.depositCents ?? 0, 0, collectTax) : 0;

  return (
    <div className="rounded-2xl border border-[var(--violet-100)] bg-[var(--violet-50)] overflow-hidden">
      <div className="px-4 py-2.5 border-b border-[var(--violet-100)] flex items-center gap-2">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--violet-600)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
        </svg>
        <p className="text-[11px] font-semibold text-[var(--violet-700)] uppercase tracking-wider">
          What you&apos;ll pay at checkout
        </p>
      </div>

      <div className="px-4 py-3 space-y-1.5">
        <div className="flex justify-between text-xs">
          <span className="text-[var(--violet-600)]">Base service</span>
          <span className="font-semibold text-[var(--gray-800)]">{formatPrice(base)}</span>
        </div>
        <div className="flex justify-between text-xs">
          <span className="text-[var(--violet-600)]">VEHNDR platform fee (10%)</span>
          <span className="font-semibold text-[var(--gray-800)]">{formatPrice(coordFee)}</span>
        </div>
        {tax > 0 && (
          <div className="flex justify-between text-xs">
            <span className="text-[var(--violet-600)]">Tax (8.25%)</span>
            <span className="font-semibold text-[var(--gray-800)]">{formatPrice(tax)}</span>
          </div>
        )}
        <div className="flex justify-between text-xs">
          <span className="text-[var(--violet-500)]">Tip</span>
          {tipCents > 0
            ? <span className="font-semibold text-[var(--violet-700)]">{formatPrice(tipCents)}</span>
            : <span className="text-[var(--gray-400)] italic">Optional · set below</span>
          }
        </div>

        <div className="pt-1.5 mt-0.5 border-t border-[var(--violet-200)]">
          <div className="flex justify-between">
            <span className="text-xs font-bold text-[var(--violet-800)]">
              {hasDeposit ? "Full booking total" : "Est. total due"}
            </span>
            <span className="text-sm font-bold text-[var(--gray-900)]">{fmtExact(estTotal)}</span>
          </div>
          {hasDeposit && (
            <div className="flex justify-between mt-1">
              <span className="text-xs font-semibold text-[var(--violet-700)]">Est. deposit today</span>
              <span className="text-xs font-bold text-[var(--violet-800)]">{fmtExact(depositTotal)}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
// ─────────────────────────────────────────────────────────────────────────────

// ─── Status Badge ─────────────────────────────────────────────────────────────

function StatusBadge({ status, isVendor }) {
  const labels = isVendor ? STATUS_LABELS_VENDOR : STATUS_LABELS;

  const styles = {
    submitted:      "bg-[var(--amber-50)]   text-[var(--amber-700)]",
    viewed:         "bg-[var(--info-50)]    text-[var(--info)]",
    discussed:      "bg-[var(--violet-100)] text-[var(--violet-700)]",
    actions_needed: "bg-[var(--coral-50)]   text-[var(--coral-600)]",
    offer_updated:  "bg-[var(--coral-50)]   text-[var(--coral-600)]",
    offer_declined: "bg-[var(--gray-100)]   text-[var(--gray-500)]",
    scheduled:      "bg-[var(--mint-50)]    text-[var(--mint-700)]",
    completed:      "bg-[var(--mint-50)]    text-[var(--mint-700)]",
    expired:        "bg-[var(--gray-100)]   text-[var(--gray-500)]",
  };

  const dotColors = {
    submitted:      "bg-[var(--amber-500)]",
    viewed:         "bg-[var(--info)]",
    discussed:      "bg-[var(--violet-500)]",
    actions_needed: "bg-[var(--coral-500)]",
    offer_updated:  "bg-[var(--coral-500)]",
    offer_declined: "bg-[var(--gray-400)]",
    scheduled:      "bg-[var(--mint-500)]",
    completed:      "bg-[var(--mint-500)]",
    expired:        "bg-[var(--gray-300)]",
  };

  return (
    <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wide px-2.5 py-1 rounded-full ${styles[status] ?? styles.submitted}`}>
      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${dotColors[status] ?? dotColors.submitted}`} />
      {labels[status] ?? status}
    </span>
  );
}

// ─── Status Timeline ──────────────────────────────────────────────────────────

const STEP_TIMESTAMP_KEY = {
  submitted:      "submittedAt",
  viewed:         "viewedAt",
  discussed:      "discussedAt",
  actions_needed: "actionsNeededAt",
  offer_updated:  "offerUpdatedAt",
  scheduled:      "scheduledAt",
  completed:      "completedAt",
  expired:        "expiredAt",
};

function formatStepTime(dateStr) {
  if (!dateStr) return null;
  const date     = new Date(dateStr);
  const now      = new Date();
  const diffDays = Math.floor((now - date) / 86400000);
  if (diffDays === 0) return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  if (diffDays < 7)   return date.toLocaleDateString("en-US", { weekday: "short" });
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function StatusTimeline({ inquiry }) {
  const status    = inquiry?.status ?? "submitted";
  const isExpired = status === "expired";

  const stepsToRender = isExpired
    ? [
        ...STATUS_STEPS.filter((s) => inquiry?.[STEP_TIMESTAMP_KEY[s.key]]),
        { key: "expired", label: "Expired" },
      ]
    : STATUS_STEPS;

  const currentIndex = stepsToRender.findIndex(
    (s) => s.key === (isExpired ? "expired" : status)
  );

  return (
    <div className="min-w-0 bg-white border-b border-[var(--gray-100)] overflow-x-auto scrollbar-none">
      <div className="flex items-start gap-0 px-5 py-2 min-w-max mx-auto max-w-2xl">
        {stepsToRender.map((step, i) => {
          const ts            = inquiry?.[STEP_TIMESTAMP_KEY[step.key]];
          const reached       = i <= currentIndex;
          const isCurrent     = i === currentIndex;
          const isExpiredStep = step.key === "expired";

          return (
            <div key={step.key} className="flex items-start">
              {i > 0 && (
                <div className={`h-px w-6 flex-shrink-0 mt-[9px] transition-colors duration-500 ${
                  reached
                    ? isExpiredStep ? "bg-[var(--gray-300)]" : "bg-[var(--violet-400)]"
                    : "bg-[var(--gray-200)]"
                }`} />
              )}
              <div className="flex flex-col items-center gap-1">
                <div className={`w-[18px] h-[18px] rounded-full flex items-center justify-center flex-shrink-0 transition-all duration-500 ${
                  isCurrent && isExpiredStep
                    ? "bg-[var(--gray-400)] ring-4 ring-[var(--gray-100)]"
                    : isCurrent
                    ? "bg-[var(--violet-600)] ring-4 ring-[var(--violet-100)]"
                    : reached
                    ? "bg-[var(--violet-500)]"
                    : "bg-[var(--gray-200)]"
                }`}>
                  {reached && !isCurrent && (
                    <svg width="8" height="8" viewBox="0 0 12 12" fill="none">
                      <path d="M2 6l3 3 5-5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                  {isCurrent && isExpiredStep && (
                    <svg width="8" height="8" viewBox="0 0 12 12" fill="none">
                      <path d="M2 2l8 8M10 2l-8 8" stroke="white" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                  )}
                </div>
                <span className={`text-[9px] font-semibold uppercase tracking-widest whitespace-nowrap ${
                  isCurrent && isExpiredStep
                    ? "text-[var(--gray-500)]"
                    : isCurrent
                    ? "text-[var(--violet-600)]"
                    : reached
                    ? "text-[var(--gray-500)]"
                    : "text-[var(--gray-300)]"
                }`}>
                  {step.label}
                </span>
                {reached && ts && (
                  <span className="text-[8px] text-[var(--gray-300)] whitespace-nowrap tabular-nums leading-none">
                    {formatStepTime(ts)}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Offer Card (in message stream) ──────────────────────────────────────────

function OfferCard({ offer, inquiryId }) {
  const statusConfig = {
    pending:  { label: "Awaiting review", style: "bg-[var(--amber-50)] text-[var(--amber-700)]" },
    accepted: { label: "Accepted",        style: "bg-[var(--mint-50)] text-[var(--mint-700)]"   },
    declined: { label: "Declined",        style: "bg-[var(--gray-100)] text-[var(--gray-500)]"  },
    changes_requested: { label: "Changes requested", style: "bg-[var(--violet-50)] text-[var(--violet-700)]" },
  };
  const cfg = statusConfig[offer.status] ?? statusConfig.pending;

  return (
    <div className="my-3 bg-white rounded-2xl overflow-hidden border border-[var(--gray-100)]" style={{ boxShadow: "var(--shadow-card)" }}>
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-[var(--gray-100)]">
        <span className="text-[10px] font-semibold uppercase tracking-widest text-[var(--gray-400)]">
          Offer · v{offer.versionNumber ?? 1}
        </span>
        <span className={`text-[10px] font-semibold px-2.5 py-1 rounded-full tracking-wide ${cfg.style}`}>
          {cfg.label}
        </span>
      </div>
      <div className="px-4 py-3">
        <p className="text-2xl font-bold text-[var(--gray-900)] tracking-tight">{formatPrice(offer.totalPriceCents)}</p>
        {offer.depositCents > 0 && (
          <p className="text-xs text-[var(--gray-400)] mt-0.5">
            {formatPrice(offer.depositCents)} deposit · <span className="capitalize">{offer.depositType?.replace("_", "-")}</span>
          </p>
        )}
        {offer.description && (
          <p className="text-sm text-[var(--gray-500)] mt-2 leading-relaxed">{offer.description}</p>
        )}
        <AgreementLink inquiryId={inquiryId} offer={offer} className="mt-2" />
      </div>
    </div>
  );
}

// ─── Offer Form ───────────────────────────────────────────────────────────────

function OfferForm({ inquiryId, existingOffer, onSaved }) {
  const isRevision = !!existingOffer && existingOffer.status === "pending";

  const [form, setForm] = useState({
    description:   existingOffer?.description ?? "",
    totalPrice:    existingOffer ? (existingOffer.totalPriceCents / 100).toString() : "",
    depositAmount: existingOffer?.depositCents ? (existingOffer.depositCents / 100).toString() : "",
    depositType:   existingOffer?.depositType ?? "non_refundable",
    expiresAt:     existingOffer?.expiresAt ? toDatetimeLocalValue(existingOffer.expiresAt) : "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState(null);

  const agreement = useOfferAgreementForm({
    mode: isRevision ? "edit" : "new",
    offer: isRevision ? existingOffer : null,
  });
  const savedDepositType = agreement.savedDepositType;
  const agreementInitialized = agreement.initialized;

  // A brand-new offer starts with the vendor's usual cancellation choice.
  useEffect(() => {
    if (agreementInitialized && !isRevision && savedDepositType) {
      setForm((prev) => ({ ...prev, depositType: savedDepositType }));
    }
  }, [agreementInitialized, isRevision, savedDepositType]);

  const hasDeposit    = form.depositAmount && parseFloat(form.depositAmount) > 0;
  const totalCents    = dollarsToC(form.totalPrice);
  const depositCents  = hasDeposit ? dollarsToC(form.depositAmount) : null;
  const remainingCents = totalCents && depositCents ? totalCents - depositCents : null;

  function set(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!totalCents || totalCents <= 0)             { setError("Total price is required."); return; }
    if (depositCents && depositCents >= totalCents) { setError("Deposit must be less than total."); return; }
    if (offerExpiryTooSoon(form.expiresAt))         { setError(OFFER_EXPIRY_ERROR); return; }
    setSaving(true);
    setError(null);

    const payload = {
      description:             form.description.trim() || null,
      total_price_cents:       totalCents,
      deposit_cents:           depositCents,
      deposit_type:            hasDeposit ? form.depositType : null,
      remaining_balance_cents: remainingCents,
      expires_at:              offerExpiryToIso(form.expiresAt),
    };

    try {
      const body = agreement.buildBody(payload);
      if (isRevision) {
        await updateOffer(inquiryId, existingOffer.id, body);
      } else {
        await createOffer(inquiryId, body);
      }
      onSaved();
    } catch (err) {
      setError(err.message ?? "Failed to save offer.");
    } finally {
      setSaving(false);
    }
  }

  const inputClass = "w-full px-4 py-3 rounded-xl border border-[var(--gray-200)] bg-[var(--gray-50)] text-base sm:text-sm text-[var(--gray-800)] outline-none focus:border-[var(--violet-400)] focus:bg-white focus:ring-2 focus:ring-[var(--violet-100)] transition-all";
  const labelClass = "block text-[10px] font-semibold uppercase tracking-widest text-[var(--gray-400)] mb-2";
  const minimumExpiryValue = minimumOfferExpiryValue();

  return (
    <form onSubmit={handleSubmit} className="space-y-5">

      {/* Description */}
      <div>
        <label className={labelClass}>
          Description <span className="normal-case font-normal tracking-normal">(optional)</span>
        </label>
        <textarea
          rows={3}
          value={form.description}
          onChange={(e) => set("description", e.target.value)}
          placeholder="What's included, any notes for the customer…"
          className={`${inputClass} resize-none leading-relaxed`}
        />
      </div>

      {/* Total price */}
      <div>
        <label className={labelClass}>
          Total price <span className="text-[var(--coral-500)] normal-case tracking-normal font-normal">*</span>
        </label>
        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-[var(--gray-400)] pointer-events-none">$</span>
          <input
            type="number" min="0" step="0.01"
            value={form.totalPrice}
            onChange={(e) => set("totalPrice", e.target.value)}
            placeholder="0"
            className={`${inputClass} pl-8`}
          />
        </div>
      </div>

      {/* Deposit */}
      <div>
        <label className={labelClass}>
          Deposit <span className="normal-case font-normal tracking-normal">(optional)</span>
        </label>
        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-[var(--gray-400)] pointer-events-none">$</span>
          <input
            type="number" min="0" step="0.01"
            value={form.depositAmount}
            onChange={(e) => set("depositAmount", e.target.value)}
            placeholder="0"
            className={`${inputClass} pl-8`}
          />
        </div>
        {hasDeposit && remainingCents !== null && (
          <p className="text-xs text-[var(--gray-400)] mt-1.5">Remaining balance: {formatPrice(remainingCents)}</p>
        )}
      </div>

      {/* Deposit cancellation policy */}
      {hasDeposit && (
        <DepositPolicyChoice value={form.depositType} onChange={(value) => set("depositType", value)} />
      )}

      <PolicySummary
        agreement={agreement}
        policyText={cancellationPolicyText({
          depositType: form.depositType,
          hasDeposit: !!hasDeposit,
        })}
      />

      {/* Expiry */}
      <div>
        <label className={labelClass}>
          Offer expires <span className="normal-case font-normal tracking-normal">(optional)</span>
        </label>
        <input
          type="datetime-local"
          value={form.expiresAt}
          min={minimumExpiryValue}
          onChange={(e) => set("expiresAt", e.target.value)}
          className={inputClass}
        />
        <p className="text-xs text-[var(--gray-400)] mt-1.5">Earliest expiry is 12 hours from now.</p>
      </div>

      <OfferAgreementSection agreement={agreement} />

      {error && <p className="text-xs text-[var(--error)] font-medium">{error}</p>}

      <button
        type="submit"
        disabled={saving || !form.totalPrice}
        className="w-full py-3.5 rounded-xl text-white text-sm font-semibold tracking-wide active:scale-[0.99] transition-all disabled:opacity-40 disabled:cursor-not-allowed"
        style={{ background: saving || !form.totalPrice ? "var(--gray-400)" : "var(--gradient-vendor)" }}
      >
        {saving
          ? "Sending…"
          : isRevision
          ? (agreement.active ? "Agree & Update Offer →" : "Update Offer →")
          : (agreement.active ? "Agree & Send Offer →" : "Send Offer →")}
      </button>
      {agreement.active && <AgreementNotice action="sending this offer" />}
    </form>
  );
}

// ─── Vendor Offer Panel ───────────────────────────────────────────────────────

function VendorOfferPanel({ inquiryId, offers, onOfferSaved, tipCents = 0 }) {
  const [showForm, setShowForm] = useState(false);
  const activeOffer    = offers.find((o) => o.isActive);
  const previousOffers = offers.filter((o) => !o.isActive);

  useEffect(() => {
    if (offers.length === 0) setShowForm(true);
  }, [offers.length]);

  function handleSaved() {
    setShowForm(false);
    onOfferSaved();
  }

  return (
    <div className="space-y-4">

      {/* Active offer summary */}
      {activeOffer && !showForm && (
        <div className="bg-white rounded-2xl overflow-hidden border border-[var(--gray-100)]" style={{ boxShadow: "var(--shadow-card)" }}>
          <div className="h-1" style={{ background: activeOffer.status === "accepted" ? "linear-gradient(90deg,var(--mint-400),var(--mint-500))" : "var(--gradient-vendor)" }} />

          <div className="px-5 py-4 border-b border-[var(--gray-100)] flex items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-[var(--gray-400)] mb-1">
                Current offer · v{activeOffer.versionNumber}
              </p>
              <p className="text-2xl font-bold text-[var(--gray-900)] tracking-tight">
                {formatPrice(activeOffer.totalPriceCents)}
              </p>
            </div>
            <span className={`text-[10px] font-semibold px-2.5 py-1 rounded-full tracking-wide mt-0.5 ${
              activeOffer.status === "accepted"
                ? "bg-[var(--mint-50)] text-[var(--mint-700)]"
                : activeOffer.status === "declined"
                ? "bg-[var(--gray-100)] text-[var(--gray-500)]"
                : "bg-[var(--amber-50)] text-[var(--amber-700)]"
            }`}>
              {activeOffer.status === "accepted" ? "Accepted"
               : activeOffer.status === "declined" ? "Declined"
               : "Pending"}
            </span>
          </div>

          <div className="px-5 py-4">
            {activeOffer.description && (
              <p className="text-sm text-[var(--gray-500)] leading-relaxed mb-3">{activeOffer.description}</p>
            )}
            {activeOffer.depositCents > 0 && (
              <p className="text-xs text-[var(--gray-400)] mb-3">
                Deposit: {formatPrice(activeOffer.depositCents)} · <span className="capitalize">{activeOffer.depositType?.replace("_", "-")}</span>
              </p>
            )}
            <AgreementLink inquiryId={inquiryId} offer={activeOffer} className="mb-3" />
            {tipCents > 0 && (
              <div className="flex items-center justify-between mb-3 px-3 py-2 rounded-xl bg-[var(--violet-50)] border border-[var(--violet-100)]">
                <span className="text-xs font-semibold text-[var(--violet-700)]">Customer tip</span>
                <span className="text-xs font-bold text-[var(--violet-800)]">{formatPrice(tipCents)}</span>
              </div>
            )}
            <div className="mb-3 px-3 py-2 rounded-xl bg-[var(--gray-50)] border border-[var(--gray-100)]">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-[var(--gray-400)] uppercase tracking-wider font-semibold">Est. your payout</span>
                <span className="text-sm font-bold text-[var(--gray-800)]">
                  ~{formatPrice(mpVendorPayoutWithTip(activeOffer.totalPriceCents, tipCents))}
                </span>
              </div>
              <p className="text-[10px] text-[var(--gray-400)] mt-0.5">
                Base minus vendor fee and Stripe, plus tip (~{fmtExact(mpStripeFee(mpChargeTotal(activeOffer.totalPriceCents, tipCents)))})
              </p>
            </div>
            {activeOffer.status === "pending" && (
              <button
                onClick={() => setShowForm(true)}
                className="w-full py-2.5 rounded-xl border border-[var(--gray-200)] text-sm font-semibold text-[var(--gray-600)] hover:bg-[var(--gray-50)] hover:border-[var(--gray-300)] transition-all"
              >
                Revise Offer
              </button>
            )}
          </div>

          {activeOffer.status === "accepted" && (
            <div className="flex items-center justify-between gap-3 bg-[var(--mint-50)] border-t border-[var(--mint-100)] px-5 py-3">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-[var(--mint-500)] animate-pulse" />
                <p className="text-xs font-semibold text-[var(--mint-700)]">Customer accepted</p>
              </div>
              <span className="text-xs text-[var(--mint-600,#059669)]">Awaiting payment</span>
            </div>
          )}
        </div>
      )}

      {/* Form */}
      {showForm && (
        <div className="bg-white rounded-2xl overflow-hidden border border-[var(--gray-100)]" style={{ boxShadow: "var(--shadow-card)" }}>
          <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--gray-100)]">
            <h3 className="text-sm font-semibold text-[var(--gray-800)]">
              {activeOffer ? "Revise Offer" : "Send an Offer"}
            </h3>
            {activeOffer && (
              <button
                onClick={() => setShowForm(false)}
                className="text-xs text-[var(--gray-400)] hover:text-[var(--gray-600)] transition-colors"
              >
                Cancel
              </button>
            )}
          </div>
          <div className="px-5 py-5">
            <OfferForm inquiryId={inquiryId} existingOffer={activeOffer} onSaved={handleSaved} />
          </div>
        </div>
      )}

      {/* Empty CTA */}
      {!activeOffer && !showForm && (
        <button
          onClick={() => setShowForm(true)}
          className="w-full py-4 rounded-2xl border-2 border-dashed border-[var(--violet-200)] text-sm font-semibold text-[var(--violet-600)] hover:bg-[var(--violet-50)] hover:border-[var(--violet-300)] transition-all"
        >
          + Send an Offer
        </button>
      )}

      {/* Previous versions */}
      {previousOffers.length > 0 && (
        <div className="bg-white rounded-2xl overflow-hidden border border-[var(--gray-100)]" style={{ boxShadow: "var(--shadow-card)" }}>
          <p className="px-5 py-3 text-[10px] font-semibold uppercase tracking-widest text-[var(--gray-400)] border-b border-[var(--gray-100)]">
            Previous versions
          </p>
          <div className="divide-y divide-[var(--gray-50)]">
            {[...previousOffers].reverse().map((offer) => (
              <div key={offer.id} className="px-5 py-3 opacity-50">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[var(--gray-400)]">v{offer.versionNumber} · {formatTime(offer.createdAt)}</span>
                  <span className="text-sm font-semibold text-[var(--gray-600)]">{formatPrice(offer.totalPriceCents)}</span>
                </div>
                {offer.description && (
                  <p className="text-xs text-[var(--gray-400)] mt-0.5 line-clamp-1">{offer.description}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Mobile Offer Panel ───────────────────────────────────────────────────────
// Full-screen scrollable panel for customer offer view on mobile.

function MobileOfferPanel({ inquiry, inquiryId, offers, fetchMessages, fetchOffers, tipCents = 0, onTipUpdate }) {
  const [accepting,          setAccepting]          = useState(false);
  const [showSign,           setShowSign]           = useState(false);
  const [declining,          setDeclining]          = useState(false);
  const [showRequestChanges, setShowRequestChanges] = useState(false);
  const [requestText,        setRequestText]        = useState("");
  const [sendingRequest,     setSendingRequest]     = useState(false);
  const [actionError,        setActionError]        = useState(null);
  const [editingTip,         setEditingTip]         = useState(false);
  const [tipInput,           setTipInput]           = useState("");
  const [savingTip,          setSavingTip]          = useState(false);

  const activeOffer   = offers.find((o) => o.isActive);
  const lastOffer     = offers.length > 0 ? offers.reduce((a, b) => (a.versionNumber > b.versionNumber ? a : b)) : null;
  const offerDeclined = !activeOffer && lastOffer?.status === "declined";
  const offerChangesRequested = !activeOffer && lastOffer?.status === "changes_requested";
  const isExpired     = activeOffer?.expiresAt && new Date(activeOffer.expiresAt) < new Date();
  const isPending     = activeOffer?.status === "pending" && !isExpired;
  const isAccepted    = activeOffer?.status === "accepted";

  const expiryInfo = activeOffer?.expiresAt
    ? (() => {
        const diffMs    = new Date(activeOffer.expiresAt) - new Date();
        if (diffMs <= 0) return { label: "Expired", urgent: true, expired: true };
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays  = Math.floor(diffMs / 86400000);
        if (diffHours < 24) return { label: `Expires in ${diffHours}h`, urgent: true };
        if (diffDays <= 2)  return { label: `Expires in ${diffDays}d`, urgent: true };
        if (diffDays <= 7)  return { label: `${diffDays} days left`, urgent: false };
        return { label: new Date(activeOffer.expiresAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }), urgent: false };
      })()
    : null;

  function startAccept() {
    setActionError(null);
    if (activeOffer?.requiresAgreement) {
      setShowSign(true);
    } else {
      handleAccept();
    }
  }

  async function handleAccept(signedName) {
    if (!activeOffer) return;
    setAccepting(true);
    setActionError(null);
    try {
      await acceptOffer(inquiryId, activeOffer.id, { signedName });
      setShowSign(false);
      await Promise.all([fetchMessages(false), fetchOffers()]);
    } catch (err) {
      setActionError(err.message ?? "Failed to accept offer.");
    } finally {
      setAccepting(false);
    }
  }

  async function handleDecline() {
    if (!activeOffer) return;
    setDeclining(true);
    setActionError(null);
    try {
      await declineOffer(inquiryId, activeOffer.id);
      await Promise.all([fetchMessages(false), fetchOffers()]);
    } catch (err) {
      setActionError(err.message ?? "Failed to decline offer.");
    } finally {
      setDeclining(false);
    }
  }

  async function handleSaveTip() {
    const newCents = Math.round(parseFloat(tipInput || 0) * 100);
    if (isNaN(newCents) || newCents < 0) return;
    if (newCents === tipCents) {
      setEditingTip(false);
      return;
    }
    setSavingTip(true);
    setActionError(null);
    try {
      const result = await onTipUpdate?.(newCents);
      if (result?.requiresVendorReview) {
        setActionError("Tip updated. The vendor needs to review it and send a new offer before you can accept.");
      }
      setEditingTip(false);
    } catch (err) {
      setActionError(err.message ?? "Failed to update tip.");
    } finally {
      setSavingTip(false);
    }
  }

  function handleCancelTip() {
    setTipInput(tipCents > 0 ? (tipCents / 100).toFixed(2) : "");
    setEditingTip(false);
  }

  async function handleSendRequest() {
    const text = requestText.trim();
    if (!text) return;
    setSendingRequest(true);
    setActionError(null);
    try {
      await sendMessage(inquiryId, text);
      await fetchMessages(false);
      setRequestText("");
      setShowRequestChanges(false);
    } catch (err) {
      setActionError(err.message ?? "Failed to send request.");
    } finally {
      setSendingRequest(false);
    }
  }

  const previousOffers = offers.filter((o) => !o.isActive);
  const draftTipCents = Math.round(parseFloat(tipInput || 0) * 100);
  const canSendTip = editingTip && !savingTip && !isNaN(draftTipCents) && draftTipCents >= 0 && draftTipCents !== tipCents;

  return (
    <div className="p-4 pb-28 space-y-4">

      {/* Declined offer state */}
      {offerDeclined && (
        <div className="rounded-2xl border border-[var(--gray-200)] bg-[var(--gray-50)] p-5">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--gray-200)] text-[var(--gray-600)] uppercase tracking-wide">
              Offer Declined
            </span>
          </div>
          <p className="text-2xl font-bold text-[var(--gray-300)] tracking-tight line-through mb-1">
            {formatPrice(lastOffer.totalPriceCents)}
          </p>
          <p className="text-xs text-[var(--gray-500)] leading-relaxed">
            You declined this offer. The vendor can send a new proposal.
          </p>
        </div>
      )}

      {/* No offer yet */}
      {!activeOffer && !offerDeclined && (
        <div className="rounded-2xl border-2 border-dashed border-[var(--gray-200)] p-8 text-center">
          <div className="w-12 h-12 mx-auto mb-4 rounded-xl flex items-center justify-center bg-[var(--violet-50)]">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--violet-500)" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
          </div>
          <p className="text-sm font-semibold text-[var(--gray-700)] mb-1">
            {offerChangesRequested ? "Tip sent for review" : "Proposal sent"}
          </p>
          <p className="text-xs text-[var(--gray-400)] leading-relaxed max-w-xs mx-auto">
            {offerChangesRequested
              ? "The vendor needs to review the updated tip and send a new offer before you can accept."
              : "The vendor will reach out once they've reviewed your proposal. You'll be able to message and receive offers once they reply."}
          </p>
        </div>
      )}

      {/* Offer card */}
      {activeOffer && (
        <div className="bg-white rounded-2xl overflow-hidden border border-[var(--gray-100)]" style={{ boxShadow: "var(--shadow-card)" }}>

          {/* Urgency banner */}
          {isPending && expiryInfo?.urgent && (
            <div className="px-4 py-2.5 bg-[var(--coral-50)] border-b border-[var(--coral-100)] flex items-center gap-2">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--coral-600)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
              </svg>
              <span className="text-[11px] font-semibold text-[var(--coral-700)]">{expiryInfo.label}</span>
            </div>
          )}

          <div className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--violet-100)] text-[var(--violet-700)]">
                v{activeOffer.versionNumber}
              </span>
              {inquiry?.status === "offer_updated" && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--violet-50)] text-[var(--violet-600)]">
                  Revised
                </span>
              )}
            </div>

            <p className={`text-3xl font-bold tracking-tight ${isAccepted ? "text-[var(--mint-700)]" : isExpired ? "text-[var(--gray-400)]" : "text-[var(--gray-900)]"}`}>
              {formatPrice(activeOffer.totalPriceCents)}
            </p>

            {activeOffer.description && (
              <p className="text-sm text-[var(--gray-600)] mt-2 leading-relaxed">{activeOffer.description}</p>
            )}

            <div className="mt-3 space-y-2">
              {activeOffer.depositCents > 0 && (
                <div className="flex justify-between">
                  <span className="text-xs text-[var(--gray-500)]">
                    {activeOffer.depositType === "refundable" ? "Refundable deposit" : "Non-refundable deposit"}
                  </span>
                  <span className="text-xs font-semibold text-[var(--gray-700)]">{formatPrice(activeOffer.depositCents)}</span>
                </div>
              )}
              {activeOffer.remainingBalanceCents > 0 && (
                <div className="flex justify-between">
                  <span className="text-xs text-[var(--gray-500)]">Remaining balance</span>
                  <span className="text-xs font-semibold text-[var(--gray-700)]">{formatPrice(activeOffer.remainingBalanceCents)}</span>
                </div>
              )}
              {expiryInfo && !expiryInfo.expired && (
                <div className="flex justify-between">
                  <span className="text-xs text-[var(--gray-500)]">Offer expires</span>
                  <span className={`text-xs font-semibold ${expiryInfo.urgent ? "text-[var(--coral-600)]" : "text-[var(--gray-700)]"}`}>
                    {expiryInfo.label}
                  </span>
                </div>
              )}
              {activeOffer.proposalType === "cash" && (!inquiry?.marketplaceBooking || inquiry?.marketplaceBooking?.paymentStatus === "pending") && (
                <div className="flex justify-between items-start gap-3 pt-2 border-t border-[var(--gray-100)]">
                  <span className="text-xs text-[var(--gray-500)]">Tip</span>
                  {editingTip ? (
                    <div className="flex flex-col items-end gap-2">
                      <div className="flex items-center gap-1">
                        <span className="text-xs text-[var(--gray-400)]">$</span>
                        <input
                          type="number" min="0" step="0.01"
                          value={tipInput}
                          onChange={(e) => setTipInput(e.target.value)}
                          onKeyDown={(e) => { if (e.key === "Escape") handleCancelTip(); }}
                          autoFocus
                          disabled={savingTip}
                          className="w-20 text-base sm:text-xs text-right px-2 py-1 rounded-lg border border-[var(--violet-300)] bg-white outline-none focus:ring-1 focus:ring-[var(--violet-100)] [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        />
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={handleCancelTip}
                          disabled={savingTip}
                          className="px-2.5 py-1.5 rounded-lg border border-[var(--gray-200)] text-[11px] font-semibold text-[var(--gray-500)] hover:bg-[var(--gray-50)] transition-colors disabled:opacity-50"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={handleSaveTip}
                          disabled={!canSendTip}
                          className="px-2.5 py-1.5 rounded-lg bg-[var(--violet-600)] text-[11px] font-semibold text-white hover:bg-[var(--violet-700)] transition-colors disabled:opacity-40"
                        >
                          {savingTip ? "Sending..." : "Send Revised Tip"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => { setEditingTip(true); setTipInput(tipCents > 0 ? (tipCents / 100).toFixed(2) : ""); }}
                      disabled={savingTip}
                      className="flex items-center gap-1 text-xs font-semibold text-[var(--violet-600)] hover:text-[var(--violet-700)] transition-colors disabled:opacity-50"
                    >
                      {savingTip ? (
                        <span className="text-[var(--gray-400)] font-normal">Saving…</span>
                      ) : tipCents > 0 ? (
                        <>{formatPrice(tipCents)} <span className="text-[10px] text-[var(--gray-400)] font-normal">· edit</span></>
                      ) : (
                        <span className="italic font-normal text-[var(--violet-400)]">Add tip</span>
                      )}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Cost preview — cash pending */}
      {isPending && activeOffer?.proposalType === "cash" && (
        <CostPreviewCard offer={activeOffer} tipCents={tipCents} collectTax={inquiryCollectTax(inquiry)} />
      )}

      {/* Accepted → pay */}
      {isAccepted && activeOffer?.proposalType === "cash" && inquiry?.marketplaceBooking?.paymentStatus === "pending" && (
        <Link
          href={`/messages/${inquiryId}/checkout`}
          className="block w-full py-4 text-center rounded-2xl text-white text-sm font-bold shadow-sm"
          style={{ background: "var(--gradient-vendor)" }}
        >
          Complete Payment →
        </Link>
      )}

      {/* Accepted → awaiting vendor payment */}
      {isAccepted && activeOffer?.proposalType === "product" && inquiry?.marketplaceBooking?.paymentStatus === "pending" && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-[var(--mint-50)] border border-[var(--mint-100)]">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--mint-600)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
          <p className="text-xs font-semibold text-[var(--mint-700)]">Awaiting payment from vendor</p>
        </div>
      )}

      {/* Accepted + paid */}
      {isAccepted && inquiry?.marketplaceBooking?.paymentStatus !== "pending" && inquiry?.marketplaceBooking && (
        <div className="flex items-center gap-3 bg-[var(--mint-50)] rounded-xl px-4 py-3 border border-[var(--mint-100)]">
          <div className="w-8 h-8 rounded-full bg-[var(--mint-100)] flex items-center justify-center flex-shrink-0">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--mint-700)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <div>
            <p className="text-xs font-semibold text-[var(--mint-800)]">Booking confirmed</p>
            <p className="text-xs text-[var(--mint-600)] mt-0.5">Your vendor is booked</p>
          </div>
        </div>
      )}

      <SignAgreementModal
        open={showSign}
        offer={activeOffer}
        busy={accepting}
        error={actionError}
        onClose={() => setShowSign(false)}
        onConfirm={({ signedName }) => handleAccept(signedName)}
      />

      {/* Pending offer actions */}
      {isPending && !showRequestChanges && (
        <div className="space-y-2">
          <button
            onClick={startAccept}
            disabled={accepting || declining}
            className="w-full py-3.5 rounded-xl text-white text-sm font-semibold shadow-sm active:scale-[0.99] transition-all disabled:opacity-40"
            style={{ background: "var(--gradient-vendor)" }}
          >
            {accepting ? "Accepting…" : "Accept Offer"}
          </button>
          <button
            onClick={() => { setShowRequestChanges(true); setActionError(null); }}
            disabled={accepting || declining}
            className="w-full py-2.5 rounded-xl border border-[var(--violet-200)] text-sm font-semibold text-[var(--violet-600)] hover:bg-[var(--violet-50)] transition-all disabled:opacity-40"
          >
            Request Changes
          </button>
          <button
            onClick={handleDecline}
            disabled={declining || accepting}
            className="w-full py-2.5 rounded-xl border border-[var(--gray-200)] text-sm font-semibold text-[var(--gray-500)] hover:bg-[var(--gray-50)] transition-all disabled:opacity-40"
          >
            {declining ? "Declining…" : "Decline"}
          </button>
        </div>
      )}

      {/* Request changes form */}
      {isPending && showRequestChanges && (
        <div className="space-y-3">
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-widest text-[var(--gray-400)] mb-2">
              What would you like changed?
            </label>
            <textarea
              rows={4}
              value={requestText}
              onChange={(e) => setRequestText(e.target.value)}
              placeholder='e.g. "Can you lower the price to $X?" or "I also need setup included…"'
              className="w-full px-4 py-3 rounded-xl border border-[var(--gray-200)] bg-[var(--gray-50)] text-base sm:text-sm text-[var(--gray-800)] outline-none focus:border-[var(--violet-400)] focus:bg-white focus:ring-2 focus:ring-[var(--violet-100)] transition-all resize-none leading-relaxed"
            />
          </div>
          <button
            onClick={handleSendRequest}
            disabled={sendingRequest || !requestText.trim()}
            className="w-full py-3 rounded-xl text-white text-sm font-semibold disabled:opacity-40 transition-all"
            style={{ background: sendingRequest || !requestText.trim() ? "var(--gray-400)" : "var(--gradient-vendor)" }}
          >
            {sendingRequest ? "Sending…" : "Send Request"}
          </button>
          <button
            onClick={() => { setShowRequestChanges(false); setRequestText(""); setActionError(null); }}
            className="w-full py-2 text-xs text-[var(--gray-400)] hover:text-[var(--gray-600)] transition-colors"
          >
            Cancel
          </button>
        </div>
      )}

      {actionError && (
        <p className="text-xs text-[var(--error)] text-center font-medium">{actionError}</p>
      )}

      {/* Proposal details */}
      {inquiry && (
        <div className="bg-[var(--gray-50)] rounded-xl p-4 space-y-3 border border-[var(--gray-100)]">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-[var(--gray-400)]">Proposal Details</p>
          {inquiry.event && (
            <div className="flex items-start gap-2.5">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--gray-400)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 flex-shrink-0">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
              </svg>
              <div>
                <p className="text-[10px] text-[var(--gray-400)]">Event</p>
                <p className="text-xs font-semibold text-[var(--gray-700)]">{inquiry.event.name}</p>
                {(inquiry.event.startDate || inquiry.event.start_date) && (
                  <p className="text-[10px] text-[var(--gray-500)] mt-0.5">{fmtEventDate(inquiry.event.startDate || inquiry.event.start_date, inquiry.event.endDate || inquiry.event.end_date)}</p>
                )}
              </div>
            </div>
          )}
          {inquiry.budgetCents > 0 && (
            <div className="flex items-start gap-2.5">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--gray-400)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 flex-shrink-0">
                <line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
              </svg>
              <div className="flex-1 min-w-0">
                <p className="text-[10px] text-[var(--gray-400)]">Budget</p>
                <p className="text-xs font-semibold text-[var(--gray-700)]">{formatPrice(inquiry.budgetCents)}</p>
              </div>
            </div>
          )}
          {inquiry.initialMessage && (
            <div className="flex items-start gap-2.5">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--gray-400)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 flex-shrink-0">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
              </svg>
              <div>
                <p className="text-[10px] text-[var(--gray-400)]">Your message</p>
                <p className="text-xs text-[var(--gray-600)] leading-relaxed">{inquiry.initialMessage}</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Offer history */}
      {previousOffers.length > 0 && (
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-widest text-[var(--gray-400)] mb-2">Offer History</p>
          <div className="space-y-1.5">
            {[...previousOffers].reverse().map((offer) => (
              <div key={offer.id} className="flex items-center justify-between py-2 px-3 rounded-lg bg-[var(--gray-50)] border border-[var(--gray-100)] opacity-60">
                <span className="text-xs text-[var(--gray-500)]">v{offer.versionNumber}</span>
                <span className="text-xs font-semibold text-[var(--gray-600)]">{formatPrice(offer.totalPriceCents)}</span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded capitalize ${
                  offer.status === "declined"
                    ? "bg-[var(--gray-100)] text-[var(--gray-500)]"
                    : "bg-[var(--amber-50)] text-[var(--amber-700)]"
                }`}>{offer.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Customer Sidebar (desktop only) ─────────────────────────────────────────

function CustomerSidebar({ inquiry, inquiryId, offers, fetchMessages, fetchOffers, tipCents = 0, onTipUpdate }) {
  const [accepting,          setAccepting]          = useState(false);
  const [showSign,           setShowSign]           = useState(false);
  const [declining,          setDeclining]          = useState(false);
  const [showRequestChanges, setShowRequestChanges] = useState(false);
  const [requestText,        setRequestText]        = useState("");
  const [sendingRequest,     setSendingRequest]     = useState(false);
  const [actionError,        setActionError]        = useState(null);
  const [editingTip,         setEditingTip]         = useState(false);
  const [tipInput,           setTipInput]           = useState('');
  const [savingTip,          setSavingTip]          = useState(false);

  const activeOffer   = offers.find((o) => o.isActive);
  const lastOffer     = offers.length > 0 ? offers.reduce((a, b) => (a.versionNumber > b.versionNumber ? a : b)) : null;
  const offerDeclined = !activeOffer && lastOffer?.status === "declined";
  const offerChangesRequested = !activeOffer && lastOffer?.status === "changes_requested";
  const isExpired     = activeOffer?.expiresAt && new Date(activeOffer.expiresAt) < new Date();
  const isPending     = activeOffer?.status === "pending" && !isExpired;
  const isAccepted    = activeOffer?.status === "accepted";

  const expiryInfo = activeOffer?.expiresAt
    ? (() => {
        const diffMs    = new Date(activeOffer.expiresAt) - new Date();
        if (diffMs <= 0) return { label: "Expired", urgent: true, expired: true };
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays  = Math.floor(diffMs / 86400000);
        if (diffHours < 24) return { label: `Expires in ${diffHours}h`, urgent: true };
        if (diffDays <= 2)  return { label: `Expires in ${diffDays}d`, urgent: true };
        if (diffDays <= 7)  return { label: `${diffDays} days left`, urgent: false };
        return { label: new Date(activeOffer.expiresAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }), urgent: false };
      })()
    : null;

  function startAccept() {
    setActionError(null);
    if (activeOffer?.requiresAgreement) {
      setShowSign(true);
    } else {
      handleAccept();
    }
  }

  async function handleAccept(signedName) {
    if (!activeOffer) return;
    setAccepting(true);
    setActionError(null);
    try {
      await acceptOffer(inquiryId, activeOffer.id, { signedName });
      setShowSign(false);
      await Promise.all([fetchMessages(false), fetchOffers()]);
    } catch (err) {
      setActionError(err.message ?? "Failed to accept offer.");
    } finally {
      setAccepting(false);
    }
  }

  async function handleDecline() {
    if (!activeOffer) return;
    setDeclining(true);
    setActionError(null);
    try {
      await declineOffer(inquiryId, activeOffer.id);
      await Promise.all([fetchMessages(false), fetchOffers()]);
    } catch (err) {
      setActionError(err.message ?? "Failed to decline offer.");
    } finally {
      setDeclining(false);
    }
  }

  async function handleSaveTip() {
    const newCents = Math.round(parseFloat(tipInput || 0) * 100);
    if (isNaN(newCents) || newCents < 0) return;
    if (newCents === tipCents) {
      setEditingTip(false);
      return;
    }
    setSavingTip(true);
    setActionError(null);
    try {
      const result = await onTipUpdate?.(newCents);
      if (result?.requiresVendorReview) {
        setActionError("Tip updated. The vendor needs to review it and send a new offer before you can accept.");
      }
      setEditingTip(false);
    } catch (err) {
      setActionError(err.message ?? "Failed to update tip.");
    } finally {
      setSavingTip(false);
    }
  }

  function handleCancelTip() {
    setTipInput(tipCents > 0 ? (tipCents / 100).toFixed(2) : "");
    setEditingTip(false);
  }

  async function handleSendRequest() {
    const text = requestText.trim();
    if (!text) return;
    setSendingRequest(true);
    setActionError(null);
    try {
      await sendMessage(inquiryId, text);
      await fetchMessages(false);
      setRequestText("");
      setShowRequestChanges(false);
    } catch (err) {
      setActionError(err.message ?? "Failed to send request.");
    } finally {
      setSendingRequest(false);
    }
  }

  const previousOffers = offers.filter((o) => !o.isActive);
  const draftTipCents = Math.round(parseFloat(tipInput || 0) * 100);
  const canSendTip = editingTip && !savingTip && !isNaN(draftTipCents) && draftTipCents >= 0 && draftTipCents !== tipCents;

  return (
    <div className="hidden lg:flex flex-col w-80 xl:w-96 flex-shrink-0 border-l border-[var(--gray-100)] overflow-y-auto bg-white">

      {/* Header */}
      <div className="px-5 py-4 border-b border-[var(--gray-100)] flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[var(--gray-900)]">
          {activeOffer ? "Current Offer" : offerDeclined ? "Last Offer" : "Proposal Status"}
        </h3>
        {(activeOffer || offerDeclined) && (
          <span className={`text-[10px] font-semibold px-2.5 py-1 rounded-full tracking-wide ${
            isAccepted
              ? "bg-[var(--mint-50)] text-[var(--mint-700)]"
              : offerDeclined
              ? "bg-[var(--gray-100)] text-[var(--gray-500)]"
              : isPending
              ? "bg-[var(--coral-50)] text-[var(--coral-600)]"
              : "bg-[var(--gray-100)] text-[var(--gray-500)]"
          }`}>
            {isAccepted ? "Accepted ✓" : offerDeclined ? "Declined" : isExpired ? "Expired" : isPending ? "Review Needed" : activeOffer?.status}
          </span>
        )}
      </div>

      <div className="flex-1 p-5 space-y-4 overflow-y-auto">

        {/* Declined offer state */}
        {offerDeclined && (
          <div className="rounded-2xl border border-[var(--gray-200)] bg-[var(--gray-50)] p-5">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--gray-200)] text-[var(--gray-600)] uppercase tracking-wide">
                Offer Declined
              </span>
            </div>
            <p className="text-2xl font-bold text-[var(--gray-300)] tracking-tight line-through mb-1">
              {formatPrice(lastOffer.totalPriceCents)}
            </p>
            <p className="text-xs text-[var(--gray-500)] leading-relaxed">
              You declined this offer. The vendor can send a new proposal.
            </p>
          </div>
        )}

        {/* No offer yet */}
        {!activeOffer && !offerDeclined && (
          <div className="rounded-2xl border-2 border-dashed border-[var(--gray-200)] p-6 text-center">
            <div className="w-10 h-10 mx-auto mb-3 rounded-xl flex items-center justify-center bg-[var(--violet-50)]">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--violet-500)" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
            </div>
            <p className="text-sm font-semibold text-[var(--gray-700)] mb-1">
              {offerChangesRequested ? "Tip sent for review" : "Proposal sent"}
            </p>
            <p className="text-xs text-[var(--gray-400)] leading-relaxed">
              {offerChangesRequested
                ? "The vendor needs to review the updated tip and send a new offer before you can accept."
                : "The vendor will reach out once they've reviewed your proposal. You'll be able to message and receive offers once they reply."}
            </p>
          </div>
        )}

        {/* Offer card */}
        {activeOffer && (
          <div className="bg-[var(--gray-50)] rounded-2xl overflow-hidden border border-[var(--gray-100)]">

            {/* Urgency banner */}
            {isPending && expiryInfo?.urgent && (
              <div className="px-4 py-2 bg-[var(--coral-50)] border-b border-[var(--coral-100)] flex items-center gap-2">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--coral-600)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
                </svg>
                <span className="text-[11px] font-semibold text-[var(--coral-700)]">{expiryInfo.label}</span>
              </div>
            )}

            <div className="p-4">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--violet-100)] text-[var(--violet-700)]">
                  v{activeOffer.versionNumber}
                </span>
                {inquiry?.status === "offer_updated" && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--violet-50)] text-[var(--violet-600)]">
                    Revised
                  </span>
                )}
              </div>

              <p className={`text-3xl font-bold tracking-tight ${isAccepted ? "text-[var(--mint-700)]" : isExpired ? "text-[var(--gray-400)]" : "text-[var(--gray-900)]"}`}>
                {formatPrice(activeOffer.totalPriceCents)}
              </p>

              {activeOffer.description && (
                <p className="text-sm text-[var(--gray-600)] mt-2 leading-relaxed">{activeOffer.description}</p>
              )}

              <div className="mt-3 space-y-1.5">
                {activeOffer.depositCents > 0 && (
                  <div className="flex justify-between">
                    <span className="text-xs text-[var(--gray-500)]">
                      {activeOffer.depositType === "refundable" ? "Refundable deposit" : "Non-refundable deposit"}
                    </span>
                    <span className="text-xs font-semibold text-[var(--gray-700)]">{formatPrice(activeOffer.depositCents)}</span>
                  </div>
                )}
                {activeOffer.remainingBalanceCents > 0 && (
                  <div className="flex justify-between">
                    <span className="text-xs text-[var(--gray-500)]">Remaining balance</span>
                    <span className="text-xs font-semibold text-[var(--gray-700)]">{formatPrice(activeOffer.remainingBalanceCents)}</span>
                  </div>
                )}
                {expiryInfo && !expiryInfo.expired && (
                  <div className="flex justify-between">
                    <span className="text-xs text-[var(--gray-500)]">Offer expires</span>
                    <span className={`text-xs font-semibold ${expiryInfo.urgent ? "text-[var(--coral-600)]" : "text-[var(--gray-700)]"}`}>
                      {expiryInfo.label}
                    </span>
                  </div>
                )}
                {activeOffer.proposalType === "cash" && (!inquiry?.marketplaceBooking || inquiry?.marketplaceBooking?.paymentStatus === "pending") && (
                  <div className="flex justify-between items-start gap-3 pt-2 border-t border-[var(--gray-100)]">
                    <span className="text-xs text-[var(--gray-500)]">Tip</span>
                    {editingTip ? (
                      <div className="flex flex-col items-end gap-2">
                        <div className="flex items-center gap-1">
                          <span className="text-xs text-[var(--gray-400)]">$</span>
                          <input
                            type="number" min="0" step="0.01"
                            value={tipInput}
                            onChange={(e) => setTipInput(e.target.value)}
                            onKeyDown={(e) => { if (e.key === "Escape") handleCancelTip(); }}
                            autoFocus
                            disabled={savingTip}
                            className="w-20 text-base sm:text-xs text-right px-2 py-1 rounded-lg border border-[var(--violet-300)] bg-white outline-none focus:ring-1 focus:ring-[var(--violet-100)] [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          />
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleCancelTip}
                            disabled={savingTip}
                            className="px-2.5 py-1.5 rounded-lg border border-[var(--gray-200)] text-[11px] font-semibold text-[var(--gray-500)] hover:bg-[var(--gray-50)] transition-colors disabled:opacity-50"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={handleSaveTip}
                            disabled={!canSendTip}
                            className="px-2.5 py-1.5 rounded-lg bg-[var(--violet-600)] text-[11px] font-semibold text-white hover:bg-[var(--violet-700)] transition-colors disabled:opacity-40"
                          >
                            {savingTip ? "Sending..." : "Send Revised Tip"}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => { setEditingTip(true); setTipInput(tipCents > 0 ? (tipCents / 100).toFixed(2) : ''); }}
                        disabled={savingTip}
                        className="flex items-center gap-1 text-xs font-semibold text-[var(--violet-600)] hover:text-[var(--violet-700)] transition-colors disabled:opacity-50"
                      >
                        {savingTip ? (
                          <span className="text-[var(--gray-400)] font-normal">Saving…</span>
                        ) : tipCents > 0 ? (
                          <>{formatPrice(tipCents)} <span className="text-[10px] text-[var(--gray-400)] font-normal">· edit</span></>
                        ) : (
                          <span className="italic font-normal text-[var(--violet-400)]">Add tip</span>
                        )}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Accepted → pay (cash: buyer pays vendor) */}
        {isAccepted && activeOffer?.proposalType === "cash" && inquiry?.marketplaceBooking?.paymentStatus === "pending" && (
          <Link
            href={`/messages/${inquiryId}/checkout`}
            className="block w-full py-3.5 text-center rounded-xl text-white text-sm font-bold shadow-sm"
            style={{ background: "var(--gradient-vendor)" }}
          >
            Complete Payment →
          </Link>
        )}

        {/* Accepted → awaiting vendor payment (product: vendor pays organizer) */}
        {isAccepted && activeOffer?.proposalType === "product" && inquiry?.marketplaceBooking?.paymentStatus === "pending" && (
          <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-[var(--mint-50)] border border-[var(--mint-100)]">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--mint-600)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
            <p className="text-xs font-semibold text-[var(--mint-700)]">Awaiting payment from vendor</p>
          </div>
        )}

        {/* Accepted + paid */}
        {isAccepted && inquiry?.marketplaceBooking?.paymentStatus !== "pending" && inquiry?.marketplaceBooking && (
          <div className="flex items-center gap-3 bg-[var(--mint-50)] rounded-xl px-4 py-3 border border-[var(--mint-100)]">
            <div className="w-8 h-8 rounded-full bg-[var(--mint-100)] flex items-center justify-center flex-shrink-0">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--mint-700)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <div>
              <p className="text-xs font-semibold text-[var(--mint-800)]">Booking confirmed</p>
              <p className="text-xs text-[var(--mint-600)] mt-0.5">Your vendor is booked</p>
            </div>
          </div>
        )}

        {/* Cost preview */}
        {isPending && activeOffer?.proposalType === "cash" && (
          <CostPreviewCard offer={activeOffer} tipCents={tipCents} collectTax={inquiryCollectTax(inquiry)} />
        )}

        <SignAgreementModal
          open={showSign}
          offer={activeOffer}
          busy={accepting}
          error={actionError}
          onClose={() => setShowSign(false)}
          onConfirm={({ signedName }) => handleAccept(signedName)}
        />

        {/* Pending offer actions */}
        {isPending && !showRequestChanges && (
          <div className="space-y-2">
            <button
              onClick={startAccept}
              disabled={accepting || declining}
              className="w-full py-3 rounded-xl text-white text-sm font-semibold shadow-sm active:scale-[0.99] transition-all disabled:opacity-40"
              style={{ background: "var(--gradient-vendor)" }}
            >
              {accepting ? "Accepting…" : "Accept Offer"}
            </button>
            <button
              onClick={() => { setShowRequestChanges(true); setActionError(null); }}
              disabled={accepting || declining}
              className="w-full py-2.5 rounded-xl border border-[var(--violet-200)] text-sm font-semibold text-[var(--violet-600)] hover:bg-[var(--violet-50)] transition-all disabled:opacity-40"
            >
              Request Changes
            </button>
            <button
              onClick={handleDecline}
              disabled={declining || accepting}
              className="w-full py-2.5 rounded-xl border border-[var(--gray-200)] text-sm font-semibold text-[var(--gray-500)] hover:bg-[var(--gray-50)] transition-all disabled:opacity-40"
            >
              {declining ? "Declining…" : "Decline"}
            </button>
          </div>
        )}

        {/* Request changes form */}
        {isPending && showRequestChanges && (
          <div className="space-y-3">
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-widest text-[var(--gray-400)] mb-2">
                What would you like changed?
              </label>
              <textarea
                rows={4}
                value={requestText}
                onChange={(e) => setRequestText(e.target.value)}
                placeholder='e.g. "Can you lower the price to $X?" or "I also need setup included…"'
                className="w-full px-4 py-3 rounded-xl border border-[var(--gray-200)] bg-[var(--gray-50)] text-base sm:text-sm text-[var(--gray-800)] outline-none focus:border-[var(--violet-400)] focus:bg-white focus:ring-2 focus:ring-[var(--violet-100)] transition-all resize-none leading-relaxed"
              />
            </div>
            <button
              onClick={handleSendRequest}
              disabled={sendingRequest || !requestText.trim()}
              className="w-full py-3 rounded-xl text-white text-sm font-semibold disabled:opacity-40 transition-all"
              style={{ background: sendingRequest || !requestText.trim() ? "var(--gray-400)" : "var(--gradient-vendor)" }}
            >
              {sendingRequest ? "Sending…" : "Send Request"}
            </button>
            <button
              onClick={() => { setShowRequestChanges(false); setRequestText(""); setActionError(null); }}
              className="w-full py-2 text-xs text-[var(--gray-400)] hover:text-[var(--gray-600)] transition-colors"
            >
              Cancel
            </button>
          </div>
        )}

        {actionError && (
          <p className="text-xs text-[var(--error)] text-center font-medium">{actionError}</p>
        )}

        {/* Proposal details */}
        {inquiry && (
          <div className="bg-[var(--gray-50)] rounded-xl p-4 space-y-3 border border-[var(--gray-100)]">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-[var(--gray-400)]">Proposal Details</p>
            {inquiry.event && (
              <div className="flex items-start gap-2.5">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--gray-400)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 flex-shrink-0">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
                </svg>
                <div>
                  <p className="text-[10px] text-[var(--gray-400)]">Event</p>
                  <p className="text-xs font-semibold text-[var(--gray-700)]">{inquiry.event.name}</p>
                  {(inquiry.event.startDate || inquiry.event.start_date) && (
                    <p className="text-[10px] text-[var(--gray-500)] mt-0.5">{fmtEventDate(inquiry.event.startDate || inquiry.event.start_date, inquiry.event.endDate || inquiry.event.end_date)}</p>
                  )}
                </div>
              </div>
            )}
            {inquiry.budgetCents > 0 && (
              <div className="flex items-start gap-2.5">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--gray-400)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 flex-shrink-0">
                  <line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
                </svg>
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] text-[var(--gray-400)]">Budget</p>
                  <p className="text-xs font-semibold text-[var(--gray-700)]">{formatPrice(inquiry.budgetCents)}</p>
                  <div className="mt-1.5 rounded-lg bg-[var(--violet-50)] border border-[var(--violet-100)] px-2.5 py-2 space-y-1">
                    <p className="text-[10px] font-semibold text-[var(--violet-700)] uppercase tracking-wide">Est. cost if vendor matches budget</p>
                    <div className="space-y-0.5">
                      <div className="flex justify-between text-[10px]">
                        <span className="text-[var(--violet-600)]">Base</span>
                        <span className="text-[var(--gray-700)]">{formatPrice(inquiry.budgetCents)}</span>
                      </div>
                      <div className="flex justify-between text-[10px]">
                        <span className="text-[var(--violet-600)]">VEHNDR fee (10%)</span>
                        <span className="text-[var(--gray-700)]">{formatPrice(mpCoordFee(inquiry.budgetCents))}</span>
                      </div>
                      {mpTax(inquiry.budgetCents, inquiryCollectTax(inquiry)) > 0 && (
                        <div className="flex justify-between text-[10px]">
                          <span className="text-[var(--violet-600)]">Tax (8.25%)</span>
                          <span className="text-[var(--gray-700)]">{formatPrice(mpTax(inquiry.budgetCents, inquiryCollectTax(inquiry)))}</span>
                        </div>
                      )}
                      {(inquiry.tipCents ?? 0) > 0 && (
                        <div className="flex justify-between text-[10px]">
                          <span className="text-[var(--violet-600)]">Tip</span>
                          <span className="text-[var(--gray-700)]">{formatPrice(inquiry.tipCents)}</span>
                        </div>
                      )}
                    </div>
                    <div className="flex justify-between text-[10px] font-bold pt-1 border-t border-[var(--violet-200)]">
                      <span className="text-[var(--violet-800)]">Est. total</span>
                      <span className="text-[var(--violet-900)]">~{formatPrice(mpChargeTotal(inquiry.budgetCents, inquiry.tipCents ?? 0, inquiryCollectTax(inquiry)))}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
            {inquiry.initialMessage && (
              <div className="flex items-start gap-2.5">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--gray-400)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 flex-shrink-0">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                </svg>
                <div>
                  <p className="text-[10px] text-[var(--gray-400)]">Your message</p>
                  <p className="text-xs text-[var(--gray-600)] leading-relaxed">{inquiry.initialMessage}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Offer history */}
        {previousOffers.length > 0 && (
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-[var(--gray-400)] mb-2">Offer History</p>
            <div className="space-y-1.5">
              {[...previousOffers].reverse().map((offer) => (
                <div key={offer.id} className="flex items-center justify-between py-2 px-3 rounded-lg bg-[var(--gray-50)] border border-[var(--gray-100)] opacity-60">
                  <span className="text-xs text-[var(--gray-500)]">v{offer.versionNumber}</span>
                  <span className="text-xs font-semibold text-[var(--gray-600)]">{formatPrice(offer.totalPriceCents)}</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded capitalize ${
                    offer.status === "declined"
                      ? "bg-[var(--gray-100)] text-[var(--gray-500)]"
                      : "bg-[var(--amber-50)] text-[var(--amber-700)]"
                  }`}>{offer.status}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function InquiryThreadPage() {
  const { inquiryId } = useParams();
  const { user }      = useAuth();
  const router        = useRouter();

  const [mobileTab, setMobileTab] = useState("chat");
  const [messages, setMessages] = useState([]);
  const [inquiry,  setInquiry]  = useState(null);
  const [offers,   setOffers]   = useState([]);
  const [eventDetails, setEventDetails] = useState(null);
  const [loading,  setLoading]  = useState(true);
  const [body,     setBody]     = useState("");
  const [sending,  setSending]  = useState(false);
  const [error,    setError]    = useState(null);
  const [photos,   setPhotos]   = useState([]); // [{ id, file, previewUrl }] waiting to send
  const [preparingPhotos, setPreparingPhotos] = useState(false);
  const photoInputRef = useRef(null);
  const hasDraft = body.trim() !== "" || photos.length > 0;

  const bottomRef   = useRef(null);
  const textareaRef = useRef(null);
  const pollRef     = useRef(null);

  const isVendor = inquiry ? inquiry.customer?.id !== user?.id : false;

  const fetchMessages = useCallback(async (scrollToBottom = false) => {
    try {
      const res = await listMessages(inquiryId);
      setMessages(res.messages ?? []);
      if (res.inquiry) setInquiry(res.inquiry);
      if (scrollToBottom) {
        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
      }
    } catch (err) {
      console.error("Failed to fetch messages", err);
    }
  }, [inquiryId]);

  const fetchOffers = useCallback(async () => {
    try {
      const data = await listOffers(inquiryId);
      setOffers(data);
    } catch (err) {
      console.error("Failed to fetch offers", err);
    }
  }, [inquiryId]);

  useEffect(() => {
    if (!user) { router.push("/login"); return; }
    Promise.all([fetchMessages(true), fetchOffers()]).finally(() => setLoading(false));
  }, [user, router, fetchMessages, fetchOffers]);

  useEffect(() => {
    const eventId = inquiry?.event?.id;
    if (!eventId) { setEventDetails(null); return; }
    getEvent(eventId)
      .then((res) => setEventDetails(res?.event ?? res))
      .catch(() => setEventDetails(null));
  }, [inquiry?.event?.id]);

  useEffect(() => {
    pollRef.current = setInterval(() => fetchMessages(false), 4000);
    return () => clearInterval(pollRef.current);
  }, [fetchMessages]);

  function handleBodyChange(e) {
    setBody(e.target.value);
    const ta = e.target;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 120) + "px";
  }

  // Shrink each picked photo in the browser, then add it to the outgoing list.
  async function handlePhotosPicked(e) {
    const picked = Array.from(e.target.files || []);
    e.target.value = "";
    if (picked.length === 0) return;

    const room = MAX_PHOTOS_PER_MESSAGE - photos.length;
    if (room <= 0) {
      setError(`You can attach up to ${MAX_PHOTOS_PER_MESSAGE} photos per message.`);
      return;
    }

    setError(null);
    setPreparingPhotos(true);
    try {
      const toAdd = picked.slice(0, room);
      const shrunk = await Promise.all(
        toAdd.map((file) => prepareImageForUpload(file, { maxWidth: 2000, maxHeight: 2000, quality: 0.8 }))
      );
      const check = shrunk.map((file) => validateFileSize(file, MAX_PHOTO_SIZE_MB));
      const bad = check.find((c) => !c.valid);
      if (bad) setError(bad.message);

      const good = shrunk.filter((_, i) => check[i].valid);
      setPhotos((prev) => [
        ...prev,
        ...good.map((file) => ({ id: `${Date.now()}-${Math.random()}`, file, previewUrl: URL.createObjectURL(file) })),
      ]);
      if (picked.length > room) {
        setError(`Only ${room} more photo${room === 1 ? "" : "s"} fit. The rest were skipped.`);
      }
    } catch {
      setError("Couldn't read that photo. Please try a JPG or PNG.");
    } finally {
      setPreparingPhotos(false);
    }
  }

  function removePhoto(id) {
    const target = photos.find((p) => p.id === id);
    if (target) URL.revokeObjectURL(target.previewUrl);
    setPhotos((prev) => prev.filter((p) => p.id !== id));
  }

  async function handleSend(e) {
    e.preventDefault();
    const text = body.trim();
    const attached = photos;
    if ((!text && attached.length === 0) || sending || preparingPhotos) return;

    setSending(true);
    setError(null);
    setBody("");
    setPhotos([]);
    if (textareaRef.current) textareaRef.current.style.height = "auto";

    const optimistic = {
      id:         `optimistic-${Date.now()}`,
      body:       text,
      images:     attached.map((p) => ({ id: p.id, url: p.previewUrl })),
      senderType: isVendor ? "vendor" : "customer",
      senderId:   user.id,
      senderName: user.name,
      createdAt:  new Date().toISOString(),
      optimistic: true,
    };
    setMessages((prev) => [...prev, optimistic]);
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);

    try {
      await sendMessage(inquiryId, text, attached.map((p) => p.file));
      await fetchMessages(false);
      attached.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    } catch {
      setError("Failed to send. Please try again.");
      setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
      setBody(text);
      setPhotos(attached);
    } finally {
      setSending(false);
    }
  }

  async function handleOfferSaved() {
    await fetchOffers();
    await fetchMessages(false);
  }

  async function handleTipUpdate(newTipCents) {
    try {
      const result = await updateInquiryTip(inquiryId, newTipCents);
      if (result?.inquiry) {
        setInquiry(result.inquiry);
      } else {
        setInquiry((prev) => prev ? { ...prev, tipCents: newTipCents } : prev);
      }
      await Promise.all([fetchOffers(), fetchMessages(false)]);
      return result;
    } catch (err) {
      console.error("Failed to update tip", err);
      throw err;
    }
  }

  const vendorProfileImage = useVendorProfileImage(inquiry?.vendor?.id, inquiry?.vendor?.profileImage);

  const isStaffViewer = user?.role === "coordinator" || user?.role === "admin" || user?.role === "vendor";
  const threadRef = useRef(null);
  const [threadHeight, setThreadHeight] = useState(null);

  useEffect(() => {
    if (!isStaffViewer) return;
    const measure = () => {
      const el = threadRef.current;
      if (!el) return;
      const navEl = document.querySelector("[data-bottom-nav]");
      const navVisible = navEl && getComputedStyle(navEl).display !== "none";
      const navHeight = navVisible ? navEl.getBoundingClientRect().height : 0;
      const top = el.getBoundingClientRect().top + window.scrollY;
      setThreadHeight(Math.max(320, window.innerHeight - top - navHeight));
    };
    measure();
    const t = window.setTimeout(measure, 300);
    window.addEventListener("resize", measure);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("resize", measure);
    };
  }, [isStaffViewer, inquiry?.id]);

  if (!user) return null;

  const status            = inquiry?.status ?? "submitted";
  const activeOffer       = offers.find((o) => o.isActive);
  const lastOffer         = offers.length > 0 ? offers.reduce((a, b) => (a.versionNumber > b.versionNumber ? a : b)) : null;
  const offerDeclined     = !activeOffer && lastOffer?.status === "declined";
  const effectiveStatus   = !isVendor && offerDeclined ? "offer_declined" : status;
  const otherPartyName    = isVendor ? (inquiry?.customer?.name ?? "Customer") : (inquiry?.vendor?.name ?? "Vendor");
  const otherPartyInitial = otherPartyName.charAt(0).toUpperCase();
  const vendorAvatar      = vendorProfileImage || null;
  const customerAvatar    = inquiry?.customer?.profileImage || inquiry?.customer?.avatarUrl || null;
  const otherPartyAvatar  = isVendor ? customerAvatar : vendorAvatar;

  const hasPendingOffer = activeOffer?.status === "pending";

  const isStaff = isStaffViewer;

  return (
    <div
      ref={threadRef}
      className={`flex flex-col ${isStaff ? "" : "h-[calc(100dvh-3.5rem)]"}`}
      style={{
        background: "var(--background)",
        ...(isStaff ? { height: threadHeight ? `${threadHeight}px` : "calc(100dvh - 8.25rem)" } : {}),
      }}
    >

      {/* ── Header ── */}
      <div className="flex-shrink-0 bg-white/90 backdrop-blur-xl border-b border-[var(--gray-100)] sticky top-0 z-40" style={{ boxShadow: "0 1px 0 rgba(0,0,0,0.05)" }}>
        <div className="mx-auto max-w-5xl px-3 sm:px-5 py-2.5 flex items-center gap-2.5">

          {/* Back */}
          <Link
            href={isVendor ? "/dashboard/inquiries" : "/messages"}
            className="tap-scale-sm w-9 h-9 flex-shrink-0 flex items-center justify-center rounded-full hover:bg-[var(--gray-100)] transition-colors"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </Link>

          {/* Avatar */}
          <div className="w-9 h-9 rounded-full flex items-center justify-center bg-[var(--gray-900)] text-white font-bold text-sm flex-shrink-0 overflow-hidden shadow-xs">
            {otherPartyAvatar ? (
              <img src={otherPartyAvatar} alt={otherPartyName} className="w-full h-full object-cover" />
            ) : (
              otherPartyInitial
            )}
          </div>

          {/* Name + status */}
          <div className="flex-1 min-w-0">
            <p className="font-bold text-[var(--gray-900)] text-[14px] truncate leading-tight">{otherPartyName}</p>
            {inquiry && <StatusBadge status={effectiveStatus} isVendor={isVendor} />}
          </div>

          {/* Vendor: accepted badge + view inquiry button */}
          {isVendor && (
            <div className="flex items-center gap-2 flex-shrink-0">
              {activeOffer?.status === "accepted" && (
                <span className="hidden sm:inline-flex text-[10px] font-semibold px-2.5 py-1 rounded-full bg-[var(--mint-50)] text-[var(--mint-700)] tracking-wide">
                  Accepted ✓
                </span>
              )}
              {inquiry && (
                <Link
                  href={`/dashboard/inquiries/${inquiryId}`}
                  className="flex-shrink-0 px-3 py-1.5 rounded-xl border border-[var(--gray-200)] text-xs font-semibold text-[var(--gray-600)] hover:bg-[var(--gray-50)] hover:border-[var(--violet-200)] hover:text-[var(--violet-600)] transition-all"
                >
                  View Inquiry
                </Link>
              )}
            </div>
          )}

          {/* Customer: info link */}
          {!isVendor && inquiry && (
            <Link
              href={`/buyer-dashboard/proposals/${inquiryId}`}
              className="flex-shrink-0 w-9 h-9 flex items-center justify-center rounded-xl hover:bg-[var(--gray-100)] transition-colors text-[var(--gray-400)] hover:text-[var(--violet-600)]"
              title="View proposal details"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
            </Link>
          )}
        </div>

        {/* Status timeline */}
        {inquiry && <StatusTimeline inquiry={inquiry} />}

        {/* Customer: always remind until event details are filled */}
        {!isVendor && eventDetails?.id && (() => {
          const e = eventDetails;
          const noLogistics = !e.indoorOutdoor && !e.accessToPower && !e.accessToWater
            && !e.parkingAvailable && !e.canopyAllowed && !e.wifiAvailability
            && !e.securityPresence && !e.vendorLoadIn && !e.vendorLoadOut;
          const noDesc = !e.description?.trim();
          const defaultAge = !e.ageGroup || e.ageGroup === "All Ages";
          const sparse = noLogistics && noDesc && defaultAge && !e.requiresCoi;
          if (!sparse) return null;
          return (
            <div className="px-4 pb-3">
              <div className="rounded-xl border border-[var(--violet-200)] bg-[var(--violet-50)] px-3.5 py-3 flex items-start gap-2.5">
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-[var(--violet-900)]">Finish your event details</p>
                  <p className="text-[11px] text-[var(--violet-700)] mt-0.5 leading-relaxed">
                    Strongly recommended — more info helps vendors reply faster and cuts back-and-forth after booking.
                  </p>
                  <Link
                    href={`/events/${e.id}/edit?returnTo=${encodeURIComponent(`/messages/${inquiryId}`)}`}
                    className="inline-flex mt-2 text-[11px] font-semibold text-[var(--violet-700)] underline underline-offset-2"
                  >
                    Complete event details
                  </Link>
                </div>
              </div>
            </div>
          );
        })()}
      </div>

      {/* ── Body ── */}
      <div className="flex-1 flex overflow-hidden lg:flex-row">

        {/* ── Messages panel: always on desktop, chat tab on mobile ── */}
        <div className={`flex flex-col flex-1 overflow-hidden ${!isVendor && mobileTab !== "chat" ? "hidden lg:flex" : "flex"}`}>

          {/* Message list */}
          <div className="flex-1 overflow-y-auto">
            <div className="mx-auto max-w-2xl px-4 py-5 space-y-0.5">
              {loading ? (
                <div className="flex justify-center py-16">
                  <div className="w-7 h-7 border-2 border-[var(--violet-400)] border-t-transparent rounded-full animate-spin" />
                </div>
              ) : (
                <>
                  {/* Initial proposal message (stored on inquiry, not always a chat row) */}
                  {inquiry?.initialMessage && !messages.some((m) => m.body === inquiry.initialMessage) && (
                    <div>
                      <div className="flex justify-center my-4">
                        <span className="text-[10px] text-[var(--gray-400)] font-medium px-3 py-1 bg-[var(--gray-100)] rounded-full tracking-wide">
                          {inquiry.submittedAt ? formatTime(inquiry.submittedAt) : "Proposal"}
                        </span>
                      </div>
                      <div className={`flex items-end gap-2 mb-0.5 ${isVendor ? "flex-row" : "flex-row-reverse"}`}>
                        {isVendor && (
                          <div className="w-7 h-7 rounded-full overflow-hidden flex items-center justify-center bg-[var(--gray-900)] text-white text-[10px] font-bold flex-shrink-0 mb-0.5 select-none">
                            {otherPartyAvatar ? (
                              <img src={otherPartyAvatar} alt={otherPartyName} className="w-full h-full object-cover" />
                            ) : (
                              otherPartyInitial
                            )}
                          </div>
                        )}
                        <div className="max-w-[78%] space-y-1">
                          <p className={`text-[10px] font-semibold uppercase tracking-wider ${isVendor ? "text-[var(--gray-400)]" : "text-right text-[var(--violet-300)]"}`}>
                            Proposal
                          </p>
                          <div
                            className={`px-4 py-3 text-[14px] leading-relaxed ${
                              isVendor
                                ? "bg-white text-[var(--gray-800)] border border-[var(--gray-100)] rounded-[18px] rounded-bl-[4px]"
                                : "text-white rounded-[18px] rounded-br-[4px]"
                            }`}
                            style={isVendor
                              ? { boxShadow: "0 1px 4px rgba(0,0,0,0.06)" }
                              : { background: "var(--gray-900)", boxShadow: "0 1px 4px rgba(0,0,0,0.12)" }
                            }
                          >
                            {inquiry.initialMessage}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {messages.length === 0 && !inquiry?.initialMessage && (
                    <div className="text-center py-16">
                      <div className="w-12 h-12 mx-auto mb-4 rounded-2xl flex items-center justify-center" style={{ background: "var(--gradient-browse)" }}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--violet-500)" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                        </svg>
                      </div>
                      <p className="text-sm font-semibold text-[var(--gray-700)]">
                        {isVendor ? "No messages yet" : "Proposal sent"}
                      </p>
                      {isVendor ? (
                        <p className="text-xs text-[var(--gray-400)] mt-1">Start the conversation below.</p>
                      ) : (
                        <p className="text-xs text-[var(--gray-400)] mt-2 leading-relaxed max-w-xs mx-auto">
                          The vendor will reach out once they&apos;ve reviewed your proposal. You&apos;ll be able to message once they reply.
                        </p>
                      )}
                    </div>
                  )}

                  {messages.length === 0 && inquiry?.initialMessage && !isVendor && (
                    <div className="text-center py-8 px-4">
                      <p className="text-xs text-[var(--gray-400)] leading-relaxed max-w-xs mx-auto">
                        The vendor will reach out once they&apos;ve reviewed your proposal. You&apos;ll be able to message once they reply.
                      </p>
                    </div>
                  )}

                  {messages.length === 0 && inquiry?.initialMessage && isVendor && (
                    <div className="text-center py-6 px-4">
                      <p className="text-xs text-[var(--gray-400)]">Reply below to start the conversation.</p>
                    </div>
                  )}

                  {messages.map((msg, i) => {
                    const isOwn = isVendor
                      ? msg.senderType === "vendor"
                      : msg.senderId === user?.id || msg.senderType === "customer";

                    const showTime = shouldShowTimestamp(messages, i);
                    const isOfferContextMessage =
                      activeOffer && msg.senderType === "vendor" && i === messages.length - 2;

                    return (
                      <div key={msg.id}>
                        {showTime && (
                          <div className="flex justify-center my-4">
                            <span className="text-[10px] text-[var(--gray-400)] font-medium px-3 py-1 bg-[var(--gray-100)] rounded-full tracking-wide">
                              {formatTime(msg.createdAt)}
                            </span>
                          </div>
                        )}

                        <div className={`flex items-end gap-2 mb-0.5 ${isOwn ? "flex-row-reverse" : "flex-row"}`}>
                          {!isOwn && (
                            <div className="w-7 h-7 rounded-full overflow-hidden flex items-center justify-center bg-[var(--gray-900)] text-white text-[10px] font-bold flex-shrink-0 mb-0.5 select-none">
                              {otherPartyAvatar ? (
                                <img src={otherPartyAvatar} alt={otherPartyName} className="w-full h-full object-cover" />
                              ) : (
                                otherPartyInitial
                              )}
                            </div>
                          )}

                          <div
                            className={`max-w-[78%] text-[14px] leading-relaxed whitespace-pre-wrap ${
                              msg.images?.length > 0 && !msg.body ? "p-1.5" : "px-4 py-3"
                            } ${
                              isOwn
                                ? "text-white rounded-[18px] rounded-br-[4px]"
                                : "bg-white text-[var(--gray-800)] border border-[var(--gray-100)] rounded-[18px] rounded-bl-[4px]"
                            } ${msg.optimistic ? "opacity-50" : ""}`}
                            style={isOwn
                              ? { background: "var(--gray-900)", boxShadow: "0 1px 4px rgba(0,0,0,0.12)" }
                              : { boxShadow: "0 1px 4px rgba(0,0,0,0.06)" }
                            }
                          >
                            {msg.images?.length > 0 && (
                              <div className={`flex flex-col gap-1.5 ${msg.body ? "mb-2" : ""}`}>
                                {msg.images.map((img) => (
                                  <a key={img.id} href={img.url} target="_blank" rel="noopener noreferrer" className="block">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={img.url}
                                      alt="Photo sent in chat"
                                      className="rounded-xl max-h-64 max-w-full w-auto object-cover"
                                    />
                                  </a>
                                ))}
                              </div>
                            )}
                            {msg.body}
                          </div>
                        </div>

                        {isOfferContextMessage && activeOffer && (
                          <div className="ml-9">
                            <OfferCard offer={activeOffer} inquiryId={inquiryId} />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </>
              )}
              <div className="pt-4 pb-2 text-center">
                <p className="text-[10px] text-[var(--gray-300)]">
                  © {new Date().getFullYear()} Vehndr&nbsp;·&nbsp;
                  <Link href="/terms" className="hover:text-[var(--gray-500)] transition-colors">Terms</Link>
                  &nbsp;·&nbsp;
                  <Link href="/privacy" className="hover:text-[var(--gray-500)] transition-colors">Privacy</Link>
                </p>
              </div>
              <div ref={bottomRef} />
            </div>
          </div>

          {/* Send error */}
          {error && (
            <div className="mx-auto max-w-2xl w-full px-4">
              <p className="text-xs text-[var(--error)] text-center py-2 font-medium">{error}</p>
            </div>
          )}

          {/* Composer */}
          {!isVendor && inquiry && ["submitted", "viewed"].includes(status) ? (
            <div className="flex-shrink-0 bg-white/90 backdrop-blur-xl border-t border-[var(--gray-100)]">
              <div className="mx-auto max-w-2xl px-4 py-3">
                <div className="flex items-start gap-3 px-4 py-3 rounded-2xl bg-[var(--amber-50)] border border-[var(--amber-100)]">
                  <span className="w-2 h-2 rounded-full bg-[var(--amber-500)] animate-pulse flex-shrink-0 mt-1.5" />
                  <p className="text-[13px] text-[var(--amber-700)] font-medium leading-snug">
                    {status === "submitted"
                      ? "Proposal sent — chat opens after the vendor reviews and replies."
                      : "Vendor viewed your proposal — chat opens once they reply."}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-shrink-0 bg-white/90 backdrop-blur-xl border-t border-[var(--gray-100)]" style={{ boxShadow: "0 -1px 0 rgba(0,0,0,0.04)" }}>
              {photos.length > 0 && (
                <div className="mx-auto max-w-2xl px-3 pt-2.5 flex gap-2 overflow-x-auto">
                  {photos.map((p) => (
                    <div key={p.id} className="relative flex-shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.previewUrl} alt="Photo to send" className="w-16 h-16 rounded-xl object-cover border border-[var(--gray-200)]" />
                      <button
                        type="button"
                        onClick={() => removePhoto(p.id)}
                        aria-label="Remove photo"
                        className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[var(--gray-800)] text-white text-xs leading-none flex items-center justify-center"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <form onSubmit={handleSend} className="mx-auto max-w-2xl px-3 py-2.5 flex items-end gap-2">
                {(
                  <>
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={handlePhotosPicked}
                    />
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      disabled={sending || preparingPhotos || photos.length >= MAX_PHOTOS_PER_MESSAGE}
                      aria-label="Attach photos"
                      title="Attach photos"
                      className="tap-scale flex-shrink-0 w-11 h-11 rounded-full flex items-center justify-center text-[var(--gray-500)] hover:bg-[var(--gray-100)] transition-all disabled:opacity-30"
                    >
                      {preparingPhotos ? (
                        <div className="w-4 h-4 border-2 border-[var(--violet-500)] border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                          <circle cx="8.5" cy="8.5" r="1.5" />
                          <polyline points="21 15 16 10 5 21" />
                        </svg>
                      )}
                    </button>
                  </>
                )}
                <textarea
                  ref={textareaRef}
                  rows={1}
                  value={body}
                  onChange={handleBodyChange}
                  placeholder="Message…"
                  className="flex-1 resize-none rounded-2xl border border-[var(--gray-200)] bg-[var(--gray-50)] px-4 py-3 text-[16px] sm:text-[14px] text-[var(--gray-800)] placeholder:text-[var(--gray-400)] outline-none focus:border-[var(--violet-300)] focus:bg-white focus:ring-2 focus:ring-[var(--violet-100)] transition-all leading-relaxed overflow-hidden"
                  style={{ minHeight: "44px" }}
                />
                <button
                  type="submit"
                  disabled={!hasDraft || sending || preparingPhotos}
                  className="tap-scale flex-shrink-0 w-11 h-11 rounded-full flex items-center justify-center text-white transition-all disabled:opacity-30"
                  style={{
                    background: hasDraft ? "var(--gray-900)" : "var(--gray-300)",
                    boxShadow: hasDraft ? "0 2px 8px rgba(0,0,0,0.16)" : "none",
                  }}
                >
                  {sending ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="22" y1="2" x2="11" y2="13" />
                      <polygon points="22 2 15 22 11 13 2 9 22 2" />
                    </svg>
                  )}
                </button>
              </form>
            </div>
          )}
        </div>

        {/* ── Mobile Offer Tab Panel ── */}
        {!isVendor && mobileTab === "offer" && (
          <div className="lg:hidden flex flex-col flex-1 overflow-y-auto bg-[var(--gray-50)]">
            <MobileOfferPanel
              inquiry={inquiry}
              inquiryId={inquiryId}
              offers={offers}
              fetchMessages={fetchMessages}
              fetchOffers={fetchOffers}
              tipCents={inquiry?.tipCents ?? 0}
              onTipUpdate={handleTipUpdate}
            />
          </div>
        )}

        {/* ── Desktop customer sidebar ── */}
        {!isVendor && (
          <CustomerSidebar
            inquiry={inquiry}
            inquiryId={inquiryId}
            offers={offers}
            fetchMessages={fetchMessages}
            fetchOffers={fetchOffers}
            tipCents={inquiry?.tipCents ?? 0}
            onTipUpdate={handleTipUpdate}
          />
        )}
      </div>

      {/* ── Mobile bottom tab bar ── */}
      {isVendor && (
        <div
          className="lg:hidden flex-shrink-0 bg-white/95 backdrop-blur-xl border-t border-[var(--gray-100)]"
          style={{ boxShadow: "0 -2px 16px rgba(0,0,0,0.06)" }}
        >
          <div className="flex h-[52px] gap-1.5 px-3 py-1.5">
            <button
              type="button"
              className="tap-scale-sm flex-1 flex items-center justify-center gap-2 rounded-xl text-[13px] font-semibold bg-[var(--gray-900)] text-white shadow-sm"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
              Chat
            </button>
            <Link
              href={`/dashboard/inquiries/${inquiryId}`}
              className="tap-scale-sm flex-1 flex items-center justify-center gap-2 rounded-xl text-[13px] font-semibold text-[var(--gray-500)] hover:bg-[var(--gray-100)] transition-all duration-150"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                <polyline points="14 2 14 8 20 8"/>
                <line x1="16" y1="13" x2="8" y2="13"/>
              </svg>
              Offer
            </Link>
          </div>
        </div>
      )}
      {!isVendor && (
        <div
          className={`lg:hidden flex-shrink-0 bg-white/95 backdrop-blur-xl border-t border-[var(--gray-100)] ${isStaff ? "" : "footer-safe"}`}
          style={{ boxShadow: "0 -2px 16px rgba(0,0,0,0.06)" }}
        >
          <div className="flex h-[52px] gap-1.5 px-3 py-1.5">
            {/* Chat tab */}
            <button
              onClick={() => setMobileTab("chat")}
              className={`tap-scale-sm flex-1 flex items-center justify-center gap-2 rounded-xl text-[13px] font-semibold transition-all duration-150 ${
                mobileTab === "chat"
                  ? "bg-[var(--gray-900)] text-white shadow-sm"
                  : "text-[var(--gray-500)] hover:bg-[var(--gray-100)]"
              }`}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
              Chat
            </button>

            {/* Offer tab */}
            <button
              onClick={() => setMobileTab("offer")}
              className={`tap-scale-sm flex-1 flex items-center justify-center gap-2 rounded-xl text-[13px] font-semibold transition-all duration-150 relative ${
                mobileTab === "offer"
                  ? "bg-[var(--gray-900)] text-white shadow-sm"
                  : hasPendingOffer
                  ? "bg-[var(--coral-50)] text-[var(--coral-600)] border border-[var(--coral-100)]"
                  : "text-[var(--gray-500)] hover:bg-[var(--gray-100)]"
              }`}
            >
              {hasPendingOffer && mobileTab !== "offer" && (
                <span className="absolute top-1.5 right-3 w-2 h-2 rounded-full bg-[var(--coral-500)] animate-pulse" />
              )}
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                <polyline points="14 2 14 8 20 8"/>
                <line x1="16" y1="13" x2="8" y2="13"/>
              </svg>
              {hasPendingOffer ? "Offer!" : "Offer"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
