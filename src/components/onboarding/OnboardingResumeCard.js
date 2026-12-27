"use client";

import Link from "next/link";
import { STEP_LABELS } from "../../constants/vendorOnboardingSteps";
import { useDisplayOnboardingPercent } from "../../utils/onboardingProgress";

export default function OnboardingResumeCard({ onboarding, vendorId, className = "" }) {
  const percent = useDisplayOnboardingPercent(onboarding, vendorId);

  if (!onboarding) return null;

  if (onboarding.isComplete) {
    return (
      <div className={`clay-card bg-white px-4 py-3 ${className}`}>
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-[var(--gray-900)] truncate">
              Profile complete ✓
            </h3>
            <p className="text-xs text-[var(--gray-500)] mt-0.5 truncate">
              You can update your setup anytime.
            </p>
          </div>
          <Link
            href="/dashboard/setup"
            className="shrink-0 inline-flex items-center justify-center rounded-lg border border-[var(--gray-200)] bg-white text-[var(--gray-900)] h-8 px-3 text-[11px] font-semibold shadow-sm hover:bg-[var(--gray-50)] transition-colors"
          >
            Review setup
          </Link>
        </div>
      </div>
    );
  }

  const waitingOnSetup = onboarding.conciergeSetup?.status === "requested" || onboarding.conciergeSetup?.status === "in_progress";
  const nextLabel = waitingOnSetup
    ? "Usually 1 to 3 business days. You can still fill out your profile."
    : (STEP_LABELS[onboarding.currentStep] || "Continue setup");

  return (
    <div className={`clay-card bg-white px-4 py-3 ${className}`}>
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[var(--gray-900)] truncate">
              {waitingOnSetup ? "We’re setting up your profile" : "Finish setup"}
            </h3>
            <span className="text-xs font-semibold text-[var(--gray-900)] tabular-nums shrink-0">
              {percent}%
            </span>
          </div>
          <p className={`text-xs text-[var(--gray-500)] mt-0.5 ${waitingOnSetup ? "" : "truncate"}`}>
            {waitingOnSetup ? nextLabel : `Next: ${nextLabel}`}
          </p>
          <div className="h-1.5 rounded-full bg-[var(--gray-100)] overflow-hidden mt-2">
            <div
              className="h-full rounded-full bg-[var(--gray-900)] transition-all"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>
        <Link
          href="/dashboard/setup"
          className="shrink-0 inline-flex items-center justify-center rounded-lg bg-[var(--gray-900)] text-white h-8 px-3 text-[11px] font-semibold shadow-sm hover:bg-[var(--gray-800)] transition-colors"
        >
          Resume
        </Link>
      </div>
    </div>
  );
}
