"use client";

import Link from "next/link";
import { EVENT_BESTIE_OPEN } from "../../constants/eventBestie";

const SUPPORT_EMAIL = "admin@vehndr.com";

function openChat() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(EVENT_BESTIE_OPEN));
  }
}

export default function SupportPage() {
  return (
    <div className="clay-home-experiment min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)] pb-24">
      <div className="mx-auto max-w-lg px-4 sm:px-6 pt-10 sm:pt-14">
        <p className="text-[10px] font-bold text-[var(--gray-400)] uppercase tracking-widest">
          Help
        </p>
        <h1 className="mt-1 text-[28px] font-bold text-[var(--gray-900)] leading-tight">
          Support
        </h1>
        <p className="mt-2 text-[14px] text-[var(--gray-500)] leading-relaxed">
          Get help from the Vehndr team.
        </p>

        <div className="mt-8 space-y-4">
          {/* Email */}
          <section className="clay-card !rounded-[28px] overflow-hidden">
            <div className="relative z-[1] px-5 py-5 flex items-start gap-4">
              <div className="clay-chip !w-12 !h-12 !rounded-2xl flex items-center justify-center text-[var(--gray-700)] flex-shrink-0">
                <span className="relative z-[1]">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                    <polyline points="22,6 12,13 2,6" />
                  </svg>
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-[16px] font-semibold text-[var(--gray-900)]">Email us</h2>
                <p className="mt-1 text-[13px] text-[var(--gray-500)] leading-relaxed">
                  Send a message and we&apos;ll get back to you as soon as we can.
                </p>
                <a
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="mt-3 clay-btn !h-10 px-4 !rounded-[14px] text-[13px] font-semibold inline-flex items-center cursor-pointer"
                >
                  <span className="relative z-[1]">{SUPPORT_EMAIL}</span>
                </a>
              </div>
            </div>
          </section>

          {/* Chat */}
          <section className="clay-card !rounded-[28px] overflow-hidden">
            <div className="relative z-[1] px-5 py-5 flex items-start gap-4">
              <div className="clay-chip !w-12 !h-12 !rounded-2xl flex items-center justify-center text-[var(--gray-700)] flex-shrink-0">
                <span className="relative z-[1]">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                  </svg>
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-[16px] font-semibold text-[var(--gray-900)]">Chat with Event Bestie</h2>
                <p className="mt-1 text-[13px] text-[var(--gray-500)] leading-relaxed">
                  Get instant answers and ideas from our AI assistant.
                </p>
                <button
                  type="button"
                  onClick={openChat}
                  className="mt-3 clay-login-submit !h-10 !min-h-0 !rounded-[14px] px-4 text-[13px] font-bold inline-flex items-center cursor-pointer"
                >
                  <span className="relative z-[1]">Open chat</span>
                </button>
              </div>
            </div>
          </section>
        </div>

        <p className="mt-10 text-center">
          <Link
            href="/"
            className="clay-btn !h-10 px-4 !rounded-full text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span className="relative z-[1]">Back to home</span>
          </Link>
        </p>
      </div>
    </div>
  );
}
