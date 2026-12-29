"use client";

import { Suspense } from "react";

export default function CrmLayout({ children }) {
  return <Suspense fallback={<div className="p-6 text-sm text-[var(--gray-500)]">Loading CRM…</div>}>{children}</Suspense>;
}