"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { api } from "../../services/api";

const recaptchaConfigured =
  process.env.NEXT_PUBLIC_DISABLE_RECAPTCHA !== "true" &&
  !!process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY;
const ReCAPTCHA = recaptchaConfigured ? require("react-google-recaptcha").default : null;

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [captchaStatus, setCaptchaStatus] = useState(recaptchaConfigured ? "pending" : "skipped");
  const recaptchaRef = useRef(null);
  const captchaRequired = captchaStatus === "ready";

  useEffect(() => {
    if (!recaptchaConfigured) return undefined;
    const timer = window.setTimeout(() => {
      setCaptchaStatus((current) => (current === "pending" ? "failed" : current));
    }, 5000);
    return () => window.clearTimeout(timer);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const recaptchaToken = captchaRequired ? recaptchaRef.current?.getValue() : null;
    if (captchaRequired && !recaptchaToken) {
      setError("Please complete the reCAPTCHA verification");
      setLoading(false);
      return;
    }

    try {
      await api("/api/password/forgot", {
        method: "POST",
        body: { email, recaptcha_token: recaptchaToken }
      });
      setSuccess(true);
    } catch (err) {
      console.error("Forgot password error:", err);
      // Don't reveal if email exists or not for security
      setSuccess(true);
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--background)] p-4">
        {/* Background decoration */}
        <div className="fixed inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-40 -right-40 w-80 h-80 bg-[var(--violet-200)] rounded-full blur-3xl opacity-30"></div>
          <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-[var(--magenta-200)] rounded-full blur-3xl opacity-30"></div>
        </div>
        
        <div className="relative max-w-md w-full">
          <div className="bg-white rounded-[var(--radius-3xl)] shadow-[var(--shadow-xl)] p-8 border border-[var(--gray-100)] text-center">
            {/* Success Icon */}
            <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-[var(--mint-100)] flex items-center justify-center">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="var(--mint-600)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                <polyline points="22 4 12 14.01 9 11.01"/>
              </svg>
            </div>

            <h2 className="text-xl font-semibold text-[var(--gray-900)] mb-2">Check your email</h2>
            <p className="text-[var(--gray-500)] mb-6">
              If an account exists for <span className="font-medium text-[var(--gray-700)]">{email}</span>, 
              we&apos;ve sent password reset instructions to your inbox.
            </p>

            <div className="space-y-3">
              <Link href="/login" className="btn btn-primary w-full">
                Back to Sign In
              </Link>
              <button
                onClick={() => {
                  setSuccess(false);
                  setEmail("");
                  if (captchaRequired) recaptchaRef.current?.reset();
                }}
                className="btn btn-outline w-full"
              >
                Try Different Email
              </button>
            </div>

            <p className="mt-6 text-xs text-[var(--gray-400)]">
              Didn&apos;t receive the email? Check your spam folder or try again.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--background)] p-4">
      {/* Background decoration */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-[var(--violet-200)] rounded-full blur-3xl opacity-30"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-[var(--magenta-200)] rounded-full blur-3xl opacity-30"></div>
      </div>
      
      <div className="relative max-w-md w-full">
        <div className="bg-white rounded-[var(--radius-3xl)] shadow-[var(--shadow-xl)] p-8 border border-[var(--gray-100)]">
          {/* Logo */}
          <div className="text-center mb-8">
            <Link href="/" className="inline-block">
              <span className="font-display text-3xl tracking-tight text-gradient-primary">
                vehndr
              </span>
            </Link>
            <h2 className="mt-3 text-xl font-semibold text-[var(--gray-900)]">Forgot password?</h2>
            <p className="mt-1 text-sm text-[var(--gray-500)]">
              Enter your email and we&apos;ll send reset instructions
            </p>
          </div>

          {error && (
            <div className="mb-6 p-3 bg-red-50 border border-red-100 text-[var(--error)] text-sm rounded-[var(--radius-lg)] text-center">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-[var(--gray-700)] mb-2">
                Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--gray-400)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                    <polyline points="22,6 12,13 2,6"/>
                  </svg>
                </div>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="input pl-10"
                  placeholder="you@example.com"
                  style={{ fontSize: '16px' }}
                />
              </div>
            </div>

            {recaptchaConfigured && captchaStatus !== "failed" && (
              <div className="flex justify-center py-2 overflow-visible min-h-[78px]">
                <ReCAPTCHA
                  ref={recaptchaRef}
                  sitekey={process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY}
                  asyncScriptOnLoad={() => setCaptchaStatus("ready")}
                  onErrored={() => setCaptchaStatus("failed")}
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !email}
              className="btn btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/>
                  </svg>
                  Sending...
                </span>
              ) : (
                "Send Reset Instructions"
              )}
            </button>
          </form>

          {/* Back to Login */}
          <div className="mt-8 text-center">
            <Link 
              href="/login" 
              className="inline-flex items-center gap-2 text-sm text-[var(--gray-600)] hover:text-[var(--gray-900)] transition-colors"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="15 18 9 12 15 6"/>
              </svg>
              Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
