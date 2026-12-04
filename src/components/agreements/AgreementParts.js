"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import FormattedText from "../FormattedText";
import { useAuth } from "../../contexts/AuthContext";
import { api } from "../../services/api";
import { getVendorProfile } from "../../services/vendors";

// Shown on every agreement. Mirrors the sentence the server stores with each signature.
export const VEHNDR_TERMS_NOTE =
  "This booking is made through Vehndr and is subject to the Vehndr Terms & Conditions and Privacy Policy. " +
  "If anything in this agreement conflicts with the Vehndr Terms or with Vehndr's payment, fee, or refund rules, " +
  "the Vehndr Terms and rules apply.";

export const DEFAULT_DEPOSIT_TYPE = "non_refundable";

export const POLICY_OPTIONS = [
  {
    value: "non_refundable",
    label: "Non-refundable deposit",
    description: "The deposit is kept if the person who paid cancels. The rest is refundable.",
  },
  {
    value: "refundable",
    label: "Refundable deposit",
    description: "The deposit and the rest are both refundable if a cancellation is agreed.",
  },
];

// Plain-words version of the cancellation policy for an offer.
export function cancellationPolicyText({ depositType, depositCents, proposalType, hasDeposit: hasDepositOverride } = {}) {
  if (proposalType === "both") return "No payment is involved, so there is nothing to refund.";
  const hasDeposit = typeof hasDepositOverride === "boolean" ? hasDepositOverride : Number(depositCents) > 0;
  if (!hasDeposit) {
    return "There is no deposit. Anything paid is refundable if both sides agree to cancel.";
  }
  if ((depositType || DEFAULT_DEPOSIT_TYPE) === "non_refundable") {
    return "The deposit is non-refundable if the person who paid cancels. The rest is refundable. If the other side cancels, the person who paid is refunded in full. A cancellation takes effect when the other side agrees.";
  }
  return "The deposit and the balance are both refundable. A cancellation takes effect when the other side agrees.";
}

// Name recorded with an agreement. Agreeing is one tap; the name comes from the account.
function useSignerName() {
  const { user } = useAuth();
  return (user?.name || "").trim() || user?.email || "Vehndr user";
}

// Is the "signed agreements" switch on? (Admin can flip it on the Fees page.)
export function useAgreementsRequired() {
  const [state, setState] = useState({ loaded: false, required: false });

  useEffect(() => {
    let cancelled = false;
    api("/api/agreement_settings", { cache: "no-store" })
      .then((res) => {
        if (!cancelled) setState({ loaded: true, required: res?.agreementsRequired === true });
      })
      .catch(() => {
        if (!cancelled) setState({ loaded: true, required: false });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}

// Loads the vendor's saved usual cancellation choice (used to start every new offer).
export function useVendorBookingTerms() {
  const { user } = useAuth();
  const vendorId = user?.vendorId;
  const [state, setState] = useState({ loaded: !vendorId, defaultDepositType: null });

  useEffect(() => {
    if (!vendorId) return undefined;
    let cancelled = false;
    getVendorProfile(vendorId)
      .then((vendor) => {
        if (cancelled) return;
        setState({ loaded: true, defaultDepositType: vendor?.defaultDepositType || null });
      })
      .catch(() => {
        if (!cancelled) setState((prev) => ({ ...prev, loaded: true }));
      });
    return () => {
      cancelled = true;
    };
  }, [vendorId]);

  return state;
}

// State for a form that sends an offer. Agreeing happens when the vendor taps the send button.
//   mode:  "new" (fresh offer), "prefill" (new version after changes were requested), "edit" (revising a pending offer)
//   offer: the existing offer for "prefill" / "edit"
export function useOfferAgreementForm({ mode = "new", offer = null, ready = true } = {}) {
  const required = useAgreementsRequired();
  const saved = useVendorBookingTerms();
  const signerName = useSignerName();
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (!initialized && ready && saved.loaded) setInitialized(true);
  }, [initialized, ready, saved.loaded]);

  const active = required.loaded && (required.required || (mode === "edit" && offer?.requiresAgreement === true));

  // Adds the agreement to the offer fields.
  function buildBody(payload) {
    if (!active) return payload;
    return { ...payload, signed_name: signerName, agree: true };
  }

  return {
    active,
    mode,
    initialized,
    savedDepositType: saved.defaultDepositType,
    buildBody,
  };
}

// "By sending, you agree…" line that goes right under a send / accept button.
export function AgreementNotice({ action = "sending this offer", className = "" }) {
  return (
    <p className={`text-xs text-[var(--gray-500)] leading-relaxed ${className}`}>
      By {action}, you agree to the cancellation policy shown and to the{" "}
      <Link href="/terms" target="_blank" className="text-[var(--violet-700)] underline">
        Vehndr Terms &amp; Conditions
      </Link>
      .
    </p>
  );
}

// Live summary of the cancellation policy. Sits right under the price and deposit,
// so the vendor sees what they are promising while they set the deposit.
export function PolicySummary({ agreement, policyText }) {
  if (!agreement?.active) return null;
  return (
    <div className="rounded-xl bg-[var(--violet-50)] border border-[var(--violet-100)] px-3 py-2.5">
      <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--violet-700)] mb-1">
        Cancellation policy both sides agree to
      </p>
      <p className="text-sm text-[var(--gray-700)] leading-relaxed">{policyText}</p>
    </div>
  );
}

