"use client";

import { useState, useEffect, useMemo, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ProposalDetailView } from "../../components/proposals/ProposalDetailView";
import Link from "next/link";
import { useAuth } from "../../contexts/AuthContext";
import VendorAvatar from "../../components/VendorAvatar";
import { listInquiries, deleteInquiry } from "../../services/inquiries";
import { marketplaceChargeTotalCents } from "../../utils/marketplacePricing";
import { vendorTaxOptions } from "../../utils/salesTaxRates";
import ClayHomeChrome from "../../components/ClayHomeChrome";

// ─── Constants ────────────────────────────────────────────────────────────────

const STATUS_META = {
  submitted:      { label: "Sent" },
  viewed:         { label: "Viewed" },
  discussed:      { label: "Active" },
  actions_needed: { label: "Offer" },
  offer_updated:  { label: "Revised" },
  scheduled:      { label: "Booked" },
  completed:      { label: "Completed" },
  expired:        { label: "Expired" },
};

function statusPresentation(inquiry) {
  const offer = inquiry.activeOffer;
  const hasOffer = offer?.status === "pending";
  const isBooked = offer?.status === "accepted" || inquiry.status === "scheduled";
  const needsAction = inquiry.status === "actions_needed";
  const meta = STATUS_META[inquiry.status] ?? { label: inquiry.status };
  let label = meta.label;
  if (hasOffer) label = "Offer";
  if (isBooked) label = "Booked";
  const emphasis = needsAction || hasOffer;
  return { label, emphasis, needsAction };
}

function dealDirection(inquiry) {
  const offer = inquiry.activeOffer;
  const coord = inquiry.coordinatorType;
  const pType = offer?.proposalType;
  if (coord === "no_fees") return "no_fee";
  if (coord === "charges_fees" || pType === "product") return "vendor_pays_you";
  if (coord === "hiring_vendor" || pType === "cash") return "you_pay_vendor";
  if (pType === "both") return "you_pay_vendor";
  return "you_pay_vendor";
}

function remainingOwedCents(offer, booking) {
  if (!offer) return 0;
  if ((offer.remainingBalanceCents ?? 0) > 0) return offer.remainingBalanceCents;
  if (booking?.securedWithoutDeposit) return offer.totalPriceCents ?? 0;
  return Math.max((offer.totalPriceCents ?? 0) - (offer.depositCents ?? 0), 0);
}

/** High-level payment label for booked proposals (coordinator view). */
function paymentPresentation(inquiry) {
  const offer = inquiry.activeOffer;
  const booking = inquiry.marketplaceBooking;
  const status = inquiry.status;
  const isCancelled = booking?.status === "cancelled" || status === "cancelled";
  if (isCancelled) return null;

  const isBooked =
    status === "scheduled" || status === "completed" || offer?.status === "accepted";
  if (!isBooked) return null;

  const direction = dealDirection(inquiry);

  if (direction === "no_fee") {
    return { label: "No fee — nothing to pay on Vehndr", variant: "settled" };
  }

  const payStatus = booking?.paymentStatus ?? offer?.paymentStatus;
  const remaining = remainingOwedCents(offer, booking);
  const vendorPays = direction === "vendor_pays_you";

  if (payStatus === "fully_paid") {
    return {
      label: vendorPays ? "Vendor paid you in full" : "You paid vendor in full",
      variant: "settled",
    };
  }

  if (!payStatus || payStatus === "pending" || payStatus === "none") {
    return {
      label: vendorPays ? "Vendor owes you — payment pending" : "You owe vendor — payment due",
      variant: vendorPays ? "waiting" : "due",
    };
  }

  if (payStatus === "deposit_paid") {
    if (remaining > 0) {
      return {
        label: vendorPays ? "Vendor owes you — balance left" : "You owe vendor — balance left",
        detail: formatPrice(remaining),
        variant: "due",
      };
    }
    return {
      label: vendorPays ? "Partial payment from vendor" : "Deposit paid to vendor",
      variant: "partial",
    };
  }

  if (!booking && direction !== "no_fee") {
    return {
      label: vendorPays ? "Vendor owes you — payment pending" : "You owe vendor — payment due",
      variant: vendorPays ? "waiting" : "due",
    };
  }

  return null;
}

const TABS = [
  { id: "all",    label: "All"    },
  { id: "sent",   label: "Sent"   },
  { id: "booked", label: "Booked" },
];

