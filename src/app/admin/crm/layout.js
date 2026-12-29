"use client";

import { Suspense } from "react";
import { CrmToastProvider } from "../../../components/admin/crm/CrmToast";

export default function CrmLayout({ children }) {
  return (
    <CrmToastProvider>
      <Suspense fallback={<motionFallback />}>{children}</Suspense>
    </CrmToastProvider>
  );
}

function motionFallback() {
  return <div className="p-6 text-sm text-[var(--gray-500)]">Loading CRM…</div>;
}