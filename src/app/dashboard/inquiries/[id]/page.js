"use client";

import { Suspense, useEffect } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";

function RedirectToInbox() {
  const { id } = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!id) return;
    const view = searchParams.get("view") === "chat" ? "&view=chat" : "";
    router.replace(`/dashboard/inquiries?p=${id}${view}`);
  }, [id, router, searchParams]);

  return (
    <div className="min-h-[40vh] flex items-center justify-center text-sm text-[var(--gray-500)]">
      Opening inquiry…
    </div>
  );
}

export default function VendorInquiryDetailPage() {
  return (
    <Suspense fallback={null}>
      <RedirectToInbox />
    </Suspense>
  );
}