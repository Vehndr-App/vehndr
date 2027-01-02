"use client";

import AuthGate from "../../components/AuthGate";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { AdminTimezoneProvider, useAdminTimezone, TIMEZONE_OPTIONS } from "../../contexts/AdminTimezoneContext";

export default function AdminLayout({ children }) {
  return (
    <AuthGate allowedRoles={['admin']}>
      <AdminTimezoneProvider>
        <AdminLayoutInner>{children}</AdminLayoutInner>
      </AdminTimezoneProvider>
    </AuthGate>
  );
}

const NAV_GROUPS = [
  {
    label: "Home",
    items: [
      { href: "/coordinator-dashboard", label: "Dashboard", icon: DashboardIcon },
      { href: "/admin", label: "Admin", icon: AdminIcon },
      { href: "/admin/goals", label: "Goals", icon: SocialIcon },
    ],
  },
  {
    label: "People",
    items: [
      { href: "/admin/users", label: "Users", icon: UsersIcon },
      { href: "/admin/vendors", label: "Vendors", icon: VendorsIcon },
    ],
  },
  {
    label: "Sales",
    items: [
      { href: "/admin/crm", label: "CRM", icon: CrmIcon },
      { href: "/admin/orders", label: "Orders", icon: OrdersIcon },
      { href: "/admin/payouts", label: "Payouts", icon: FeesIcon },
    ],
  },
  {
    label: "Proposals",
    items: [
      { href: "/events", label: "My Events", icon: EventsIcon },
      { href: "/buyer-dashboard", label: "Proposals", icon: ProposalsIcon },
      { href: "/dashboard/social", label: "Social Planner", icon: SocialIcon },
    ],
  },
  {
    label: "Setup",
    items: [
      { href: "/admin/vendor-categories", label: "Categories", icon: CategoriesIcon },
      { href: "/admin/fees", label: "Fees", icon: FeesIcon },
    ],
  },
];

const FLAT_NAV = NAV_GROUPS.flatMap((group) => group.items);

function isNavActive(pathname, href) {
  return pathname === href || (href !== "/admin" && pathname.startsWith(href));
}

