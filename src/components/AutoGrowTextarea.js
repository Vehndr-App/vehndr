"use client";

import { useLayoutEffect, useRef } from "react";

// Textarea that grows to fit its text, so it never scrolls inside itself while typing.
export default function AutoGrowTextarea({ value, className, rows = 2, ...props }) {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={rows}
      value={value}
      className={`${className || ""} overflow-hidden resize-none`}
      {...props}
    />
  );
}
