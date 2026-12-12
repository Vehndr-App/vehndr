"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { setBrowseReturn } from "../utils/browseReturn";

/**
 * While on the home landing page, remember the current browse URL
 * (event type / category filters) for the storefront Back button.
 */
export default function BrowseReturnTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (pathname !== "/") return;
    const query = searchParams?.toString();
    setBrowseReturn(query ? `/?${query}` : "/");
  }, [pathname, searchParams]);

  return null;
}
