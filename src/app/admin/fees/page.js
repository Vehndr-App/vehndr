"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
import Link from "next/link";
import { api } from "../../../services/api";
import { useAdminTimezone } from "../../../contexts/AdminTimezoneContext";
import {
  MARKETPLACE_PAYER_FEE_RATE,
  MARKETPLACE_RECIPIENT_FEE_RATE,
  MARKETPLACE_TAX_RATE,
  STRIPE_FEE_RATE,
  STRIPE_FEE_FIXED_CENTS,
  marketplaceBreakdown,
  marketplaceTipBreakdown,
  vendorBoothBreakdown,
} from "../../../utils/marketplacePricing";

const fieldClass =
  "w-full px-3 py-2.5 border border-[var(--gray-200)] rounded-2xl bg-white text-sm focus:outline-none focus:ring-2 focus:ring-black/10 focus:border-[var(--gray-300)]";
const primaryBtnClass =
  "clay-login-submit inline-flex items-center justify-center !h-10 !min-h-0 !rounded-[14px] px-4 text-[13px] font-bold disabled:opacity-50";
const secondaryBtnClass =
  "h-10 rounded-[14px] border border-[var(--gray-200)] bg-white px-4 text-sm font-semibold text-[var(--gray-700)] hover:bg-[var(--gray-50)] disabled:opacity-50";

function moneyFromCents(cents) {
  return `$${(Number(cents || 0) / 100).toFixed(2)}`;
}

function percentLabel(rate) {
  const pct = Number(rate || 0) * 100;
  if (!Number.isFinite(pct)) return "0%";
  const rounded = Math.round(pct * 100) / 100;
  return `${Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(2)}%`;
}