const SENT_STATUSES   = new Set(["submitted", "viewed"]);
const BOOKED_STATUSES = new Set(["scheduled"]);


function matchTab(inq, tab) {
  const s = inq.status;
  if (tab === "all")    return true;
  if (tab === "sent")   return SENT_STATUSES.has(s);
  if (tab === "booked") return BOOKED_STATUSES.has(s);
  return true;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatDate(raw) {
  if (!raw) return "—";
  return new Date(raw).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function formatPrice(cents) {
  if (!cents) return null;
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 0 }).format(cents / 100);
}

function displayTipCents(inquiry) {
  const booking = inquiry?.marketplaceBooking;
  if (!booking) return inquiry?.tipCents ?? 0;
  return booking.paymentStatus === "fully_paid" ? (booking.tipCents ?? 0) : (inquiry?.tipCents ?? 0);
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function SkeletonCard() {
  return (
    <div className="clay-card bg-white overflow-hidden">
      <div className="p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[10px] bg-[var(--gray-100)] animate-pulse flex-shrink-0" />
          <div className="flex-1 min-w-0 space-y-2">
            <div className="h-4 bg-[var(--gray-100)] rounded w-3/5 animate-pulse" />
            <div className="h-3 bg-[var(--gray-100)] rounded w-2/5 animate-pulse" />
          </div>
          <div className="h-6 w-14 bg-[var(--gray-100)] rounded-full animate-pulse flex-shrink-0" />
        </div>
        <div className="flex justify-between mt-3 pt-2.5 border-t border-[var(--gray-50)]">
          <div className="h-3 w-20 bg-[var(--gray-100)] rounded animate-pulse" />
          <div className="h-3 w-16 bg-[var(--gray-100)] rounded animate-pulse" />
        </div>
      </div>
    </div>
  );
}

// ─── Proposal Card ────────────────────────────────────────────────────────────

function ProposalCard({ inquiry, onDelete }) {
  const offer       = inquiry.activeOffer;
  const hasOffer    = offer?.status === "pending";
  const isBooked    = offer?.status === "accepted" || inquiry.status === "scheduled";
  const { label: statusLabel, emphasis, needsAction } = statusPresentation(inquiry);
  const payment = paymentPresentation(inquiry);
  const booking = inquiry.marketplaceBooking;
  const isPaid =
    booking?.paymentStatus === "deposit_paid" ||
    booking?.paymentStatus === "fully_paid" ||
    offer?.paymentStatus === "deposit_paid" ||
    offer?.paymentStatus === "fully_paid";

  const tip   = displayTipCents(inquiry);
  const price = (hasOffer || isBooked) && offer?.totalPriceCents
    ? formatPrice(
        offer.proposalType === "cash"
          ? (() => {
              const { collectTax, taxRate } = vendorTaxOptions(inquiry.vendor);
              return marketplaceChargeTotalCents(offer.totalPriceCents, tip, collectTax, taxRate);
            })()
          : offer.totalPriceCents + tip
      )
    : null;

  return (
    <div className="relative group">
      <Link
        href={`/buyer-dashboard/proposals/${inquiry.id}`}
        className={`clay-card block bg-white overflow-hidden active:scale-[0.985] transition-transform duration-100 ${
          emphasis ? "ring-1 ring-[var(--gray-900)]/10" : ""
        }`}
      >
        <div className="p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <VendorAvatar vendor={inquiry.vendor} className="w-11 h-11 text-sm flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-[15px] font-semibold text-[var(--gray-900)] leading-tight truncate">
                {inquiry.vendor?.name ?? "Vendor"}
              </p>
              <p className="text-xs text-[var(--gray-500)] mt-0.5 truncate">
                {inquiry.event?.name ?? "No event linked"}
              </p>
              {payment && (
                <p
                  className={`text-[11px] font-medium mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 ${
                    payment.variant === "due"
                      ? "text-[var(--gray-900)]"
                      : payment.variant === "settled"
                        ? "text-[var(--gray-500)]"
                        : "text-[var(--gray-600)]"
                  }`}
                >
                  {payment.variant === "due" && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--gray-900)] flex-shrink-0" aria-hidden />
                  )}
                  <span>{payment.label}</span>
                  {payment.detail && (
                    <span className="tabular-nums font-semibold">{payment.detail}</span>
                  )}
                </p>
              )}
            </div>
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full flex-shrink-0 border ${
                emphasis
                  ? "bg-[var(--gray-900)] text-white border-[var(--gray-900)]"
                  : "bg-white/90 text-[var(--gray-600)] border-[var(--gray-200)]"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                  emphasis ? "bg-white/90" : "bg-[var(--gray-400)]"
                }`}
              />
              {statusLabel}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 mt-4 pt-3 border-t border-[var(--gray-100)]">
            <span className="text-[11px] text-[var(--gray-400)] tabular-nums">{formatDate(inquiry.createdAt)}</span>
            <div className="flex items-center gap-2 flex-wrap justify-end">
              {needsAction && (
                <span className="text-[11px] font-medium text-[var(--gray-600)]">
                  Review offer
                </span>
              )}
              {price && (
                <span className="text-[13px] font-semibold text-[var(--gray-900)] tabular-nums">
                  {price}
                </span>
              )}
            </div>
          </div>
        </div>
      </Link>

      {!isPaid && (
        <button
          onClick={(e) => { e.preventDefault(); onDelete(inquiry); }}
          className="absolute top-4 right-4 z-10 opacity-0 group-hover:opacity-100 w-7 h-7 rounded-lg bg-white border border-[var(--gray-200)] flex items-center justify-center text-[var(--gray-400)] hover:text-red-500 hover:border-red-200 hover:bg-red-50 transition-all shadow-sm"
          title="Delete"
        >
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/>
          </svg>
        </button>
      )}
    </div>
  );
}

function formatRelativeTime(dateStr) {
  if (!dateStr) return "";
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now - date;
  const mins = Math.floor(diffMs / 60000);
  const hours = Math.floor(diffMs / 3600000);
  const days = Math.floor(diffMs / 86400000);
  if (mins < 1) return "Now";
  if (mins < 60) return `${mins}m`;
  if (hours < 24) return `${hours}h`;
  if (days < 7) return `${days}d`;
  if (days < 45) return `${Math.floor(days / 7)}w`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo`;
  return `${Math.floor(months / 12)}y`;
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