function AdminLayoutInner({ children }) {
  const pathname = usePathname();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const { timezone, setTimezone } = useAdminTimezone();

  return (
    <div className="clay-home-experiment min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:flex md:flex-col md:fixed md:inset-y-0 transition-[width] duration-200 ${
          isSidebarCollapsed ? "md:w-20" : "md:w-64"
        }`}
      >
        <div className="flex-1 flex flex-col min-h-0 m-3 clay-card !rounded-[28px] overflow-hidden bg-white/90">
          <div className="flex-1 flex flex-col pt-5 pb-4 overflow-y-auto">
            <div
              className={`flex items-center flex-shrink-0 px-4 ${
                isSidebarCollapsed ? "justify-center" : "justify-start"
              }`}
            >
              <Link
                href="/admin"
                className={`font-bold text-[var(--foreground)] ${isSidebarCollapsed ? "text-lg" : "text-xl"}`}
                title="Vehndr Admin"
              >
                {isSidebarCollapsed ? "VA" : "Vehndr Admin"}
              </Link>
            </div>

            <nav className="mt-6 flex-1 space-y-4 px-2">
              {NAV_GROUPS.map((group) => (
                <div key={group.label}>
                  {!isSidebarCollapsed && (
                    <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--gray-400)]">
                      {group.label}
                    </p>
                  )}
                  <div className="space-y-1">
                    {group.items.map((item) => {
                      const active = isNavActive(pathname, item.href);
                      return (
                        <Link
                          key={`${item.href}-${item.label}`}
                          href={item.href}
                          title={isSidebarCollapsed ? item.label : undefined}
                          className={`group flex items-center py-2.5 text-sm font-semibold rounded-2xl transition-colors ${
                            active
                              ? "bg-[linear-gradient(180deg,#3a3a3a_0%,#111_100%)] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
                              : "text-[var(--gray-600)] hover:bg-white/70 hover:text-[var(--foreground)]"
                          } ${isSidebarCollapsed ? "justify-center px-2" : "px-3"}`}
                        >
                          <item.icon
                            className={`h-5 w-5 ${
                              active ? "text-white" : "text-[var(--gray-400)] group-hover:text-[var(--foreground)]"
                            } ${isSidebarCollapsed ? "" : "mr-3"}`}
                          />
                          {!isSidebarCollapsed && item.label}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>

            {!isSidebarCollapsed && (
              <div className="px-3 pb-2 mt-4">
                <div className="border-t border-[var(--gray-100)] pt-4">
                  <p className="text-xs font-medium text-[var(--gray-500)] uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <ClockIcon className="w-3.5 h-3.5" />
                    Timezone
                  </p>
                  <select
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs bg-white text-[var(--gray-700)] border border-[var(--gray-200)] rounded-xl focus:outline-none focus:ring-2 focus:ring-black/10 cursor-pointer"
                  >
                    {TIMEZONE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                    {!TIMEZONE_OPTIONS.find((o) => o.value === timezone) && (
                      <option value={timezone}>{timezone}</option>
                    )}
                  </select>
                </div>
              </div>
            )}
          </div>

          <div
            className={`flex-shrink-0 flex border-t border-[var(--gray-100)] ${
              isSidebarCollapsed ? "justify-center p-3" : "p-4"
            }`}
          >
            <Link
              href="/"
              title={isSidebarCollapsed ? "Back to Vehndr" : undefined}
              className={`flex items-center text-[var(--gray-500)] hover:text-[var(--foreground)] text-sm font-medium ${
                isSidebarCollapsed ? "justify-center" : ""
              }`}
            >
              <svg
                className={`w-5 h-5 ${isSidebarCollapsed ? "" : "mr-2"}`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 17l-5-5m0 0l5-5m-5 5h12" />
              </svg>
              {!isSidebarCollapsed && "Back to Vehndr"}
            </Link>
          </div>
        </div>
      </aside>

      <button
        type="button"
        onClick={() => setIsSidebarCollapsed((current) => !current)}
        className="hidden md:flex fixed top-8 -translate-x-1/2 z-40 h-9 w-9 items-center justify-center rounded-full border border-white/70 bg-white text-[var(--gray-700)] hover:text-black shadow-[0_8px_20px_rgba(40,35,30,0.12)] transition-[left,color] duration-200"
        style={{ left: isSidebarCollapsed ? "5.75rem" : "17.75rem" }}
        aria-label={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        title={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
      >
        <SidebarToggleIcon collapsed={isSidebarCollapsed} />
      </button>

      {/* Mobile Header */}
      <div className="md:hidden sticky top-0 z-40 px-3 pt-3">
        <div className="clay-card !rounded-[22px] px-4 py-3 flex items-center justify-between bg-white/90">
          <Link href="/admin" className="text-lg font-bold text-[var(--foreground)]">
            Vehndr Admin
          </Link>
          <div className="flex items-center gap-2">
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="text-xs bg-white text-[var(--gray-700)] border border-[var(--gray-200)] rounded-lg px-1.5 py-1 focus:outline-none max-w-[120px]"
            >
              {TIMEZONE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
              {!TIMEZONE_OPTIONS.find((o) => o.value === timezone) && (
                <option value={timezone}>{timezone}</option>
              )}
            </select>
            <Link href="/" className="text-[var(--gray-500)] hover:text-[var(--foreground)]">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 17l-5-5m0 0l5-5m-5 5h12" />
              </svg>
            </Link>
          </div>
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <div
        className="md:hidden fixed bottom-0 left-0 right-0 z-50 px-3"
        style={{ paddingBottom: "max(env(safe-area-inset-bottom, 0px), 8px)" }}
      >
        <nav className="clay-card !rounded-[24px] flex items-center gap-1 overflow-x-auto px-2 pt-2 pb-1.5 bg-white/95 no-scrollbar">
          {FLAT_NAV.map((item) => {
            const active = isNavActive(pathname, item.href);
            return (
              <Link
                key={`${item.href}-${item.label}`}
                href={item.href}
                className={`flex flex-col items-center px-2 py-1 flex-shrink-0 min-w-[54px] ${
                  active ? "text-black" : "text-[var(--gray-400)]"
                }`}
              >
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full ${
                    active ? "bg-[linear-gradient(180deg,#3a3a3a_0%,#111_100%)] text-white" : ""
                  }`}
                >
                  <item.icon className="h-5 w-5 flex-shrink-0" />
                </span>
                <span className="text-[10px] leading-tight mt-1 truncate max-w-[58px] font-medium">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Main Content */}
      <div
        className={`flex flex-col flex-1 transition-[padding] duration-200 ${
          isSidebarCollapsed ? "md:pl-20" : "md:pl-64"
        }`}
      >
        <main className="flex-1 pb-[calc(5.75rem+env(safe-area-inset-bottom,0px))] md:pb-0">
          {children}
        </main>
      </div>
    </div>
  );
}

function SidebarToggleIcon({ collapsed }) {
  return (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      {collapsed ? (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.8}
          d="M9 5l7 7-7 7"
        />
      ) : (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.8}
          d="M15 19l-7-7 7-7"
        />
      )}
    </svg>
  );
}

function ClockIcon({ className }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

function AdminIcon({ className }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6l8-3z" />
    </svg>
  );
}

function CrmIcon({ className }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v2m-6 0h6" />
    </svg>
  );
}

function DashboardIcon({ className }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
    </svg>
  );
}

function UsersIcon({ className }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
    </svg>
  );
}

function OrdersIcon({ className }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
    </svg>
  );
}

function VendorsIcon({ className }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
    </svg>
  );
}

function FeesIcon({ className }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

function CategoriesIcon({ className }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
    </svg>
  );
}

function EventsIcon({ className }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
  );
}

function ProposalsIcon({ className }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
  );
}

function SocialIcon({ className }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
  );
}
