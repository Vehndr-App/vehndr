"use client";

import { useEffect, useState } from "react";
import { api } from "../services/api";

export const WELCOME_PROGRESS_PERCENT = 5;
export const SETUP_CHOICE_PROGRESS_PERCENT = 10;

function storageKey(vendorId) {
  return `vehndr_onboarding_progress_${vendorId}`;
}

export function readLocalOnboardingProgress(vendorId) {
  if (typeof window === "undefined" || !vendorId) {
    return { welcomeSeen: false, setupChosen: false };
  }
  try {
    const raw = window.localStorage.getItem(storageKey(vendorId));
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      welcomeSeen: Boolean(parsed.welcomeSeen),
      setupChosen: Boolean(parsed.setupChosen)
    };
  } catch {
    return { welcomeSeen: false, setupChosen: false };
  }
}

function writeLocalOnboardingProgress(vendorId, next) {
  if (typeof window === "undefined" || !vendorId) return;
  window.localStorage.setItem(storageKey(vendorId), JSON.stringify(next));
}

export function rememberOnboardingProgress(vendorId, patch = {}) {
  if (!vendorId) return readLocalOnboardingProgress(vendorId);
  const current = readLocalOnboardingProgress(vendorId);
  const next = {
    welcomeSeen: current.welcomeSeen || Boolean(patch.welcomeSeen) || Boolean(patch.setupChosen),
    setupChosen: current.setupChosen || Boolean(patch.setupChosen)
  };
  writeLocalOnboardingProgress(vendorId, next);

  const body = {};
  if (next.welcomeSeen) body.welcomeSeen = true;
  if (next.setupChosen) body.setupChosen = true;
  if (Object.keys(body).length) {
    api(`/api/vendors/${vendorId}/onboarding`, {
      method: "PATCH",
      body
    }).catch(() => {});
  }

  return next;
}

export function displayOnboardingPercent(onboarding, vendorId) {
  if (!onboarding) return 0;
  if (onboarding.isComplete) return onboarding.percentComplete ?? 100;

  const local = readLocalOnboardingProgress(vendorId);
  const conciergeStatus = onboarding.conciergeSetup?.status;
  const setupChosen =
    local.setupChosen ||
    Boolean(onboarding.setupChosen) ||
    conciergeStatus === "requested" ||
    conciergeStatus === "in_progress" ||
    conciergeStatus === "completed";
  const welcomeSeen = local.welcomeSeen || Boolean(onboarding.welcomeSeen) || setupChosen;
  const earlyPercent = setupChosen
    ? SETUP_CHOICE_PROGRESS_PERCENT
    : welcomeSeen
      ? WELCOME_PROGRESS_PERCENT
      : 0;

  return Math.max(onboarding.percentComplete ?? 0, earlyPercent);
}

export function useDisplayOnboardingPercent(onboarding, vendorId) {
  const [percent, setPercent] = useState(() => {
    if (!onboarding) return 0;
    if (onboarding.isComplete) return onboarding.percentComplete ?? 100;
    return onboarding.percentComplete ?? 0;
  });

  useEffect(() => {
    setPercent(displayOnboardingPercent(onboarding, vendorId));
  }, [onboarding, vendorId]);

  return percent;
}
