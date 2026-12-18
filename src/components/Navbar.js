"use client";

import Link from "next/link";
import { useAuth } from "../contexts/AuthContext";
import { useCart } from "../contexts/CartContext";
import { useState, useEffect, useRef } from "react";
import { logout } from "../services/auth";
import { getUnreadCount } from "../services/notifications";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { getBrowseReturn } from "../utils/browseReturn";

const getRoleLabel = (role) => {
  if (role === "coordinator") return "event organizer";
  return role;
};

export default function Navbar() {
  const { user, clearUser, isImpersonating } = useAuth();
  const { totalItems } = useCart();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const menuRef = useRef(null);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isStorefrontHub = searchParams.get("hub") === "1" || pathname?.startsWith("/dashboard/storefront");

  const handleLogout = async () => {
    await logout();
    clearUser();
    router.push('/');
  };

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Close menu on route change
  useEffect(() => {
    setIsMenuOpen(false);
  }, [pathname]);

  // Poll unread notification count when logged in
  useEffect(() => {
    if (!user) { setUnreadCount(0); return; }
    let cancelled = false;
    const fetchCount = () => {
      getUnreadCount()
        .then((n) => { if (!cancelled) setUnreadCount(n); })
        .catch(() => {});
    };
    fetchCount();
    const interval = setInterval(fetchCount, 60000);
    return () => { cancelled = true; clearInterval(interval); };
  }, [user]);

  // Get page title based on current route
  const getPageTitle = () => {
    if (pathname === '/') return null; // Show logo on home
    if (pathname === '/events') return 'Events';
    if (pathname.startsWith('/events/')) return 'Event Details';
    if (pathname === '/vendors') return 'Vendors';
    if (pathname.startsWith('/store/')) return 'Store';
    if (pathname === '/cart') return 'Cart';
    if (pathname === '/checkout') return 'Checkout';
    if (pathname === '/dashboard') return 'Dashboard';
    if (pathname === '/coordinator-dashboard') return 'Dashboard';
    if (pathname === '/login') return 'Sign In';
    if (pathname === '/register') return 'Create Account';
    if (pathname === '/support') return 'Support';
    return null;
  };

  const pageTitle = getPageTitle();
  const showBackButton = pathname !== '/' && pathname !== '/events' && pathname !== '/vendors';

  const handleBack = () => {
    // Product page → that vendor’s store first
    const productMatch = pathname?.match(/^\/store\/([^/]+)\/products\//);
    if (productMatch) {
      router.push(`/store/${productMatch[1]}`);
      return;
    }
    // Storefront → last browsed home category, or home if unknown
    if (pathname && /^\/store\/[^/]+$/.test(pathname)) {
      router.push(getBrowseReturn() || "/");
      return;
    }
    router.back();
  };
  
  return (
    <>
      <header
        className={`w-full bg-white/95 backdrop-blur-xl fixed inset-x-0 ${isImpersonating ? 'top-10' : 'top-0'} z-50 border-b border-[var(--gray-100)]`}
        role="banner"
      >
        <div className="mx-auto max-w-6xl px-4 h-14 flex items-center justify-between gap-4">
          {/* Left: Back button or Logo */}
          <div className="flex items-center gap-3 min-w-0">
            {showBackButton ? (
              <button
                onClick={handleBack}
                className="flex items-center justify-center w-9 h-9 rounded-full hover:bg-[var(--gray-100)] transition-colors -ml-1"
                aria-label="Go back"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="15 18 9 12 15 6"/>
                </svg>
              </button>
            ) : null}
            
            {pageTitle ? (
              <h1 className="text-lg font-semibold text-[var(--gray-900)] truncate">
                {pageTitle}
              </h1>
            ) : (
              <div className="flex items-center gap-2 min-w-0">
                <Link 
                  href="/" 
                  className="flex items-center gap-2 shrink-0"
                  aria-label="Vehndr home"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/vehndr-mark.png"
                    alt=""
                    width={44}
                    height={44}
                    className="h-11 w-11 rounded-full object-cover shrink-0"
                  />
                  <span className="font-display text-xl tracking-tight text-gradient-primary">
                    vehndr
                  </span>
                  <span className="sr-only">Vehndr</span>
                </Link>
              </div>
            )}
          </div>

          {/* Right: Actions */}
          <div className="flex items-center gap-2" ref={menuRef}>
            {/* Cart button - always visible */}
            <Link
              href="/cart"
              className="relative flex items-center justify-center w-9 h-9 rounded-full hover:bg-[var(--gray-100)] transition-colors"
              aria-label="Shopping cart"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="9" cy="21" r="1"/>
                <circle cx="20" cy="21" r="1"/>
                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>
              </svg>
              {totalItems > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[var(--coral-500)] text-white text-[10px] font-bold flex items-center justify-center">
                  {totalItems > 9 ? '9+' : totalItems}
                </span>
              )}
            </Link>

            {/* Notification bell - only when logged in */}
            {user && (
              <Link
                href="/notifications"
                className="relative flex items-center justify-center w-9 h-9 rounded-full hover:bg-[var(--gray-100)] transition-colors"
                aria-label="Notifications"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
                  <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
                </svg>
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[var(--violet-600)] text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>
            )}

            {/* Hamburger Menu button */}
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="flex items-center justify-center w-9 h-9 rounded-full hover:bg-[var(--gray-100)] transition-colors"
              aria-label="Toggle menu"
              aria-expanded={isMenuOpen}
            >
              {isMenuOpen ? (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"/>
                  <line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              ) : (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="3" y1="6" x2="21" y2="6"/>
                  <line x1="3" y1="12" x2="21" y2="12"/>
                  <line x1="3" y1="18" x2="21" y2="18"/>
                </svg>
              )}
            </button>

            {/* Dropdown Menu */}
            <div 
              className={`clay-home-experiment absolute top-full right-2 w-72 clay-card !rounded-[40px] overflow-hidden bg-white transition-all duration-200 z-[60] ${
                isMenuOpen ? 'opacity-100 translate-y-2' : 'opacity-0 -translate-y-2 pointer-events-none'
              }`}
            >
              <div className="max-h-[min(78dvh,calc(100dvh-6.5rem))] overflow-y-auto overscroll-contain pb-[max(1rem,env(safe-area-inset-bottom))]">
              {/* User Section */}
              {user ? (
                <div className="p-4 border-b border-[var(--gray-100)] bg-[linear-gradient(165deg,#ffffff_0%,#e0f2fe_45%,#ffe3f2_100%)]">
                  <div className="flex items-center gap-3">
                    <div className="clay-chip w-10 h-10 rounded-full flex items-center justify-center text-[var(--violet-700)] font-semibold relative z-[1]">
                      <span className="relative z-[1]">{user.name?.charAt(0) || user.email?.charAt(0) || 'U'}</span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--gray-900)] truncate">{user.name || user.email}</p>
                      <p className="text-xs text-[var(--gray-500)] capitalize">
                        {getRoleLabel(user.role)}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-4 border-b border-[var(--gray-100)] bg-[linear-gradient(165deg,#ffffff_0%,#e0f2fe_45%,#ffe3f2_100%)]">
                  <p className="text-sm text-[var(--gray-600)] mb-3">Sign in to access all features</p>
                  <Link
                    href="/login"
                    className="clay-btn w-full !h-11 flex items-center justify-center text-sm font-semibold !rounded-[14px]"
                  >
                    <span className="relative z-[1]">Login</span>
                  </Link>
                </div>
              )}

              {/* Navigation Links */}
              <div className="p-2">
                <p className="px-3 py-2 text-xs font-semibold text-[var(--gray-400)] uppercase tracking-wider">
                  {user?.role === 'vendor' ? 'Your business' : 'Navigate'}
                </p>

                {user?.role === 'vendor' ? (
                  <>
                    <MenuLink
                      href="/dashboard"
                      emoji="📊"
                      active={pathname === '/dashboard'}
                    >
                      Dashboard
                    </MenuLink>
                    <MenuLink
                      href="/"
                      emoji="🔎"
                      active={pathname === '/'}
                    >
                      Explore
                    </MenuLink>
                    <MenuLink
                      href="/dashboard/profile?hub=1"
                      emoji="🏪"
                      active={isStorefrontHub}
                    >
                      Storefront
                    </MenuLink>
                    <MenuLink
                      href="/support"
                      emoji="💬"
                      active={pathname === '/support'}
                    >
                      Support
                    </MenuLink>
                  </>
                ) : !user ? (
                  <>
                    <MenuLink
                      href="/"
                      emoji="🔎"
                      active={pathname === '/'}
                    >
                      Explore
                    </MenuLink>
                    <MenuLink
                      href="/cart"
                      emoji="🛒"
                      active={pathname === '/cart'}
                      badge={totalItems > 0 ? totalItems : null}
                    >
                      Cart
                    </MenuLink>
                    <MenuLink
                      href="/favorites"
                      emoji="❤️"
                      active={pathname === '/favorites'}
                    >
                      Saved
                    </MenuLink>
                    <MenuLink
                      href="/login"
                      emoji="👤"
                      active={pathname === '/login'}
                    >
                      Login
                    </MenuLink>
                  </>
                ) : (
                  <>
                    <MenuLink
                      href="/"
                      emoji="🔎"
                      active={pathname === '/'}
                    >
                      Explore
                    </MenuLink>
                    <MenuLink
                      href="/events"
                      emoji="🗓️"
                      active={pathname === '/events'}
                    >
                      Events
                    </MenuLink>
                    <MenuLink
                      href="/vendors"
                      emoji="🏪"
                      active={pathname === '/vendors'}
                    >
                      Vendors
                    </MenuLink>
                    <MenuLink
                      href="/cart"
                      emoji="🛒"
                      active={pathname === '/cart'}
                      badge={totalItems > 0 ? totalItems : null}
                    >
                      Cart
                    </MenuLink>
                    <MenuLink
                      href="/support"
                      emoji="💬"
                      active={pathname === '/support'}
                    >
                      Support
                    </MenuLink>
                  </>
                )}
              </div>

              {/* User-specific links */}
              {user && (
                <div className="p-2 border-t border-[var(--gray-100)]">
                  <p className="px-3 py-2 text-xs font-semibold text-[var(--gray-400)] uppercase tracking-wider">Account</p>

                  {user.role === 'coordinator' && (
                    <>
                      <MenuLink
                        href="/coordinator-dashboard"
                        emoji="📊"
                        active={pathname === '/coordinator-dashboard'}
                      >
                        Event Organizer Dashboard
                      </MenuLink>
                      <MenuLink
                        href="/buyer-dashboard/proposals"
                        emoji="📝"
                        active={pathname.startsWith('/buyer-dashboard/proposals')}
                      >
                        My Proposals
                      </MenuLink>
                      <MenuLink
                        href="/messages"
                        emoji="✉️"
                        active={pathname.startsWith('/messages')}
                      >
                        Messages
                      </MenuLink>
                    </>
                  )}
                  {user.role === 'admin' && (
                    <>
                      <MenuLink
                        href="/admin"
                        emoji="🛡️"
                        active={pathname.startsWith('/admin')}
                      >
                        Admin Dashboard
                      </MenuLink>
                      <MenuLink
                        href="/coordinator-dashboard"
                        emoji="📅"
                        active={pathname === '/coordinator-dashboard'}
                      >
                        My Events
                      </MenuLink>
                    </>
                  )}

                  <MenuLink
                    href={user.role === 'vendor' ? '/dashboard/profile' : '/profile'}
                    emoji="👤"
                    active={
                      user.role === 'vendor'
                        ? (!isStorefrontHub &&
                            (pathname?.startsWith('/dashboard/profile') ||
                              pathname === '/profile' ||
                              pathname?.startsWith('/dashboard/payments')))
                        : pathname === '/profile'
                    }
                  >
                    {user.role === 'vendor' ? 'Account' : 'Profile Settings'}
                  </MenuLink>
                  {user.role !== 'vendor' && (
                    <>
                      <MenuLink
                        href="/orders"
                        emoji="📦"
                        active={pathname === '/orders'}
                      >
                        Order History
                      </MenuLink>
                      <MenuLink
                        href="/favorites"
                        emoji="❤️"
                        active={pathname === '/favorites'}
                      >
                        Saved Vendors
                      </MenuLink>
                    </>
                  )}
                  <MenuLink
                    href="/notifications"
                    emoji="🔔"
                    active={pathname === '/notifications'}
                    badge={unreadCount > 0 ? unreadCount : null}
                  >
                    Notifications
                  </MenuLink>
                </div>
              )}

              {/* Logout */}
              {user && (
                <div className="p-2 pb-3 border-t border-[var(--gray-100)]">
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-[var(--error)] hover:bg-red-50 rounded-[18px] transition-colors"
                  >
                    <span aria-hidden="true">🚪</span>
                    Sign Out
                  </button>
                </div>
              )}
              </div>
            </div>
          </div>
        </div>
      </header>
      {/* Fixed header is out of document flow — keep layout height so content isn't covered */}
      <div
        className="h-14"
        style={{ height: "calc(3.5rem + env(safe-area-inset-top, 0px))" }}
        aria-hidden="true"
      />
    </>
  );
}

