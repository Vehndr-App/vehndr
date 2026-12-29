"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "../../contexts/AuthContext";
import {
  fetchEventApplicationForm,
  saveEventVendorApplicationDraft,
  submitEventVendorApplication,
} from "../../services/eventApplications";
import { resolveVendorArrangement } from "../../utils/vendorDeal";

function centsFromDollars(v) {
  if (v === "" || v == null) return 0;
  const n = parseFloat(String(v).replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

function dollarsFromCents(c) {
  if (!c) return "";
  return (c / 100).toFixed(2);
}

export default function VendorEventApplyPanel({
  eventId,
  event,
  onApplied,
  applyReturnPath = "",
  autoOpenForm = false,
}) {
  const { user } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [form, setForm] = useState(null);
  const [answers, setAnswers] = useState({});
  const [photoFiles, setPhotoFiles] = useState({});
  const [openingDollars, setOpeningDollars] = useState("");
  const [openingDescription, setOpeningDescription] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");

  const arrangement = useMemo(
    () => form?.vendorArrangement || resolveVendorArrangement(event),
    [form, event]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchEventApplicationForm(eventId);
      setForm(data);
      const initial = {};
      (data.prefill || []).forEach((p) => {
        initial[p.questionId] = {
          body: p.body ?? "",
          photoUrls: p.photoUrls ?? [],
        };
      });
      if (data.application?.answers) {
        data.application.answers.forEach((a) => {
          initial[a.questionId || a.label] = {
            body: a.body ?? "",
            photoUrls: a.photoUrls ?? [],
          };
        });
      }
      setAnswers(initial);
      if (data.application?.openingAmountCents) {
        setOpeningDollars(dollarsFromCents(data.application.openingAmountCents));
      }
      if (data.application?.openingDescription) {
        setOpeningDescription(data.application.openingDescription);
      }
      if (data.application?.status === "draft") {
        setShowForm(true);
      }
    } catch (e) {
      const msg = e.message || "Could not load application form.";
      const generic =
        msg.includes("500") ||
        /internal server error/i.test(msg) ||
        msg === "Request failed with 500";
      setError(
        generic
          ? "We couldn't load the application form. Please refresh the page and try again."
          : msg
      );
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    if (user?.role === "vendor") load();
  }, [user, load]);

  useEffect(() => {
    if (!autoOpenForm || user?.role !== "vendor" || loading || !form) return;
    const existing = form.application;
    if (existing && existing.status !== "withdrawn" && !form.editable) return;
    setShowForm(true);
  }, [autoOpenForm, user, loading, form]);

  function setAnswer(questionId, patch) {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: { ...(prev[questionId] || { body: "", photoUrls: [] }), ...patch },
    }));
  }

  function buildPayloadAnswers() {
    const questions = form?.questions || [];
    return questions.map((q) => ({
      questionId: q.id,
      body: answers[q.id]?.body ?? "",
      photoUrls: answers[q.id]?.photoUrls ?? [],
    }));
  }

  async function handleSaveDraft() {
    if (busy || !form) return;
    setBusy(true);
    setError(null);
    setSaveMessage("");
    try {
      const res = await saveEventVendorApplicationDraft(eventId, {
        openingAmountCents: arrangement === "no_fees" ? 0 : centsFromDollars(openingDollars),
        openingDescription,
        answers: buildPayloadAnswers(),
        photoFilesByQuestion: photoFiles,
      });
      onApplied?.(res.application);
      setForm((prev) => (prev ? { ...prev, application: res.application } : prev));
      setSaveMessage("Progress saved. Come back anytime to finish and submit.");
      setShowForm(true);
    } catch (err) {
      setError(err.message || "Could not save your progress.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (busy || !form) return;
    if (!openingDescription.trim()) {
      setError("Please describe what's included in your offer.");
      return;
    }
    setBusy(true);
    setError(null);
    setSaveMessage("");
    try {
      const res = await submitEventVendorApplication(eventId, {
        openingAmountCents: arrangement === "no_fees" ? 0 : centsFromDollars(openingDollars),
        openingDescription,
        answers: buildPayloadAnswers(),
        photoFilesByQuestion: photoFiles,
      });
      onApplied?.(res.application);
      const inquiryId = res.application?.inquiryId;
      if (inquiryId) {
        router.push(`/dashboard/inquiries?p=${inquiryId}`);
      }
    } catch (err) {
      setError(err.message || "Could not submit application.");
    } finally {
      setBusy(false);
    }
  }

  if (!event?.acceptingVendors) return null;
  if (event.vendorApplicationUrl) {
    return (
      <a
        href={event.vendorApplicationUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-2 rounded-full bg-[var(--gray-900)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-black"
      >
        Apply on organizer&apos;s site ↗
      </a>
    );
  }

  if (user?.role !== "vendor") {
    const redirect = encodeURIComponent(applyReturnPath || `/events/${eventId}?apply=1`);
    return (
      <div className="rounded-xl border border-black/10 bg-white/90 px-4 py-4 text-center">
        <p className="text-sm font-bold text-[var(--gray-900)]">Apply as a vendor</p>
        <p className="mt-1 text-xs text-[var(--gray-600)]">
          Sign in with a vendor account (or create one) to submit your application for this event.
        </p>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <Link
            href={`/login?redirect=${redirect}`}
            className="rounded-full bg-[var(--gray-900)] px-5 py-2 text-xs font-semibold text-white hover:bg-black"
          >
            Sign in
          </Link>
          <Link
            href={`/register?role=vendor&redirect=${redirect}`}
            className="rounded-full border border-black/15 bg-white px-5 py-2 text-xs font-semibold text-[var(--gray-900)] hover:bg-[var(--gray-50)]"
          >
            Create vendor account
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return <p className="text-sm text-[var(--gray-500)]">Loading application…</p>;
  }

  if (error && !form) {
    return (
      <div className="space-y-2">
        <p className="text-sm text-[var(--error)]">{error}</p>
        <button
          type="button"
          onClick={() => load()}
          className="text-sm font-semibold text-[var(--gray-800)] underline"
        >
          Try again
        </button>
      </div>
    );
  }

  const existing = form?.application;
  if (existing && existing.status !== "withdrawn" && !form.editable) {
    return (
      <div className="rounded-xl border border-black/10 bg-white/85 px-4 py-3 space-y-2">
        <p className="text-xs font-semibold uppercase text-[var(--gray-400)]">Your application</p>
        <p className="text-sm font-bold text-[var(--gray-900)]">
          Application #{existing.applicationNumber} · <span className="capitalize">{existing.status}</span>
        </p>
        {existing.inquiryId && (
          <button
            type="button"
            onClick={() => router.push(`/dashboard/inquiries?p=${existing.inquiryId}`)}
            className="text-sm font-semibold text-[var(--gray-800)] underline"
          >
            Open in Inquiries →
          </button>
        )}
      </div>
    );
  }

  const priceLabel =
    arrangement === "charges_fees"
      ? "Vending fee you'll pay"
      : arrangement === "hiring_vendor"
        ? "Your price to work this event"
        : null;

  return (
    <div className="border-t border-black/5 pt-4">
      {!showForm && !existing ? (
        <button
          type="button"
          onClick={() => setShowForm(true)}
          className="rounded-full bg-[var(--gray-900)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-black"
        >
          Apply here
        </button>
      ) : !showForm && existing?.status === "draft" ? (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[var(--gray-500)]">
            You have a saved draft for this event.
          </p>
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="rounded-full bg-[var(--gray-900)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-black"
          >
            Continue application
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <p className="text-sm font-semibold text-[var(--gray-800)]">
            {existing?.status === "draft"
              ? "Finish your application"
              : existing
                ? "Update your application"
                : "Vendor application"}
          </p>
          {existing?.status === "draft" ? (
            <p className="text-xs text-[var(--gray-500)]">
              Save progress anytime, then submit when you&apos;re ready.
            </p>
          ) : null}
          {saveMessage ? <p className="text-xs font-semibold text-emerald-700">{saveMessage}</p> : null}

          {(form?.questions || []).length === 0 ? (
            <p className="text-xs leading-relaxed text-[var(--gray-500)]">
              The organizer hasn&apos;t added extra questions yet. You can still apply with your price and what&apos;s
              included below.
            </p>
          ) : null}

          {(form?.questions || []).map((q) => (
            <div key={q.id} className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--gray-700)]">
                {q.label}
                {q.required ? " *" : ""}
              </label>
              {q.questionType === "photos" ? (
                <div className="space-y-2">
                  {(answers[q.id]?.photoUrls || []).length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {answers[q.id].photoUrls.map((url) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img key={url} src={url} alt="" className="h-16 w-16 rounded-lg object-cover" />
                      ))}
                    </div>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => {
                      const files = Array.from(e.target.files || []).slice(0, 5);
                      setPhotoFiles((prev) => ({ ...prev, [q.id]: files }));
                    }}
                    className="text-xs"
                  />
                </div>
              ) : q.questionType === "short_text" ? (
                <input
                  type="text"
                  value={answers[q.id]?.body ?? ""}
                  onChange={(ev) => setAnswer(q.id, { body: ev.target.value })}
                  className="w-full rounded-xl border border-black/10 bg-white px-3.5 py-2.5 text-sm"
                />
              ) : (
                <textarea
                  rows={3}
                  value={answers[q.id]?.body ?? ""}
                  onChange={(ev) => setAnswer(q.id, { body: ev.target.value })}
                  className="w-full rounded-xl border border-black/10 bg-white px-3.5 py-2.5 text-sm"
                />
              )}
            </div>
          ))}

          {priceLabel && (
            <div>
              <label className="text-xs font-semibold text-[var(--gray-700)]">{priceLabel} *</label>
              <div className="relative mt-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--gray-400)]">$</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={openingDollars}
                  onChange={(e) => setOpeningDollars(e.target.value)}
                  className="w-full rounded-xl border border-black/10 bg-white py-2.5 pl-7 pr-3 text-sm"
                />
              </div>
            </div>
          )}

          <div>
            <label className="text-xs font-semibold text-[var(--gray-700)]">What&apos;s included in your offer *</label>
            <textarea
              rows={3}
              value={openingDescription}
              onChange={(e) => setOpeningDescription(e.target.value)}
              placeholder="Hours, staff, menu, setup, power needs covered, etc."
              className="mt-1 w-full rounded-xl border border-black/10 bg-white px-3.5 py-2.5 text-sm"
            />
          </div>

          {error && <p className="text-xs text-[var(--error)]">{error}</p>}

          <div className="flex flex-wrap gap-2">
            {(!existing || existing.status === "draft") && (
              <button
                type="button"
                onClick={handleSaveDraft}
                disabled={busy}
                className="rounded-full border border-black/15 bg-white px-5 py-2 text-sm font-semibold text-[var(--gray-900)] hover:bg-[var(--gray-50)] disabled:opacity-50"
              >
                {busy ? "Saving…" : "Save progress"}
              </button>
            )}
            <button
              type="submit"
              disabled={busy}
              className="rounded-full bg-[var(--gray-900)] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {busy ? "Submitting…" : existing && existing.status !== "draft" ? "Save application" : "Submit application"}
            </button>
            {(!existing || existing.status === "draft") && (
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-full border border-black/10 px-4 py-2 text-sm font-semibold"
              >
                Close
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}