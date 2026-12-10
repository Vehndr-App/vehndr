"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import StorefrontModeToggle from "./StorefrontModeToggle";
import StorefrontViewButton from "./StorefrontViewButton";
import { getCurrentUser } from "../services/auth";
import { api } from "../services/api";
import { getStorefrontPath } from "../utils/storefrontLinks";

const CLASSIC_TABS = [
  {
    href: "/dashboard/profile",
    label: "Edit Storefront",
    match: (pathname) => pathname?.startsWith("/dashboard/profile"),
  },
  {
    href: "/profile",
    label: "Personal",
    match: (pathname) => pathname === "/profile" || pathname?.startsWith("/profile/"),
  },
  {
    href: "/dashboard/payments",
    label: "Payments & Tax",
    match: (pathname) => pathname?.startsWith("/dashboard/payments"),
  },
];

function modeFromPath(pathname) {
  if (pathname?.startsWith("/dashboard/storefront")) return "pos";
  if (pathname?.startsWith("/dashboard/offerings")) return "offerings";
  if (pathname?.startsWith("/dashboard/payments")) return "payments";
  return "account";
}

export function AccountTabs() {
  const pathname = usePathname();

  return (
    <div
      className="mt-4 flex gap-1 clay-card !rounded-full p-1.5 bg-white/80"
      role="tablist"
      aria-label="Account sections"
    >
      {CLASSIC_TABS.map((tab) => {
        const active = tab.match(pathname);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            role="tab"
            aria-selected={active}
            className={`relative z-[1] flex-1 rounded-full px-2 py-2.5 text-center text-xs font-semibold transition-colors sm:text-sm ${
              active
                ? "clay-btn clay-btn-active text-[var(--violet-700)]"
                : "text-[var(--gray-600)] hover:text-[var(--gray-900)]"
            }`}
          >
            <span className="relative z-[1]">{tab.label}</span>
          </Link>
        );
      })}
    </div>
  );
}

function VendorAccountShellInner({
  children,
  backHref = "/dashboard",
  successMessage = null,
  viewStoreHref = null,
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const hub =
    searchParams.get("hub") === "1" ||
    pathname?.startsWith("/dashboard/offerings");
  const mode = modeFromPath(pathname);
  const [resolvedViewHref, setResolvedViewHref] = useState(viewStoreHref);

  useEffect(() => {
    setResolvedViewHref(viewStoreHref);
  }, [viewStoreHref]);

  useEffect(() => {
    if (viewStoreHref) return;
    let cancelled = false;
    (async () => {
      try {
        const u = await getCurrentUser();
        if (!u?.vendorId || cancelled) return;
        const data = await api(`/api/vendors/${u.vendorId}`);
        const vendor = data.vendor || data;
        if (!cancelled) setResolvedViewHref(getStorefrontPath(vendor));
      } catch {
        /* ignore — View button just stays hidden */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [viewStoreHref]);

  return (
    <div className="clay-home-experiment min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)] pb-28">
      {successMessage && (
        <div className="fixed top-4 left-4 right-4 z-50 animate-slide-up flex justify-center pointer-events-none">
          <div className="clay-card !rounded-[20px] max-w-sm w-full px-4 py-3.5 pointer-events-auto shadow-[0_12px_40px_rgba(40,35,30,0.18)]">
            <div className="relative z-[1] flex items-start gap-3">
              <div className="clay-chip w-9 h-9 !rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                <svg className="relative z-[1] w-4 h-4 text-[var(--mint-700)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-semibold text-[var(--gray-900)]">{successMessage}</p>
                {resolvedViewHref && (
                  <Link
                    href={resolvedViewHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 mt-1.5 text-[13px] font-bold text-[var(--mint-700)] underline underline-offset-2"
                  >
                    View storefront
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="sticky top-0 z-30 border-b border-white/50 bg-white/70 backdrop-blur-xl px-4 pt-12 pb-4 safe-area-top">
        <div className="max-w-lg mx-auto">
          <div className="flex items-center gap-3">
            <Link
              href={backHref}
              className="clay-btn clay-icon-btn !w-10 !h-10 !rounded-full flex items-center justify-center"
              aria-label="Back"
            >
              <svg className="w-5 h-5 text-[var(--gray-600)] relative z-[1]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </Link>
            <div className="relative z-[1] min-w-0 flex-1">
              {hub ? (
                <>
                  <h1 className="text-h2">Storefront</h1>
                  <p className="text-xs text-[var(--gray-500)] mt-0.5">
                    Packages in Offerings · Product &amp; Service in Point of Sale
                  </p>
                </>
              ) : (
                <>
                  <h1 className="text-h2">Account</h1>
                  <p className="text-xs text-[var(--gray-500)] mt-0.5">
                    Store, personal info, and payments
                  </p>
                </>
              )}
            </div>
            <StorefrontViewButton href={resolvedViewHref} compact />
          </div>

          {hub ? (
            <div className="mt-4">
              <StorefrontModeToggle active={mode} />
            </div>
          ) : (
            <AccountTabs />
          )}
        </div>
      </div>

      <div className="px-4 py-6">
        <div className="max-w-lg mx-auto space-y-5">{children}</div>
      </div>
    </div>
  );
}

export default function VendorAccountShell(props) {
  return (
    <Suspense
      fallback={
        <div className="clay-home-experiment min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)] pb-28" />
      }
    >
      <VendorAccountShellInner {...props} />
    </Suspense>
  );
}
