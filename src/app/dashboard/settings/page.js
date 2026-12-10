"use client";

import AuthGate from "../../../components/AuthGate";
import { getCurrentUser, logout } from "../../../services/auth";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function SettingsPage() {
  return (
    <AuthGate>
      <SettingsInner />
    </AuthGate>
  );
}

function SettingsInner() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    (async () => {
      const u = await getCurrentUser();
      setUser(u);
      setLoading(false);
    })();
  }, []);

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  if (loading) {
    return (
      <div className="clay-home-experiment min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)] flex items-center justify-center pb-20">
        <div className="w-10 h-10 border-2 border-[var(--violet-400)] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="clay-home-experiment min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)] pb-28">
      <div className="sticky top-0 z-30 border-b border-white/50 bg-white/70 backdrop-blur-xl px-4 pt-12 pb-4 safe-area-top">
        <div className="max-w-lg mx-auto flex items-center gap-3">
          <Link
            href="/dashboard"
            className="clay-btn !h-10 !w-10 !p-0 !rounded-full flex items-center justify-center"
            aria-label="Back to dashboard"
          >
            <svg className="w-5 h-5 text-[var(--gray-600)] relative z-[1]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </Link>
          <h1 className="text-[17px] font-bold text-[var(--gray-900)]">Settings</h1>
        </div>
      </div>

      <div className="px-4 py-6">
        <div className="max-w-lg mx-auto space-y-5">
          <SettingsSection title="Account">
            <SettingsLink
              href="/profile"
              icon={<UserIcon />}
              label="Personal"
              hint="Name, email, password"
              isLast
            />
          </SettingsSection>

          <SettingsSection title="Support">
            <SettingsLink
              href="/support"
              icon={<HelpIcon />}
              label="Help & Support"
              hint="Email us or open chat"
              isLast
            />
          </SettingsSection>

          <button
            type="button"
            onClick={handleLogout}
            className="clay-btn w-full !h-12 !rounded-[18px] flex items-center justify-center gap-2 text-[var(--error)] font-semibold cursor-pointer"
          >
            <span className="relative z-[1] flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              Sign Out
            </span>
          </button>

          <p className="text-center text-[11px] text-[var(--gray-400)] pt-1">
            {user?.name ? `${user.name} · ` : ""}Vehndr for Vendors
          </p>
        </div>
      </div>
    </div>
  );
}

function SettingsSection({ title, children }) {
  return (
    <div>
      <h2 className="text-[10px] font-bold text-[var(--gray-400)] uppercase tracking-widest mb-2 px-1">
        {title}
      </h2>
      <div className="clay-card !rounded-[24px] overflow-hidden p-0">
        <div className="relative z-[1] divide-y divide-white/60">
          {children}
        </div>
      </div>
    </div>
  );
}

function SettingsLink({ href, icon, label, hint, isLast }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3.5 px-4 py-3.5 hover:bg-white/50 transition-colors"
    >
      <div className="clay-chip !w-9 !h-9 !rounded-[14px] flex items-center justify-center text-[var(--gray-700)] flex-shrink-0">
        <span className="relative z-[1]">{icon}</span>
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-[14px] text-[var(--gray-900)] leading-tight">{label}</p>
        {hint && (
          <p className="text-[12px] text-[var(--gray-400)] mt-0.5 truncate">{hint}</p>
        )}
      </div>
      <svg className="w-4 h-4 text-[var(--gray-300)] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
      </svg>
    </Link>
  );
}

function UserIcon() {
  return (
    <svg className="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
    </svg>
  );
}

function HelpIcon() {
  return (
    <svg className="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}
