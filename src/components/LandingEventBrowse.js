"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  DEFAULT_LANDING_EVENT_SLUG,
  LANDING_EVENT_BROWSE,
  getLandingEventBrowse,
  getLandingVendorTypes,
  resolveLandingEventSlug,
  categorySlug,
} from "../constants/categories";

function buildVendorsHref({ eventSlug, categorySlugValue, searchParams }) {
  const params = new URLSearchParams();
  params.set("mode", "vendors");
  params.set("event_type", eventSlug || DEFAULT_LANDING_EVENT_SLUG);

  if (categorySlugValue) {
    params.set("category", categorySlugValue);
  }

  // Keep useful search filters when browsing
  const search = searchParams.get("search");
  const location = searchParams.get("location");
  const minPrice = searchParams.get("minPrice");
  const maxPrice = searchParams.get("maxPrice");
  if (search) params.set("search", search);
  if (location) params.set("location", location);
  if (minPrice) params.set("minPrice", minPrice);
  if (maxPrice) params.set("maxPrice", maxPrice);

  return `/?${params.toString()}`;
}

export function LandingEventHeroToggles({ activeEventSlug }) {
  const searchParams = useSearchParams();
  const active = resolveLandingEventSlug(activeEventSlug);

  return (
    <div className="w-full max-w-3xl mx-auto">
      <p className="text-center text-xs font-medium text-white/75 mb-2.5">
        I&apos;m planning a…
      </p>
      <div
        className="flex gap-2 overflow-x-auto scrollbar-hide pb-1 -mx-1 px-1"
        role="tablist"
        aria-label="Event types"
      >
        {LANDING_EVENT_BROWSE.map((event) => {
          const selected = event.slug === active;
          return (
            <Link
              key={event.slug}
              href={buildVendorsHref({ eventSlug: event.slug, searchParams })}
              role="tab"
              aria-selected={selected}
              className={`flex-shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-semibold transition-all whitespace-nowrap ${
                selected
                  ? "bg-white text-[var(--gray-900)] shadow-lg"
                  : "bg-white/15 text-white/90 border border-white/25 hover:bg-white/25"
              }`}
            >
              <span aria-hidden="true">{event.icon}</span>
              {event.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export function LandingVendorTypeChips({ activeEventSlug, activeCategory }) {
  const searchParams = useSearchParams();
  const event = getLandingEventBrowse(activeEventSlug);
  const vendorTypes = getLandingVendorTypes(event.slug);
  const activeCatSlug = activeCategory ? categorySlug(activeCategory) : "";

  return (
    <section className="bg-white border-b border-[var(--gray-100)]">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-5 pb-4">
        <div className="flex items-end justify-between gap-3 mb-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--gray-400)]">
              Browse by type
            </p>
            <h2 className="text-lg font-semibold text-[var(--gray-900)] mt-1">
              {event.slug === "all" ? "All vendors" : event.label}
            </h2>
          </div>
          {activeCatSlug && (
            <Link
              href={buildVendorsHref({ eventSlug: event.slug, searchParams })}
              className="text-sm font-medium text-[var(--gray-600)] hover:text-[var(--gray-900)] flex-shrink-0 underline-offset-2 hover:underline"
            >
              Show all
            </Link>
          )}
        </div>
      </div>

      <div className="scroll-horizontal scrollbar-hide gap-3 sm:gap-4 -mx-0 px-4 sm:px-6 pb-5 max-w-6xl mx-auto">
        {vendorTypes.map((type) => {
          const selected = activeCatSlug === type.slug;
          return (
            <Link
              key={type.slug}
              href={buildVendorsHref({
                eventSlug: event.slug,
                categorySlugValue: selected ? null : type.slug,
                searchParams,
              })}
              aria-pressed={selected}
              className="group flex flex-col items-center gap-2.5 min-w-[76px] sm:min-w-[84px] snap-start focus-visible:outline-offset-2"
            >
              <span
                className={`relative w-[68px] h-[68px] sm:w-[76px] sm:h-[76px] rounded-[22px] flex items-center justify-center text-[1.65rem] transition-all duration-200 ${
                  selected
                    ? "ring-2 ring-[var(--gray-900)] ring-offset-2 shadow-md scale-[1.02]"
                    : "shadow-sm group-hover:shadow-md group-hover:-translate-y-0.5"
                }`}
                style={{ backgroundColor: type.color || "var(--gray-100)" }}
              >
                <span aria-hidden="true" className="leading-none">
                  {type.icon}
                </span>
              </span>
              <span
                className={`text-[11px] sm:text-xs font-medium text-center leading-snug max-w-[84px] ${
                  selected ? "text-[var(--gray-900)]" : "text-[var(--gray-600)] group-hover:text-[var(--gray-900)]"
                }`}
              >
                {type.label}
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export function LandingEventPlaceholder({ eventSlug }) {
  const event = getLandingEventBrowse(eventSlug);
  const videoRef = useRef(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !event.videoSrc) return undefined;

    const tryPlay = () => {
      el.play().catch(() => {
        // Autoplay can be blocked; muted + playsInline usually works after load.
      });
    };

    tryPlay();
    el.addEventListener("canplay", tryPlay);
    return () => el.removeEventListener("canplay", tryPlay);
  }, [event.videoSrc, event.slug]);

  return (
    <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
      <div
        className="absolute inset-0"
        style={{ background: event.placeholderGradient }}
      />
      {event.imageSrc && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={event.imageSrc}
          alt=""
          className="absolute inset-0 w-full h-full object-cover"
        />
      )}
      {event.videoSrc && (
        <video
          ref={videoRef}
          key={event.videoSrc}
          className="absolute inset-0 w-full h-full object-cover"
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          poster={event.imageSrc || undefined}
        >
          <source src={event.videoSrc} type="video/mp4" />
        </video>
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/30 to-black/60 pointer-events-none" />
    </div>
  );
}
