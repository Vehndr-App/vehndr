"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const COORDINATOR_ACCOUNT_TABS = [
  {
    href: "/profile",
    label: "Personal",
    match: (pathname) => pathname === "/profile" || pathname?.startsWith("/profile/"),
  },
  {
    href: "/coordinator-dashboard/payments",
    label: "Payments & Tax",
    match: (pathname) => pathname?.startsWith("/coordinator-dashboard/payments"),
  },
];

export default function CoordinatorAccountShell({ children }) {
  const pathname = usePathname();

  return (
    <div className="clay-home-experiment min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)] pb-24">
      <div className="px-4 pt-12 pb-4 safe-area-top">
        <div className="max-w-lg mx-auto">
          <div className="flex items-center justify-between gap-3">
            <Link
              href="/coordinator-dashboard"
              className="clay-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-[var(--gray-700)]"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Dashboard
            </Link>
            <h1 className="text-h3 text-[var(--gray-900)]">Account</h1>
            <div className="w-20" aria-hidden="true" />
          </div>

          <div
            className="mt-4 flex gap-1 clay-card !rounded-full p-1.5 bg-white/80"
            role="tablist"
            aria-label="Account sections"
          >
            {COORDINATOR_ACCOUNT_TABS.map((tab) => {
              const active = tab.match(pathname);
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  role="tab"
                  aria-selected={active}
                  className={`flex-1 text-center py-2 px-3 rounded-full text-xs sm:text-sm font-semibold transition-all ${
                    active
                      ? "bg-gradient-to-r from-[var(--violet-600)] to-[var(--magenta-600)] text-white shadow-sm"
                      : "text-[var(--gray-600)] hover:text-[var(--gray-900)]"
                  }`}
                >
                  {tab.label}
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      <div className="px-4">
        <div className="max-w-lg mx-auto">{children}</div>
      </div>
    </div>
  );
}
