"use client";

import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import SearchFilters from "./SearchFilters";
import {
  LandingEventHeroToggles,
  useLandingEventNav,
} from "./LandingEventBrowse";
import {
  DEFAULT_LANDING_EVENT_SLUG,
  LANDING_EVENT_BROWSE,
  LANDING_EVENTS_CATEGORIES,
  getLandingEventBrowse,
} from "../constants/categories";
import {
  SERVICE_AREA_NOTE,
  SERVICE_AREA_OPTIONS,
  getServiceAreaOption,
} from "../constants/serviceAreas";
import { useAuth } from "../contexts/AuthContext";

/** Round down to a multiple of 5 for cleaner hero copy (57 → "55+", 72 → "70+"). */
function formatTrustedVendorCount(count) {
  const n = Math.max(0, Number(count) || 0);
  if (n < 5) return n > 0 ? String(n) : null;
  return `${Math.floor(n / 5) * 5}+`;
}

export default function HomeToggle({
  categories = [],
  initialMode = "vendors",
  activeEventSlug = DEFAULT_LANDING_EVENT_SLUG,
  vendorCount = 0,
  clayPreview = false,
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { loading: authLoading } = useAuth();
  const canSeeEvents = true;
  const [mode, setMode] = useState(initialMode);
  // Optimistic slug updates the headline the moment you tap an event type
  const { optimisticSlug } = useLandingEventNav(activeEventSlug);
  const landingEvent = getLandingEventBrowse(optimisticSlug);

  // Sync mode from URL
  useEffect(() => {
    const urlMode = searchParams.get("mode");
    if (urlMode === "events" || urlMode === "vendors") {
      setMode(urlMode);
    }
  }, [searchParams]);

  // Redirect away from events mode if user can't see events (wait for auth to finish loading)
  useEffect(() => {
    if (authLoading) return;
    if (mode === "events" && !canSeeEvents) {
      setMode("vendors");
      const params = new URLSearchParams(searchParams.toString());
      params.set("mode", "vendors");
      params.delete("search");
      params.delete("type");
      params.delete("event_type");
      router.push(`/?${params.toString()}`);
    }
  }, [mode, canSeeEvents, authLoading, searchParams, router]);

  const handleModeChange = (newMode) => {
    setMode(newMode);
    const params = new URLSearchParams(searchParams.toString());
    params.set("mode", newMode);
    // Clear filters when switching modes
    params.delete("search");
    params.delete("category");
    params.delete("type");
    params.delete("event_type");
    params.delete("minPrice");
    params.delete("maxPrice");
    if (newMode === "vendors") {
      params.set("event_type", DEFAULT_LANDING_EVENT_SLUG);
    }
    router.replace(`/?${params.toString()}`, { scroll: false });
  };

  return (
    <div className="flex flex-col items-center flex-1 w-full min-h-0 gap-3 sm:gap-3.5">
      {/* Top: mode + trust badge stay near the nav */}
      <div className="flex flex-col items-center gap-2.5 sm:gap-3 w-full">
        <div
          className={`inline-flex rounded-full ${
            clayPreview
              ? "clay-mode-toggle"
              : "p-1.5 border bg-black/30 backdrop-blur-md border-white/20 shadow-lg"
          }`}
        >
          <button
            onClick={() => handleModeChange("vendors")}
            className={`px-6 py-2.5 rounded-full text-sm font-semibold transition-all duration-300 ${
              clayPreview
                ? mode === "vendors"
                  ? "clay-mode-toggle-active"
                  : "clay-mode-toggle-idle"
                : mode === "vendors"
                  ? "bg-white text-[var(--gray-900)] shadow-lg"
                  : "text-white/85 hover:text-white hover:bg-white/10"
            }`}
          >
            <span className="relative z-[1] flex items-center gap-2">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
                <polyline points="9 22 9 12 15 12 15 22"/>
              </svg>
              Vendors
            </span>
          </button>
          {canSeeEvents && (
            <button
              onClick={() => handleModeChange("events")}
              className={`px-6 py-2.5 rounded-full text-sm font-semibold transition-all duration-300 ${
                clayPreview
                  ? mode === "events"
                    ? "clay-mode-toggle-active"
                    : "clay-mode-toggle-idle"
                  : mode === "events"
                    ? "bg-white text-[var(--gray-900)] shadow-lg"
                    : "text-white/85 hover:text-white hover:bg-white/10"
              }`}
            >
              <span className="relative z-[1] flex items-center gap-2">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                  <line x1="16" y1="2" x2="16" y2="6"/>
                  <line x1="8" y1="2" x2="8" y2="6"/>
                  <line x1="3" y1="10" x2="21" y2="10"/>
                </svg>
                Events
              </span>
            </button>
          )}
        </div>

        <div className="h-7 sm:h-8 flex items-center justify-center">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/25 backdrop-blur-md border border-white/15 text-white/90 text-xs font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--mint-500)] animate-pulse" />
            {mode === "vendors"
              ? (() => {
                  const label = formatTrustedVendorCount(vendorCount);
                  return label ? `${label} trusted vendors` : "Trusted local vendors";
                })()
              : "Live at 50+ events"}
          </div>
        </div>
      </div>

      {/*
        Lower cluster sits near Browse by type so the empty video band
        becomes breathing room under the trust badge instead.
      */}
      <div className="mt-auto flex flex-col items-center gap-3 sm:gap-3.5 w-full pt-5 sm:pt-8">
        <div className="text-center max-w-2xl mx-auto w-full">
          <div className="min-h-0 sm:min-h-[4.75rem] md:min-h-[5.75rem] flex items-center justify-center mb-2 sm:mb-3 px-1">
            <h1
              key={mode === "vendors" ? landingEvent.slug : "events"}
              className="font-display text-[1.7rem] leading-tight sm:text-4xl md:text-5xl text-white tracking-tight drop-shadow-md landing-hero-copy-fade"
            >
              {mode === "vendors"
                ? landingEvent.tagline
                : "Discover amazing events"}
            </h1>
          </div>

          <div className="min-h-0 sm:min-h-[3rem] flex items-center justify-center">
            <p
              key={`sub-${mode === "vendors" ? landingEvent.slug : "events"}`}
              className="text-white/85 text-sm sm:text-base max-w-lg mx-auto drop-shadow-sm landing-hero-copy-fade px-1"
            >
              {mode === "vendors"
                ? landingEvent.slug === "all"
                  ? "Makers, creatives & event vendors — all in one place."
                  : "Pick your event type, then choose the vendors you need."
                : "Find events near you, RSVP, and connect with event organizers and vendors."}
            </p>
          </div>
        </div>

        <div className="w-full max-w-3xl mx-auto min-h-[3.75rem] sm:min-h-[4.75rem]">
          {mode === "vendors" ? (
            <LandingEventHeroToggles
              activeEventSlug={activeEventSlug}
              clayPreview={clayPreview}
            />
          ) : (
            <EventsHeroToggles
              activeEventSlug={activeEventSlug}
              clayPreview={clayPreview}
            />
          )}
        </div>

        <div className="w-full max-w-5xl mx-auto">
          {mode === "vendors" ? (
            <SearchFilters
              categories={categories}
              glass
              clay={clayPreview}
              eventType={activeEventSlug}
            />
          ) : (
            <EventSearchFilters glass clay={clayPreview} />
          )}
        </div>
      </div>
    </div>
  );
}

