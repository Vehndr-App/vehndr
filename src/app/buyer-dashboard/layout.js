"use client";

import { usePathname } from "next/navigation";
import BuyerLayout from "../../components/BuyerLayout";

/** Proposals inbox is full-width (list + detail). Other dashboard pages keep the sidebar. */
export default function BuyerDashboardLayout({ children }) {
  const pathname = usePathname();
  const isProposalsInbox = pathname === "/buyer-dashboard" || pathname === "/buyer-dashboard/";

  if (isProposalsInbox) {
    return <>{children}</>;
  }

  return <BuyerLayout>{children}</BuyerLayout>;
}