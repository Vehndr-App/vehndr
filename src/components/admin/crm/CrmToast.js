"use client";

import { createContext, useCallback, useContext, useState } from "react";

const CrmToastContext = createContext(null);

export function CrmToastProvider({ children }) {
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, variant = "success") => {
    setToast({ message, variant, id: Date.now() });
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  return (
    <CrmToastContext.Provider value={{ showToast }}>
      {children}
      {toast ? (
        <div
          role="status"
          className={`fixed bottom-24 left-1/2 z-[200] max-w-sm -translate-x-1/2 rounded-2xl px-4 py-3 text-sm font-semibold shadow-lg sm:bottom-8 ${
            toast.variant === "error"
              ? "border border-red-200 bg-red-50 text-red-800"
              : "border border-black/10 bg-[var(--gray-900)] text-white"
          }`}
        >
          {toast.message}
        </div>
      ) : null}
    </CrmToastContext.Provider>
  );
}

export function useCrmToast() {
  const ctx = useContext(CrmToastContext);
  if (!ctx) {
    return { showToast: () => {} };
  }
  return ctx;
}