// The deposit's cancellation choice: one place, with a plain explanation on each option.
export function DepositPolicyChoice({ value, onChange }) {
  return (
    <div>
      <p className="text-xs font-medium text-[var(--gray-600)] mb-1.5">Cancellation policy for the deposit</p>
      <PolicyPicker value={value} onChange={onChange} />
    </div>
  );
}

// The Vehndr terms note at the bottom of an offer form, just above the send button.
export function OfferAgreementSection({ agreement }) {
  if (!agreement?.active) return null;
  return (
    <div className="bg-white rounded-[var(--radius-xl)] border border-[var(--gray-100)] p-4">
      <p className="text-xs text-[var(--gray-500)] leading-relaxed">{VEHNDR_TERMS_NOTE}</p>
    </div>
  );
}

// Two big radio cards: non-refundable (default) or refundable deposit.
export function PolicyPicker({ value, onChange }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {POLICY_OPTIONS.map((option) => {
        const selected = (value || DEFAULT_DEPOSIT_TYPE) === option.value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            className={`text-left rounded-xl border px-3 py-2.5 transition-colors ${
              selected
                ? "border-[var(--violet-500)] bg-[var(--violet-50)]"
                : "border-[var(--gray-200)] bg-white hover:border-[var(--violet-300)]"
            }`}
          >
            <span className="block text-sm font-semibold text-[var(--gray-900)]">{option.label}</span>
            <span className="block text-xs text-[var(--gray-500)] mt-0.5">{option.description}</span>
          </button>
        );
      })}
    </div>
  );
}

// Read-only version of what is being agreed to.
export function AgreementSummary({ offer, className = "" }) {
  const policy = cancellationPolicyText({
    depositType: offer?.depositType,
    depositCents: offer?.depositCents,
    proposalType: offer?.proposalType,
  });

  return (
    <div className={`space-y-4 ${className}`}>
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--gray-400)] mb-1">Cancellation policy</p>
        <p className="text-sm text-[var(--gray-700)] leading-relaxed">{policy}</p>
      </div>

      {/* Older agreements may still have extra terms */}
      {offer?.additionalTerms ? (
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--gray-400)] mb-1">Additional terms</p>
          <FormattedText text={offer.additionalTerms} className="text-sm text-[var(--gray-700)] leading-relaxed" />
        </div>
      ) : null}

      <p className="text-xs text-[var(--gray-500)] leading-relaxed">{VEHNDR_TERMS_NOTE}</p>
    </div>
  );
}

// Popup for the person responding to an offer: read the agreement, then agree and accept in one tap.
export function SignAgreementModal({
  open,
  title = "Review and accept",
  offer,
  confirmLabel = "Agree & accept",
  busy = false,
  error = null,
  onClose,
  onConfirm,
}) {
  const signerName = useSignerName();
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
      <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white p-5 shadow-xl">
        <h3 className="text-lg font-semibold text-[var(--gray-900)]">{title}</h3>
        <p className="text-sm text-[var(--gray-500)] mt-1 mb-4">
          Read the agreement below. When you accept, both sides are bound by it.
        </p>

        <AgreementSummary offer={offer} className="mb-4" />

        {error && <p className="mb-3 text-sm text-[var(--error)]">{error}</p>}

        <div className="flex gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="flex-1 btn btn-outlined disabled:opacity-50">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirm({ signedName: signerName })}
            disabled={busy}
            className="flex-1 btn btn-gradient disabled:opacity-50"
          >
            {busy ? "Accepting…" : confirmLabel}
          </button>
        </div>
        <AgreementNotice action="accepting" className="mt-3" />
      </div>
    </div>
  );
}

// "View agreement" link shown once an offer has an agreement.
export function AgreementLink({ inquiryId, offer, className = "" }) {
  if (!offer?.requiresAgreement || !inquiryId || !offer?.id) return null;
  return (
    <Link
      href={`/agreements/${inquiryId}/${offer.id}`}
      className={`inline-flex items-center gap-1 text-xs font-semibold text-[var(--violet-700)] hover:text-[var(--violet-800,#5b21b6)] underline-offset-2 hover:underline ${className}`}
    >
      📄 View agreement{offer.fullySigned ? " (signed by both)" : ""}
    </Link>
  );
}
