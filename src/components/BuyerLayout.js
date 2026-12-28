"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "../contexts/AuthContext";
import { getUnreadCount } from "../services/notifications";

// ─── Icons ────────────────────────────────────────────────────────────────────

function ChatIcon({ active }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill={active ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
    </svg>
  );
}

function CalendarIcon({ active }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
      {active && <rect x="8" y="14" width="3" height="3" rx="0.5" fill="currentColor" />}
    </svg>
  );
}

function ClipboardIcon({ active }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2" />
      <rect x="9" y="3" width="6" height="4" rx="1" fill={active ? "currentColor" : "none"} />
      <line x1="9" y1="12" x2="15" y2="12" />
      <line x1="9" y1="16" x2="13" y2="16" />
    </svg>
  );
}


function BellIcon({ active }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill={active ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 01-3.46 0" />
    </svg>
  );
}

function WalletIcon({ active }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="6" width="20" height="14" rx="2" fill={active ? "currentColor" : "none"} />
      <path d="M2 10h20" stroke={active ? "white" : "currentColor"} />
      <circle cx="17" cy="14" r="1.2" fill={active ? "white" : "currentColor"} stroke="none" />
    </svg>
  );
}

// ─── Nav config ───────────────────────────────────────────────────────────────

const NAV = [
  { href: "/buyer-dashboard",               label: "Proposals",     Icon: ClipboardIcon, exact: true  },
  { href: "/events",                        label: "Events",        Icon: CalendarIcon,  exact: false },
  { href: "/messages",                      label: "Messages",      Icon: ChatIcon,      exact: false },
  { href: "/buyer-dashboard/payments",      label: "Payouts",       Icon: WalletIcon,    exact: false },
  { href: "/buyer-dashboard/notifications", label: "Notifications", Icon: BellIcon,      exact: false },
];

function isActive(pathname, href, exact) {
  if (exact) return pathname === href;
  return pathname.startsWith(href);
}

function NavLink({ item, collapsed, onClick, badge }) {
  const pathname = usePathname();
  const active = isActive(pathname, item.href, item.exact);
  return (
    <Link
      href={item.href}
      onClick={onClick}
      title={collapsed ? item.label : undefined}
      className={`group flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-sm font-medium transition-all duration-150 relative ${
        active
          ? "bg-[var(--violet-50)] text-[var(--violet-700)]"
          : "text-[var(--gray-500)] hover:bg-[var(--gray-50)] hover:text-[var(--gray-800)]"
      } ${collapsed ? "justify-center" : ""}`}
    >
      {active && (
        <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-[var(--violet-600)]" />
      )}
      <div className="relative flex-shrink-0">
        <item.Icon active={active} />
        {badge > 0 && (
          <span className="absolute -top-1.5 -right-2 min-w-[16px] h-[16px] flex items-center justify-center rounded-full bg-red-500 text-white text-[9px] font-bold px-0.5">
            {badge > 99 ? "99+" : badge}
          </span>
        )}
      </div>
      {!collapsed && <span className="flex-1">{item.label}</span>}
      {!collapsed && badge > 0 && (
        <span className="ml-auto min-w-[20px] h-5 flex items-center justify-center rounded-full bg-red-500 text-white text-[10px] font-bold px-1.5">
          {badge > 99 ? "99+" : badge}
        </span>
      )}
    </Link>
  );
}

// ─── Layout ───────────────────────────────────────────────────────────────────

