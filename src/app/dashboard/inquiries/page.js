"use client";

import { useState, useEffect, useMemo, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import AuthGate from "../../../components/AuthGate";
import ClayHomeChrome from "../../../components/ClayHomeChrome";
import { VendorInquiryDetailView } from "../../../components/inquiries/VendorInquiryDetailView";
import { listVendorInquiries } from "../../../services/inquiries";

const TABS = [
  { id: "all", label: "All" },
  { id: "new", label: "New" },
  { id: "pending", label: "Pending" },
  { id: "booked", label: "Booked" },
];

const NEW_STATUSES = new Set(["submitted", "viewed"]);
const PENDING_STATUSES = new Set(["discussed", "actions_needed", "offer_updated"]);
const BOOKED_STATUSES = new Set(["scheduled"]);

function matchTab(inq, tab) {
  const s = inq.status;
  if (tab === "all") return true;
  if (tab === "new") return NEW_STATUSES.has(s);
  if (tab === "pending") {
    return (
      PENDING_STATUSES.has(s) ||
      inq.activeOffer?.status === "pending" ||
      inq.lastOffer?.status === "changes_requested"
    );
  }
  if (tab === "booked") return BOOKED_STATUSES.has(s);
  return true;
}

const INBOX_SPLIT_MEDIA = "(min-width: 1024px)";

function useInboxSplitLayout() {
  const [split, setSplit] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(INBOX_SPLIT_MEDIA);
    const sync = () => setSplit(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return split;
}

function formatRelativeTime(dateStr) {
  if (!dateStr) return "";
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diffMs / 60000);
  const hours = Math.floor(diffMs / 3600000);
  const days = Math.floor(diffMs / 86400000);
  if (mins < 1) return "Now";
  if (mins < 60) return `${mins}m`;
  if (hours < 24) return `${hours}h`;
  if (days < 7) return `${days}d`;
  return new Date(dateStr).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function parseEventInstant(raw) {
  if (raw == null || raw === "") return null;
  const s = String(raw);
  try {
    const d = new Date(s.includes("T") ? s : `${s}T00:00:00`);
    return Number.isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
}

function eventRawHasTime(raw) {
  if (!raw) return false;
  const s = String(raw);
  if (!s.includes("T")) return false;
  const m = s.match(/T(\d{2}):(\d{2})/);
  if (!m) return false;
  return m[1] !== "00" || m[2] !== "00";
}

function formatEventScheduleLine(startRaw, endRaw) {
  const start = parseEventInstant(startRaw);
  if (!start) return null;
  const end = endRaw ? parseEventInstant(endRaw) : null;
  const fmtDate = (d, withWeekday) =>
    d.toLocaleDateString("en-US", {
      ...(withWeekday ? { weekday: "short" } : {}),
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  const fmtTime = (d) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const sameDay =
    !end || !endRaw || String(endRaw) === String(startRaw) || start.toDateString() === end.toDateString();
  const datePart = sameDay ? fmtDate(start, true) : `${fmtDate(start, true)} – ${fmtDate(end, false)}`;
  const startHasTime = eventRawHasTime(startRaw);
  const endHasTime = eventRawHasTime(endRaw);
  let timePart = null;
  if (sameDay && startHasTime) {
    timePart = endHasTime && end ? `${fmtTime(start)} – ${fmtTime(end)}` : fmtTime(start);
  }
  return timePart ? `${datePart} · ${timePart}` : datePart;
}

function formatEventChipParts(event) {
  if (!event?.name) return null;
  const schedule = formatEventScheduleLine(
    event.startDate || event.start_date,
    event.endDate || event.end_date
  );
  return { name: event.name, schedule };
}

function statusPresentation(inquiry) {
  const offer = inquiry.activeOffer;
  const isNew = inquiry.status === "submitted";
  const hasOffer = offer?.status === "pending";
  const isBooked = offer?.status === "accepted" || inquiry.status === "scheduled";
  let label = isNew ? "New" : "Active";
  if (hasOffer) label = "Offer sent";
  if (isBooked) label = "Booked";
  const emphasis = isNew || hasOffer;
  return { label, emphasis, isNew };
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function SkeletonRow() {
  return (
    <div className="px-3 py-3 rounded-2xl">
      <div className="flex gap-3">
        <div className="w-11 h-11 rounded-full bg-[var(--gray-100)] animate-pulse" />
        <div className="flex-1 space-y-2">
          <div className="h-3 bg-[var(--gray-100)] rounded w-2/5 animate-pulse" />
          <div className="h-3 bg-[var(--gray-100)] rounded w-3/5 animate-pulse" />
        </div>
      </div>
    </div>
  );
}

function InquiryInboxRow({ inquiry, selected, onSelect }) {
  const { label, emphasis, isNew } = statusPresentation(inquiry);
  const preview =
    inquiry.lastMessagePreview ||
    inquiry.initialMessage?.slice(0, 120) ||
    (isNew ? "New booking request" : "Open to view details");
  const activityAt = inquiry.lastActivityAt || inquiry.createdAt;
  const eventChip = formatEventChipParts(inquiry.event);
  const initial = inquiry.customer?.name?.charAt(0)?.toUpperCase() ?? "?";

  return (
    <button
      type="button"
      onClick={() => onSelect(inquiry.id)}
      className={`w-full text-left px-3 py-3 rounded-2xl transition-colors border ${
        selected
          ? "bg-white border-[var(--gray-200)] shadow-sm"
          : "bg-transparent border-transparent hover:bg-white/70"
      }`}
    >
      <div className="flex gap-3 items-start">
        <div className="w-11 h-11 rounded-full bg-[var(--gray-900)] text-white text-sm font-bold flex items-center justify-center flex-shrink-0">
          {initial}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-bold text-[var(--gray-900)] truncate">{inquiry.customer?.name ?? "Coordinator"}</p>
            {inquiry.origin === "event_application" ? (
              <span className="text-[9px] font-bold uppercase text-[var(--gray-500)]">Application</span>
            ) : (
              <span className="text-[9px] font-bold uppercase text-[var(--gray-500)]">Proposal</span>
            )}
            <span
              className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full flex-shrink-0 border ${
                emphasis
                  ? "bg-[var(--gray-900)] text-white border-[var(--gray-900)]"
                  : "bg-white/90 text-[var(--gray-600)] border-[var(--gray-200)]"
              }`}
            >
              {label}
            </span>
          </div>
          <span className="text-[11px] text-[var(--gray-400)] tabular-nums block mt-0.5">{formatRelativeTime(activityAt)}</span>
          <p className="text-xs text-[var(--gray-500)] mt-1 line-clamp-2 leading-snug">{preview}</p>
          {eventChip && (
            <div className="mt-2 flex max-w-full gap-1.5 rounded-2xl border border-[var(--gray-200)] bg-[var(--gray-50)] px-2.5 py-1.5">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold text-[var(--gray-700)] truncate">{eventChip.name}</p>
                {eventChip.schedule && (
                  <p className="text-[10px] text-[var(--gray-500)] mt-0.5 leading-snug">{eventChip.schedule}</p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </button>
  );
}

function EmptyState({ tab }) {
  const copy = {
    all: { h: "No inquiries yet", s: "When coordinators reach out, they'll show up here." },
    new: { h: "No new requests", s: "New inquiries will appear here." },
    pending: { h: "Nothing pending", s: "Active negotiations and offers show here." },
    booked: { h: "Nothing booked", s: "Confirmed bookings appear here." },
  };
  const { h, s } = copy[tab] ?? copy.all;
  return (
    <div className="clay-card bg-white flex flex-col items-center justify-center py-12 px-6 text-center">
      <p className="text-[15px] font-semibold text-[var(--gray-900)] mb-1">{h}</p>
      <p className="text-[13px] text-[var(--gray-400)] max-w-xs">{s}</p>
    </div>
  );
}

function VendorInquiriesInbox() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedId = searchParams.get("p");
  const detailView = searchParams.get("view") === "chat" ? "chat" : "inquiry";
  const splitLayout = useInboxSplitLayout();

  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    listVendorInquiries()
      .then((data) => setInquiries(Array.isArray(data) ? data : []))
      .catch(() => setError("Failed to load inquiries."))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => inquiries.filter((i) => matchTab(i, activeTab)), [inquiries, activeTab]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return filtered;
    return filtered.filter((i) => {
      const hay = [i.customer?.name, i.event?.name, i.lastMessagePreview, i.initialMessage]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [filtered, search]);

  const tabCounts = useMemo(() => {
    const c = {};
    TABS.forEach(({ id }) => {
      c[id] = id === "all" ? inquiries.length : inquiries.filter((i) => matchTab(i, id)).length;
    });
    return c;
  }, [inquiries]);

  const selectInquiry = useCallback(
    (id) => {
      if (!id) {
        router.replace("/dashboard/inquiries", { scroll: false });
        return;
      }
      router.replace(`/dashboard/inquiries?p=${id}`, { scroll: false });
    },
    [router]
  );

  const handleViewChange = useCallback(
    (nextView) => {
      if (!selectedId) return;
      const url =
        nextView === "chat"
          ? `/dashboard/inquiries?p=${selectedId}&view=chat`
          : `/dashboard/inquiries?p=${selectedId}`;
      router.replace(url, { scroll: false });
    },
    [router, selectedId]
  );

  useEffect(() => {
    if (loading || !splitLayout || visible.length === 0) return;
    const hasValid =
      selectedId && visible.some((i) => String(i.id) === String(selectedId));
    if (!hasValid) {
      router.replace(`/dashboard/inquiries?p=${visible[0].id}`, { scroll: false });
    }
  }, [loading, splitLayout, visible, selectedId, router]);

  const showList = splitLayout || !selectedId;
  const showDetail = splitLayout || !!selectedId;

  return (
    <div
      className={`clay-home-experiment min-h-screen flex flex-col bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)] pb-20 ${
        splitLayout ? "lg:h-[100dvh] lg:max-h-[100dvh] lg:pb-0" : ""
      }`}
    >
      <ClayHomeChrome />

      <div
        className={`flex flex-1 min-h-0 w-full max-w-[1400px] mx-auto lg:border-x border-white/40 ${
          splitLayout ? "flex-row" : "flex-col"
        }`}
      >
        <aside
          className={`${showList ? "flex" : "hidden"} ${
            splitLayout ? "w-[min(400px,38vw)] max-w-[420px] shrink-0" : "w-full"
          } flex-col min-h-0 border-r border-white/50 bg-white/30 backdrop-blur-sm`}
        >
          <div className="flex-shrink-0 px-4 pt-5 pb-3 space-y-3">
            <div>
              <p className="text-[var(--gray-500)] text-xs">{greeting()}</p>
              <h1 className="text-lg font-display font-bold text-[var(--gray-900)]">Inquiries</h1>
            </div>

            <label className="block relative">
              <span className="sr-only">Search inquiries</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--gray-400)" strokeWidth="2" className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden>
                <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search"
                className="w-full h-11 pl-10 pr-4 rounded-full border border-[var(--gray-200)] bg-white/90 text-sm outline-none focus:border-[var(--gray-400)]"
              />
            </label>

            <div
              className="clay-mode-toggle clay-mode-toggle--light clay-mode-toggle--ink clay-mode-toggle--4 flex w-full"
              style={{ "--toggle-index": Math.max(0, TABS.findIndex((t) => t.id === activeTab)) }}
              role="tablist"
            >
              {TABS.map(({ id, label }) => {
                const count = tabCounts[id] ?? 0;
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(id)}
                    className={`flex items-center justify-center gap-1 py-2 px-1.5 rounded-full text-[10px] sm:text-[11px] font-semibold ${
                      active ? "clay-mode-toggle-active" : "clay-mode-toggle-idle"
                    }`}
                  >
                    {label}
                    {count > 0 && !loading && <span className="text-[9px] opacity-70">{count}</span>}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-2 pb-4 min-h-0">
            {loading ? (
              <>
                <SkeletonRow /><SkeletonRow /><SkeletonRow />
              </>
            ) : error ? (
              <p className="text-sm text-[var(--error)] text-center py-8">{error}</p>
            ) : visible.length === 0 ? (
              <div className="px-2">
                <EmptyState tab={activeTab} />
              </div>
            ) : (
              visible.map((inq) => (
                <InquiryInboxRow
                  key={inq.id}
                  inquiry={inq}
                  selected={selectedId != null && String(inq.id) === String(selectedId)}
                  onSelect={selectInquiry}
                />
              ))
            )}
          </div>
        </aside>

        <main
          className={`${showDetail ? "flex" : "hidden"} flex-1 flex-col min-w-0 min-h-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.55)_0%,rgba(255,255,255,0.2)_100%)]`}
        >
          {selectedId ? (
            <VendorInquiryDetailView
              embedded
              inquiryId={selectedId}
              view={detailView}
              onViewChange={handleViewChange}
              onBack={() => selectInquiry(null)}
            />
          ) : (
            <div className="hidden lg:flex flex-1 flex-col items-center justify-center p-8 text-center">
              <p className="text-sm font-semibold text-[var(--gray-700)]">Select an inquiry</p>
              <p className="text-xs text-[var(--gray-400)] mt-1">Pick a coordinator on the left to respond.</p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default function VendorInquiriesPage() {
  return (
    <AuthGate>
      <Suspense
        fallback={
          <div className="clay-home-experiment min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)] p-8">
            <div className="h-10 w-48 bg-white/50 rounded-full animate-pulse" />
          </div>
        }
      >
        <VendorInquiriesInbox />
      </Suspense>
    </AuthGate>
  );
}