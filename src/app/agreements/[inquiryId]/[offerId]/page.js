"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import AuthGate from "../../../../components/AuthGate";
import FormattedText from "../../../../components/FormattedText";
import { getOfferAgreement } from "../../../../services/offers";
import { cancellationPolicyText } from "../../../../components/agreements/AgreementParts";

const money = (cents) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format((cents || 0) / 100);

function formatDate(value, withTime = false) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-US", withTime
    ? { month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }
    : { month: "long", day: "numeric", year: "numeric" });
}

export default function AgreementPage() {
  return (
    <AuthGate allowedRoles={["vendor", "coordinator", "customer", "admin"]}>
      <AgreementInner />
    </AuthGate>
  );
}

function Section({ title, children }) {
  return (
    <section className="py-4 border-t border-[var(--gray-100)] first:border-t-0">
      <h2 className="text-[11px] font-bold uppercase tracking-widest text-[var(--gray-400)] mb-2">{title}</h2>
      {children}
    </section>
  );
}

function AgreementInner() {
  const { inquiryId, offerId } = useParams();
  const [agreement, setAgreement] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getOfferAgreement(inquiryId, offerId)
      .then(setAgreement)
      .catch((err) => setError(err?.message || "We couldn't load this agreement."))
      .finally(() => setLoading(false));
  }, [inquiryId, offerId]);

  if (loading) return <div className="p-8 text-sm text-[var(--gray-500)]">Loading agreement…</div>;

  if (error || !agreement) {
    return (
      <div className="p-8 text-center">
        <p className="text-sm text-[var(--error)] mb-3">{error || "Agreement not found."}</p>
        <Link href={`/messages/${inquiryId}`} className="text-sm text-[var(--violet-600)] underline">
          Back to conversation
        </Link>
      </div>
    );
  }

  const signatures = agreement.signatures || [];
  const vendorSig = signatures.find((s) => s.role === "vendor");
  const coordinatorSig = signatures.find((s) => s.role === "coordinator");
  const isFree = agreement.proposalType === "both";

  return (
    <div className="min-h-screen bg-[var(--gray-50)] py-6 print:bg-white print:py-0">
      <div className="max-w-2xl mx-auto px-4 print:px-0">
        <div className="flex items-center justify-between mb-4 print:hidden">
          <Link href={`/messages/${inquiryId}`} className="text-sm text-[var(--gray-500)] hover:text-[var(--gray-700)]">
            ← Back
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="btn btn-outlined text-sm"
          >
            Print / Save as PDF
          </button>
        </div>

        <article className="bg-white rounded-2xl border border-[var(--gray-100)] p-6 sm:p-8 print:border-0 print:p-0 print:rounded-none">
          <header className="pb-4">
            <p className="text-xs font-bold uppercase tracking-widest text-[var(--violet-600)]">Vehndr</p>
            <h1 className="text-2xl font-bold text-[var(--gray-900)] mt-1">Booking Agreement</h1>
            <p className="text-sm text-[var(--gray-500)] mt-1">
              Version {agreement.versionNumber} ·{" "}
              {agreement.fullySigned ? "Signed by both sides" : "Waiting for signatures"}
            </p>
          </header>

          <Section title="Between">
            <p className="text-sm text-[var(--gray-800)]">
              <strong>{agreement.vendorName || "Vendor"}</strong> (vendor) and{" "}
              <strong>{agreement.coordinatorName || "Event organizer"}</strong> (organizer)
            </p>
          </Section>

          {agreement.event && (
            <Section title="Event">
              <p className="text-sm font-medium text-[var(--gray-800)]">{agreement.event.name}</p>
              {(agreement.event.startDate || agreement.event.location) && (
                <p className="text-sm text-[var(--gray-600)] mt-0.5">
                  {[formatDate(agreement.event.startDate), agreement.event.location].filter(Boolean).join(" · ")}
                </p>
              )}
            </Section>
          )}

          {agreement.description && (
            <Section title="What's included">
              <FormattedText text={agreement.description} className="text-sm text-[var(--gray-700)] leading-relaxed" />
            </Section>
          )}

          <Section title="Price">
            {isFree ? (
              <p className="text-sm text-[var(--gray-700)]">No payment is involved in this booking.</p>
            ) : (
              <dl className="text-sm space-y-1">
                <div className="flex justify-between">
                  <dt className="text-[var(--gray-600)]">Total</dt>
                  <dd className="font-semibold text-[var(--gray-900)]">{money(agreement.totalPriceCents)}</dd>
                </div>
                {agreement.depositCents > 0 && (
                  <>
                    <div className="flex justify-between">
                      <dt className="text-[var(--gray-600)]">
                        Deposit ({agreement.depositType === "refundable" ? "refundable" : "non-refundable"})
                      </dt>
                      <dd className="text-[var(--gray-800)]">{money(agreement.depositCents)}</dd>
                    </div>
                    {agreement.remainingBalanceCents > 0 && (
                      <div className="flex justify-between">
                        <dt className="text-[var(--gray-600)]">Remaining balance</dt>
                        <dd className="text-[var(--gray-800)]">{money(agreement.remainingBalanceCents)}</dd>
                      </div>
                    )}
                  </>
                )}
              </dl>
            )}
          </Section>

          <Section title="Cancellation policy">
            <p className="text-sm text-[var(--gray-700)] leading-relaxed">
              {cancellationPolicyText({
                depositType: agreement.depositType,
                depositCents: agreement.depositCents,
                proposalType: agreement.proposalType,
              })}
            </p>
          </Section>

          {agreement.additionalTerms && (
            <Section title="Additional terms">
              <FormattedText text={agreement.additionalTerms} className="text-sm text-[var(--gray-700)] leading-relaxed" />
            </Section>
          )}

          {agreement.termsPdf?.name && (
            <Section title="PDF contract">
              {agreement.termsPdf.url ? (
                <a
                  href={agreement.termsPdf.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-medium text-[var(--violet-700)] underline"
                >
                  📄 {agreement.termsPdf.name}
                </a>
              ) : (
                <p className="text-sm text-[var(--gray-700)]">📄 {agreement.termsPdf.name}</p>
              )}
              <p className="text-xs text-[var(--gray-500)] mt-1">
                This PDF is part of the agreement. Open it from this page to read or print it.
              </p>
            </Section>
          )}

          <Section title="Vehndr terms">
            <p className="text-sm text-[var(--gray-700)] leading-relaxed">{agreement.platformClause}</p>
          </Section>

          <Section title="Signatures">
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                { label: "Vendor", sig: vendorSig },
                { label: "Organizer", sig: coordinatorSig },
              ].map(({ label, sig }) => (
                <div key={label} className="rounded-xl border border-[var(--gray-200)] p-3">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--gray-400)]">{label}</p>
                  {sig ? (
                    <>
                      <p className="text-lg italic text-[var(--gray-900)] mt-1" style={{ fontFamily: "Georgia, serif" }}>
                        {sig.signedName}
                      </p>
                      <p className="text-xs text-[var(--gray-500)] mt-1">Signed {formatDate(sig.signedAt, true)}</p>
                    </>
                  ) : (
                    <p className="text-sm text-[var(--gray-400)] mt-2">Not signed yet</p>
                  )}
                </div>
              ))}
            </div>
            <p className="text-xs text-[var(--gray-400)] mt-3">
              Signed electronically on Vehndr by typing a name and agreeing to these terms.
            </p>
          </Section>
        </article>
      </div>
    </div>
  );
}
