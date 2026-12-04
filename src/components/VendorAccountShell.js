"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  {
    href: "/dashboard/profile",
    label: "Store",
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

export function AccountTabs() {
  const pathname = usePathname();

  return (
    <div
      className="mt-4 flex gap-1 rounded-xl bg-[var(--gray-100)] p-1"
      role="tablist"
      aria-label="Account sections"
    >
      {TABS.map((tab) => {
        const active = tab.match(pathname);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            role="tab"
            aria-selected={active}
            className={`flex-1 rounded-lg px-2 py-2.5 text-center text-xs font-semibold transition-colors sm:text-sm ${
              active
                ? "bg-white text-[var(--violet-700)] shadow-sm"
                : "text-[var(--gray-600)] hover:text-[var(--gray-900)]"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}

export default function VendorAccountShell({
  children,
  backHref = "/dashboard",
  successMessage = null,
}) {
  return (
    <div className="min-h-screen bg-[var(--background)] pb-28">
      {successMessage && (
        <div className="fixed top-4 right-4 z-50 animate-slide-up">
          <div className="bg-[var(--success)] text-white px-5 py-3 rounded-xl shadow-lg flex items-center gap-3">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            <span className="font-medium">{successMessage}</span>
          </div>
        </div>
      )}

      <div className="sticky top-0 z-30 bg-white border-b border-[var(--gray-200)] px-4 pt-12 pb-4 safe-area-top">
        <div className="max-w-lg mx-auto">
          <div className="flex items-center gap-3">
            <Link
              href={backHref}
              className="w-10 h-10 rounded-full bg-[var(--gray-100)] flex items-center justify-center"
              aria-label="Back"
            >
              <svg className="w-5 h-5 text-[var(--gray-600)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </Link>
            <div>
              <h1 className="text-h2">Account</h1>
              <p className="text-xs text-[var(--gray-500)] mt-0.5">Store, personal info, and payments</p>
            </div>
          </div>
          <AccountTabs />
        </div>
      </div>

      <div className="px-4 py-6">
        <div className="max-w-lg mx-auto">{children}</div>
      </div>
    </div>
  );
}
