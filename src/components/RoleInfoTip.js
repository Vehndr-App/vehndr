"use client";

import { useEffect, useId, useRef, useState } from "react";

/**
 * Small “i” control for signup role cards.
 * Works with tap on mobile and hover/focus on desktop.
 */
export default function RoleInfoTip({ title, children, align = "center" }) {
  const [open, setOpen] = useState(false);
  const tipId = useId();
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const alignClass =
    align === "left"
      ? "left-0"
      : align === "right"
        ? "right-0"
        : "left-1/2 -translate-x-1/2";

  return (
    <span
      ref={rootRef}
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label={`More about ${title}`}
        aria-expanded={open}
        aria-controls={tipId}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setOpen((current) => !current);
        }}
        className="w-5 h-5 rounded-full border border-current/30 text-[10px] font-bold leading-none flex items-center justify-center opacity-70 hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--violet-400)] focus-visible:ring-offset-1"
      >
        i
      </button>

      {open && (
        <span
          id={tipId}
          role="tooltip"
          className={`absolute z-30 top-full mt-2 w-56 sm:w-64 rounded-xl border border-[var(--gray-200)] bg-white p-3 text-left shadow-[var(--shadow-lg)] ${alignClass}`}
          onClick={(event) => event.stopPropagation()}
        >
          <span className="block text-xs font-semibold text-[var(--gray-900)] mb-1">
            {title}
          </span>
          <span className="block text-xs leading-relaxed text-[var(--gray-600)]">
            {children}
          </span>
        </span>
      )}
    </span>
  );
}

export const ROLE_INFO_COPY = {
  vendor: {
    title: "Vendor",
    body: "List your business or services — catering, photo, venues, staff, makers, and more. Event organizers can find and book you.",
  },
  coordinator: {
    title: "Event Organizer",
    body: "Create and manage events, find vendors (including venues and staff), and handle bookings in one place.",
  },
  customer: {
    title: "Customer",
    body: "Browse vendors, shop products, and book experiences for yourself — no event-planning dashboard needed.",
  },
};
