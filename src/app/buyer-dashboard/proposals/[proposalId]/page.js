"use client";

import { Suspense, useEffect } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";

function RedirectToInbox() {
  const { proposalId } = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!proposalId) return;
    const view = searchParams.get("view") === "chat" ? "&view=chat" : "";
    router.replace(`/buyer-dashboard?p=${proposalId}${view}`);
  }, [proposalId, router, searchParams]);

  return (
    <div className="min-h-[40vh] flex items-center justify-center text-sm text-[var(--gray-500)]">
      Opening proposal…
    </div>
  );
}

export default function ProposalDetailPage() {
  return (
    <Suspense fallback={null}>
      <RedirectToInbox />
    </Suspense>
  );
}