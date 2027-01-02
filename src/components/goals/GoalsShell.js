"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const BASE_NAV = [
  { href: "", label: "Home" },
  { href: "/my-year", label: "My year" },
  { href: "/it-adds-up", label: "It adds up" },
  { href: "/big-goals", label: "Big goals" },
  { href: "/featured", label: "Featured" },
  { href: "/setup", label: "Setup" },
  { href: "/today", label: "Today" },
  { href: "/habits", label: "Habits" },
  { href: "/balance", label: "Balance" },
  { href: "/vision", label: "Vision" },
];

const ADMIN_NAV = [{ href: "/reminders", label: "Reminders" }];

export default function GoalsShell({ basePath, context, children }) {
  const pathname = usePathname();
  const nav = context === "admin" ? [...BASE_NAV, ...ADMIN_NAV] : BASE_NAV;

  function navLink(item) {
    const href = `${basePath}${item.href}`;
    const active = pathname === href || (item.href === "" && pathname === basePath);
    return (
      <Link
        key={item.href || "home"}
        href={href}
        className={`block rounded-full px-3 py-2 text-sm font-semibold ${
          active ? "bg-[#ff4bb1] text-white" : "text-[#28231e] hover:bg-[#ffe3f2]"
        }`}
      >
        {item.label}
      </Link>
    );
  }

  return (
    <div className="min-h-screen bg-[#fffdf8] text-[#28231e]">
      <div className="mx-auto max-w-6xl px-4 py-6 lg:px-6">
        <nav className="mb-4 flex gap-1 overflow-x-auto lg:hidden">
          {nav.map((item) => {
            const href = `${basePath}${item.href}`;
            const active = pathname === href || (item.href === "" && pathname === basePath);
            return (
              <Link
                key={`m-${item.href || "home"}`}
                href={href}
                className={`shrink-0 rounded-full px-3 py-2 text-xs font-semibold ${
                  active ? "bg-[#ff4bb1] text-white" : "bg-white text-[#28231e] shadow-sm"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="flex gap-6">
          <aside className="hidden w-44 shrink-0 lg:block">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Goals planner</p>
            <nav className="mt-4 space-y-1">{nav.map((item) => navLink(item))}</nav>
          </aside>
          <main className="min-w-0 flex-1 pb-8">{children}</main>
        </div>
      </div>
    </div>
  );
}