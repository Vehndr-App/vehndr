"use client";

import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { useRouter, useSearchParams } from "next/navigation";
import {
  getVendorCategoryLabel,
  normalizeVendorCategories,
  getLandingVendorTypes,
  resolveLandingEventSlug,
  categorySlug,
} from "../constants/categories";
import {
  SERVICE_AREA_NOTE,
  SERVICE_AREA_OPTIONS,
  getServiceAreaOption,
} from "../constants/serviceAreas";

export default function SearchFilters({ categories = [], variant = "full", basePath = "/", eventType = "", glass = false, clay = false }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  
  const [searchQuery, setSearchQuery] = useState(searchParams.get("search") || "");
  const [serviceArea, setServiceArea] = useState(searchParams.get("location") || "");
  const [isDateOpen, setIsDateOpen] = useState(false);
  const [isWhereOpen, setIsWhereOpen] = useState(false);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState(null);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [calendarPos, setCalendarPos] = useState({ top: 0, left: 0, width: 300 });
  const [wherePos, setWherePos] = useState({ top: 0, left: 0, width: 280 });
  const [filtersPos, setFiltersPos] = useState({ top: 0, left: 0, width: 340 });
  const [portalReady, setPortalReady] = useState(false);

  // Initialize selected categories from URL params (supports multiple categories)
  const initialCategories = searchParams.get("category")
    ? normalizeVendorCategories(searchParams.get("category").split(',').filter(Boolean))
    : [];

  const [filters, setFilters] = useState({
    categories: initialCategories,
    minPrice: searchParams.get("minPrice") || "",
    maxPrice: searchParams.get("maxPrice") || "",
    rating: searchParams.get("rating") || "",
    availability: searchParams.get("availability") || "",
  });
  
  const dateRef = useRef(null);
  const whereRef = useRef(null);
  const filtersBtnRef = useRef(null);
  const filtersRef = useRef(null);
  const searchInputRef = useRef(null);
  const calendarPanelRef = useRef(null);
  const wherePanelRef = useRef(null);
  const selectedArea = getServiceAreaOption(serviceArea);

  const placePopover = (anchor, setPos, preferredWidth, estimatedHeight) => {
    if (!anchor || typeof window === "undefined") return;
    const rect = anchor.getBoundingClientRect();
    const viewH = window.innerHeight || document.documentElement.clientHeight || 800;
    const viewW = window.innerWidth || document.documentElement.clientWidth || 390;
    const width = Math.min(preferredWidth, viewW - 24);
    let left = rect.left + rect.width / 2 - width / 2;
    left = Math.max(12, Math.min(left, viewW - width - 12));
    let top = rect.bottom + 12;
    if (top + estimatedHeight > viewH - 12) {
      top = rect.top - estimatedHeight - 12;
    }
    top = Math.max(12, Math.min(top, viewH - estimatedHeight - 12));
    setPos({ top, left, width });
  };

  const placeCalendar = () => placePopover(dateRef.current, setCalendarPos, 300, 390);
  const placeWhere = () => placePopover(whereRef.current, setWherePos, 280, 320);
  const placeFilters = () => placePopover(filtersBtnRef.current, setFiltersPos, 320, 360);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      const inDate =
        dateRef.current?.contains(event.target) ||
        calendarPanelRef.current?.contains(event.target);
      if (!inDate) setIsDateOpen(false);

      const inWhere =
        whereRef.current?.contains(event.target) ||
        wherePanelRef.current?.contains(event.target);
      if (!inWhere) setIsWhereOpen(false);

      const inFilters =
        filtersBtnRef.current?.contains(event.target) ||
        filtersRef.current?.contains(event.target);
      if (!inFilters) setIsFiltersOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    setPortalReady(true);
  }, []);

  useEffect(() => {
    if (!glass) return;
    const onReposition = () => {
      if (isDateOpen) placeCalendar();
      if (isWhereOpen) placeWhere();
      if (isFiltersOpen) placeFilters();
    };
    if (isDateOpen || isWhereOpen || isFiltersOpen) {
      onReposition();
      window.addEventListener("resize", onReposition);
      window.addEventListener("scroll", onReposition, true);
      return () => {
        window.removeEventListener("resize", onReposition);
        window.removeEventListener("scroll", onReposition, true);
      };
    }
  }, [isDateOpen, isWhereOpen, isFiltersOpen, glass]);

  const applyFilters = () => {
    const params = new URLSearchParams();
    const mode = searchParams.get("mode") || "vendors";
    if (basePath === "/" || basePath.startsWith("/?")) {
      params.set("mode", mode);
    }

    const trimmedSearch = searchQuery.trim();
    if (trimmedSearch) {
      params.set("search", trimmedSearch);
      // Keyword search is broad — don't lock to the current event tab
    } else {
      // Keep event browse context when not keyword-searching
      const urlEventType = eventType || searchParams.get("event_type");
      if (urlEventType) params.set("event_type", urlEventType);
    }

    if (serviceArea) params.set("location", serviceArea);
    if (filters.categories && filters.categories.length > 0) {
      params.set("category", filters.categories.join(","));
    }
    if (filters.minPrice) params.set("minPrice", filters.minPrice);
    if (filters.maxPrice) params.set("maxPrice", filters.maxPrice);
    if (filters.rating) params.set("rating", filters.rating);
    if (selectedDate) params.set("date", selectedDate.toISOString().split("T")[0]);

    ["event_id", "flow"].forEach((key) => {
      const v = searchParams.get(key);
      if (v) params.set(key, v);
    });

    const path = basePath.split("?")[0] || "/";
    router.push(`${path}${params.toString() ? `?${params.toString()}` : ""}`);
    setIsFiltersOpen(false);
    setIsDateOpen(false);
    setIsWhereOpen(false);
  };

  const clearFilters = () => {
    setSearchQuery("");
    setServiceArea("");
    setFilters({
      categories: [],
      minPrice: "",
      maxPrice: "",
      rating: "",
      availability: "",
    });
    setSelectedDate(null);
    const preserved = new URLSearchParams();
    ["event_id", "flow"].forEach((key) => {
      const v = searchParams.get(key);
      if (v) preserved.set(key, v);
    });
    const path = basePath.split("?")[0] || "/";
    const q = preserved.toString();
    router.push(q ? `${path}?${q}` : path);
  };

  // Extra filters only (When/Where live in their own fields)
  const activeFilterCount =
    (filters.categories.length > 0 ? 1 : 0) +
    (filters.minPrice ? 1 : 0) +
    (filters.maxPrice ? 1 : 0) +
    (filters.rating ? 1 : 0) +
    (filters.availability ? 1 : 0);

  // Generate calendar days
  const generateCalendarDays = () => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    
    const days = [];
    
    // Empty cells for days before the first day of the month
    for (let i = 0; i < firstDay; i++) {
      days.push(null);
    }
    
    // Days of the month
    for (let day = 1; day <= daysInMonth; day++) {
      days.push(new Date(year, month, day));
    }
    
    return days;
  };

  const days = generateCalendarDays();
  const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  const navigateMonth = (direction) => {
    setCurrentMonth(prev => {
      const newDate = new Date(prev);
      newDate.setMonth(newDate.getMonth() + direction);
      return newDate;
    });
  };

  if (variant === "compact") {
    return (
      <button
        onClick={() => setIsFiltersOpen(true)}
        className="flex items-center gap-2 h-10 px-4 rounded-full bg-white border border-[var(--gray-200)] shadow-sm hover:shadow-md transition-all"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="8"/>
          <path d="m21 21-4.35-4.35"/>
        </svg>
        <span className="text-sm text-[var(--gray-500)]">Search vendors...</span>
      </button>
    );
  }

  const shellClass = clay && glass
    ? "clay-search-liquid clay-search-liquid--fields p-1.5 sm:p-2"
    : clay
      ? "bg-white/80 backdrop-blur-xl rounded-[28px] shadow-[0_8px_24px_rgba(0,0,0,0.22)] border border-white/80 p-2"
      : glass
        ? "bg-white/90 rounded-[var(--radius-2xl)] shadow-[0_20px_50px_rgba(0,0,0,0.35)] border border-white/70 p-2"
        : "bg-white rounded-[var(--radius-2xl)] shadow-[var(--shadow-card)] border border-[var(--gray-100)] p-2";
  const liquidHero = clay && glass;
  // Same vendor types as Browse by type (for the current event tab)
  const landingEventSlug = resolveLandingEventSlug(
    eventType || searchParams.get("event_type") || "all"
  );
  const landingVendorTypes = getLandingVendorTypes(landingEventSlug);
  // Same vendor types as “Browse by type” for the current event tab
  const filterCategoryOptions = liquidHero ? landingVendorTypes : null;
  const isCategorySelected = (value) =>
    filters.categories.some(
      (c) => categorySlug(c) === categorySlug(value) || c === value
    );
  const toggleCategory = (value) => {
    const selected = isCategorySelected(value);
    const valueSlug = categorySlug(value);
    const newCategories = selected
      ? filters.categories.filter(
          (c) => categorySlug(c) !== valueSlug && c !== value
        )
      : [...filters.categories, valueSlug || value];
    setFilters({ ...filters, categories: newCategories });
  };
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
  const fieldPad = liquidHero
    ? "px-2 sm:px-4 py-1.5 sm:py-3"
    : "px-4 py-3";
  const fieldRound = liquidHero ? "rounded-xl" : "rounded-[var(--radius-xl)]";
  // Short labels on small screens so the one-line bar stays readable
  const whenLabel = selectedDate
    ? selectedDate.toLocaleDateString("en-US", { month: "short", day: "numeric" })
    : "Any";
  const whereLabel = serviceArea ? selectedArea.label : "TX·AZ";

  return (
    <>
      {/* Landing search: Search · When · Where · Filters — one row (mobile-friendly sizing) */}
      <div className={shellClass}>
        <div className="flex flex-row items-center gap-0 min-w-0 overflow-visible">
          
          {/* Search Input */}
          <div className="flex-[1.35] sm:flex-[2] relative min-w-0">
            <label 
              htmlFor="vendor-search"
              className={`flex items-center gap-1.5 sm:gap-3 ${fieldPad} ${fieldRound} ${rowHover} focus-within:ring-2 focus-within:ring-white/30 transition-colors cursor-text`}
            >
              <div
                className={`hidden sm:flex w-10 h-10 rounded-full items-center justify-center flex-shrink-0 ${
                  liquidHero ? "" : clay ? "clay-icon-btn clay-emoji-icon" : "bg-[var(--coral-100)]"
                }`}
                aria-hidden="true"
              >
                {liquidHero ? (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.95)" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="11" cy="11" r="8"/>
                    <path d="m21 21-4.35-4.35"/>
                  </svg>
                ) : clay ? (
                  <span>🔍</span>
                ) : (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--coral-600)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="11" cy="11" r="8"/>
                    <path d="m21 21-4.35-4.35"/>
                  </svg>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className={labelClass}>Search</div>
                <input
                  id="vendor-search"
                  ref={searchInputRef}
                  type="text"
                  inputMode="search"
                  enterKeyHint="search"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck="false"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
                  placeholder="Vendors..."
                  className={`w-full text-sm font-semibold placeholder:font-normal bg-transparent border-none outline-none appearance-none truncate ${
                    liquidHero
                      ? "text-white placeholder:text-white/55 drop-shadow-sm"
                      : "text-[var(--gray-900)] placeholder:text-[var(--gray-400)]"
                  }`}
                  style={{ fontSize: '16px' }}
                />
              </div>
            </label>
          </div>

          <div className={dividerClass} aria-hidden="true" />

          {/* Date Picker — When */}
          <div ref={dateRef} className="relative flex-[0.85] sm:flex-1 min-w-0">
            <button
              type="button"
              onClick={() => {
                const next = !isDateOpen;
                setIsDateOpen(next);
                setIsFiltersOpen(false);
                setIsWhereOpen(false);
                if (next) {
                  placeCalendar();
                  requestAnimationFrame(() => placeCalendar());
                }
              }}
              className={`w-full flex items-center ${fieldPad} ${fieldRound} ${rowHoverBtn} transition-colors text-left`}
            >
              <div className="min-w-0 flex-1">
                <div className={labelClass}>When</div>
                <div className={valueClass}>
                  <span className="sm:hidden">{whenLabel}</span>
                  <span className="hidden sm:inline">
                    {selectedDate
                      ? selectedDate.toLocaleDateString("en-US", { month: "short", day: "numeric" })
                      : "Any date"}
                  </span>
                </div>
              </div>
            </button>

            {/* Calendar — portaled + fixed on landing so nothing can clip it */}
            {isDateOpen && (() => {
              const panel = (
              <div
                ref={calendarPanelRef}
                style={
                  liquidHero
                    ? {
                        position: "fixed",
                        top: calendarPos.top,
                        left: calendarPos.left,
                        width: calendarPos.width || 300,
                        zIndex: 9999,
                      }
                    : undefined
                }
                className={
                  liquidHero
                    ? "clay-calendar-glass p-4"
                    : "absolute bottom-full sm:bottom-auto sm:top-full left-0 sm:left-auto sm:right-0 mb-2 sm:mb-0 sm:mt-2 w-[300px] bg-white rounded-[var(--radius-xl)] shadow-[var(--shadow-xl)] border border-[var(--gray-100)] p-4 z-[9999]"
                }
              >
                {/* Month Navigation */}
                <div className="flex items-center justify-between mb-3">
                  <button
                    type="button"
                    onClick={() => navigateMonth(-1)}
                    className={liquidHero ? "clay-calendar-nav" : "w-8 h-8 rounded-full hover:bg-[var(--gray-100)] flex items-center justify-center"}
                    aria-label="Previous month"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="15 18 9 12 15 6"/>
                    </svg>
                  </button>
                  <span className={`font-semibold ${liquidHero ? "text-[var(--gray-900)] tracking-tight" : "text-[var(--gray-900)]"}`}>
                    {monthNames[currentMonth.getMonth()]} {currentMonth.getFullYear()}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigateMonth(1)}
                    className={liquidHero ? "clay-calendar-nav" : "w-8 h-8 rounded-full hover:bg-[var(--gray-100)] flex items-center justify-center"}
                    aria-label="Next month"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="9 18 15 12 9 6"/>
                    </svg>
                  </button>
                </div>

                {/* Day Headers */}
                <div className="grid grid-cols-7 gap-1 mb-1">
                  {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(day => (
                    <div key={day} className={`text-center text-[11px] font-semibold py-1 ${liquidHero ? "text-[var(--gray-700)]" : "text-[var(--gray-400)]"}`}>
                      {day}
                    </div>
                  ))}
                </div>

                {/* Calendar Days */}
                <div className="grid grid-cols-7 gap-1 place-items-center">
                  {days.map((day, index) => {
                    if (!day) return <div key={`empty-${index}`} />;
                    
                    const isSelected = selectedDate && 
                      day.toDateString() === selectedDate.toDateString();
                    const isToday = day.toDateString() === new Date().toDateString();
                    const isPast = day < new Date().setHours(0,0,0,0);
                    
                    return (
                      <button
                        key={day.toISOString()}
                        type="button"
                        onClick={() => {
                          setSelectedDate(day);
                          setIsDateOpen(false);
                        }}
                        disabled={isPast}
                        className={
                          liquidHero
                            ? `clay-calendar-day ${isSelected ? "is-selected" : ""} ${isToday ? "is-today" : ""} ${!isSelected && !isToday && !isPast ? "text-[var(--gray-800)]" : ""}`
                            : `w-9 h-9 rounded-full text-sm font-medium transition-all ${
                                isSelected
                                  ? "bg-[var(--violet-600)] text-white"
                                  : isToday
                                  ? "bg-[var(--violet-100)] text-[var(--violet-700)]"
                                  : isPast
                                  ? "text-[var(--gray-300)] cursor-not-allowed"
                                  : "hover:bg-[var(--gray-100)] text-[var(--gray-700)]"
                              }`
                        }
                      >
                        {day.getDate()}
                      </button>
                    );
                  })}
                </div>

                {/* Quick Options */}
                <div className={`mt-3 pt-3 flex flex-wrap gap-2 ${liquidHero ? "border-t border-black/5" : "border-t border-[var(--gray-100)]"}`}>
                  <button
                    type="button"
                    onClick={() => { setSelectedDate(new Date()); setIsDateOpen(false); }}
                    className={liquidHero ? "clay-calendar-chip" : "px-3 py-1.5 text-xs font-medium rounded-full bg-[var(--gray-100)] hover:bg-[var(--gray-200)] transition-colors"}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => { 
                      const tomorrow = new Date();
                      tomorrow.setDate(tomorrow.getDate() + 1);
                      setSelectedDate(tomorrow); 
                      setIsDateOpen(false); 
                    }}
                    className={liquidHero ? "clay-calendar-chip" : "px-3 py-1.5 text-xs font-medium rounded-full bg-[var(--gray-100)] hover:bg-[var(--gray-200)] transition-colors"}
                  >
                    Tomorrow
                  </button>
                  <button
                    type="button"
                    onClick={() => { 
                      const weekend = new Date();
                      weekend.setDate(weekend.getDate() + (6 - weekend.getDay()));
                      setSelectedDate(weekend); 
                      setIsDateOpen(false); 
                    }}
                    className={liquidHero ? "clay-calendar-chip" : "px-3 py-1.5 text-xs font-medium rounded-full bg-[var(--gray-100)] hover:bg-[var(--gray-200)] transition-colors"}
                  >
                    This Weekend
                  </button>
                  {selectedDate && (
                    <button
                      type="button"
                      onClick={() => { setSelectedDate(null); setIsDateOpen(false); }}
                      className={liquidHero ? "clay-calendar-chip is-clear" : "px-3 py-1.5 text-xs font-medium rounded-full text-[var(--error)] hover:bg-red-50 transition-colors"}
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
              );
              if (liquidHero && portalReady && typeof document !== "undefined") {
                return createPortal(panel, document.body);
              }
              return panel;
            })()}
          </div>

          <div className={dividerClass} aria-hidden="true" />

          {/* Where / city */}
          <div ref={whereRef} className="relative flex-[0.9] sm:flex-1 min-w-0">
            <button
              type="button"
              onClick={() => {
                const next = !isWhereOpen;
                setIsWhereOpen(next);
                setIsDateOpen(false);
                setIsFiltersOpen(false);
                if (next) {
                  placeWhere();
                  requestAnimationFrame(() => placeWhere());
                }
              }}
              className={`w-full flex items-center ${fieldPad} ${fieldRound} ${rowHoverBtn} transition-colors text-left`}
              aria-expanded={isWhereOpen}
              aria-haspopup="listbox"
            >
              <div className="min-w-0 flex-1">
                <div className={labelClass}>Where</div>
                <div className={valueClass}>
                  <span className="sm:hidden">{whereLabel}</span>
                  <span className="hidden sm:inline">
                    {serviceArea ? selectedArea.label : "TX & AZ"}
                  </span>
                </div>
              </div>
            </button>

            {isWhereOpen && (() => {
              const panel = (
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
                  <div className={`${liquidHero ? "clay-popover-scroll px-1 pb-1" : "max-h-56 overflow-y-auto px-1 pb-1"}`} role="listbox">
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
              );
              if (liquidHero && portalReady && typeof document !== "undefined") {
                return createPortal(panel, document.body);
              }
              return panel;
            })()}
          </div>

          <div className={dividerClass} aria-hidden="true" />

          {/* Filters Button — opens more options */}
          <div ref={filtersBtnRef} className="relative flex-[0.8] sm:flex-1 min-w-0">
            <button
              type="button"
              onClick={() => {
                const next = !isFiltersOpen;
                setIsFiltersOpen(next);
                setIsDateOpen(false);
                setIsWhereOpen(false);
                if (next) {
                  placeFilters();
                  requestAnimationFrame(() => placeFilters());
                }
              }}
              className={`w-full flex items-center ${fieldPad} ${fieldRound} ${rowHoverBtn} transition-colors text-left`}
              aria-expanded={isFiltersOpen}
            >
              <div className="min-w-0 flex-1">
                <div className={labelClass}>Filters</div>
                <div className={valueClass}>
                  {activeFilterCount > 0 
                    ? `${activeFilterCount}`
                    : "More"
                  }
                </div>
              </div>
              {activeFilterCount > 0 && (
                <span className={`ml-1 w-4 h-4 sm:w-5 sm:h-5 rounded-full text-white text-[10px] sm:text-xs font-bold flex items-center justify-center flex-shrink-0 ${
                  liquidHero ? "bg-white/30" : "bg-[var(--violet-600)]"
                }`}>
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>

          {/* Search CTA — hide on mobile hero (keyboard Search key); keep on desktop */}
          <button
            type="button"
            onClick={applyFilters}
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

      {/* Filters — compact glass popover on landing; full drawer elsewhere */}
      {isFiltersOpen && liquidHero && portalReady && typeof document !== "undefined" && createPortal(
        <>
          <div
            className="fixed inset-0 z-[9998] bg-black/35 backdrop-blur-[3px]"
            onClick={() => setIsFiltersOpen(false)}
            aria-hidden="true"
          />
          <div
            ref={filtersRef}
            style={{
              position: "fixed",
              top: filtersPos.top,
              left: filtersPos.left,
              width: filtersPos.width || 340,
              zIndex: 9999,
            }}
            className="clay-calendar-glass clay-filters-glass"
          >
            <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-2">
              <h2 className="text-sm font-semibold text-[var(--gray-900)]">More filters</h2>
              <button
                type="button"
                onClick={() => setIsFiltersOpen(false)}
                className="clay-calendar-nav"
                aria-label="Close filters"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18"/>
                  <line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>

            <div className="clay-filters-scroll space-y-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--gray-600)] mb-1.5">
                  Vendor type
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <FilterChip
                    glass
                    label="All"
                    active={filters.categories.length === 0}
                    onClick={() => setFilters({ ...filters, categories: [] })}
                  />
                  {filterCategoryOptions.map((type) => (
                    <FilterChip
                      key={type.slug}
                      glass
                      label={type.label}
                      active={isCategorySelected(type.slug)}
                      onClick={() => toggleCategory(type.slug)}
                    />
                  ))}
                </div>
              </div>

              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--gray-600)] mb-1.5">
                  Price
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <FilterChip
                    glass
                    label="Any"
                    active={!filters.minPrice && !filters.maxPrice}
                    onClick={() => setFilters({ ...filters, minPrice: "", maxPrice: "" })}
                  />
                  <FilterChip
                    glass
                    label="Under $25"
                    active={filters.maxPrice === "25" && !filters.minPrice}
                    onClick={() => setFilters({ ...filters, minPrice: "", maxPrice: "25" })}
                  />
                  <FilterChip
                    glass
                    label="$25–$50"
                    active={filters.minPrice === "25" && filters.maxPrice === "50"}
                    onClick={() => setFilters({ ...filters, minPrice: "25", maxPrice: "50" })}
                  />
                  <FilterChip
                    glass
                    label="$50–$100"
                    active={filters.minPrice === "50" && filters.maxPrice === "100"}
                    onClick={() => setFilters({ ...filters, minPrice: "50", maxPrice: "100" })}
                  />
                  <FilterChip
                    glass
                    label="$100+"
                    active={filters.minPrice === "100" && !filters.maxPrice}
                    onClick={() => setFilters({ ...filters, minPrice: "100", maxPrice: "" })}
                  />
                </div>
              </div>

              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--gray-600)] mb-1.5">
                  Rating
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <FilterChip glass label="Any" active={!filters.rating} onClick={() => setFilters({ ...filters, rating: "" })} />
                  <FilterChip glass label="4.5+" active={filters.rating === "4.5"} onClick={() => setFilters({ ...filters, rating: "4.5" })} />
                  <FilterChip glass label="4+" active={filters.rating === "4"} onClick={() => setFilters({ ...filters, rating: "4" })} />
                  <FilterChip glass label="3.5+" active={filters.rating === "3.5"} onClick={() => setFilters({ ...filters, rating: "3.5" })} />
                </div>
              </div>
            </div>

            <div className="flex gap-2 px-3 py-3 border-t border-black/5">
              <button
                type="button"
                onClick={clearFilters}
                className="flex-1 h-10 rounded-full text-sm font-semibold text-[var(--gray-700)] bg-white/50 border border-white/70 hover:bg-white/80 transition-colors"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={applyFilters}
                className="flex-1 h-10 rounded-full text-sm font-semibold text-white transition-all"
                style={{ background: "linear-gradient(135deg, #ff5a7a 0%, #ff9a5a 55%, #ffd56a 100%)" }}
              >
                Apply
              </button>
            </div>
          </div>
        </>,
        document.body
      )}

      {isFiltersOpen && !liquidHero && (
        <>
          <div
            className="fixed inset-0 bg-black/50 z-[100]"
            onClick={() => setIsFiltersOpen(false)}
          />
          <div
            ref={filtersRef}
            className="fixed bottom-0 left-0 right-0 bg-white rounded-t-[var(--radius-3xl)] z-[101] max-h-[85vh] overflow-y-auto animate-slide-up"
          >
            <div className="sticky top-0 bg-white pt-3 pb-2 px-6 border-b border-[var(--gray-100)] z-10">
              <div className="w-10 h-1 bg-[var(--gray-300)] rounded-full mx-auto mb-3" />
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-[var(--gray-900)]">Filters</h2>
                <button
                  onClick={() => setIsFiltersOpen(false)}
                  className="w-8 h-8 rounded-full hover:bg-[var(--gray-100)] flex items-center justify-center"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="18" y1="6" x2="6" y2="18"/>
                    <line x1="6" y1="6" x2="18" y2="18"/>
                  </svg>
                </button>
              </div>
            </div>

            <div className="p-6 space-y-6">
              <div>
                <label className="block text-sm font-semibold text-[var(--gray-900)] mb-2">Category</label>
                <div className="flex flex-wrap gap-2">
                  <FilterChip
                    label="All"
                    active={filters.categories.length === 0}
                    onClick={() => setFilters({ ...filters, categories: [] })}
                  />
                  {categories.map((cat) => (
                    <FilterChip
                      key={cat}
                      label={getVendorCategoryLabel(cat)}
                      active={isCategorySelected(cat)}
                      onClick={() => toggleCategory(cat)}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[var(--gray-900)] mb-3">Price Range</label>
                <div className="flex flex-wrap gap-2">
                  <PriceChip label="Under $25" onClick={() => setFilters({ ...filters, minPrice: "", maxPrice: "25" })} />
                  <PriceChip label="$25-$50" onClick={() => setFilters({ ...filters, minPrice: "25", maxPrice: "50" })} />
                  <PriceChip label="$50-$100" onClick={() => setFilters({ ...filters, minPrice: "50", maxPrice: "100" })} />
                  <PriceChip label="$100+" onClick={() => setFilters({ ...filters, minPrice: "100", maxPrice: "" })} />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[var(--gray-900)] mb-3">Minimum Rating</label>
                <div className="flex flex-wrap gap-2">
                  <FilterChip label="Any" active={!filters.rating} onClick={() => setFilters({ ...filters, rating: "" })} />
                  <FilterChip label="4.5+" active={filters.rating === "4.5"} onClick={() => setFilters({ ...filters, rating: "4.5" })} />
                  <FilterChip label="4.0+" active={filters.rating === "4"} onClick={() => setFilters({ ...filters, rating: "4" })} />
                  <FilterChip label="3.5+" active={filters.rating === "3.5"} onClick={() => setFilters({ ...filters, rating: "3.5" })} />
                </div>
              </div>
            </div>

            <div className="sticky bottom-0 bg-white border-t border-[var(--gray-100)] p-4 flex gap-3 safe-area-bottom">
              <button
                onClick={clearFilters}
                className="flex-1 h-12 rounded-[var(--radius-xl)] border border-[var(--gray-200)] font-semibold text-[var(--gray-700)] hover:bg-[var(--gray-50)] transition-colors"
              >
                Clear All
              </button>
              <button
                onClick={applyFilters}
                className="flex-1 h-12 rounded-[var(--radius-xl)] bg-gradient-primary text-white font-semibold hover:shadow-lg transition-all"
              >
                Show Results
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
}

function FilterChip({ label, active, onClick, glass = false }) {
  if (glass) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`clay-calendar-chip ${active ? "is-active" : ""}`}
      >
        {label}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
        active
          ? "bg-[var(--violet-600)] text-white"
          : "bg-[var(--gray-100)] text-[var(--gray-700)] hover:bg-[var(--gray-200)]"
      }`}
    >
      {label}
    </button>
  );
}

function PriceChip({ label, onClick }) {
  return (
    <button
      onClick={onClick}
      className="px-3 py-1.5 rounded-full text-xs font-medium bg-[var(--gray-100)] text-[var(--gray-600)] hover:bg-[var(--gray-200)] transition-colors"
    >
      {label}
    </button>
  );
}

function StarIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="var(--amber-500)" stroke="none">
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
    </svg>
  );
}