export default function AdminFeesPage() {
  const { formatDateTime } = useAdminTimezone();
  const [activeSystem, setActiveSystem] = useState("proposals");

  // Platform fee percent state
  const [platformFee, setPlatformFee] = useState(null);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [settingsError, setSettingsError] = useState(null);
  const [editing, setEditing] = useState(false);
  const [editValue, setEditValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);

  // Platform fixed fee cents state
  const [fixedCents, setFixedCents] = useState(null);
  const [editingFixed, setEditingFixed] = useState(false);
  const [editFixedValue, setEditFixedValue] = useState("");
  const [savingFixed, setSavingFixed] = useState(false);
  const [saveFixedError, setSaveFixedError] = useState(null);

  // Signed booking agreements switch
  const [agreementsRequired, setAgreementsRequired] = useState(false);
  const [savingAgreements, setSavingAgreements] = useState(false);
  const [agreementsError, setAgreementsError] = useState(null);

  // Vendor fee rates state
  const [feeRates, setFeeRates] = useState([]);
  const [ratesLoading, setRatesLoading] = useState(true);
  const [ratesError, setRatesError] = useState(null);

  // Proposal example calculator
  const [exampleDollars, setExampleDollars] = useState("100");
  const [exampleTipDollars, setExampleTipDollars] = useState("0");
  const [exampleMode, setExampleMode] = useState("cash"); // cash | booth

  const fetchSettings = useCallback(async () => {
    try {
      setSettingsLoading(true);
      const res = await api("/api/admin/settings");
      setPlatformFee(res.platformFeePercent);
      setFixedCents(res.platformFeeFixedCents);
      setAgreementsRequired(res.agreementsRequired === true);
      setSettingsError(null);
    } catch (err) {
      setSettingsError(err.message || "Failed to load settings");
    } finally {
      setSettingsLoading(false);
    }
  }, []);

  const fetchFeeRates = useCallback(async () => {
    try {
      setRatesLoading(true);
      const res = await api("/api/admin/fee_rates");
      setFeeRates(res.feeRates || []);
      setRatesError(null);
    } catch (err) {
      setRatesError(err.message || "Failed to load vendor fee rates");
    } finally {
      setRatesLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
    fetchFeeRates();
  }, [fetchSettings, fetchFeeRates]);

  const openEdit = () => {
    setEditValue(platformFee?.toString() ?? "");
    setSaveError(null);
    setEditing(true);
  };

  const cancelEdit = () => {
    setEditing(false);
    setSaveError(null);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const val = parseFloat(editValue);
    if (isNaN(val) || val < 0 || val > 100) {
      setSaveError("Fee must be a number between 0 and 100");
      return;
    }
    try {
      setSaving(true);
      setSaveError(null);
      const res = await api("/api/admin/settings", {
        method: "PATCH",
        body: { platformFeePercent: val },
      });
      setPlatformFee(res.platformFeePercent);
      setEditing(false);
    } catch (err) {
      setSaveError(err.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const openEditFixed = () => {
    setEditFixedValue(fixedCents?.toString() ?? "");
    setSaveFixedError(null);
    setEditingFixed(true);
  };

  const cancelEditFixed = () => {
    setEditingFixed(false);
    setSaveFixedError(null);
  };

  const handleSaveFixed = async (e) => {
    e.preventDefault();
    const val = parseInt(editFixedValue, 10);
    if (isNaN(val) || val < 0) {
      setSaveFixedError("Fixed fee must be 0 or greater");
      return;
    }
    try {
      setSavingFixed(true);
      setSaveFixedError(null);
      const res = await api("/api/admin/settings", {
        method: "PATCH",
        body: { platformFeeFixedCents: val },
      });
      setFixedCents(res.platformFeeFixedCents);
      setEditingFixed(false);
    } catch (err) {
      setSaveFixedError(err.message || "Failed to save");
    } finally {
      setSavingFixed(false);
    }
  };

  const toggleAgreements = async () => {
    const next = !agreementsRequired;
    const message = next
      ? "Turn ON signed agreements? From now on, every new offer needs a cancellation policy and a signature from both sides."
      : "Turn OFF signed agreements? New offers will go back to being accepted without signatures. Offers already signed keep their agreements.";
    if (!window.confirm(message)) return;
    try {
      setSavingAgreements(true);
      setAgreementsError(null);
      const res = await api("/api/admin/settings", {
        method: "PATCH",
        body: { agreementsRequired: next },
      });
      setAgreementsRequired(res.agreementsRequired === true);
    } catch (err) {
      setAgreementsError(err.message || "Failed to save");
    } finally {
      setSavingAgreements(false);
    }
  };

  const exampleBaseCents = useMemo(() => {
    const dollars = parseFloat(exampleDollars);
    if (isNaN(dollars) || dollars < 0) return 0;
    return Math.round(dollars * 100);
  }, [exampleDollars]);

  const exampleTipCents = useMemo(() => {
    const dollars = parseFloat(exampleTipDollars);
    if (isNaN(dollars) || dollars < 0) return 0;
    return Math.round(dollars * 100);
  }, [exampleTipDollars]);

  const cashExample = useMemo(
    () => marketplaceBreakdown(exampleBaseCents, exampleTipCents, true),
    [exampleBaseCents, exampleTipCents]
  );
  const separateTipExample = useMemo(
    () => (exampleTipCents > 0 ? marketplaceTipBreakdown(exampleTipCents) : null),
    [exampleTipCents]
  );
  const boothExample = useMemo(
    () => vendorBoothBreakdown(exampleBaseCents, true),
    [exampleBaseCents]
  );

  return (
    <div className="p-4 md:p-6 md:pl-8 max-w-5xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[var(--foreground)]">Fees</h1>
        <p className="text-[var(--gray-500)] mt-1">
          Two payment systems, two fee setups — cart checkout and proposal bookings.
        </p>
      </div>

      <div className="inline-flex rounded-full border border-[var(--gray-200)] bg-white/80 p-1 mb-6">
        {[
          { id: "pos", label: "Point of sale" },
          { id: "proposals", label: "Proposals" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveSystem(tab.id)}
            className={`px-4 py-2 rounded-full text-sm font-semibold transition-colors ${
              activeSystem === tab.id
                ? "bg-[linear-gradient(180deg,#3a3a3a_0%,#111_100%)] text-white"
                : "text-[var(--gray-600)] hover:text-black"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeSystem === "pos" ? (
        <div className="space-y-5">
          <div className="clay-card !rounded-[28px] p-5 md:p-6 bg-white/90 space-y-5">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--gray-400)]">
                Cart & storefront checkout
              </p>
              <h2 className="text-lg font-bold text-[var(--foreground)] mt-1">
                Point of sale fees
              </h2>
              <p className="text-sm text-[var(--gray-500)] mt-1">
                These settings apply when a customer pays through the cart / storefront
                (Stripe Connect). Vehndr takes a percent of the order plus a small flat fee.
                Vendor overrides below can replace the percent for specific vendors.
              </p>
            </div>

            {settingsLoading ? (
              <div className="flex items-center gap-2 py-2">
                <div className="animate-spin w-5 h-5 border-2 border-black border-t-transparent rounded-full" />
                <span className="text-sm text-[var(--gray-500)]">Loading…</span>
              </div>
            ) : settingsError ? (
              <div className="p-3 rounded-2xl bg-red-50 text-red-700 text-sm">{settingsError}</div>
            ) : (
              <>
                <div className="flex items-start justify-between gap-4 pb-5 border-b border-[var(--gray-100)]">
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-[var(--gray-800)]">Platform percent</p>
                    <p className="text-xs text-[var(--gray-500)] mt-0.5">
                      Share of each POS order kept by Vehndr (before the flat fee).
                    </p>
                    {editing ? (
                      <form onSubmit={handleSave} className="flex flex-wrap items-end gap-3 mt-3">
                        <div className="max-w-xs w-full">
                          <div className="relative">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="0.01"
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              autoFocus
                              className={`${fieldClass} pr-8`}
                            />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--gray-400)] text-sm">
                              %
                            </span>
                          </div>
                          {saveError && <p className="text-xs text-red-600 mt-1">{saveError}</p>}
                        </div>
                        <button type="submit" disabled={saving} className={primaryBtnClass}>
                          {saving ? "Saving…" : "Save"}
                        </button>
                        <button type="button" onClick={cancelEdit} className={secondaryBtnClass}>
                          Cancel
                        </button>
                      </form>
                    ) : (
                      <div className="mt-2 text-3xl font-bold text-[var(--foreground)]">
                        {parseFloat(platformFee).toFixed(2)}%
                      </div>
                    )}
                  </div>
                  {!editing && (
                    <button type="button" onClick={openEdit} className={secondaryBtnClass}>
                      Edit
                    </button>
                  )}
                </div>

                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-[var(--gray-800)]">Flat fee</p>
                    <p className="text-xs text-[var(--gray-500)] mt-0.5">
                      Extra cents added on every POS fee (example: 30 = $0.30).
                    </p>
                    {editingFixed ? (
                      <form onSubmit={handleSaveFixed} className="flex flex-wrap items-end gap-3 mt-3">
                        <div className="max-w-xs w-full">
                          <div className="relative">
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={editFixedValue}
                              onChange={(e) => setEditFixedValue(e.target.value)}
                              autoFocus
                              className={`${fieldClass} pr-10`}
                            />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--gray-400)] text-sm">
                              ¢
                            </span>
                          </div>
                          {saveFixedError && (
                            <p className="text-xs text-red-600 mt-1">{saveFixedError}</p>
                          )}
                        </div>
                        <button type="submit" disabled={savingFixed} className={primaryBtnClass}>
                          {savingFixed ? "Saving…" : "Save"}
                        </button>
                        <button type="button" onClick={cancelEditFixed} className={secondaryBtnClass}>
                          Cancel
                        </button>
                      </form>
                    ) : (
                      <div className="mt-2 flex items-baseline gap-1.5">
                        <span className="text-3xl font-bold text-[var(--foreground)]">{fixedCents}</span>
                        <span className="text-sm text-[var(--gray-500)]">
                          cents ({moneyFromCents(fixedCents)})
                        </span>
                      </div>
                    )}
                  </div>
                  {!editingFixed && (
                    <button type="button" onClick={openEditFixed} className={secondaryBtnClass}>
                      Edit
                    </button>
                  )}
                </div>

                <div className="rounded-2xl bg-[var(--gray-50)] px-4 py-3 text-sm text-[var(--gray-600)]">
                  Example on a $100 POS order with current settings: Vehndr fee ≈{" "}
                  <span className="font-semibold text-[var(--foreground)]">
                    {moneyFromCents(
                      Math.round(10000 * (parseFloat(platformFee || 0) / 100)) +
                        parseInt(fixedCents || 0, 10)
                    )}
                  </span>{" "}
                  ({parseFloat(platformFee || 0).toFixed(2)}% + {moneyFromCents(fixedCents)}).
                </div>
              </>
            )}
          </div>

          <div className="clay-card !rounded-[28px] p-5 md:p-6 bg-white/90">
            <div className="mb-5">
              <h2 className="text-lg font-bold text-[var(--foreground)]">Vendor fee overrides</h2>
              <p className="text-sm text-[var(--gray-500)] mt-1">
                Custom POS percents for specific vendors. Create or edit these on a vendor’s admin
                page.
              </p>
            </div>

            {ratesLoading ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin w-6 h-6 border-2 border-black border-t-transparent rounded-full" />
              </div>
            ) : ratesError ? (
              <div className="p-3 rounded-2xl bg-red-50 text-red-700 text-sm">{ratesError}</div>
            ) : feeRates.length === 0 ? (
              <div className="text-center py-10 text-[var(--gray-400)] text-sm">
                No vendor-specific fee overrides yet.
              </div>
            ) : (
              <>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[var(--gray-100)]">
                        <th className="text-left px-3 py-3 font-semibold text-[var(--gray-700)]">
                          Vendor
                        </th>
                        <th className="text-left px-3 py-3 font-semibold text-[var(--gray-700)]">
                          Fee
                        </th>
                        <th className="text-left px-3 py-3 font-semibold text-[var(--gray-700)]">
                          Type
                        </th>
                        <th className="text-left px-3 py-3 font-semibold text-[var(--gray-700)]">
                          Date range
                        </th>
                        <th className="text-left px-3 py-3 font-semibold text-[var(--gray-700)]">
                          Notes
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--gray-100)]">
                      {feeRates.map((rate) => (
                        <tr key={rate.id} className="hover:bg-white/70">
                          <td className="px-3 py-3">
                            <Link
                              href={`/admin/vendors/${rate.vendorId}`}
                              className="font-semibold text-black hover:underline"
                            >
                              {rate.vendorName || rate.vendorId}
                            </Link>
                          </td>
                          <td className="px-3 py-3 font-bold">{rate.feePercent}%</td>
                          <td className="px-3 py-3">
                            {rate.startsAt || rate.endsAt ? (
                              <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-sky-100 text-sky-800">
                                Date-specific
                              </span>
                            ) : (
                              <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-[var(--gray-100)] text-[var(--gray-700)]">
                                Vendor-wide
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3 text-[var(--gray-600)]">
                            {rate.startsAt || rate.endsAt ? (
                              <span>
                                {rate.startsAt ? formatDateTime(rate.startsAt) : "Open"}
                                {" → "}
                                {rate.endsAt ? formatDateTime(rate.endsAt) : "Open"}
                              </span>
                            ) : (
                              <span className="text-[var(--gray-400)]">—</span>
                            )}
                          </td>
                          <td className="px-3 py-3 text-[var(--gray-500)]">
                            {rate.notes || <span className="text-[var(--gray-300)]">—</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="md:hidden space-y-3">
                  {feeRates.map((rate) => (
                    <div
                      key={rate.id}
                      className="p-4 rounded-2xl bg-[var(--gray-50)] border border-[var(--gray-100)]"
                    >
                      <div className="flex items-center justify-between mb-2 gap-3">
                        <Link
                          href={`/admin/vendors/${rate.vendorId}`}
                          className="font-semibold text-black hover:underline"
                        >
                          {rate.vendorName || rate.vendorId}
                        </Link>
                        <span className="text-lg font-bold">{rate.feePercent}%</span>
                      </div>
                      <Link
                        href={`/admin/vendors/${rate.vendorId}`}
                        className="text-xs font-semibold text-[var(--gray-600)] hover:underline"
                      >
                        Edit on vendor page →
                      </Link>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="clay-card !rounded-[28px] p-5 md:p-6 bg-white/90 space-y-5">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--gray-400)]">
                Inquiry offers & bookings
              </p>
              <h2 className="text-lg font-bold text-[var(--foreground)] mt-1">
                Proposal / marketplace fees
              </h2>
              <p className="text-sm text-[var(--gray-500)] mt-1">
                These apply when money moves through a proposal (cash booking or booth fee).
                Rates are built into the product today — shown here so you can review both systems
                in one place. Editing them from Admin is not wired up yet.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <RateTile
                title="Payer fee"
                value={percentLabel(MARKETPLACE_PAYER_FEE_RATE)}
                detail="Added on top of the booking amount for the person paying."
              />
              <RateTile
                title="Recipient fee"
                value={percentLabel(MARKETPLACE_RECIPIENT_FEE_RATE)}
                detail="Taken from the recipient’s payout on the same booking amount."
              />
              <RateTile
                title="Vehndr total cut"
                value={percentLabel(MARKETPLACE_PAYER_FEE_RATE + MARKETPLACE_RECIPIENT_FEE_RATE)}
                detail="Payer fee + recipient fee on the booking base (before tax / Stripe)."
              />
              <RateTile
                title="Stripe processing"
                value={`${(STRIPE_FEE_RATE * 100).toFixed(1)}% + ${moneyFromCents(STRIPE_FEE_FIXED_CENTS)}`}
                detail="Card processing. Absorbed from payout on cash bookings."
              />
              <RateTile
                title="Sales tax rate"
                value={`${(MARKETPLACE_TAX_RATE * 100).toFixed(2)}%`}
                detail="Default Texas rate used when tax is collected on the taxable base."
              />
              <RateTile
                title="Taxable base"
                value="Amount + payer fee"
                detail="Tax is calculated on booking amount plus the payer (Vehndr) fee."
              />
            </div>
          </div>

          <div className="clay-card !rounded-[28px] p-5 md:p-6 bg-white/90 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[var(--foreground)]">Example calculator</h3>
                <p className="text-sm text-[var(--gray-500)] mt-0.5">
                  See how a sample booking splits with today’s proposal fees.
                </p>
              </div>
              <div className="flex flex-col items-stretch sm:items-end gap-2">
                <div className="inline-flex self-start sm:self-auto rounded-full border border-[var(--gray-200)] bg-[var(--gray-50)] p-0.5">
                  {[
                    { id: "cash", label: "Cash booking" },
                    { id: "booth", label: "Booth fee" },
                  ].map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setExampleMode(mode.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold ${
                        exampleMode === mode.id
                          ? "bg-black text-white"
                          : "text-[var(--gray-600)]"
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--gray-400)]">
                      {exampleMode === "booth" ? "Booth fee" : "Booking"}
                    </span>
                    <div className="relative w-28">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--gray-400)] text-sm">
                        $
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={exampleDollars}
                        onChange={(e) => setExampleDollars(e.target.value)}
                        className={`${fieldClass} pl-7`}
                      />
                    </div>
                  </label>
                  {exampleMode === "cash" && (
                    <label className="flex flex-col gap-1">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--gray-400)]">
                        Tip
                      </span>
                      <div className="relative w-28">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--gray-400)] text-sm">
                          $
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={exampleTipDollars}
                          onChange={(e) => setExampleTipDollars(e.target.value)}
                          className={`${fieldClass} pl-7`}
                        />
                      </div>
                    </label>
                  )}
                </div>
              </div>
            </div>

            {exampleMode === "cash" ? (
              <div className="space-y-3">
                <p className="text-xs text-[var(--gray-500)]">
                  Cash booking: the customer pays. Tips have <span className="font-semibold text-[var(--foreground)]">no Vehndr %</span> —
                  the customer adds the tip, the vendor gets it, and Stripe still runs on the full card charge
                  (including tip).
                </p>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                  <PartyCard
                    title="Customer"
                    subtitle="What they pay"
                    accent="sky"
                    totalLabel="Total charged"
                    totalValue={moneyFromCents(cashExample.totalChargeCents)}
                    rows={[
                      { label: "Booking amount", value: moneyFromCents(cashExample.subtotalCents) },
                      {
                        label: `Vehndr fee (${percentLabel(MARKETPLACE_PAYER_FEE_RATE)})`,
                        value: `+ ${moneyFromCents(cashExample.payerFeeCents)}`,
                      },
                      {
                        label: `Sales tax (${percentLabel(MARKETPLACE_TAX_RATE)})`,
                        value: `+ ${moneyFromCents(cashExample.taxCents)}`,
                      },
                      {
                        label: "Tip (no Vehndr fee)",
                        value: `+ ${moneyFromCents(cashExample.tipCents)}`,
                      },
                    ]}
                  />
                  <PartyCard
                    title="Vendor"
                    subtitle="What they take home"
                    accent="mint"
                    totalLabel="Vendor payout"
                    totalValue={moneyFromCents(cashExample.vendorPayoutCents)}
                    rows={[
                      { label: "Booking amount", value: moneyFromCents(cashExample.subtotalCents) },
                      {
                        label: `Vendor fee (${percentLabel(MARKETPLACE_RECIPIENT_FEE_RATE)})`,
                        value: `− ${moneyFromCents(cashExample.recipientFeeCents)}`,
                      },
                      {
                        label: `Stripe fee (${(STRIPE_FEE_RATE * 100).toFixed(1)}% + ${moneyFromCents(STRIPE_FEE_FIXED_CENTS)})`,
                        value: `− ${moneyFromCents(cashExample.stripeFeeCents)}`,
                      },
                      {
                        label: "Tip added to payout",
                        value: `+ ${moneyFromCents(cashExample.tipCents)}`,
                      },
                    ]}
                  />
                  <PartyCard
                    title="Vehndr"
                    subtitle="Platform side"
                    accent="ink"
                    totalLabel="Vehndr fees (keep)"
                    totalValue={moneyFromCents(
                      cashExample.payerFeeCents + cashExample.recipientFeeCents
                    )}
                    rows={[
                      {
                        label: `From customer (${percentLabel(MARKETPLACE_PAYER_FEE_RATE)})`,
                        value: moneyFromCents(cashExample.payerFeeCents),
                      },
                      {
                        label: `From vendor (${percentLabel(MARKETPLACE_RECIPIENT_FEE_RATE)})`,
                        value: moneyFromCents(cashExample.recipientFeeCents),
                      },
                      {
                        label: "Tip cut",
                        value: "$0.00 (0%)",
                      },
                      {
                        label: `Sales tax collected (${percentLabel(MARKETPLACE_TAX_RATE)})`,
                        value: moneyFromCents(cashExample.taxCents),
                        muted: true,
                      },
                      {
                        label: `Stripe (not Vehndr) (${(STRIPE_FEE_RATE * 100).toFixed(1)}% + ${moneyFromCents(STRIPE_FEE_FIXED_CENTS)})`,
                        value: moneyFromCents(cashExample.stripeFeeCents),
                        muted: true,
                      },
                    ]}
                  />
                </div>

                {separateTipExample && (
                  <div className="rounded-[22px] border border-[var(--gray-200)] bg-white px-4 py-4">
                    <p className="text-sm font-bold text-[var(--foreground)]">
                      If that tip were paid separately later
                    </p>
                    <p className="text-xs text-[var(--gray-500)] mt-1 mb-3">
                      After checkout, a tip-only charge still has no Vehndr fee. Only Stripe comes out
                      of what the vendor receives.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <ExampleMini
                        label="Customer pays (tip only)"
                        value={moneyFromCents(separateTipExample.tipCents)}
                      />
                      <ExampleMini
                        label={`Stripe (${(STRIPE_FEE_RATE * 100).toFixed(1)}% + ${moneyFromCents(STRIPE_FEE_FIXED_CENTS)})`}
                        value={moneyFromCents(separateTipExample.stripeFeeCents)}
                      />
                      <ExampleMini
                        label="Vendor receives"
                        value={moneyFromCents(separateTipExample.vendorPayoutCents)}
                        strong
                      />
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-[var(--gray-500)]">
                  Booth fee: the vendor pays. Stripe processing comes out of the event organizer’s
                  payout (same idea as cash bookings), not added on top for the vendor. Tips are for
                  cash bookings, so they’re hidden on this path.
                </p>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                  <PartyCard
                    title="Vendor"
                    subtitle="What they pay"
                    accent="sky"
                    totalLabel="Total charged"
                    totalValue={moneyFromCents(boothExample.totalCents)}
                    rows={[
                      { label: "Booth fee", value: moneyFromCents(boothExample.baseCents) },
                      {
                        label: `Vehndr fee (${percentLabel(MARKETPLACE_PAYER_FEE_RATE)})`,
                        value: `+ ${moneyFromCents(boothExample.vehndrFeeCents)}`,
                      },
                      {
                        label: `Sales tax (${percentLabel(MARKETPLACE_TAX_RATE)})`,
                        value: `+ ${moneyFromCents(boothExample.taxCents)}`,
                      },
                    ]}
                  />
                  <PartyCard
                    title="Event organizer"
                    subtitle="What they take home"
                    accent="mint"
                    totalLabel="Organizer payout"
                    totalValue={moneyFromCents(boothExample.ecPayoutCents)}
                    rows={[
                      { label: "Booth fee", value: moneyFromCents(boothExample.baseCents) },
                      {
                        label: `Organizer fee (${percentLabel(MARKETPLACE_RECIPIENT_FEE_RATE)})`,
                        value: `− ${moneyFromCents(boothExample.ecRecipientFeeCents)}`,
                      },
                      {
                        label: `Stripe fee (${(STRIPE_FEE_RATE * 100).toFixed(1)}% + ${moneyFromCents(STRIPE_FEE_FIXED_CENTS)})`,
                        value: `− ${moneyFromCents(boothExample.stripeFeeCents)}`,
                      },
                    ]}
                  />
                  <PartyCard
                    title="Vehndr"
                    subtitle="Platform side"
                    accent="ink"
                    totalLabel="Vehndr fees (keep)"
                    totalValue={moneyFromCents(
                      boothExample.vehndrFeeCents + boothExample.ecRecipientFeeCents
                    )}
                    rows={[
                      {
                        label: `From vendor (${percentLabel(MARKETPLACE_PAYER_FEE_RATE)})`,
                        value: moneyFromCents(boothExample.vehndrFeeCents),
                      },
                      {
                        label: `From organizer (${percentLabel(MARKETPLACE_RECIPIENT_FEE_RATE)})`,
                        value: moneyFromCents(boothExample.ecRecipientFeeCents),
                      },
                      {
                        label: `Sales tax collected (${percentLabel(MARKETPLACE_TAX_RATE)})`,
                        value: moneyFromCents(boothExample.taxCents),
                        muted: true,
                      },
                      {
                        label: `Stripe (not Vehndr) (${(STRIPE_FEE_RATE * 100).toFixed(1)}% + ${moneyFromCents(STRIPE_FEE_FIXED_CENTS)})`,
                        value: moneyFromCents(boothExample.stripeFeeCents),
                        muted: true,
                      },
                    ]}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="clay-card !rounded-[28px] p-5 md:p-6 bg-white/90">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <h2 className="text-base font-bold text-[var(--foreground)]">
                  Require signed booking agreements
                </h2>
                <p className="text-sm text-[var(--gray-500)] mt-1">
                  When on, every new proposal needs a cancellation policy, and both sides must sign.
                  Older offers are not changed.
                </p>
                <p
                  className="mt-2 text-sm font-semibold"
                  style={{ color: agreementsRequired ? "#15803d" : "var(--gray-500)" }}
                >
                  {agreementsRequired ? "On" : "Off"}
                </p>
                {agreementsError && (
                  <p className="text-xs text-red-600 mt-1">{agreementsError}</p>
                )}
              </div>
              <button
                type="button"
                onClick={toggleAgreements}
                disabled={savingAgreements || settingsLoading}
                className={secondaryBtnClass}
              >
                {savingAgreements ? "Saving…" : agreementsRequired ? "Turn off" : "Turn on"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function RateTile({ title, value, detail }) {
  return (
    <div className="rounded-2xl border border-[var(--gray-100)] bg-[var(--gray-50)] px-4 py-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--gray-400)]">{title}</p>
      <p className="text-xl font-bold text-[var(--foreground)] mt-1">{value}</p>
      <p className="text-xs text-[var(--gray-500)] mt-1 leading-relaxed">{detail}</p>
    </div>
  );
}

function ExampleMini({ label, value, strong = false }) {
  return (
    <div
      className={`rounded-xl px-3 py-2.5 ${
        strong ? "bg-[var(--gray-900)] text-white" : "bg-[var(--gray-50)] text-[var(--gray-700)]"
      }`}
    >
      <p className={`text-[10px] font-semibold uppercase tracking-wide ${strong ? "text-white/70" : "text-[var(--gray-400)]"}`}>
        {label}
      </p>
      <p className={`text-sm font-bold tabular-nums mt-1 ${strong ? "text-white" : "text-[var(--foreground)]"}`}>
        {value}
      </p>
    </div>
  );
}

function PartyCard({ title, subtitle, accent = "ink", rows, totalLabel, totalValue }) {
  const accents = {
    sky: {
      shell: "border-sky-100 bg-sky-50/70",
      eyebrow: "text-sky-700",
      total: "bg-sky-900 text-white",
    },
    mint: {
      shell: "border-emerald-100 bg-emerald-50/70",
      eyebrow: "text-emerald-700",
      total: "bg-emerald-900 text-white",
    },
    ink: {
      shell: "border-[var(--gray-200)] bg-[var(--gray-50)]",
      eyebrow: "text-[var(--gray-600)]",
      total: "bg-[var(--gray-900)] text-white",
    },
  };
  const tone = accents[accent] || accents.ink;

  return (
    <div className={`rounded-[22px] border px-4 py-4 flex flex-col ${tone.shell}`}>
      <div className="mb-3">
        <p className={`text-[10px] font-semibold uppercase tracking-[0.14em] ${tone.eyebrow}`}>
          {title}
        </p>
        <p className="text-sm text-[var(--gray-500)] mt-0.5">{subtitle}</p>
      </div>
      <div className="space-y-1.5 flex-1">
        {rows.map((row) => (
          <div
            key={row.label}
            className={`flex items-center justify-between gap-3 rounded-xl px-2.5 py-1.5 ${
              row.muted ? "opacity-70" : "bg-white/70"
            }`}
          >
            <span className="text-xs text-[var(--gray-600)]">{row.label}</span>
            <span className="text-xs font-semibold tabular-nums text-[var(--foreground)]">
              {row.value}
            </span>
          </div>
        ))}
      </div>
      <div
        className={`mt-3 flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 ${tone.total}`}
      >
        <span className="text-sm font-semibold">{totalLabel}</span>
        <span className="text-sm font-bold tabular-nums">{totalValue}</span>
      </div>
    </div>
  );
}