function EventsHeroToggles({ activeEventSlug, clayPreview = false }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const active = activeEventSlug || "all";

  const selectCategory = (slug) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("mode", "events");
    if (!slug || slug === "all") {
      params.delete("event_type");
    } else {
      params.set("event_type", slug);
    }
    router.replace(`/?${params.toString()}`, { scroll: false });
  };

  return (
    <div className="w-full max-w-3xl mx-auto">
      <p className="text-center text-xs font-medium text-white/75 mb-2.5">
        Browse events by…
      </p>
      <div
        className="flex gap-2 overflow-x-auto scrollbar-hide -mx-3 px-3 sm:-mx-1 sm:px-1 py-1.5 scroll-smooth"
        role="tablist"
        aria-label="Event categories"
        style={{ WebkitOverflowScrolling: "touch" }}
      >
        {LANDING_EVENTS_CATEGORIES.map((cat) => {
          const selected = cat.slug === active;
          return (
            <button
              key={cat.slug}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => selectCategory(cat.slug)}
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
              <span aria-hidden="true">{cat.icon}</span>
              {cat.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function placeEventPopover(anchor, setPos, preferredWidth, estimatedHeight) {
  if (!anchor || typeof window === "undefined") return;
  const rect = anchor.getBoundingClientRect();
  const viewH = window.innerHeight || 800;
  const viewW = window.innerWidth || 390;
  const width = Math.min(preferredWidth, viewW - 24);
  let left = rect.left + rect.width / 2 - width / 2;
  left = Math.max(12, Math.min(left, viewW - width - 12));
  let top = rect.bottom + 12;
  if (top + estimatedHeight > viewH - 12) {
    top = rect.top - estimatedHeight - 12;
  }
  top = Math.max(12, Math.min(top, viewH - estimatedHeight - 12));
  setPos({ top, left, width });
}

const EVENT_SIZE_OPTIONS = [
  { value: "tiny", label: "Tiny (100–500)" },
  { value: "small", label: "Small (500–1,000)" },
  { value: "medium", label: "Medium (1,000–5,000)" },
  { value: "large", label: "Large (5,000–10,000)" },
  { value: "xlarge", label: "Xtra Large (10,000–30,000)" },
  { value: "giant", label: "Giant (30,000–60,000)" },
  { value: "mega", label: "Mega (60,000–100,000+)" },
];

const EVENT_LENGTH_OPTIONS = [
  { value: "1", label: "1 Day" },
  { value: "2-3", label: "2 – 3 Days" },
  { value: "4+", label: "4+ Days" },
];

const EVENT_VENUE_OPTIONS = [
  { value: "indoor", label: "Indoor" },
  { value: "outdoor", label: "Outdoor" },
  { value: "both", label: "Indoor & Outdoor" },
  { value: "beach", label: "Beach" },
  { value: "rooftop", label: "Rooftop" },
  { value: "park", label: "Park / Lawn" },
  { value: "cruise ship", label: "Cruise Ship" },
  { value: "hotel", label: "Hotel" },
  { value: "downtown", label: "Downtown" },
  { value: "ski resort", label: "Ski Resort" },
];

function EventSearchFilters({ glass = false, clay = false }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [date, setDate] = useState(searchParams.get("date") || "");
  const [serviceArea, setServiceArea] = useState(searchParams.get("location") || "");
  const [size, setSize] = useState(searchParams.get("size") || "");
  const [length, setLength] = useState(searchParams.get("length") || "");
  const [venueType, setVenueType] = useState(searchParams.get("venue_type") || "");
  const [isWhereOpen, setIsWhereOpen] = useState(false);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [wherePos, setWherePos] = useState({ top: 0, left: 0, width: 280 });
  const [filtersPos, setFiltersPos] = useState({ top: 0, left: 0, width: 310 });
  const [portalReady, setPortalReady] = useState(false);
  const whereRef = useRef(null);
  const wherePanelRef = useRef(null);
  const filtersBtnRef = useRef(null);
  const filtersPanelRef = useRef(null);
  const selectedArea = getServiceAreaOption(serviceArea);

  const handleSearch = (overrides = {}) => {
    const params = new URLSearchParams();
    params.set("mode", "events");
    const activeEventType = searchParams.get("event_type");
    if (activeEventType && activeEventType !== "all") params.set("event_type", activeEventType);
    const nextSearch = overrides.search !== undefined ? overrides.search : search;
    const nextDate = overrides.date !== undefined ? overrides.date : date;
    const nextArea = overrides.serviceArea !== undefined ? overrides.serviceArea : serviceArea;
    const nextSize = overrides.size !== undefined ? overrides.size : size;
    const nextLength = overrides.length !== undefined ? overrides.length : length;
    const nextVenue = overrides.venueType !== undefined ? overrides.venueType : venueType;
    if (nextSearch) params.set("search", nextSearch);
    if (nextDate) params.set("date", nextDate);
    if (nextArea) params.set("location", nextArea);
    if (nextSize) params.set("size", nextSize);
    if (nextLength) params.set("length", nextLength);
    if (nextVenue) params.set("venue_type", nextVenue);
    router.push(`/?${params.toString()}`);
  };

  const activeFilterCount = [size, length, venueType].filter(Boolean).length;
  const liquidHero = clay && glass;
  const shellClass = liquidHero
    ? "clay-search-liquid clay-search-liquid--fields p-1.5 sm:p-2"
    : clay
      ? "bg-white/80 backdrop-blur-xl rounded-[28px] shadow-[0_8px_24px_rgba(0,0,0,0.22)] border border-white/80 p-2"
      : glass
        ? "bg-white/90 rounded-[var(--radius-2xl)] shadow-[0_20px_50px_rgba(0,0,0,0.35)] border border-white/70 p-2"
        : "bg-white rounded-[var(--radius-2xl)] shadow-[var(--shadow-card)] border border-[var(--gray-100)] p-2";
  const labelClass = liquidHero
    ? "text-[10px] sm:text-xs font-medium text-white/70 leading-none"
    : "text-xs font-medium text-[var(--gray-500)]";
  const valueClass = liquidHero
    ? "text-[13px] sm:text-sm font-semibold text-white truncate drop-shadow-sm leading-tight"
    : "text-sm font-semibold text-[var(--gray-900)] truncate";
  const rowHover = liquidHero
    ? "hover:bg-white/10 focus-within:bg-white/10"
    : glass
      ? "hover:bg-black/[0.04] focus-within:bg-black/[0.04]"
      : "hover:bg-[var(--gray-50)] focus-within:bg-[var(--gray-50)]";
  const rowHoverBtn = liquidHero
    ? "hover:bg-white/10"
    : glass
      ? "hover:bg-black/[0.04]"
      : "hover:bg-[var(--gray-50)]";
  const dividerClass = liquidHero
    ? "w-px self-stretch bg-white/25 my-1.5 sm:my-2 flex-shrink-0"
    : "hidden sm:block w-px bg-[var(--gray-200)] my-2";
  const fieldPad = liquidHero ? "px-2 sm:px-4 py-1.5 sm:py-3" : "px-4 py-3";
  const fieldRound = liquidHero ? "rounded-xl" : "rounded-[var(--radius-xl)]";
  const selectedFilterLabel = activeFilterCount > 0 ? `${activeFilterCount} active` : "More";

  useEffect(() => {
    setPortalReady(true);
  }, []);

  useEffect(() => {
    const onOutside = (event) => {
      const inWhere =
        whereRef.current?.contains(event.target) ||
        wherePanelRef.current?.contains(event.target);
      if (!inWhere) setIsWhereOpen(false);
      const inFilters =
        filtersBtnRef.current?.contains(event.target) ||
        filtersPanelRef.current?.contains(event.target);
      if (!inFilters) setIsFiltersOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  useEffect(() => {
    if (!liquidHero) return;
    const reposition = () => {
      if (isWhereOpen) placeEventPopover(whereRef.current, setWherePos, 280, 320);
      if (isFiltersOpen) placeEventPopover(filtersBtnRef.current, setFiltersPos, 280, 320);
    };
    if (isWhereOpen || isFiltersOpen) {
      reposition();
      window.addEventListener("resize", reposition);
      window.addEventListener("scroll", reposition, true);
      return () => {
        window.removeEventListener("resize", reposition);
        window.removeEventListener("scroll", reposition, true);
      };
    }
  }, [isWhereOpen, isFiltersOpen, liquidHero]);

  const openWhere = () => {
    const next = !isWhereOpen;
    setIsWhereOpen(next);
    setIsFiltersOpen(false);
    if (next) {
      placeEventPopover(whereRef.current, setWherePos, 280, 320);
      requestAnimationFrame(() =>
        placeEventPopover(whereRef.current, setWherePos, 280, 320)
      );
    }
  };

  const openFilters = () => {
    const next = !isFiltersOpen;
    setIsFiltersOpen(next);
    setIsWhereOpen(false);
    if (next) {
      placeEventPopover(filtersBtnRef.current, setFiltersPos, 280, 320);
      requestAnimationFrame(() =>
        placeEventPopover(filtersBtnRef.current, setFiltersPos, 280, 320)
      );
    }
  };

  const wherePanel = isWhereOpen ? (
    <div
      ref={wherePanelRef}
      style={
        liquidHero
          ? {
              position: "fixed",
              top: wherePos.top,
              left: wherePos.left,
              width: wherePos.width || 280,
              zIndex: 9999,
            }
          : undefined
      }
      className={
        liquidHero
          ? "clay-calendar-glass p-2 overflow-hidden"
          : "absolute bottom-full sm:bottom-auto sm:top-full left-0 mb-2 sm:mb-0 sm:mt-2 w-[260px] bg-white rounded-[var(--radius-xl)] shadow-[var(--shadow-xl)] border border-[var(--gray-100)] z-[9999] overflow-hidden"
      }
    >
      <div className={`px-3 py-2 mb-1 ${liquidHero ? "" : "bg-[var(--violet-50)] border-b border-[var(--violet-100)]"}`}>
        <p className={`text-[11px] font-semibold leading-snug ${liquidHero ? "text-[var(--gray-700)]" : "text-[var(--violet-700)]"}`}>
          {SERVICE_AREA_NOTE}
        </p>
      </div>
      <div className={`${liquidHero ? "clay-popover-scroll px-1 pb-1" : "max-h-64 overflow-y-auto py-1"}`} role="listbox">
        {SERVICE_AREA_OPTIONS.map((opt, index) => {
          const prev = SERVICE_AREA_OPTIONS[index - 1];
          const showStateLabel =
            opt.kind === "state" ||
            (opt.kind === "city" && prev?.state !== opt.state && prev?.kind !== "state");
          const stateTitle =
            opt.state === "tx" ? "Texas" : opt.state === "az" ? "Arizona" : null;
          return (
            <div key={opt.value || "all"}>
              {opt.kind === "all" ? null : showStateLabel && stateTitle && opt.kind === "state" ? (
                <div className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wide text-[var(--gray-500)]">
                  {stateTitle}
                </div>
              ) : null}
              <button
                type="button"
                role="option"
                aria-selected={serviceArea === opt.value}
                onClick={() => {
                  setServiceArea(opt.value);
                  setIsWhereOpen(false);
                }}
                className={
                  liquidHero
                    ? `clay-popover-option ${serviceArea === opt.value ? "is-active" : ""} ${opt.kind === "city" ? "pl-5" : ""}`
                    : `w-full text-left px-3 py-2 text-sm transition-colors ${
                        serviceArea === opt.value
                          ? "bg-[var(--violet-50)] text-[var(--violet-700)] font-semibold"
                          : "text-[var(--gray-800)] hover:bg-[var(--gray-50)]"
                      } ${opt.kind === "city" ? "pl-5" : ""}`
                }
              >
                {opt.label}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  ) : null;

  const filtersPanel = isFiltersOpen ? (
    <div
      ref={filtersPanelRef}
      style={
        liquidHero
          ? {
              position: "fixed",
              top: filtersPos.top,
              left: filtersPos.left,
              width: filtersPos.width || 310,
              zIndex: 9999,
            }
          : undefined
      }
      className={
        liquidHero
          ? "clay-calendar-glass clay-filters-glass"
          : "absolute bottom-full sm:bottom-auto sm:top-full right-0 mb-2 sm:mb-0 sm:mt-2 w-[300px] bg-white rounded-[var(--radius-xl)] shadow-[var(--shadow-xl)] border border-[var(--gray-100)] z-[9999] overflow-hidden"
      }
    >
      <div className="p-3.5 space-y-3.5 max-h-[360px] overflow-y-auto">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--gray-500)] mb-1.5">
            Size (# attendees)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {EVENT_SIZE_OPTIONS.map((opt) => {
              const active = size === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setSize(active ? "" : opt.value)}
                  className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                    active
                      ? "bg-[var(--violet-600)] text-white"
                      : "bg-[var(--gray-100)] text-[var(--gray-700)] hover:bg-[var(--gray-200)]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--gray-500)] mb-1.5">
            Length (# days)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {EVENT_LENGTH_OPTIONS.map((opt) => {
              const active = length === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setLength(active ? "" : opt.value)}
                  className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                    active
                      ? "bg-[var(--violet-600)] text-white"
                      : "bg-[var(--gray-100)] text-[var(--gray-700)] hover:bg-[var(--gray-200)]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--gray-500)] mb-1.5">
            Venue type
          </p>
          <div className="flex flex-wrap gap-1.5">
            {EVENT_VENUE_OPTIONS.map((opt) => {
              const active = venueType === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setVenueType(active ? "" : opt.value)}
                  className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                    active
                      ? "bg-[var(--violet-600)] text-white"
                      : "bg-[var(--gray-100)] text-[var(--gray-700)] hover:bg-[var(--gray-200)]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-t border-[var(--gray-100)] bg-white/60">
        <button
          type="button"
          onClick={() => {
            setSize("");
            setLength("");
            setVenueType("");
            setIsFiltersOpen(false);
            handleSearch({ size: "", length: "", venueType: "" });
          }}
          className="text-xs font-medium text-[var(--gray-500)] hover:text-[var(--gray-800)]"
        >
          Clear
        </button>
        <button
          type="button"
          onClick={() => {
            setIsFiltersOpen(false);
            handleSearch();
          }}
          className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[var(--violet-600)] text-white hover:bg-[var(--violet-700)]"
        >
          Apply
        </button>
      </div>
    </div>
  ) : null;

  return (
    <>
      <div className={shellClass}>
      <div className="flex flex-row items-center gap-0 min-w-0 overflow-visible">
        <div className="flex-[1.35] sm:flex-[2] relative min-w-0">
          <label
            htmlFor="event-search"
            className={`flex items-center gap-1.5 sm:gap-3 ${fieldPad} ${fieldRound} ${rowHover} focus-within:ring-2 focus-within:ring-white/30 transition-colors cursor-text`}
          >
            {liquidHero ? (
              <div className="hidden sm:flex w-10 h-10 rounded-full items-center justify-center flex-shrink-0" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.95)" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8"/>
                  <path d="m21 21-4.35-4.35"/>
                </svg>
              </div>
            ) : clay ? (
              <div className="w-10 h-10 rounded-full clay-icon-btn clay-emoji-icon flex items-center justify-center flex-shrink-0" aria-hidden="true">
                <span>🔍</span>
              </div>
            ) : (
              <div className="w-10 h-10 rounded-full bg-[var(--violet-100)] flex items-center justify-center flex-shrink-0">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--violet-600)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8"/>
                  <path d="m21 21-4.35-4.35"/>
                </svg>
              </div>
            )}
            <div className="flex-1 min-w-0">
              <div className={labelClass}>Search</div>
              <input
                id="event-search"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                placeholder="Events..."
                className={`w-full text-sm font-semibold placeholder:font-normal bg-transparent border-none outline-none truncate ${
                  liquidHero
                    ? "text-white placeholder:text-white/55 drop-shadow-sm"
                    : "text-[var(--gray-900)] placeholder:text-[var(--gray-400)]"
                }`}
                style={{ fontSize: "16px" }}
                inputMode="search"
                enterKeyHint="search"
              />
            </div>
          </label>
        </div>

        <div className={dividerClass} aria-hidden="true" />

        <div className="flex-[0.85] sm:flex-1 min-w-0">
          <div className={`relative flex items-center ${fieldPad} ${fieldRound} ${rowHoverBtn} transition-colors`}>
            <div className="flex-1 min-w-0">
              <div className={labelClass}>When</div>
              <div className={valueClass}>
                {date
                  ? new Date(`${date}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })
                  : "Any date"}
              </div>
              <input
                type="date"
                aria-label="Event date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                min={new Date().toISOString().split("T")[0]}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>
          </div>
        </div>

        <div className={dividerClass} aria-hidden="true" />

        <div ref={whereRef} className="relative flex-[0.9] sm:flex-1 min-w-0">
          <button
            type="button"
            onClick={openWhere}
            className={`w-full flex items-center ${fieldPad} ${fieldRound} ${rowHoverBtn} transition-colors text-left`}
            aria-expanded={isWhereOpen}
          >
            <div className="min-w-0 flex-1">
              <div className={labelClass}>Where</div>
              <div className={valueClass}>
                <span className="sm:hidden">{serviceArea ? selectedArea.label : "TX·AZ"}</span>
                <span className="hidden sm:inline">{serviceArea ? selectedArea.label : "TX & AZ"}</span>
              </div>
            </div>
          </button>
          {wherePanel &&
            (liquidHero && portalReady && typeof document !== "undefined"
              ? createPortal(wherePanel, document.body)
              : wherePanel)}
        </div>

        <div className={dividerClass} aria-hidden="true" />

        <div ref={filtersBtnRef} className="relative flex-[0.8] sm:flex-1 min-w-0">
          <button
            type="button"
            onClick={openFilters}
            className={`w-full flex items-center ${fieldPad} ${fieldRound} ${rowHoverBtn} transition-colors text-left`}
            aria-expanded={isFiltersOpen}
          >
            <div className="min-w-0 flex-1">
              <div className={labelClass}>Filters</div>
              <div className={valueClass}>
                {selectedFilterLabel}
              </div>
            </div>
          </button>
          {filtersPanel &&
            (liquidHero && portalReady && typeof document !== "undefined"
              ? createPortal(filtersPanel, document.body)
              : filtersPanel)}
        </div>

        <button
          type="button"
          onClick={handleSearch}
          className={`items-center justify-center gap-2 ml-1 px-4 py-2.5 sm:px-7 sm:py-3 font-semibold transition-all flex-shrink-0 ${
            glass ? "hidden sm:flex" : "flex"
          } ${
            liquidHero
              ? "rounded-xl bg-white/20 text-white border border-white/35 hover:bg-white/30 backdrop-blur-md"
              : clay
                ? "clay-search-submit rounded-full"
                : "bg-gradient-primary text-white rounded-[var(--radius-xl)] hover:shadow-lg hover:shadow-[var(--violet-500)]/25"
          }`}
        >
          {liquidHero ? (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8"/>
              <path d="m21 21-4.35-4.35"/>
            </svg>
          ) : clay ? (
            <span aria-hidden="true">🔍</span>
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8"/>
              <path d="m21 21-4.35-4.35"/>
            </svg>
          )}
          <span>Search</span>
        </button>
      </div>
      </div>
      <p className={`mt-2 text-center text-xs ${glass ? "text-white/80 drop-shadow-sm" : "text-[var(--gray-500)]"}`}>
        {SERVICE_AREA_NOTE}
      </p>
    </>
  );
}

