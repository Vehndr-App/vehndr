"use client";

import Link from "next/link";

const MODES = [
  { id: "account", href: "/dashboard/profile?hub=1", label: "Edit Storefront" },
  { id: "offerings", href: "/dashboard/offerings?hub=1", label: "Offerings" },
  { id: "pos", href: "/dashboard/storefront", label: "Point of Sale" },
  { id: "payments", href: "/dashboard/payments?hub=1", label: "Payments & Tax" },
];

export default function StorefrontModeToggle({ active = "account" }) {
  return (
    <div
      className="flex gap-0.5 sm:gap-1 clay-card !rounded-full p-1.5 bg-white/80"
      role="tablist"
      aria-label="Storefront mode"
    >
      {MODES.map((mode) => {
        const isActive = mode.id === active;
        return (
          <Link
            key={mode.id}
            href={mode.href}
            role="tab"
            aria-selected={isActive}
            className={`relative z-[1] flex-1 min-w-0 whitespace-nowrap rounded-full px-1 py-2.5 text-center text-[10px] font-semibold leading-tight transition-colors sm:px-2 sm:text-sm ${
              isActive
                ? "clay-btn clay-btn-active text-[var(--violet-700)]"
                : "text-[var(--gray-600)] hover:text-[var(--gray-900)]"
            }`}
          >
            <span className="relative z-[1]">{mode.label}</span>
          </Link>
        );
      })}
    </div>
  );
}