/** Date + time line for inbox event chips (matches stored event start/end datetimes). */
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
  } else if (!sameDay && (startHasTime || endHasTime)) {
    const bits = [];
    if (startHasTime) bits.push(`from ${fmtTime(start)}`);
    if (endHasTime && end) bits.push(`to ${fmtTime(end)}`);
    if (bits.length) timePart = bits.join(" ");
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

function PaymentStatusLine({ payment }) {
  if (!payment) return null;
  return (
    <p
      className={`text-[11px] font-medium mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 ${
        payment.variant === "due"
          ? "text-[var(--gray-900)]"
          : payment.variant === "settled"
            ? "text-[var(--gray-500)]"
            : "text-[var(--gray-600)]"
      }`}
    >
      {payment.variant === "due" && (
        <span className="w-1.5 h-1.5 rounded-full bg-[var(--gray-900)] flex-shrink-0" aria-hidden />
      )}
      <span>{payment.label}</span>
      {payment.detail && <span className="tabular-nums font-semibold">{payment.detail}</span>}
    </p>
  );
}

function ProposalInboxRow({ inquiry, selected, onSelect }) {
  const { label: statusLabel, emphasis, needsAction } = statusPresentation(inquiry);
  const payment = paymentPresentation(inquiry);
  const preview =
    inquiry.lastMessagePreview ||
    (needsAction ? "Offer waiting for your review" : "Proposal sent — open to view details");
  const activityAt = inquiry.lastActivityAt || inquiry.createdAt;
  const eventChip = formatEventChipParts(inquiry.event);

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
        <VendorAvatar vendor={inquiry.vendor} className="w-11 h-11 text-sm flex-shrink-0 rounded-full" />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-bold text-[var(--gray-900)] truncate min-w-0">{inquiry.vendor?.name ?? "Vendor"}</p>
            {inquiry.origin === "event_application" ? (
              <span className="text-[9px] font-bold uppercase tracking-wide text-[var(--gray-500)] mr-1">Application</span>
            ) : (
              <span className="text-[9px] font-bold uppercase tracking-wide text-[var(--gray-500)] mr-1">Proposal</span>
            )}
            <span
              className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full flex-shrink-0 border ${
                emphasis
                  ? "bg-[var(--gray-900)] text-white border-[var(--gray-900)]"
                  : "bg-white/90 text-[var(--gray-600)] border-[var(--gray-200)]"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                  emphasis ? "bg-white/90" : "bg-[var(--gray-400)]"
                }`}
                aria-hidden
              />
              {statusLabel}
            </span>
          </div>
          <span className="text-[11px] text-[var(--gray-400)] tabular-nums block mt-0.5">
            {formatRelativeTime(activityAt)}
          </span>
          <p className="text-xs text-[var(--gray-500)] mt-1 line-clamp-2 leading-snug">{preview}</p>
          <PaymentStatusLine payment={payment} />
          {eventChip && (
            <div className="mt-2 flex max-w-full gap-1.5 rounded-2xl border border-[var(--gray-200)] bg-[var(--gray-50)] px-2.5 py-1.5">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="flex-shrink-0 mt-0.5 opacity-60" aria-hidden>
                <rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
              </svg>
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

// ─── Empty state ──────────────────────────────────────────────────────────────

function EmptyState({ tab }) {
  const copy = {
    all:    { h: "No proposals yet",    s: "Book a vendor from Explore — your proposals will show up here." },
    sent:   { h: "No sent proposals",   s: "Proposals waiting for a vendor response will show up here." },
    booked: { h: "Nothing booked yet",  s: "Confirmed bookings will appear here." },
  };
  const { h, s } = copy[tab] ?? copy.all;
  return (
    <div className="clay-card bg-white flex flex-col items-center justify-center py-12 px-6 text-center">
      <div
        className="clay-chip w-16 h-16 rounded-[22px] mb-4 flex items-center justify-center text-[1.75rem]"
        style={{ background: "linear-gradient(165deg, #ffffff 0%, #f0f4ff 100%)" }}
        aria-hidden="true"
      >
        📝
      </div>
      <h3 className="text-[15px] font-semibold text-[var(--gray-900)] mb-1">{h}</h3>
      <p className="text-[13px] text-[var(--gray-400)] leading-relaxed max-w-xs mb-5">{s}</p>
      {tab === "all" && (
        <Link
          href="/"
          className="inline-flex items-center h-10 px-5 rounded-full bg-[var(--gray-900)] text-[13px] font-semibold text-white"
        >
          Explore vendors
        </Link>
      )}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

/** List + detail side by side (tablet landscape / desktop). */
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

function inquiryIdMatches(a, b) {
  if (a == null || b == null) return false;
  return String(a) === String(b);
}

function BuyerDashboardInbox() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedId = searchParams.get("p");
  const detailView = searchParams.get("view") === "chat" ? "chat" : "proposal";
  const splitLayout = useInboxSplitLayout();

  const { user, loading: authLoading } = useAuth();
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("all");
  const [search, setSearch] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) { router.push("/login"); return; }
    listInquiries()
      .then((data) => setInquiries(Array.isArray(data) ? data : []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user, authLoading, router]);

  const filtered = useMemo(
    () => inquiries.filter((i) => matchTab(i, activeTab)),
    [inquiries, activeTab]
  );

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return filtered;
    return filtered.filter((i) => {
      const hay = [i.vendor?.name, i.event?.name, i.lastMessagePreview]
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

  const selectProposal = useCallback(
    (id) => {
      if (!id) {
        router.replace("/buyer-dashboard", { scroll: false });
        return;
      }
      router.replace(`/buyer-dashboard?p=${id}`, { scroll: false });
    },
    [router]
  );

  const handleViewChange = useCallback(
    (nextView) => {
      if (!selectedId) return;
      const url =
        nextView === "chat"
          ? `/buyer-dashboard?p=${selectedId}&view=chat`
          : `/buyer-dashboard?p=${selectedId}`;
      router.replace(url, { scroll: false });
    },
    [router, selectedId]
  );

  useEffect(() => {
    if (loading || !splitLayout || visible.length === 0) return;
    const hasValidSelection =
      selectedId && visible.some((i) => inquiryIdMatches(i.id, selectedId));
    if (!hasValidSelection) {
      router.replace(`/buyer-dashboard?p=${visible[0].id}`, { scroll: false });
    }
  }, [loading, splitLayout, visible, selectedId, router]);

  function handleTabChange(tab) {
    setActiveTab(tab);
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteInquiry(deleteTarget.id);
      setInquiries((prev) => prev.filter((i) => i.id !== deleteTarget.id));
      if (selectedId === deleteTarget.id) selectProposal(null);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err.message ?? "Failed to delete.");
    } finally {
      setDeleting(false);
    }
  }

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
        {/* ── Left: proposal list ── */}
        <aside
          className={`${showList ? "flex" : "hidden"} ${
            splitLayout ? "w-[min(400px,38vw)] max-w-[420px] shrink-0" : "w-full"
          } flex-col min-h-0 border-r border-white/50 bg-white/30 backdrop-blur-sm`}
        >
          <div className="flex-shrink-0 px-4 pt-5 pb-3 space-y-3">
            <div>
              <p className="text-[var(--gray-500)] text-xs">{greeting()}</p>
              <h1 className="text-lg font-display font-bold text-[var(--gray-900)]">Proposals</h1>
            </div>

            <label className="block relative">
              <span className="sr-only">Search proposals</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--gray-400)" strokeWidth="2" className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden>
                <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search"
                className="w-full h-11 pl-10 pr-4 rounded-full border border-[var(--gray-200)] bg-white/90 text-sm text-[var(--gray-800)] placeholder:text-[var(--gray-400)] outline-none focus:border-[var(--gray-400)]"
              />
            </label>

            <div
              className="clay-mode-toggle clay-mode-toggle--light clay-mode-toggle--ink clay-mode-toggle--3 flex w-full"
              style={{ "--toggle-index": Math.max(0, TABS.findIndex((t) => t.id === activeTab)) }}
              role="tablist"
              aria-label="Proposal filters"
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
                    onClick={() => handleTabChange(id)}
                    className={`flex items-center justify-center gap-1 py-2 px-2 rounded-full text-[11px] sm:text-xs font-semibold transition-colors ${
                      active ? "clay-mode-toggle-active" : "clay-mode-toggle-idle"
                    }`}
                  >
                    {label}
                    {count > 0 && !loading && (
                      <span className={`text-[9px] font-bold tabular-nums ${active ? "opacity-90" : "opacity-60"}`}>
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-2 pb-4 space-y-0.5 min-h-0">
            {loading ? (
              <>
                <SkeletonCard /><SkeletonCard /><SkeletonCard />
              </>
            ) : visible.length === 0 ? (
              <div className="px-2">
                <EmptyState tab={activeTab} />
              </div>
            ) : (
              visible.map((inq) => (
                <ProposalInboxRow
                  key={inq.id}
                  inquiry={inq}
                  selected={inquiryIdMatches(inq.id, selectedId)}
                  onSelect={selectProposal}
                />
              ))
            )}
          </div>
        </aside>

        {/* ── Right: proposal + messages ── */}
        <main
          className={`${showDetail ? "flex" : "hidden"} flex-1 flex-col min-w-0 min-h-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.55)_0%,rgba(255,255,255,0.2)_100%)]`}
        >
          {selectedId ? (
            <ProposalDetailView
              embedded
              proposalId={selectedId}
              view={detailView}
              onViewChange={handleViewChange}
              onBack={() => selectProposal(null)}
            />
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <p className="text-sm font-semibold text-[var(--gray-700)]">Select a proposal</p>
              <p className="text-xs text-[var(--gray-400)] mt-1 max-w-xs">
                Choose a vendor on the left to view details and messages.
              </p>
            </div>
          )}
        </main>
      </div>

      {/* ── Delete modal ── */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6">
            <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-4">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/>
              </svg>
            </div>
            <h2 className="text-base font-bold text-[var(--gray-900)] text-center mb-1">Delete this proposal?</h2>
            <p className="text-sm text-[var(--gray-500)] text-center mb-5">
              This will permanently remove your proposal to <strong>{deleteTarget.vendor?.name}</strong>.
            </p>
            {deleteError && <p className="text-sm text-red-600 text-center mb-4">{deleteError}</p>}
            <div className="flex gap-3">
              <button
                onClick={() => { setDeleteTarget(null); setDeleteError(null); }}
                disabled={deleting}
                className="flex-1 py-2.5 rounded-xl border border-[var(--gray-200)] text-sm font-semibold text-[var(--gray-700)] disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="flex-1 py-2.5 rounded-xl bg-red-600 text-white text-sm font-semibold disabled:opacity-40"
              >
                {deleting ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function BuyerDashboardHome() {
  return (
    <Suspense
      fallback={
        <div className="clay-home-experiment min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)]">
          <ClayHomeChrome />
          <div className="p-8">
            <div className="h-10 w-48 bg-white/50 rounded-full animate-pulse" />
          </div>
        </div>
      }
    >
      <BuyerDashboardInbox />
    </Suspense>
  );
}
