"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  DEFAULT_LANDING_EVENT_SLUG,
  LANDING_EVENT_BROWSE,
  getLandingEventBrowse,
  getLandingVendorTypes,
  resolveLandingEventSlug,
  categorySlug,
} from "../constants/categories";
import {
  INLINE_BACKGROUND_VIDEO_ATTRS,
  startInlineBackgroundVideo,
} from "../utils/inlineBackgroundVideo";

const LandingEventNavContext = createContext(null);

function buildVendorsHref({ eventSlug, categorySlugValue, searchParams }) {
  const params = new URLSearchParams();
  params.set("mode", "vendors");
  params.set("event_type", eventSlug || DEFAULT_LANDING_EVENT_SLUG);

  if (categorySlugValue) {
    params.set("category", categorySlugValue);
  }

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

function getHeroMedia(slug) {
  const event = getLandingEventBrowse(slug);
  return {
    slug: event.slug,
    videoSrc: event.videoSrc || null,
    imageSrc: event.imageSrc || null,
    placeholderGradient:
      event.placeholderGradient ||
      "linear-gradient(145deg, #1a1420 0%, #3d2a4a 50%, #1a1420 100%)",
  };
}

function HeroVideo({ media }) {
  const videoRef = useRef(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !media.videoSrc) return undefined;
    // Keep clip inline (TikTok / iOS in-app). No el.load() — that pops fullscreen.
    return startInlineBackgroundVideo(el);
  }, [media.videoSrc, media.slug]);

  return (
    <div className="absolute inset-0 overflow-hidden landing-panel-fade" aria-hidden="true">
      <div
        className="absolute inset-0"
        style={{ background: media.placeholderGradient }}
      />
      {media.imageSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={media.imageSrc}
          alt=""
          className={`absolute inset-0 w-full h-full object-cover${
            media.slug === "all" ? " landing-hero-video--all" : ""
          }`}
        />
      ) : null}
      {media.videoSrc ? (
        <video
          ref={videoRef}
          src={media.videoSrc}
          className={`absolute inset-0 w-full h-full object-cover${
            media.slug === "all" ? " landing-hero-video--all" : ""
          }`}
          poster={media.imageSrc || undefined}
          {...INLINE_BACKGROUND_VIDEO_ATTRS}
        />
      ) : null}
      <div
        className={`absolute inset-0 bg-gradient-to-b pointer-events-none ${
          media.slug === "festivals"
            ? "from-black/20 via-black/10 to-black/40"
            : "from-black/45 via-black/30 to-black/60"
        }`}
      />
    </div>
  );
}

/** Owns the selected event slug + hero video so taps always swap the clip */
export function LandingEventNavProvider({ eventSlug, children }) {
  const serverSlug = resolveLandingEventSlug(eventSlug);
  const [optimisticSlug, setOptimisticSlug] = useState(serverSlug);

  useEffect(() => {
    setOptimisticSlug(serverSlug);
  }, [serverSlug]);

  const value = useMemo(
    () => ({
      optimisticSlug,
      setOptimisticSlug,
      serverSlug,
    }),
    [optimisticSlug, serverSlug]
  );

  const media = getHeroMedia(optimisticSlug);

  useEffect(() => {
    LANDING_EVENT_BROWSE.forEach((event) => {
      if (!event.videoSrc) return;
      const video = document.createElement("video");
      video.preload = "auto";
      video.muted = true;
      video.defaultMuted = true;
      video.playsInline = true;
      video.setAttribute("playsinline", "true");
      video.setAttribute("webkit-playsinline", "true");
      video.src = event.videoSrc;
    });
  }, []);

  return (
    <LandingEventNavContext.Provider value={value}>
      <div className="absolute inset-0 z-0 bg-[var(--gray-900)] overflow-hidden pointer-events-none">
        <HeroVideo key={media.slug} media={media} />
      </div>
      {children}
    </LandingEventNavContext.Provider>
  );
}

export function useLandingEventNav(fallbackSlug = DEFAULT_LANDING_EVENT_SLUG) {
  const ctx = useContext(LandingEventNavContext);
  if (ctx) return ctx;
  const resolved = resolveLandingEventSlug(fallbackSlug);
  return {
    optimisticSlug: resolved,
    setOptimisticSlug: () => {},
    serverSlug: resolved,
  };
}

/** @deprecated hero video now lives in LandingEventNavProvider */
export function LandingHeroBackdrop() {
  return null;
}