function MobileTabItem({ item, badge }) {
  const pathname = usePathname();
  const active = isActive(pathname, item.href, item.exact);
  return (
    <Link
      href={item.href}
      className={`flex-1 flex flex-col items-center justify-center gap-1 px-3 py-2 transition-colors relative ${
        active ? "text-[var(--violet-600)]" : "text-black"
      }`}
    >
      <div className="relative">
        <item.Icon active={active} />
        {badge > 0 && (
          <span className="absolute -top-1 -right-2 min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-[var(--coral-500)] text-white text-[10px] font-bold px-1">
            {badge > 9 ? "9+" : badge}
          </span>
        )}
      </div>
      <span className={`text-[10px] font-medium ${active ? "font-semibold" : ""}`}>{item.label}</span>
      {active && <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-[var(--violet-600)]" />}
    </Link>
  );
}

export default function BuyerLayout({ children }) {
  const { user } = useAuth();
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    const fetch = () => getUnreadCount().then(setUnreadCount).catch(() => {});
    fetch();
    const interval = setInterval(fetch, 30000);
    return () => clearInterval(interval);
  }, [user]);

  const initial = user?.name?.charAt(0)?.toUpperCase() ?? user?.email?.charAt(0)?.toUpperCase() ?? "U";
  const sidebarW = collapsed ? "w-[68px]" : "w-[240px]";
  const isAdmin = user?.role === "admin";
  // Coordinators and admins use the main bottom bar (see BottomNav) instead of this one
  const isStaff = user?.role === "coordinator" || isAdmin;
  const showMobileNav = !pathname.startsWith("/messages/") && !isStaff;
  const navItems = useMemo(
    () => (isStaff ? NAV.filter((item) => item.href !== "/messages") : NAV),
    [isStaff]
  );

  return (
    <div className="min-h-screen bg-[var(--gray-50)] flex">

      {/* ── Sidebar (desktop only) ── */}
      <aside
        className={`hidden md:flex flex-col fixed inset-y-0 left-0 z-50 bg-white border-r border-[var(--gray-100)] transition-[width] duration-200 ease-in-out ${sidebarW}`}
        style={{ boxShadow: "1px 0 0 0 var(--gray-100)" }}
      >
        {/* Logo */}
        <div className={`flex items-center h-[60px] flex-shrink-0 border-b border-[var(--gray-100)] ${collapsed ? "justify-center px-4" : "px-5"}`}>
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 text-white text-xs font-bold"
              style={{ background: "var(--gradient-vendor)" }}
            >
              V
            </div>
            {!collapsed && (
              <span className="font-display font-bold text-[15px] text-[var(--gray-900)] truncate">
                Vehndr
              </span>
            )}
          </Link>
        </div>

        {/* Nav items */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
          {navItems.map((item) => (
            <NavLink key={item.href} item={item} collapsed={collapsed} badge={item.href === "/buyer-dashboard/notifications" ? unreadCount : 0} />
          ))}
        </nav>

        {/* Bottom: user + collapse toggle */}
        <div className="flex-shrink-0 border-t border-[var(--gray-100)] p-3 space-y-1">
          {!collapsed && user && (
            <div className="flex items-center gap-2.5 px-2 py-2 rounded-[10px] bg-[var(--gray-50)]">
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0"
                style={{ background: "var(--gradient-customer)" }}
              >
                {initial}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-[var(--gray-900)] truncate">{user.name || user.email}</p>
                <p className="text-[10px] text-[var(--gray-400)] truncate capitalize">{user.role}</p>
              </div>
            </div>
          )}

          <button
            onClick={() => setCollapsed((v) => !v)}
            className={`w-full flex items-center gap-2.5 px-2 py-2 rounded-[10px] text-[var(--gray-400)] hover:bg-[var(--gray-50)] hover:text-[var(--gray-600)] transition-colors text-xs font-medium ${collapsed ? "justify-center" : ""}`}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`transition-transform duration-200 ${collapsed ? "rotate-180" : ""}`}>
              <polyline points="15 18 9 12 15 6" />
              <line x1="9" y1="12" x2="3" y2="12" />
            </svg>
            {!collapsed && "Collapse"}
          </button>
        </div>
      </aside>

      {/* ── Main content ── */}
      <div
        className={`flex-1 flex flex-col transition-[margin] duration-200 ${collapsed ? "md:ml-[68px]" : "md:ml-[240px]"} ${
          showMobileNav
            ? isAdmin
              ? "pb-[calc(5.75rem+env(safe-area-inset-bottom,0px))] md:pb-0"
              : "pb-16 md:pb-0"
            : ""
        }`}
      >
        <main className="flex-1">
          {children}
        </main>
        <footer className="border-t border-[var(--gray-200)] mt-12">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 px-6 py-8 text-sm text-[var(--gray-600)]">
            <span>© {new Date().getFullYear()} Vehndr. All rights reserved.</span>
            <div className="flex items-center gap-4">
              <Link href="/terms" className="hover:text-[var(--gray-800)] transition-colors">Terms & Conditions</Link>
              <Link href="/privacy" className="hover:text-[var(--gray-800)] transition-colors">Privacy Policy</Link>
            </div>
          </div>
        </footer>
      </div>

      {/* ── Mobile bottom tab bar ── */}
      {showMobileNav &&
        (isAdmin ? (
          <AdminMobileBottomNav pathname={pathname} />
        ) : (
          <nav
            className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-[var(--gray-100)]"
            style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)", boxShadow: "0 -1px 0 0 var(--gray-100)" }}
          >
            <div className="flex h-16">
              {navItems.map((item) => (
                <MobileTabItem
                  key={item.href}
                  item={item}
                  badge={item.href === "/buyer-dashboard/notifications" ? unreadCount : 0}
                />
              ))}
            </div>
          </nav>
        ))}
    </div>
  );
}

const ADMIN_MOBILE_NAV = [
  { href: "/admin", label: "Dashboard", d: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" },
  { href: "/admin/users", label: "Users", d: "M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" },
  { href: "/admin/vendors", label: "Vendors", d: "M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" },
  { href: "/admin/orders", label: "Orders", d: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" },
  { href: "/admin/payouts", label: "Payouts", d: "M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" },
  { href: "/events", label: "Events", d: "M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" },
  { href: "/buyer-dashboard", label: "Proposals", d: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" },
  { href: "/messages", label: "Messages", d: "M8 10h.01M12 10h.01M16 10h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" },
  { href: "/admin/vendor-categories", label: "Categories", d: "M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" },
  { href: "/admin/fees", label: "Fees", d: "M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" },
];

function AdminMobileBottomNav({ pathname }) {
  return (
    <div
      className="md:hidden fixed bottom-0 left-0 right-0 z-50 px-3"
      style={{ paddingBottom: "max(env(safe-area-inset-bottom, 0px), 8px)" }}
    >
      <nav className="clay-card !rounded-[24px] flex items-center gap-1 overflow-x-auto px-2 pt-2 pb-1.5 bg-white/95 no-scrollbar">
        {ADMIN_MOBILE_NAV.map((item) => {
          const active =
            pathname === item.href ||
            (item.href !== "/admin" && pathname?.startsWith(item.href));
          return (
            <Link
              key={item.href}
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
                <svg className="h-5 w-5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={item.d} />
                </svg>
              </span>
              <span className="text-[10px] leading-tight mt-1 truncate max-w-[58px] font-medium">
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
