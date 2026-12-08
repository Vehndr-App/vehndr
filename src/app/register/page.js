"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { register, resendVerification } from "../../services/auth";
import { useAuth } from "../../contexts/AuthContext";
import Link from "next/link";
import ConfettiBurst from "../../components/ConfettiBurst";
import ClayHomeChrome from "../../components/ClayHomeChrome";
import RoleInfoTip, { ROLE_INFO_COPY } from "../../components/RoleInfoTip";
function safeRedirectPath(value) {
  if (!value || typeof value !== "string") return null;
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  return value;
}

const recaptchaConfigured =
  process.env.NEXT_PUBLIC_DISABLE_RECAPTCHA !== "true" &&
  !!process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY;
const ReCAPTCHA = recaptchaConfigured ? require("react-google-recaptcha").default : null;

export default function RegisterPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = safeRedirectPath(searchParams.get("redirect"));
  const roleParam = searchParams.get("role");
  const { user, refreshUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [selectedRole, setSelectedRole] = useState(
    roleParam === "coordinator" || roleParam === "vendor" || roleParam === "customer" ? roleParam : "vendor"
  );
  const [showPassword, setShowPassword] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [signupEmail, setSignupEmail] = useState("");
  const [resending, setResending] = useState(false);
  const [resendStatus, setResendStatus] = useState(null); // null | "sent" | "error"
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

  useEffect(() => {
    if (roleParam === "coordinator" || roleParam === "vendor" || roleParam === "customer") {
      setSelectedRole(roleParam);
    }
  }, [roleParam]);

  useEffect(() => {
    // Redirect if already logged in
    if (user) {
      if (redirectTo) {
        router.push(redirectTo);
        return;
      }
      if (user.role === 'vendor') {
        router.push('/dashboard/setup');
      } else if (user.role === 'coordinator') {
        router.push('/coordinator-dashboard');
      }
    }
  }, [user, router, redirectTo]);

  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const formData = new FormData(e.target);
    const email = formData.get("email");
    const password = formData.get("password");
    const name = formData.get("name");
    const role = selectedRole;

    // Client-side validation
    if (password.length < 6) {
      setError("Password must be at least 6 characters");
      setLoading(false);
      return;
    }

    const recaptchaToken = captchaRequired ? recaptchaRef.current?.getValue() : null;
    if (captchaRequired && !recaptchaToken) {
      setError("Please complete the reCAPTCHA verification");
      setLoading(false);
      return;
    }

    try {
      await register({
        email,
        password,
        passwordConfirmation: password,
        name,
        role,
        recaptchaToken,
        // Signing up counts as agreeing to the Terms and Privacy Policy
        termsAccepted: true,
        privacyAccepted: true
      });

      // Show success message - user needs to verify email
      setSignupEmail(String(email).trim());
      setResendStatus(null);
      setSuccess(true);
      setShowConfetti(true);
      setLoading(false);
    } catch (err) {
      console.error("Registration error:", err);
      // Reset reCAPTCHA on error
      if (captchaRequired) recaptchaRef.current?.reset();

      // Display backend or network errors if available
      if (err?.details?.errors && Array.isArray(err.details.errors)) {
        setError(err.details.errors.join(", "));
      } else if (err?.details?.error) {
        setError(err.details.error);
      } else if (err?.message) {
        setError(err.message);
      } else {
        setError("Registration failed. Please try again.");
      }
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!signupEmail || resending) return;
    setResending(true);
    setResendStatus(null);
    try {
      await resendVerification(signupEmail);
      setResendStatus("sent");
    } catch (err) {
      setResendStatus("error");
    } finally {
      setResending(false);
    }
  };

  const handleWrongEmail = () => {
    setSuccess(false);
    setShowConfetti(false);
    setResendStatus(null);
    setError(null);
  };

  const EyeIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
      <circle cx="12" cy="12" r="3"/>
    </svg>
  );

  const EyeOffIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
      <line x1="1" y1="1" x2="23" y2="23"/>
    </svg>
  );

  return (
    <div className="clay-home-experiment min-h-screen flex items-center justify-center bg-[var(--background)] p-4 py-8">
      <ClayHomeChrome />
      {/* Background decoration */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-[var(--violet-200)] rounded-full blur-3xl opacity-30"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-[var(--magenta-200)] rounded-full blur-3xl opacity-30"></div>
      </div>
      
      <div className="relative max-w-md w-full">
        {/* Card */}
        <div className="clay-card bg-white rounded-[var(--radius-3xl)] shadow-[var(--shadow-xl)] p-8 border border-[var(--gray-100)] relative">
          <ConfettiBurst active={showConfetti} />
          {/* Logo */}
          <div className="text-center mb-8">
            <Link href="/" className="inline-block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <span className="font-display text-3xl tracking-tight text-gradient-primary">
                vehndr
              </span>
            </Link>
            <h2 className="mt-3 text-xl font-semibold text-[var(--gray-900)]">Create Account</h2>
            <p className="mt-1 text-sm text-[var(--gray-500)]">Join the marketplace and start connecting</p>
          </div>

          {/* Success Message - Email Verification Required */}
          {success ? (
            <div className="text-center">
              <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-green-100 flex items-center justify-center">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-green-600">
                  <path d="M22 2L11 13"/>
                  <path d="M22 2L15 22l-4-9-9-4 20-7z"/>
                </svg>
              </div>
              <h2 className="text-xl font-semibold text-[var(--gray-900)]">Check your email!</h2>
              <p className="mt-3 text-sm text-[var(--gray-600)]">
                We sent a verification link to
              </p>
              <p className="mt-1 text-base font-semibold text-[var(--gray-900)] break-all">
                {signupEmail}
              </p>
              <p className="mt-3 text-sm text-[var(--gray-600)]">
                Tap the link in that email to finish creating your account. It will log you in automatically.
              </p>
              <p className="mt-2 text-xs text-[var(--gray-500)]">
                The link will expire in 24 hours. Check your spam folder if you don&apos;t see it.
              </p>
              {redirectTo && (
                <p className="mt-3 text-sm text-[var(--violet-700)]">
                  After you verify, log in and we&apos;ll bring you back to finish your booking.
                </p>
              )}

              <button
                type="button"
                onClick={handleResend}
                disabled={resending}
                className="btn btn-primary clay-login-submit w-full mt-6 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {resending ? "Sending..." : "Resend email"}
              </button>
              {resendStatus === "sent" && (
                <p className="mt-3 text-sm text-green-700">Sent! Check your inbox.</p>
              )}
              {resendStatus === "error" && (
                <p className="mt-3 text-sm text-[var(--error)]">
                  Couldn&apos;t send the email. Please try again.
                </p>
              )}

              <button
                type="button"
                onClick={handleWrongEmail}
                className="mt-4 text-sm font-medium text-[var(--violet-600)] hover:text-[var(--violet-700)]"
              >
                Wrong email? Go back
              </button>
              <p className="mt-3 text-xs text-[var(--gray-500)]">
                Already verified?{" "}
                <Link
                  href={redirectTo ? `/login?redirect=${encodeURIComponent(redirectTo)}` : "/login"}
                  className="text-[var(--violet-600)] hover:text-[var(--violet-700)] font-medium"
                >
                  Log in
                </Link>
              </p>
            </div>
          ) : (
            <>
              {/* Error Message */}
              {error && (
                <div className="mb-6 p-3 bg-red-50 border border-red-100 text-[var(--error)] text-sm rounded-[var(--radius-lg)] text-center flex items-center justify-center gap-2">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10"/>
                    <line x1="12" y1="8" x2="12" y2="12"/>
                    <line x1="12" y1="16" x2="12.01" y2="16"/>
                  </svg>
                  {error}
                </div>
              )}

              {/* Register Form */}
          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-[var(--gray-700)] mb-2">
                I am a...
              </label>
              <div className="grid grid-cols-3 gap-2">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setSelectedRole("vendor")}
                    aria-pressed={selectedRole === "vendor"}
                    className={`clay-btn w-full flex flex-col items-center gap-1 px-1 pt-3 pb-3 text-center transition-all duration-200 ${
                      selectedRole === "vendor" ? "clay-btn-active" : ""
                    }`}
                  >
                    <span className="text-2xl">🏪</span>
                    <span className="font-semibold text-sm leading-tight text-[var(--gray-900)]">Vendor</span>
                  </button>
                  <span className="absolute top-1.5 right-1.5 z-10 text-[var(--violet-600)]">
                    <RoleInfoTip title={ROLE_INFO_COPY.vendor.title} align="left">
                      {ROLE_INFO_COPY.vendor.body}
                    </RoleInfoTip>
                  </span>
                </div>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setSelectedRole("coordinator")}
                    aria-pressed={selectedRole === "coordinator"}
                    className={`clay-btn w-full flex flex-col items-center gap-1 px-1 pt-3 pb-3 text-center transition-all duration-200 ${
                      selectedRole === "coordinator" ? "clay-btn-active" : ""
                    }`}
                  >
                    <span className="text-2xl">🎪</span>
                    <span className="font-semibold text-sm leading-tight text-[var(--gray-900)]">Event Organizer</span>
                  </button>
                  <span className="absolute top-1.5 right-1.5 z-10 text-[var(--magenta-600)]">
                    <RoleInfoTip title={ROLE_INFO_COPY.coordinator.title}>
                      {ROLE_INFO_COPY.coordinator.body}
                    </RoleInfoTip>
                  </span>
                </div>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setSelectedRole("customer")}
                    aria-pressed={selectedRole === "customer"}
                    className={`clay-btn w-full flex flex-col items-center gap-1 px-1 pt-3 pb-3 text-center transition-all duration-200 ${
                      selectedRole === "customer" ? "clay-btn-active" : ""
                    }`}
                  >
                    <span className="text-2xl">🛍️</span>
                    <span className="font-semibold text-sm leading-tight text-[var(--gray-900)]">Customer</span>
                  </button>
                  <span className="absolute top-1.5 right-1.5 z-10 text-[var(--coral-600)]">
                    <RoleInfoTip title={ROLE_INFO_COPY.customer.title} align="right">
                      {ROLE_INFO_COPY.customer.body}
                    </RoleInfoTip>
                  </span>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-[var(--gray-700)] mb-2">
                Full Name
              </label>
              <input
                type="text"
                name="name"
                required
                autoComplete="name"
                className="input"
                placeholder="Your full name"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[var(--gray-700)] mb-2">
                Email Address
              </label>
              <input
                type="email"
                name="email"
                required
                autoComplete="email"
                className="input"
                placeholder="you@example.com"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[var(--gray-700)] mb-2">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  required
                  minLength="6"
                  autoComplete="new-password"
                  className="input pr-12"
                  placeholder="At least 6 characters"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-[var(--gray-400)] hover:text-[var(--gray-600)] transition-colors"
                >
                  {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                </button>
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
              disabled={loading}
              className="btn btn-primary clay-login-submit w-full disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/>
                  </svg>
                  Creating Account...
                </span>
              ) : (
                "Create Account"
              )}
            </button>

            <p className="text-center text-xs text-[var(--gray-500)]">
              By creating an account, you agree to our{" "}
              <Link
                href="/terms"
                className="text-[var(--violet-600)] hover:text-[var(--violet-700)] underline-offset-2 hover:underline"
              >
                Terms & Conditions
              </Link>{" "}
              and{" "}
              <Link
                href="/privacy"
                className="text-[var(--violet-600)] hover:text-[var(--violet-700)] underline-offset-2 hover:underline"
              >
                Privacy Policy
              </Link>
              .
            </p>
          </form>

          <p className="mt-6 text-center text-sm text-[var(--gray-600)]">
            Already have an account?{" "}
            <Link
              href={redirectTo ? `/login?redirect=${encodeURIComponent(redirectTo)}` : "/login"}
              className="font-semibold text-[var(--violet-600)] hover:text-[var(--violet-700)]"
            >
              Log in
            </Link>
          </p>

            </>
          )}
        </div>
      </div>
    </div>
  );
}