export function LandingEventHeroToggles({ activeEventSlug, clayPreview = false }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const { optimisticSlug, setOptimisticSlug } = useLandingEventNav(activeEventSlug);
  const active = optimisticSlug;

  const selectEvent = (slug) => {
    if (slug === active) return;
    setOptimisticSlug(slug);
    startTransition(() => {
      router.replace(
        buildVendorsHref({ eventSlug: slug, searchParams }),
        { scroll: false }
      );
    });
  };

  return (
    <div
      className={`w-full max-w-3xl mx-auto transition-opacity duration-300 ${
        isPending ? "opacity-90" : "opacity-100"
      }`}
    >
      <p className="text-center text-xs font-medium text-white/75 mb-2.5">
        I&apos;m planning a…
      </p>
      <div
        className="flex gap-2 overflow-x-auto scrollbar-hide -mx-3 px-3 sm:-mx-1 sm:px-1 py-1.5 scroll-smooth"
        role="tablist"
        aria-label="Event types"
        style={{ WebkitOverflowScrolling: "touch" }}
      >
        {LANDING_EVENT_BROWSE.map((event) => {
          const selected = event.slug === active;
          return (
            <button
              key={event.slug}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => selectEvent(event.slug)}
              className={`flex-shrink-0 inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold transition-all duration-200 whitespace-nowrap px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-full ${
                clayPreview
                  ? selected
                    ? "clay-event-pill-holo"
                    : "clay-event-pill-frost"
                  : selected
                    ? "bg-white text-[var(--gray-900)] shadow-lg"
                    : "bg-white/15 text-white/90 border border-white/25 hover:bg-white/25"
              }`}
            >
              <span aria-hidden="true">{event.icon}</span>
              {event.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function LandingVendorTypeChips({ activeEventSlug, activeCategory, clayPreview = false }) {
  const searchParams = useSearchParams();
  const event = getLandingEventBrowse(activeEventSlug);
  const vendorTypes = getLandingVendorTypes(event.slug);
  // Prefer the live URL so highlight clears as soon as tap-to-clear updates it
  const categoryFromUrl = searchParams.get("category") || activeCategory || "";
  const activeCatSlug = categoryFromUrl ? categorySlug(categoryFromUrl) : "";

  const clearChipHover = () => {
    // Drop sticky :hover / focus after tap-to-clear on touch devices
    if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  return (
    <section
      className={
        clayPreview
          ? "clay-browse-frost"
          : "landing-panel-fade sticky top-14 z-40 border-b border-[var(--gray-100)] bg-white/95 backdrop-blur-xl"
      }
      key={event.slug}
    >
      <div
        className={`mx-auto px-4 sm:px-6 ${
          clayPreview
            ? "max-w-5xl pt-1.5 pb-2 sm:pt-2 sm:pb-2"
            : "max-w-6xl pt-2.5 pb-3 sm:pt-3 sm:pb-3"
        }`}
      >
        <div
          className={`flex items-center gap-3 ${
            clayPreview
              ? "mb-1 flex-col text-center justify-center"
              : "mb-2 justify-between"
          }`}
        >
          <div className={`min-w-0 ${clayPreview ? "w-full" : ""}`}>
            <p
              className={`text-[10px] font-semibold uppercase tracking-[0.14em] ${
                clayPreview ? "clay-browse-eyebrow" : "text-[var(--gray-400)]"
              }`}
            >
              Browse by type
            </p>
            <h2
              className={`font-semibold truncate ${
                clayPreview
                  ? "clay-browse-title text-xs sm:text-sm"
                  : "text-[var(--gray-900)] text-sm sm:text-base"
              }`}
            >
              {event.slug === "all" ? "All vendors" : event.label}
            </h2>
          </div>
          {/* Non-clay only — on clay, tap the selected chip again to clear (no expanding row) */}
          {activeCatSlug && !clayPreview && (
            <Link
              href={buildVendorsHref({ eventSlug: event.slug, searchParams })}
              scroll={false}
              onClick={clearChipHover}
              className="text-xs sm:text-sm font-medium flex-shrink-0 underline-offset-2 hover:underline text-[var(--gray-600)] hover:text-[var(--gray-900)]"
            >
              Show all
            </Link>
          )}
        </div>

        <div
          className={
            clayPreview
              ? "clay-scroll-row clay-scroll-row--chips clay-scroll-row--chips-center gap-1.5 sm:gap-2"
              : "scroll-horizontal scrollbar-hide gap-2.5 sm:gap-3 pb-0.5"
          }
        >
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
                scroll={false}
                aria-pressed={selected}
                data-selected={selected ? "true" : "false"}
                onClick={clearChipHover}
                className={`group flex flex-col items-center snap-start focus-visible:outline-offset-2 ${
                  clayPreview
                    ? "gap-0.5 min-w-[44px] sm:min-w-[52px] shrink-0"
                    : "gap-1 min-w-[52px] sm:min-w-[72px]"
                }`}
              >
                <span
                  className={`relative flex items-center justify-center transition-all duration-200 ${
                    clayPreview
                      ? "clay-chip-glass w-9 h-9 sm:w-11 sm:h-11 rounded-full text-[0.95rem] sm:text-[1.15rem]"
                      : `w-10 h-10 sm:w-[64px] sm:h-[64px] rounded-[12px] sm:rounded-[20px] text-[1.05rem] sm:text-[1.5rem] ${
                          selected
                            ? "ring-2 ring-[var(--gray-900)] ring-offset-1 shadow-md scale-[1.02]"
                            : "shadow-sm group-hover:shadow-md group-hover:-translate-y-0.5"
                        }`
                  }`}
                  style={
                    clayPreview
                      ? undefined
                      : { backgroundColor: type.color || "var(--gray-100)" }
                  }
                >
                  <span aria-hidden="true" className="leading-none relative z-[1]">
                    {type.icon}
                  </span>
                </span>
                <span
                  className={`font-semibold text-center leading-snug ${
                    clayPreview
                      ? `clay-browse-chip-label text-[8px] sm:text-[10px] max-w-[52px] sm:max-w-[64px]${
                          selected ? " is-selected" : ""
                        }`
                      : `text-[9px] sm:text-[11px] max-w-[58px] sm:max-w-[80px] ${
                          selected
                            ? "text-[var(--gray-900)]"
                            : "text-[var(--gray-600)] group-hover:text-[var(--gray-900)]"
                        }`
                  }`}
                >
                  {type.label}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/** @deprecated hero video now lives in LandingEventNavProvider */
export function LandingEventPlaceholder() {
  return null;
}
