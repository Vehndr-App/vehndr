"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Transactions moved into Orders — keep this file so old imports don't break. */
export default function TransactionsRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/dashboard/orders");
  }, [router]);
  return null;
}
