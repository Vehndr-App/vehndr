"use client";

import { useRef, useState } from "react";

export default function EventCarousel({ images = [], alt = "Event infographic" }) {
  const trackRef = useRef(null);
  const [index, setIndex] = useState(0);

  if (images.length === 0) {
    return (
      <div className="flex aspect-[4/5] w-full items-center justify-center rounded-[22px] bg-[linear-gradient(135deg,#e0f2fe_0%,#ede7ff_50%,#ffe3f2_100%)] text-5xl">
        📅
      </div>
    );
  }

  const goTo = (next) => {
    const clamped = Math.max(0, Math.min(images.length - 1, next));
    const track = trackRef.current;
    if (track) track.scrollTo({ left: clamped * track.clientWidth, behavior: "smooth" });
    setIndex(clamped);
  };

  const handleScroll = () => {
    const track = trackRef.current;
    if (!track || !track.clientWidth) return;
    const next = Math.round(track.scrollLeft / track.clientWidth);
    if (next !== index) setIndex(next);
  };

  return (
    <div className="relative">
      <div
        ref={trackRef}
        onScroll={handleScroll}
        className="flex aspect-[4/5] w-full snap-x snap-mandatory overflow-x-auto rounded-[22px] bg-white shadow-[0_14px_32px_rgba(20,30,50,0.12)] scrollbar-hide"
      >
        {images.map((src, i) => (
          <div key={`${src}-${i}`} className="h-full w-full flex-shrink-0 snap-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={`${alt} ${i + 1}`} className="h-full w-full bg-white object-contain" />
          </div>
        ))}
      </div>

      {images.length > 1 ? (
        <>
          <span className="absolute right-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white">
            {index + 1}/{images.length}
          </span>
          {index > 0 ? (
            <button
              type="button"
              aria-label="Previous image"
              onClick={() => goTo(index - 1)}
              className="absolute left-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow-md hover:bg-white"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </button>
          ) : null}
          {index < images.length - 1 ? (
            <button
              type="button"
              aria-label="Next image"
              onClick={() => goTo(index + 1)}
              className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow-md hover:bg-white"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          ) : null}
          <div className="mt-2.5 flex justify-center gap-1.5">
            {images.map((src, i) => (
              <button
                key={`dot-${src}-${i}`}
                type="button"
                aria-label={`Go to image ${i + 1}`}
                onClick={() => goTo(i)}
                className={`h-1.5 rounded-full transition-all ${
                  i === index ? "w-4 bg-[var(--gray-900)]" : "w-1.5 bg-[var(--gray-300)]"
                }`}
              />
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
