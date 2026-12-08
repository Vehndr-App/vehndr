"use client";

import AuthGate from "../../../components/AuthGate";
import { getCurrentUser } from "../../../services/auth";
import { api } from "../../../services/api";
import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import StripeConnectButton from "../../../components/StripeConnectButton";
import TaxJurisdictionSettings from "../../../components/TaxJurisdictionSettings";
import VendorAccountShell from "../../../components/VendorAccountShell";
import VendorEarningsCalculator from "../../../components/VendorEarningsCalculator";


export default function PaymentsPage() {
  return (
    <AuthGate>
      <PaymentsInner />
    </AuthGate>
  );
}

function PaymentsInner() {
  const [user, setUser] = useState(null);
  const [accountStatus, setAccountStatus] = useState(null);
  const [vendorProfile, setVendorProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [taxSaving, setTaxSaving] = useState(false);

  const fetchAccountStatus = useCallback(async (vendorId) => {
    try {
      const response = await api(`/api/vendors/${vendorId}/stripe/account`);
      setAccountStatus(response);
    } catch (err) {
      console.error("Failed to fetch account status", err);
      setAccountStatus(null);
    }
  }, []);

  const fetchVendorProfile = useCallback(async (vendorId) => {
    try {
      const response = await api(`/api/vendors/${vendorId}`);
      setVendorProfile(response.vendor || response);
    } catch (err) {
      console.error("Failed to fetch vendor profile", err);
      setVendorProfile(null);
    }
  }, []);

  const refreshAccountStatus = async () => {
    if (!user?.vendorId || refreshing) return;

    setRefreshing(true);
    try {
      const response = await api(`/api/vendors/${user.vendorId}/stripe/refresh`, {
        method: 'POST'
      });

      if (response.success) {
        // Update the account status with the fresh data
        setAccountStatus({
          ...accountStatus,
          chargesEnabled: response.chargesEnabled,
          payoutsEnabled: response.payoutsEnabled,
          detailsSubmitted: response.detailsSubmitted,
          onboardingCompleted: response.onboardingCompleted
        });
      }
    } catch (err) {
      console.error("Failed to refresh account status", err);
      alert("Failed to refresh account status. Please try again.");
    } finally {
      setRefreshing(false);
    }
  };

  const patchVendorTaxSettings = async (updates) => {
    if (!user?.vendorId || taxSaving) return;

    const previousProfile = vendorProfile;
    setVendorProfile((prev) => ({ ...(prev || {}), ...updates }));
    setTaxSaving(true);

    try {
      const formData = new FormData();
      if (updates.collectTax !== undefined) {
        formData.append("vendor[collect_tax]", updates.collectTax ? "true" : "false");
      }
      if (updates.salesTaxState !== undefined) {
        formData.append("vendor[sales_tax_state]", updates.salesTaxState || "tx");
      }
      if (updates.salesTaxCity !== undefined) {
        formData.append("vendor[sales_tax_city]", updates.salesTaxCity || "phoenix");
      }

      const response = await api(`/api/vendors/${user.vendorId}`, {
        method: "PATCH",
        body: formData
      });
      setVendorProfile(response.vendor || response);
    } catch (err) {
      console.error("Failed to update tax settings", err);
      setVendorProfile(previousProfile);
      alert("Failed to update tax settings. Please try again.");
    } finally {
      setTaxSaving(false);
    }
  };

  const updateTaxCollection = async (enabled) => {
    await patchVendorTaxSettings({ collectTax: enabled });
  };

  useEffect(() => {
    (async () => {
      const u = await getCurrentUser();
      setUser(u);

      if (u?.vendorId) {
        await Promise.all([
          fetchAccountStatus(u.vendorId),
          fetchVendorProfile(u.vendorId)
        ]);
      }
      setLoading(false);
    })();
  }, [fetchAccountStatus, fetchVendorProfile]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--background)] flex items-center justify-center pb-20">
        <div className="animate-pulse-soft">
          <div className="w-12 h-12 rounded-full bg-[var(--violet-200)]"></div>
        </div>
      </div>
    );
  }

  const isConnected = accountStatus?.chargesEnabled;
  const taxCollectionEnabled = vendorProfile ? vendorProfile.collectTax !== false : false;
  let taxCollectionLabel = 'Unavailable';
  if (taxSaving) {
    taxCollectionLabel = 'Saving...';
  } else if (vendorProfile) {
    taxCollectionLabel = taxCollectionEnabled ? 'Enabled' : 'Disabled';
  }

  return (
    <VendorAccountShell>
      <div className="space-y-5">
          {/* Status Card */}
          <div className={`clay-card !rounded-[28px] p-5 ${isConnected ? 'bg-[var(--success)]/10' : 'bg-[var(--warning)]/10'}`}>
            <div className="relative z-[1] flex items-start gap-4">
              <div className={`clay-chip !w-12 !h-12 !rounded-full flex items-center justify-center flex-shrink-0 ${
                isConnected ? 'text-[var(--success)]' : 'text-[var(--warning)]'
              }`}>
                {isConnected ? (
                  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                ) : (
                  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                )}
              </div>
              <div className="flex-1">
                <h3 className={`text-h4 ${isConnected ? 'text-[var(--success)]' : 'text-[var(--warning)]'}`}>
                  {isConnected ? 'Payments Active' : 'Setup Required'}
                </h3>
                <p className={`text-sm mt-1 ${isConnected ? 'text-[var(--success)]/80' : 'text-[var(--warning)]/80'}`}>
                  {isConnected 
                    ? 'Your Stripe account is connected and ready to accept payments'
                    : 'Complete Stripe onboarding to start accepting payments'
                  }
                </p>
              </div>
            </div>
          </div>

          {/* Stripe Connect Button */}
          <StripeConnectButton
            vendorId={user?.vendorId}
            accountStatus={accountStatus}
            onStatusUpdate={() => fetchAccountStatus(user?.vendorId)}
          />

          {/* Where payments come from */}
          <div className="clay-card !rounded-[28px] p-5 bg-white/90">
            <div className="relative z-[1]">
              <h3 className="text-h4">Where payments come from</h3>
              <p className="text-sm text-[var(--gray-500)] mt-1">
                Two ways customers can pay you. Both use this Stripe account and these tax settings.
              </p>
              <div className="mt-4 space-y-3">
                <div className="clay-chip !rounded-[18px] p-4">
                  <p className="font-semibold text-[var(--foreground)]">Point of Sale</p>
                  <p className="text-sm text-[var(--gray-500)] mt-1">
                    In-person or same-day sales from Storefront → Point of Sale (library, keypad, cart).
                  </p>
                  <Link
                    href="/dashboard/storefront"
                    className="inline-flex mt-3 text-sm font-semibold text-[var(--violet-600)] hover:text-[var(--violet-700)]"
                  >
                    Open Point of Sale →
                  </Link>
                </div>
                <div className="clay-chip !rounded-[18px] p-4">
                  <p className="font-semibold text-[var(--foreground)]">Bookings &amp; proposals</p>
                  <p className="text-sm text-[var(--gray-500)] mt-1">
                    When someone books you online or pays a proposal through Vehndr checkout.
                  </p>
                </div>
              </div>
              <p className="text-xs text-[var(--gray-500)] mt-4">
                Use the calculator below to see what you&apos;d take home.
              </p>
            </div>
          </div>

          <VendorEarningsCalculator collectTax={taxCollectionEnabled} />

          {/* Tax Collection — same settings as Store Basics */}
          <div className="clay-card !rounded-[28px] p-5 bg-white/90">
            <div className="relative z-[1] flex items-start justify-between gap-4">
              <div>
                <h3 className="text-h4">Tax Collection</h3>
                <p className="text-sm text-[var(--gray-500)] mt-1">
                  Same tax settings as on your Store profile. Automatically collect tax during checkout.
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-sm font-medium text-[var(--gray-700)]">{taxCollectionLabel}</span>
                <button
                  type="button"
                  role="switch"
                  aria-label="Tax collection"
                  aria-checked={taxCollectionEnabled}
                  aria-busy={taxSaving}
                  disabled={!vendorProfile || taxSaving}
                  onClick={() => updateTaxCollection(!taxCollectionEnabled)}
                  className={`relative inline-flex h-[26px] w-[46px] flex-shrink-0 rounded-full transition-all duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-[var(--violet-500)] focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${
                    taxCollectionEnabled
                      ? "bg-gradient-to-r from-[var(--violet-600)] to-[var(--magenta-500)] shadow-[0_2px_8px_rgba(139,92,246,0.4)]"
                      : "bg-[var(--gray-200)]"
                  }`}
                >
                  <span
                    className={`mt-[2px] inline-block h-[22px] w-[22px] transform rounded-full bg-white shadow-sm ring-0 transition-all duration-200 ease-in-out ${
                      taxCollectionEnabled ? "translate-x-[22px]" : "translate-x-[2px]"
                    }`}
                  />
                </button>
              </div>
            </div>
            <div className="relative z-[1] mt-5 pt-5 border-t border-[var(--gray-100)]">
              <TaxJurisdictionSettings
                salesTaxState={vendorProfile?.salesTaxState || "tx"}
                salesTaxCity={vendorProfile?.salesTaxCity || "phoenix"}
                disabled={!vendorProfile || taxSaving}
                onSalesTaxStateChange={(value) =>
                  patchVendorTaxSettings({
                    salesTaxState: value,
                    salesTaxCity: value === "az" ? (vendorProfile?.salesTaxCity || "phoenix") : undefined,
                  })
                }
                onSalesTaxCityChange={(value) => patchVendorTaxSettings({ salesTaxCity: value })}
              />
            </div>
          </div>

          {/* Account Details */}
          {accountStatus && (
            <div className="clay-card !rounded-[28px] overflow-hidden bg-white/90 p-0">
              <div className="relative z-[1] p-4 border-b border-[var(--gray-100)] flex items-center justify-between">
                <h3 className="text-h4">Account Details</h3>
                {accountStatus.connected && (
                  <button
                    onClick={refreshAccountStatus}
                    disabled={refreshing}
                    className="clay-btn !h-9 px-3 !rounded-[14px] text-sm font-semibold text-[var(--violet-600)] disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-2"
                  >
                    <svg
                      className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`}
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    <span className="relative z-[1]">{refreshing ? 'Refreshing...' : 'Refresh Status'}</span>
                  </button>
                )}
              </div>
              <div className="relative z-[1] divide-y divide-[var(--gray-100)]">
                <div className="flex items-center justify-between p-4">
                  <span className="text-[var(--gray-600)]">Charges Enabled</span>
                  <StatusBadge enabled={accountStatus.chargesEnabled} />
                </div>
                <div className="flex items-center justify-between p-4">
                  <span className="text-[var(--gray-600)]">Payouts Enabled</span>
                  <StatusBadge enabled={accountStatus.payoutsEnabled} />
                </div>
                <div className="flex items-center justify-between p-4">
                  <span className="text-[var(--gray-600)]">Details Submitted</span>
                  <StatusBadge enabled={accountStatus.detailsSubmitted} />
                </div>
                {accountStatus.accountId && (
                  <div className="flex items-center justify-between p-4">
                    <span className="text-[var(--gray-600)]">Account ID</span>
                    <span className="font-mono text-sm text-[var(--gray-500)]">{accountStatus.accountId}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* How It Works */}
          <div className="clay-card !rounded-[28px] p-5 bg-white/90">
            <div className="relative z-[1]">
              <h3 className="text-h4 mb-4">How Payments Work</h3>
              <div className="space-y-4">
                <Step number={1} title="Connect Your Account" description="Link your Stripe account to receive payments" />
                <Step number={2} title="Accept Payments" description="Customers pay securely through our checkout" />
                <Step number={3} title="Get Paid" description="Funds are deposited directly to your bank account" />
              </div>
            </div>
          </div>

          <div className="clay-card !rounded-[28px] p-4 bg-white/90">
            <div className="relative z-[1] flex items-start gap-3">
              <svg className="w-5 h-5 text-[var(--gray-500)] flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div>
                <p className="font-medium text-[var(--gray-700)]">See what you kept</p>
                <p className="text-sm text-[var(--gray-500)] mt-1">
                  After each sale, Transactions shows the fee taken and your net payout.
                </p>
                <Link
                  href="/dashboard/transactions"
                  className="inline-flex mt-2 text-sm font-semibold text-[var(--violet-600)] hover:text-[var(--violet-700)]"
                >
                  Open Transactions →
                </Link>
              </div>
            </div>
          </div>
      </div>
    </VendorAccountShell>
  );
}

function StatusBadge({ enabled }) {
  return (
    <span className={`clay-chip text-xs font-semibold px-2.5 py-1 !rounded-full ${
      enabled 
        ? 'text-[var(--success)]' 
        : 'text-[var(--gray-500)]'
    }`}>
      {enabled ? 'Active' : 'Pending'}
    </span>
  );
}

function Step({ number, title, description }) {
  return (
    <div className="flex items-start gap-3">
      <div className="clay-chip !w-7 !h-7 !rounded-full flex items-center justify-center flex-shrink-0">
        <span className="text-sm font-semibold text-[var(--violet-600)]">{number}</span>
      </div>
      <div>
        <p className="font-medium text-[var(--foreground)]">{title}</p>
        <p className="text-sm text-[var(--gray-500)]">{description}</p>
      </div>
    </div>
  );
}
