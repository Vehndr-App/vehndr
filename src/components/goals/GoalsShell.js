"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const NAV_GROUPS = [
  {
    id: "planner",
    label: "Planner",
    items: [
      { href: "", label: "Home" },
      { href: "/my-year", label: "My year" },
      { href: "/it-adds-up", label: "It adds up" },
      { href: "/today", label: "Today" },
    ],
  },
  {
    id: "track",
    label: "Your goals",
    items: [
      { href: "/big-goals", label: "Big goals" },
      { href: "/featured", label: "Featured" },
      { href: "/habits", label: "Habits" },
      { href: "/balance", label: "Balance" },
      { href: "/vision", label: "Vision" },
    ],
  },
  {
    id: "settings",
    label: "Settings",
    items: [{ href: "/setup", label: "Setup" }],
  },
];

const ADMIN_GROUP = {
  id: "admin",
  label: "Admin",
  items: [{ href: "/reminders", label: "Reminders" }],
};

const MOBILE_PRIMARY = ["", "/my-year", "/today"];

function flattenGroups(groups) {
  return groups.flatMap((g) => g.items);
}

export default function GoalsShell({ basePath, context, children }) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const groups = context === "admin" ? [...NAV_GROUPS, ADMIN_GROUP] : NAV_GROUPS;
  const allItems = flattenGroups(groups);

  function isActive(item) {
    const href = `${basePath}${item.href}`;
    return pathname === href || (item.href === "" && pathname === basePath);
  }

  function navLink(item, compact = false) {
    const href = `${basePath}${item.href}`;
    const active = isActive(item);
    return (
      <Link
        key={item.href || "home"}
        href={href}
        onClick={() => setMoreOpen(false)}
        className={`block rounded-full px-3 py-2 font-semibold ${
          compact ? "text-xs" : "text-sm"
        } ${active ? "bg-[#ff4bb1] text-white" : "text-[#28231e] hover:bg-[#ffe3f2]"}`}
      >
        {item.label}
      </Link>
    );
  }

  const primaryItems = allItems.filter((item) => MOBILE_PRIMARY.includes(item.href));
  const moreItems = allItems.filter((item) => !MOBILE_PRIMARY.includes(item.href));
  const moreActive = moreItems.some((item) => isActive(item));

  return (
    <div className="min-h-screen bg-[#fffdf8] text-[#28231e]">
      <div className="mx-auto max-w-6xl px-3 py-5 sm:px-4 sm:py-6 lg:px-6">
        <div className="mb-4 lg:hidden">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Goals planner</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {primaryItems.map((item) => {
              const href = `${basePath}${item.href}`;
              const active = isActive(item);
              return (
                <Link
                  key={`p-${item.href || "home"}`}
                  href={href}
                  className={`rounded-full px-3 py-2 text-xs font-semibold ${
                    active ? "bg-[#ff4bb1] text-white" : "bg-white text-[#28231e] shadow-sm"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              className={`rounded-full px-3 py-2 text-xs font-semibold ${
                moreOpen || moreActive ? "bg-[#28231e] text-white" : "bg-white text-[#28231e] shadow-sm"
              }`}
            >
              More
            </button>
          </div>
          {moreOpen ? (
            <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-[18px] border border-black/5 bg-white p-3 shadow-sm">
              {moreItems.map((item) => {
                const href = `${basePath}${item.href}`;
                const active = isActive(item);
                return (
                  <Link
                    key={`m-${item.href || "home"}`}
                    href={href}
                    onClick={() => setMoreOpen(false)}
                    className={`rounded-xl px-3 py-2 text-xs font-semibold ${
                      active ? "bg-[#ffe3f2] text-[#28231e]" : "text-[#28231e]/80 hover:bg-[#fffdf8]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ) : null}
        </div>

        <div className="flex gap-6">
          <aside className="hidden w-48 shrink-0 lg:block">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Goals planner</p>
            <div className="mt-4 space-y-5">
              {groups.map((group) => (
                <div key={group.id}>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-[#28231e]/45">{group.label}</p>
                  <nav className="mt-2 space-y-0.5">{group.items.map((item) => navLink(item))}</nav>
                </div>
              ))}
            </div>
          </aside>
          <main className="min-w-0 flex-1 pb-8">{children}</main>
        </div>
      </div>
    </div>
  );
}