function MenuLink({ href, icon, emoji, active, badge, children }) {
  return (
    <Link 
      href={href} 
      className={`flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-[18px] transition-colors ${
        active 
          ? 'clay-btn clay-btn-active text-[var(--gray-900)]' 
          : 'text-[var(--gray-700)] hover:bg-[var(--gray-50)]'
      }`}
    >
      {emoji ? (
        <span className="text-base leading-none relative z-[1]" aria-hidden="true">{emoji}</span>
      ) : (
        <span className={`relative z-[1] ${active ? 'text-[var(--violet-600)]' : 'text-[var(--gray-400)]'}`}>
          {icon}
        </span>
      )}
      <span className="flex-1 relative z-[1]">{children}</span>
      {badge && (
        <span className="relative z-[1] w-5 h-5 rounded-full bg-[var(--coral-500)] text-white text-xs font-bold flex items-center justify-center">
          {badge > 9 ? '9+' : badge}
        </span>
      )}
    </Link>
  );
}

// Icons
function HomeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
      <polyline points="9 22 9 12 15 12 15 22"/>
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
      <line x1="16" y1="2" x2="16" y2="6"/>
      <line x1="8" y1="2" x2="8" y2="6"/>
      <line x1="3" y1="10" x2="21" y2="10"/>
    </svg>
  );
}

function StoreIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
      <path d="M9 22V12h6v10"/>
    </svg>
  );
}

function CartIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="9" cy="21" r="1"/>
      <circle cx="20" cy="21" r="1"/>
      <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>
    </svg>
  );
}

function DashboardIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7"/>
      <rect x="14" y="3" width="7" height="7"/>
      <rect x="14" y="14" width="7" height="7"/>
      <rect x="3" y="14" width="7" height="7"/>
    </svg>
  );
}

function ProfileIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
      <circle cx="12" cy="7" r="4"/>
    </svg>
  );
}

function OrdersIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
      <polyline points="14 2 14 8 20 8"/>
      <line x1="16" y1="13" x2="8" y2="13"/>
      <line x1="16" y1="17" x2="8" y2="17"/>
      <polyline points="10 9 9 9 8 9"/>
    </svg>
  );
}

function HeartIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
      <polyline points="16 17 21 12 16 7"/>
      <line x1="21" y1="12" x2="9" y2="12"/>
    </svg>
  );
}

function AdminIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
    </svg>
  );
}

function SupportIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/>
      <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
      <line x1="12" y1="17" x2="12.01" y2="17"/>
    </svg>
  );
}

function BellIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
      <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
    </svg>
  );
}

function ProposalsIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/>
      <rect x="9" y="3" width="6" height="4" rx="1"/>
      <line x1="9" y1="12" x2="15" y2="12"/>
      <line x1="9" y1="16" x2="13" y2="16"/>
    </svg>
  );
}

function MessageIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
    </svg>
  );
}
