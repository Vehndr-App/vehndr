"use client";

import { useRef, useState } from "react";

export default function EventPolaroidHero({
  images = [],
  alt = "Event",
  whenLabel = "",
  locationLabel = "",
  className = "",
}) {
  const trackRef = useRef(null);
  const [index, setIndex] = useState(0);
  const slides = images.filter(Boolean);

  const goTo = (next) => {
    const clamped = Math.max(0, Math.min(slides.length - 1, next));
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
    <div className={`event-polaroid w-full ${className}`.trim()}>
      <div className="relative">
        {slides.length === 0 ? (
          <div className="event-polaroid-photo flex aspect-[3/2] w-full items-center justify-center bg-[linear-gradient(135deg,#e0f2fe_0%,#ede7ff_50%,#ffe3f2_100%)] text-4xl">
            📅
          </div>
        ) : (
          <div
            ref={trackRef}
            onScroll={handleScroll}
            className="event-polaroid-photo flex aspect-[3/2] w-full snap-x snap-mandatory overflow-x-auto scrollbar-hide bg-[var(--gray-100)]"
          >
            {slides.map((src, i) => (
              <div key={`${src}-${i}`} className="h-full w-full flex-shrink-0 snap-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={`${alt} ${i + 1}`} className="h-full w-full object-cover" />
              </div>
            ))}
          </div>
        )}

        {slides.length > 1 ? (
          <>
            <span className="absolute right-2 top-2 z-10 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold text-white">
              {index + 1}/{slides.length}
            </span>
            {index > 0 ? (
              <button
                type="button"
                aria-label="Previous image"
                onClick={() => goTo(index - 1)}
                className="absolute left-1.5 top-1/2 z-10 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/92 shadow-md hover:bg-white"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <polyline points="15 18 9 12 15 6" />
                </svg>
              </button>
            ) : null}
            {index < slides.length - 1 ? (
              <button
                type="button"
                aria-label="Next image"
                onClick={() => goTo(index + 1)}
                className="absolute right-1.5 top-1/2 z-10 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/92 shadow-md hover:bg-white"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </button>
            ) : null}
          </>
        ) : null}
      </div>

      {whenLabel || locationLabel ? (
        <div className="event-polaroid-caption">
          {whenLabel ? (
            <p className="text-[12px] font-semibold leading-snug text-[var(--gray-900)]">{whenLabel}</p>
          ) : null}
          {locationLabel ? (
            <p className="mt-0.5 text-[11px] text-[var(--gray-500)] line-clamp-2">{locationLabel}</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}