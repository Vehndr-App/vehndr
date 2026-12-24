"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "../contexts/AuthContext";

export default function AuthGate({ children, allowedRoles = ["vendor"] }) {
  const { user, loading } = useAuth();
  const pathname = usePathname();

  if (loading) {
    return (
      <div className="p-8 text-sm text-black/60">
        Checking auth…
      </div>
    );
  }

  if (!user) {
    const loginHref = pathname ? `/login?redirect=${encodeURIComponent(pathname)}` : "/login";
    return (
      <div className="p-6 max-w-md mx-auto my-12 rounded-2xl border border-black/[.08] bg-white/80 text-center">
        <div className="text-sm font-medium text-[var(--gray-800)] mb-3">Log in to access this page.</div>
        <Link
          href={loginHref}
          className="inline-flex items-center justify-center rounded-full bg-[var(--gray-900)] text-white px-4 py-2.5 text-sm font-semibold hover:bg-black w-full"
        >
          Go to Login
        </Link>
      </div>
    );
  }

  if (!allowedRoles.includes(user.role)) {
    return (
      <div className="p-8 text-center">
        <div className="text-red-500 mb-2 font-semibold">Access Denied</div>
        <div className="text-sm text-gray-600">
          You must be logged in as a {allowedRoles.join(" or ")} to view this page.
        </div>
        <Link
          href="/"
          className="inline-block mt-4 text-sm text-blue-600 hover:text-blue-800"
        >
          Return Home
        </Link>
      </div>
    );
  }

  return children;
}
