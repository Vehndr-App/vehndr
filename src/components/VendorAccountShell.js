"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import StorefrontModeToggle from "./StorefrontModeToggle";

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
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const hub =
    searchParams.get("hub") === "1" ||
    pathname?.startsWith("/dashboard/offerings");
  const mode = modeFromPath(pathname);

  return (
    <div className="clay-home-experiment min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)] pb-28">
      {successMessage && (
        <div className="fixed top-4 right-4 z-50 animate-slide-up">
          <div className="clay-card !rounded-[18px] bg-[var(--success)] text-white px-5 py-3 flex items-center gap-3">
            <svg className="w-5 h-5 relative z-[1]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            <span className="relative z-[1] font-medium">{successMessage}</span>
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
            <div className="relative z-[1]">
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
