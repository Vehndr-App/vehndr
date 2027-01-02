"use client";

import { useEffect } from "react";

export default function GoalsActionToast({ message, onDismiss }) {
  useEffect(() => {
    if (!message) return undefined;
    const t = window.setTimeout(() => onDismiss?.(), 4000);
    return () => window.clearTimeout(t);
  }, [message, onDismiss]);

  if (!message) return null;

  return (
    <div
      className="fixed bottom-20 left-4 right-4 z-[140] mx-auto max-w-md rounded-full border border-black/10 bg-[#28231e] px-4 py-3 text-center text-sm font-medium text-white shadow-lg sm:bottom-6"
      role="status"
    >
      {message}
    </div>
  );
}