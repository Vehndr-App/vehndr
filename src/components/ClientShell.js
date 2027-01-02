"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { CartProvider } from "../contexts/CartContext";
import { AuthProvider } from "../contexts/AuthContext";
import Navbar from "./Navbar";
import SkipToContent from "./SkipToContent";
import ClayHomeChrome from "./ClayHomeChrome";

const ImpersonationBanner = dynamic(() => import("./ImpersonationBanner"), { ssr: false });
const LivePreviewBanner = dynamic(() => import("./LivePreviewBanner"), { ssr: false });
const BrowseReturnTracker = dynamic(() => import("./BrowseReturnTracker"), { ssr: false });
const PostHogProvider = dynamic(() => import("./PostHogProvider"), { ssr: false });
const CookieConsentBanner = dynamic(() => import("./CookieConsentBanner"), { ssr: false });
const BottomNav = dynamic(() => import("./BottomNav"), { ssr: false });
const EventBestie = dynamic(() => import("./EventBestie"), { ssr: false });
const Footer = dynamic(() => import("./Footer"));

export default function ClientShell({ children }) {
  const pathname = usePathname();

  // The messaging screens are immersive and full-height: the chat thread sizes
  // itself to the viewport and pins its own composer. The marketing footer + the
  // global bottom padding (which clears the BottomNav on normal pages) would push
  // that layout taller than the screen and un-pin the composer on mobile, and the
  // floating EventBestie bubble would cover the input — so skip all of it here.
  const isMessages = pathname?.startsWith("/messages") ?? false;
  // Dashboard tools are app-like — skip the marketing footer so pages don't end
  // with a big empty white band above copyright links.
  const isDashboard = pathname?.startsWith("/dashboard") ?? false;
  // Keep the mascot/chat off auth screens so it can't cover Sign In / password fields.
  const isAuthPage =
    pathname === "/login" ||
    pathname === "/register" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password" ||
    pathname === "/verify-email" ||
    (pathname?.startsWith("/login/") ?? false) ||
    (pathname?.startsWith("/register/") ?? false);

  const isAdminCrm = pathname?.startsWith("/admin/crm") ?? false;
  const isGoals = pathname?.includes("/goals") ?? false;
  const hideChromeExtras = isMessages || isAuthPage || isAdminCrm || isGoals;
  const hideFooter = isMessages || isDashboard;

  return (
    <AuthProvider>
      <PostHogProvider>
        <CartProvider>
          <SkipToContent />
          <ClayHomeChrome />
          <LivePreviewBanner />
          <BrowseReturnTracker />
          <ImpersonationBanner />
          <Navbar />
          <main
            id="main-content"
            tabIndex={-1}
            className={isMessages ? "" : "min-h-screen pb-24 sm:pb-20"}
          >
            {children}
          </main>
          {!hideFooter && <Footer />}
          <BottomNav />
          {!hideChromeExtras && <EventBestie />}
          <CookieConsentBanner />
        </CartProvider>
      </PostHogProvider>
    </AuthProvider>
  );
}
