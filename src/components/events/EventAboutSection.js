"use client";

import { useEffect, useRef, useState } from "react";

export default function EventAboutSection({ description }) {
  const textRef = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const [canCollapse, setCanCollapse] = useState(false);

  useEffect(() => {
    const el = textRef.current;
    if (!el || expanded) return;
    setCanCollapse(el.scrollHeight > el.clientHeight + 2);
  }, [description, expanded]);

  return (
    <div className="vehndr-glass-panel relative !rounded-[14px] p-5 sm:p-6">
      <h2 className="mb-2 text-[17px] font-bold text-[var(--gray-900)]">About this event</h2>
      <p
        ref={textRef}
        className={`whitespace-pre-line text-[15px] leading-relaxed text-[var(--gray-700)] ${
          expanded ? "" : "line-clamp-4"
        }`}
      >
        {description}
      </p>
      {canCollapse || expanded ? (
        <button
          type="button"
          onClick={() => setExpanded((open) => !open)}
          className="mt-2 text-sm font-semibold text-[var(--gray-800)] underline decoration-[var(--gray-300)] underline-offset-2"
          aria-expanded={expanded}
        >
          {expanded ? "Show less" : "Show more"}
        </button>
      ) : null}
    </div>
  );
}
