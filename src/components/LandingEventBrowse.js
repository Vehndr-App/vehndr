"use client";

import {
  createContext,
  useCallback,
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
  bindInlineBackgroundVideoGuards,
  prepareInlineBackgroundVideo,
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

/** New hero fades in on top of the old one (ms) */
const HERO_FADE_IN_MS = 450;

const HERO_VIDEO_DOM_ATTRS = {
  muted: true,
  loop: true,
  playsInline: true,
  controls: false,
  preload: "auto",
  disablePictureInPicture: true,
  "webkit-playsinline": "true",
  "x5-playsinline": "true",
  "x5-video-player-type": "h5",
  "x5-video-player-fullscreen": "false",
};

function playVideoEl(el) {
  if (!el) return;
  prepareInlineBackgroundVideo(el);
  const p = el.play();
  if (p && typeof p.catch === "function") p.catch(() => {});
}

/**
 * One permanent hero layer. The DOM node stays mounted for this slot index
 * for the life of the page — we only change which clip is in which slot.
 * Outgoing slot is never seeked / src-reset during a fade.
 */
function HeroSlot({
  media,
  role,
  fadeIn,
  onIncomingReady,
}) {
  const videoRef = useRef(null);
  const loadedSrcRef = useRef("");
  const playheadLockRef = useRef(null);
  const readySentRef = useRef(false);
  const onReadyRef = useRef(onIncomingReady);
  const isFront = role === "front";
  const isBack = role === "back";
  const isIncoming = role === "incoming";

  useEffect(() => {
    onReadyRef.current = onIncomingReady;
  }, [onIncomingReady]);

  // Load src only when the clip for this slot actually changes
  useEffect(() => {
    if (!media?.videoSrc) {
      loadedSrcRef.current = "";
      readySentRef.current = false;
      playheadLockRef.current = null;
      return;
    }
    const el = videoRef.current;
    if (!el) return;
    if (loadedSrcRef.current === media.videoSrc && el.getAttribute("src")) return;
    prepareInlineBackgroundVideo(el);
    el.src = media.videoSrc;
    loadedSrcRef.current = media.videoSrc;
    readySentRef.current = false;
    playheadLockRef.current = null;
  }, [media?.videoSrc, media?.slug]);

  // Back layer: lock playhead — if anything rewinds it, snap back
  useEffect(() => {
    const el = videoRef.current;
    if (!isBack || !el || !media?.videoSrc) {
      playheadLockRef.current = null;
      return undefined;
    }

    // Snapshot where we are right as we become the underlay
    if (el.currentTime > 0.05) {
      playheadLockRef.current = el.currentTime;
    }

    playVideoEl(el);

    const restore = () => {
      const locked = playheadLockRef.current;
      if (locked == null || locked < 0.25) return;
      if (el.currentTime < 0.12) {
        try {
          el.currentTime = locked;
        } catch {
          // ignore
        }
        playVideoEl(el);
      } else if (el.currentTime > 0.05) {
        playheadLockRef.current = el.currentTime;
      }
    };

    el.addEventListener("seeked", restore);
    el.addEventListener("loadeddata", restore);
    el.addEventListener("playing", restore);
    const iv = window.setInterval(restore, 120);

    return () => {
      el.removeEventListener("seeked", restore);
      el.removeEventListener("loadeddata", restore);
      el.removeEventListener("playing", restore);
      window.clearInterval(iv);
    };
  }, [isBack, media?.videoSrc, media?.slug]);

  // Front layer: keep playing, never seek
  useEffect(() => {
    if (!isFront || !media?.videoSrc) return;
    playVideoEl(videoRef.current);
  }, [isFront, media?.videoSrc, media?.slug]);

  // Incoming only: force t≈0, then notify
  useEffect(() => {
    if (!isIncoming) return undefined;
    const notify = () => onReadyRef.current?.(media.slug);

    if (!media?.videoSrc) {
      if (!readySentRef.current) {
        readySentRef.current = true;
        notify();
      }
      return undefined;
    }

    const el = videoRef.current;
    if (!el) return undefined;
    readySentRef.current = false;

    prepareInlineBackgroundVideo(el);
    const unbind = bindInlineBackgroundVideoGuards(el);
    el.pause();

    const signalReady = () => {
      if (readySentRef.current) return;
      if (el.readyState < 2) return;
      if (el.currentTime > 0.08) return;
      readySentRef.current = true;
      notify();
    };

    const seekToStart = () => {
      if (readySentRef.current) return;
      try {
        if (Math.abs(el.currentTime) > 0.08) {
          el.currentTime = 0;
          return;
        }
      } catch {
        // ignore
      }
      signalReady();
    };

    const onMeta = () => {
      try {
        el.currentTime = 0;
      } catch {
        // ignore
      }
    };

    el.addEventListener("loadedmetadata", onMeta);
    el.addEventListener("seeked", signalReady);
    el.addEventListener("canplay", seekToStart);
    el.addEventListener("loadeddata", seekToStart);

    if (loadedSrcRef.current !== media.videoSrc) {
      el.src = media.videoSrc;
      loadedSrcRef.current = media.videoSrc;
    } else if (el.readyState >= 1) {
      onMeta();
      if (el.readyState >= 2) seekToStart();
    }

    const t = window.setTimeout(() => {
      if (readySentRef.current) return;
      try {
        el.currentTime = 0;
      } catch {
        // ignore
      }
      readySentRef.current = true;
      notify();
    }, 2500);

    return () => {
      window.clearTimeout(t);
      el.removeEventListener("loadedmetadata", onMeta);
      el.removeEventListener("seeked", signalReady);
      el.removeEventListener("canplay", seekToStart);
      el.removeEventListener("loadeddata", seekToStart);
      unbind();
    };
  }, [isIncoming, media?.videoSrc, media?.slug]);

  if (!media) return null;

  // Front starts at 0 when fadeIn is false, then animates to 1 — back stays fully visible
  const opacity = isIncoming ? 0 : isBack ? 1 : isFront ? (fadeIn ? 1 : 0) : 0;

  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{
        opacity,
        zIndex: isFront || isIncoming ? 2 : 1,
        transition:
          isFront && fadeIn
            ? `opacity ${HERO_FADE_IN_MS}ms ease-in-out`
            : "none",
        pointerEvents: "none",
      }}
      aria-hidden="true"
    >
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
          className={`absolute inset-0 w-full h-full object-cover${
            media.slug === "all" ? " landing-hero-video--all" : ""
          }`}
          {...HERO_VIDEO_DOM_ATTRS}
          autoPlay={false}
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
  // slotSlugs[i] = category in that permanent DOM slot (null = empty)
  const [slotSlugs, setSlotSlugs] = useState(() => [serverSlug, null]);
  const [frontIndex, setFrontIndex] = useState(0);
  const [fadeIn, setFadeIn] = useState(true);
  // Extra layer only when underlay is still mid-fade and we need to preload next
  const [overflowIncoming, setOverflowIncoming] = useState(null);
  const fadeTimerRef = useRef(null);
  const frontIndexRef = useRef(0);
  const slotSlugsRef = useRef(slotSlugs);
  const optimisticRef = useRef(optimisticSlug);

  useEffect(() => {
    setOptimisticSlug(serverSlug);
  }, [serverSlug]);

  useEffect(() => {
    frontIndexRef.current = frontIndex;
  }, [frontIndex]);

  useEffect(() => {
    slotSlugsRef.current = slotSlugs;
  }, [slotSlugs]);

  useEffect(() => {
    optimisticRef.current = optimisticSlug;
  }, [optimisticSlug]);

  useEffect(
    () => () => {
      if (fadeTimerRef.current) window.clearTimeout(fadeTimerRef.current);
    },
    []
  );

  const value = useMemo(
    () => ({
      optimisticSlug,
      setOptimisticSlug,
      serverSlug,
    }),
    [optimisticSlug, serverSlug]
  );

  const promoteIncoming = useCallback((slug) => {
    if (slug !== optimisticRef.current) return;
    const fi = frontIndexRef.current;
    if (slotSlugsRef.current[fi] === slug) return;

    const newFront = fi === 0 ? 1 : 0;
    const oldFront = fi;

    if (fadeTimerRef.current) window.clearTimeout(fadeTimerRef.current);

    setOverflowIncoming(null);
    setSlotSlugs((prev) => {
      const next = [...prev];
      next[newFront] = slug;
      return next;
    });
    setFadeIn(false);
    setFrontIndex(newFront);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => setFadeIn(true));
    });

    fadeTimerRef.current = window.setTimeout(() => {
      setSlotSlugs((prev) => {
        const next = [...prev];
        if (frontIndexRef.current !== oldFront) next[oldFront] = null;
        return next;
      });
      fadeTimerRef.current = null;
    }, HERO_FADE_IN_MS + 100);
  }, []);

  // Park the next clip in the empty slot (or overflow if underlay is busy)
  useEffect(() => {
    const fi = frontIndex;
    const bi = fi === 0 ? 1 : 0;
    const frontSlug = slotSlugs[fi];
    if (!optimisticSlug || optimisticSlug === frontSlug) {
      setOverflowIncoming(null);
      return;
    }
    // Already sitting in back slot as underlay or loaded there
    if (slotSlugs[bi] === optimisticSlug) {
      setOverflowIncoming(null);
      return;
    }
    // Back free — load incoming into back slot
    if (slotSlugs[bi] == null) {
      setOverflowIncoming(null);
      setSlotSlugs((prev) => {
        if (prev[bi] != null || prev[fi] === optimisticSlug) return prev;
        const next = [...prev];
        next[bi] = optimisticSlug;
        return next;
      });
      return;
    }
    // Back still has old underlay mid-fade — use overflow layer
    setOverflowIncoming(optimisticSlug);
  }, [optimisticSlug, frontIndex, slotSlugs]);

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

  const backIndex = frontIndex === 0 ? 1 : 0;
  const frontSlug = slotSlugs[frontIndex];
  const backSlug = slotSlugs[backIndex];
  const backIsIncoming =
    backSlug != null &&
    backSlug === optimisticSlug &&
    backSlug !== frontSlug;

  const roleFor = (index) => {
    if (index === frontIndex) return "front";
    if (index === backIndex && backIsIncoming) return "incoming";
    if (index === backIndex && backSlug) return "back";
    return "idle";
  };

  return (
    <LandingEventNavContext.Provider value={value}>
      <div className="absolute inset-0 z-0 bg-[var(--gray-900)] overflow-hidden pointer-events-none">
        <HeroSlot
          key="hero-slot-0"
          media={slotSlugs[0] ? getHeroMedia(slotSlugs[0]) : null}
          role={roleFor(0)}
          fadeIn={frontIndex === 0 ? fadeIn : false}
          onIncomingReady={promoteIncoming}
        />
        <HeroSlot
          key="hero-slot-1"
          media={slotSlugs[1] ? getHeroMedia(slotSlugs[1]) : null}
          role={roleFor(1)}
          fadeIn={frontIndex === 1 ? fadeIn : false}
          onIncomingReady={promoteIncoming}
        />
        {overflowIncoming ? (
          <HeroSlot
            key="hero-slot-overflow"
            media={getHeroMedia(overflowIncoming)}
            role="incoming"
            fadeIn={false}
            onIncomingReady={promoteIncoming}
          />
        ) : null}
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
