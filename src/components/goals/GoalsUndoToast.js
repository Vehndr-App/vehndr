"use client";

import { useEffect } from "react";

export default function GoalsUndoToast({ message, onUndo, onDismiss }) {
  useEffect(() => {
    const t = window.setTimeout(() => onDismiss?.(), 8000);
    return () => window.clearTimeout(t);
  }, [message, onDismiss]);

  if (!message) return null;

  return (
    <div
      className="fixed bottom-20 left-4 right-4 z-[140] mx-auto flex max-w-md items-center justify-between gap-3 rounded-full border border-black/10 bg-[#28231e] px-4 py-3 text-white shadow-lg sm:bottom-6"
      role="status"
    >
      <p className="text-sm font-medium">{message}</p>
      <button
        type="button"
        onClick={onUndo}
        className="shrink-0 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#28231e]"
      >
        Undo
      </button>
    </div>
  );
}