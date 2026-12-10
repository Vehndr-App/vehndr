"use client";

import AuthGate from "../../../components/AuthGate";
import { getCurrentUser } from "../../../services/auth";
import { api } from "../../../services/api";
import { useEffect, useState, useCallback, useMemo } from "react";
import { useVendorOrders } from "../../../hooks/useVendorOrders";
import Link from "next/link";
import { marketplaceStripeFeeCents } from "../../../utils/marketplacePricing";

function orderTotalCents(o) {
  return o.total_cents ?? o.totalCents ?? 0;
}
function orderFeeCents(o) {
  return o.application_fee_cents ?? o.applicationFeeCents ?? 0;
}
function orderTipCents(o) {
  return o.tip_cents ?? o.tipCents ?? 0;
}
function orderRefundCents(o) {
  return o.refund_amount_cents ?? o.refundAmountCents ?? 0;
}
function orderPaymentStatus(o) {
  return o.paymentStatus ?? o.payment_status ?? "";
}
function orderCreatedAt(o) {
  return o.created_at ?? o.createdAt;
}
function orderGoodsCents(o) {
  const items = o.line_items || [];
  if (items.length > 0) {
    return items.reduce((sum, item) => {
      const line = item.subtotal_cents ?? item.subtotalCents
        ?? ((item.price_cents ?? item.priceCents ?? 0) * (item.quantity || 1));
      return sum + line;
    }, 0);
  }
  // Fallback when line items missing: total minus tip (may include tax)
  return Math.max(orderTotalCents(o) - orderTipCents(o), 0);
}
function orderTaxCents(o) {
  const goods = orderGoodsCents(o);
  const tip = orderTipCents(o);
  const total = orderTotalCents(o);
  return Math.max(total - goods - tip, 0);
}
function csvEscape(value) {
  const s = String(value ?? "");
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}
function dollars(cents) {
  return (cents / 100).toFixed(2);
}
/** Proposal (inquiry flow) vs Store (products/services — POS or online) */
function orderSaleType(o) {
  const raw = o.sale_type || o.saleType;
  if (raw === "Proposal" || raw === "Store") return raw;
  // Older API values → new two-tag scheme
  if (raw === "Booking" || o.marketplace_booking_id || o.marketplaceBookingId) return "Proposal";
  const items = o.line_items || o.lineItems || [];
  const isProposal = items.some((item) => {
    const opts = item.selected_options || item.selectedOptions || {};
    return Boolean(opts.marketplaceBookingId || opts.saleType === "Booking");
  });
  if (isProposal) return "Proposal";
  return "Store";
}

export default function OrdersPage() {
  return (
    <AuthGate>
      <OrdersInner />
    </AuthGate>
  );
}

function OrdersInner() {
  const [user, setUser] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('active');
  const [completingOrderId, setCompletingOrderId] = useState(null);
  const [showRefundModal, setShowRefundModal] = useState(false);
  const [refundOrder, setRefundOrder] = useState(null);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('requested_by_customer');
  const [refundingOrderId, setRefundingOrderId] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const [salesRange, setSalesRange] = useState("month");
  const [salesOpen, setSalesOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportStartDate, setExportStartDate] = useState("");
  const [exportEndDate, setExportEndDate] = useState("");

  // Filter state
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({
    search: '',
    startDate: '',
    endDate: '',
    paymentStatus: '',
    refundStatus: '',
    orderType: '',
    minTotal: '',
    maxTotal: '',
    hasTip: false
  });
  const [appliedFilters, setAppliedFilters] = useState({});

  const fetchOrders = useCallback(async (vendorId, filterParams = {}) => {
    try {
      const queryParams = new URLSearchParams();

      if (filterParams.search) queryParams.append('search', filterParams.search);
      if (filterParams.startDate) queryParams.append('start_date', filterParams.startDate);
      if (filterParams.endDate) queryParams.append('end_date', filterParams.endDate);
      if (filterParams.paymentStatus) queryParams.append('payment_status', filterParams.paymentStatus);
      if (filterParams.refundStatus) queryParams.append('refund_status', filterParams.refundStatus);
      if (filterParams.orderType) queryParams.append('order_type', filterParams.orderType);
      if (filterParams.minTotal) queryParams.append('min_total', filterParams.minTotal);
      if (filterParams.maxTotal) queryParams.append('max_total', filterParams.maxTotal);
      if (filterParams.hasTip) queryParams.append('has_tip', 'true');

      const queryString = queryParams.toString();
      const url = `/api/vendors/${vendorId}/orders${queryString ? `?${queryString}` : ''}`;

      const vendorOrders = await api(url);
      setOrders(vendorOrders);
    } catch (err) {
      console.error("Failed to fetch orders", err);
    }
  }, []);

  useEffect(() => {
    (async () => {
      const u = await getCurrentUser();
      setUser(u);

      if (u?.vendorId) {
        await fetchOrders(u.vendorId, appliedFilters);
      }
      setLoading(false);
    })();
  }, [fetchOrders, appliedFilters]);

  // Real-time order updates
  const handleNewOrder = useCallback((newOrder) => {
    setOrders((prevOrders) => [newOrder, ...prevOrders]);
  }, []);

  useVendorOrders(user?.vendorId, handleNewOrder);

  // Filter handlers
  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const applyFilters = () => {
    setAppliedFilters({ ...filters });
    setShowFilters(false);
  };

  const clearFilters = () => {
    const emptyFilters = {
      search: '',
      startDate: '',
      endDate: '',
      paymentStatus: '',
      refundStatus: '',
      orderType: '',
      minTotal: '',
      maxTotal: '',
      hasTip: false
    };
    setFilters(emptyFilters);
    setAppliedFilters({});
  };

  const activeFilterCount = Object.entries(appliedFilters).filter(([key, value]) => {
    if (typeof value === 'boolean') return value;
    return value !== '';
  }).length;

  // Filter orders by tab
  const activeOrders = orders.filter(o => o.status === 'pending' || o.status === 'confirmed');
  const completedOrders = orders.filter(o => o.status === 'completed');
  const cancelledOrders = orders.filter(o => o.status === 'cancelled');

  const displayedOrders = activeTab === 'active' ? activeOrders :
    activeTab === 'completed' ? completedOrders : cancelledOrders;

  const salesSummary = useMemo(() => {
    const now = new Date();
    const inRange = orders.filter((o) => {
      const date = new Date(orderCreatedAt(o));
      if (Number.isNaN(date.getTime())) return false;
      if (salesRange === "week") {
        const weekAgo = new Date(now);
        weekAgo.setDate(weekAgo.getDate() - 7);
        return date >= weekAgo;
      }
      if (salesRange === "month") {
        const monthAgo = new Date(now);
        monthAgo.setMonth(monthAgo.getMonth() - 1);
        return date >= monthAgo;
      }
      return true;
    });
    const paid = inRange.filter((o) => orderPaymentStatus(o) === "succeeded");
    const goods = paid.reduce((sum, o) => sum + orderGoodsCents(o), 0);
    const tax = paid.reduce((sum, o) => sum + orderTaxCents(o), 0);
    const tip = paid.reduce((sum, o) => sum + orderTipCents(o), 0);
    const gross = paid.reduce((sum, o) => sum + orderTotalCents(o), 0);
    const vehndrFees = paid.reduce((sum, o) => sum + orderFeeCents(o), 0);
    const stripeFees = paid.reduce((sum, o) => sum + marketplaceStripeFeeCents(orderTotalCents(o)), 0);
    const refunds = inRange
      .filter((o) => {
        const status = o.refundStatus ?? o.refund_status;
        return status && status !== "none";
      })
      .reduce((sum, o) => sum + orderRefundCents(o), 0);
    const count = paid.length;
    const youKeep = Math.max(gross - vehndrFees - stripeFees - refunds, 0);
    return {
      count,
      goods,
      tax,
      tip,
      gross,
      vehndrFees,
      stripeFees,
      refunds,
      youKeep,
      avg: count > 0 ? youKeep / count : 0,
    };
  }, [orders, salesRange]);

  const openExportModal = () => {
    const now = new Date();
    const monthAgo = new Date(now);
    monthAgo.setMonth(monthAgo.getMonth() - 1);
    const toInput = (d) => d.toISOString().slice(0, 10);
    setExportStartDate(toInput(monthAgo));
    setExportEndDate(toInput(now));
    setShowExportModal(true);
  };

  const exportToCSV = () => {
    setExporting(true);
    try {
      const start = exportStartDate ? new Date(`${exportStartDate}T00:00:00`) : null;
      const end = exportEndDate ? new Date(`${exportEndDate}T23:59:59.999`) : null;
      const filtered = orders.filter((o) => {
        const date = new Date(orderCreatedAt(o));
        if (Number.isNaN(date.getTime())) return false;
        if (start && date < start) return false;
        if (end && date > end) return false;
        return true;
      });

      if (filtered.length === 0) {
        alert("No orders in that date range.");
        return;
      }

      const headers = [
        "Date",
        "Time",
        "Sale Type",
        "Customer Name",
        "Customer Email",
        "Items",
        "Goods ($)",
        "Tax ($)",
        "Tip ($)",
        "Total Charged ($)",
        "Vehndr Fee ($)",
        "Est. Stripe Fee ($)",
        "Est. You Keep ($)",
        "Refund ($)",
        "Payment Status",
        "Order Status",
        "Order ID",
      ];

      const rows = filtered.map((o) => {
        const created = new Date(orderCreatedAt(o));
        const goods = orderGoodsCents(o);
        const tax = orderTaxCents(o);
        const tip = orderTipCents(o);
        const total = orderTotalCents(o);
        const vehndrFee = orderFeeCents(o);
        const stripeFee = marketplaceStripeFeeCents(total);
        const youKeep = Math.max(total - vehndrFee - stripeFee - orderRefundCents(o), 0);
        const items =
          o.line_items
            ?.map((item) => `${item.product?.name || "Unknown"} x${item.quantity}`)
            .join("; ") || "";

        return [
          created.toLocaleDateString("en-US"),
          created.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
          orderSaleType(o),
          o.customer?.name || "Guest",
          o.customer?.email || "",
          items,
          dollars(goods),
          dollars(tax),
          dollars(tip),
          dollars(total),
          dollars(vehndrFee),
          dollars(stripeFee),
          dollars(youKeep),
          dollars(orderRefundCents(o)),
          orderPaymentStatus(o) || "pending",
          o.status || "",
          o.id,
        ].map(csvEscape);
      });

      const csvContent = [headers.join(","), ...rows.map((row) => row.join(","))].join("\n");
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);
      const rangeLabel = `${exportStartDate || "all"}_to_${exportEndDate || "all"}`;
      link.setAttribute("href", url);
      link.setAttribute("download", `vehndr-orders-${rangeLabel}.csv`);
      link.style.visibility = "hidden";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setShowExportModal(false);
    } catch (err) {
      console.error("Export failed:", err);
      alert("Failed to export orders");
    } finally {
      setExporting(false);
    }
  };

  const handleCompleteOrder = async (orderId) => {
    setCompletingOrderId(orderId);
    try {
      await api(`/api/orders/${orderId}/complete`, { method: 'PATCH' });
      setSuccessMessage('Order completed successfully!');
      setTimeout(() => setSuccessMessage(null), 3000);
      
      setOrders(prevOrders =>
        prevOrders.map(order =>
          order.id === orderId ? { ...order, status: 'completed' } : order
        )
      );
    } catch (err) {
      console.error("Failed to complete order", err);
      alert("Failed to complete order. Please try again.");
    } finally {
      setCompletingOrderId(null);
    }
  };

  const openRefundModal = (order) => {
    setRefundOrder(order);
    setRefundAmount(((order.total_cents || order.totalCents) / 100).toFixed(2));
    setRefundReason('requested_by_customer');
    setShowRefundModal(true);
  };

  const closeRefundModal = () => {
    setShowRefundModal(false);
    setRefundOrder(null);
    setRefundAmount('');
  };

  const handleRefundOrder = async () => {
    if (!refundOrder) return;

    const amountCents = Math.round(parseFloat(refundAmount) * 100);
    const maxAmount = refundOrder.total_cents || refundOrder.totalCents;

    if (amountCents <= 0 || amountCents > maxAmount) {
      alert('Invalid refund amount');
      return;
    }

    setRefundingOrderId(refundOrder.id);
    try {
      const response = await api(`/api/orders/${refundOrder.id}/refund`, {
        method: 'POST',
        body: JSON.stringify({
          amount_cents: amountCents,
          reason: refundReason
        })
      });

      setSuccessMessage(response.message || 'Refund processed successfully!');
      setTimeout(() => setSuccessMessage(null), 3000);

      setOrders(prevOrders =>
        prevOrders.map(order =>
          order.id === refundOrder.id
            ? {
                ...order,
                refundStatus: response.refund_status || response.refundStatus,
                refundAmountCents: response.refund_amount_cents || response.refundAmountCents,
                refundedAt: response.refunded_at || response.refundedAt
              }
            : order
        )
      );

      closeRefundModal();
    } catch (err) {
      console.error("Failed to refund order", err);
      alert(`Failed to refund order: ${err.message || 'Please try again.'}`);
    } finally {
      setRefundingOrderId(null);
    }
  };

  if (loading) {
    return (
      <div className="clay-home-experiment min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)] flex items-center justify-center pb-20">
        <div className="animate-pulse-soft">
          <div className="clay-chip w-12 h-12 !rounded-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="clay-home-experiment min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)] pb-24">
      {/* Success Toast */}
      {successMessage && (
        <div className="fixed top-4 right-4 z-50 animate-slide-up">
          <div className="clay-chip !rounded-[16px] bg-[var(--mint-50)] text-[var(--mint-800)] px-5 py-3 flex items-center gap-3">
            <span className="relative z-[1] flex items-center gap-3 font-medium">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              {successMessage}
            </span>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="sticky top-0 z-10 border-b border-white/50 bg-white/70 backdrop-blur-xl px-4 pt-12 pb-3.5 safe-area-top">
        <div className="max-w-lg mx-auto space-y-3.5">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="clay-btn !h-10 !w-10 !rounded-full !p-0 inline-flex items-center justify-center flex-shrink-0"
            >
              <span className="relative z-[1]">
                <svg className="w-5 h-5 text-[var(--gray-700)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </span>
            </Link>
            <h1 className="text-[20px] font-bold text-[var(--gray-900)] flex-1">Orders</h1>
            <Link
              href="/dashboard/reports"
              className="clay-btn !h-10 px-3.5 !rounded-full text-[13px] font-semibold inline-flex items-center gap-1.5 flex-shrink-0 cursor-pointer"
              aria-label="Sales report"
            >
              <span className="relative z-[1]">Report</span>
            </Link>
            <button
              type="button"
              onClick={openExportModal}
              disabled={orders.length === 0}
              className="clay-btn !h-10 px-3.5 !rounded-full text-[13px] font-semibold inline-flex items-center gap-1.5 flex-shrink-0 cursor-pointer disabled:opacity-40"
              aria-label="Export CSV"
            >
              <span className="relative z-[1]">Export</span>
            </button>
            <button
              type="button"
              onClick={() => setShowFilters(!showFilters)}
              className={`clay-btn !h-10 px-3.5 !rounded-full text-[13px] font-semibold inline-flex items-center gap-1.5 flex-shrink-0 cursor-pointer ${
                showFilters || activeFilterCount > 0 ? "clay-btn-active" : ""
              }`}
              aria-label="Filter orders"
            >
              <span className="relative z-[1] flex items-center gap-1.5">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                </svg>
                Filter
                {activeFilterCount > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1 bg-[var(--gray-900)] text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                    {activeFilterCount}
                  </span>
                )}
              </span>
            </button>
          </div>

          {/* Equal-width tab bar */}
          <div className="clay-chip !rounded-[18px] p-1 grid grid-cols-3 gap-1">
            {[
              { key: "active", label: "Active", count: activeOrders.length },
              { key: "completed", label: "Completed", count: completedOrders.length },
              { key: "cancelled", label: "Cancelled", count: cancelledOrders.length },
            ].map((tab) => {
              const selected = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`relative z-[1] h-10 rounded-[14px] px-1.5 flex flex-col items-center justify-center transition-all ${
                    selected
                      ? "clay-btn clay-btn-active !h-10 !rounded-[14px] shadow-none"
                      : "text-[var(--gray-500)] hover:text-[var(--gray-800)]"
                  }`}
                >
                  <span className={`relative z-[1] text-[12px] font-semibold leading-none ${selected ? "text-[var(--gray-900)]" : ""}`}>
                    {tab.label}
                  </span>
                  <span className={`relative z-[1] text-[10px] font-bold tabular-nums mt-0.5 ${
                    selected ? "text-[var(--gray-700)]" : "text-[var(--gray-400)]"
                  }`}>
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Sales summary — collapsed by default; expand for full money math */}
      <div className="px-4 pt-4">
        <div className="max-w-lg mx-auto clay-card !rounded-[28px] overflow-hidden">
          <div className="relative z-[1] px-5 pt-4 pb-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10px] font-bold text-[var(--gray-400)] uppercase tracking-widest">Sales summary</p>
              <p className="text-[11px] text-[var(--gray-400)] mt-0.5 truncate">
                {salesSummary.count} paid order{salesSummary.count === 1 ? "" : "s"}
                {salesSummary.count > 0 ? ` · avg keep $${(salesSummary.avg / 100).toFixed(0)}` : ""}
              </p>
            </div>
            <div
              className="clay-chip !rounded-full p-0.5 flex gap-0.5 flex-shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              {[
                { value: "week", label: "Week" },
                { value: "month", label: "Month" },
                { value: "all", label: "All" },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setSalesRange(opt.value)}
                  className={`relative z-[1] h-8 px-2.5 rounded-full text-[11px] font-semibold cursor-pointer transition-colors ${
                    salesRange === opt.value
                      ? "clay-btn clay-btn-active !h-8 !rounded-full text-[var(--gray-900)]"
                      : "text-[var(--gray-500)]"
                  }`}
                >
                  <span className="relative z-[1]">{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSalesOpen((v) => !v)}
            className="relative z-[1] w-full px-5 pb-4 flex items-end justify-between gap-3 text-left cursor-pointer"
            aria-expanded={salesOpen}
          >
            <div>
              <p className="text-[28px] font-bold tabular-nums leading-none" style={{ color: "var(--mint-700)" }}>
                ${dollars(salesSummary.youKeep)}
              </p>
              <p className="text-[12px] text-[var(--gray-500)] mt-1.5">
                You keep · {salesOpen ? "tap to hide details" : "tap for breakdown"}
              </p>
            </div>
            <svg
              width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--gray-400)" strokeWidth="2.5"
              strokeLinecap="round" strokeLinejoin="round"
              className={`mb-1 flex-shrink-0 transition-transform ${salesOpen ? "rotate-180" : ""}`}
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>

          {salesOpen && (
            <div className="relative z-[1] px-5 pb-5 space-y-2 border-t border-white/60 pt-3 text-sm">
              <div className="flex justify-between">
                <span className="text-[var(--gray-500)]">Goods</span>
                <span className="font-medium tabular-nums text-[var(--gray-800)]">${dollars(salesSummary.goods)}</span>
              </div>
              {salesSummary.tax > 0 && (
                <div className="flex justify-between">
                  <span className="text-[var(--gray-500)]">Tax</span>
                  <span className="font-medium tabular-nums text-[var(--gray-800)]">${dollars(salesSummary.tax)}</span>
                </div>
              )}
              {salesSummary.tip > 0 && (
                <div className="flex justify-between">
                  <span className="text-[var(--gray-500)]">Tips</span>
                  <span className="font-medium tabular-nums text-[var(--mint-700)]">+${dollars(salesSummary.tip)}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-white/60">
                <span className="text-[var(--gray-500)]">Customers paid</span>
                <span className="font-semibold tabular-nums text-[var(--gray-900)]">${dollars(salesSummary.gross)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--gray-500)]">Vehndr fees</span>
                <span className="font-medium tabular-nums text-red-500">−${dollars(salesSummary.vehndrFees)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--gray-500)]">Est. Stripe fees</span>
                <span className="font-medium tabular-nums text-red-500">−${dollars(salesSummary.stripeFees)}</span>
              </div>
              {salesSummary.refunds > 0 && (
                <div className="flex justify-between">
                  <span className="text-[var(--gray-500)]">Refunds</span>
                  <span className="font-medium tabular-nums text-red-500">−${dollars(salesSummary.refunds)}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-white/60">
                <span className="font-semibold text-[var(--gray-800)]">You keep</span>
                <span className="font-bold tabular-nums" style={{ color: "var(--mint-700)" }}>
                  ${dollars(salesSummary.youKeep)}
                </span>
              </div>
              <p className="text-[10px] text-[var(--gray-400)] leading-relaxed pt-1">
                Stripe fees are estimated (2.9% + $0.30 per paid order). Vehndr fees are the platform fees on those sales.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Filter Panel */}
      {showFilters && (
        <div className="px-4 py-4">
          <div className="max-w-lg mx-auto clay-card !rounded-[24px] p-4 space-y-4">
            <div className="relative z-[1] space-y-4">
              <div>
                <label className="block text-sm font-medium text-[var(--gray-700)] mb-1.5">Search</label>
                <input
                  type="text"
                  value={filters.search}
                  onChange={(e) => handleFilterChange("search", e.target.value)}
                  placeholder="Customer name or email..."
                  className="input"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-[var(--gray-700)] mb-1.5">From Date</label>
                  <input
                    type="date"
                    value={filters.startDate}
                    onChange={(e) => handleFilterChange("startDate", e.target.value)}
                    className="input"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[var(--gray-700)] mb-1.5">To Date</label>
                  <input
                    type="date"
                    value={filters.endDate}
                    onChange={(e) => handleFilterChange("endDate", e.target.value)}
                    className="input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-[var(--gray-700)] mb-1.5">Payment Status</label>
                  <select
                    value={filters.paymentStatus}
                    onChange={(e) => handleFilterChange("paymentStatus", e.target.value)}
                    className="input"
                  >
                    <option value="">All</option>
                    <option value="pending">Pending</option>
                    <option value="succeeded">Succeeded</option>
                    <option value="failed">Failed</option>
                    <option value="refunded">Refunded</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-[var(--gray-700)] mb-1.5">Refund Status</label>
                  <select
                    value={filters.refundStatus}
                    onChange={(e) => handleFilterChange("refundStatus", e.target.value)}
                    className="input"
                  >
                    <option value="">All</option>
                    <option value="none">No Refund</option>
                    <option value="pending_refund">Pending</option>
                    <option value="partial_refund">Partial</option>
                    <option value="full_refund">Full</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--gray-700)] mb-1.5">Order Type</label>
                <select
                  value={filters.orderType}
                  onChange={(e) => handleFilterChange("orderType", e.target.value)}
                  className="input"
                >
                  <option value="">All</option>
                  <option value="online">Online</option>
                  <option value="in_person">In-Person</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-[var(--gray-700)] mb-1.5">Min Total ($)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={filters.minTotal}
                    onChange={(e) => handleFilterChange("minTotal", e.target.value)}
                    placeholder="0.00"
                    className="input"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[var(--gray-700)] mb-1.5">Max Total ($)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={filters.maxTotal}
                    onChange={(e) => handleFilterChange("maxTotal", e.target.value)}
                    placeholder="1000.00"
                    className="input"
                  />
                </div>
              </div>

              <label className="clay-chip inline-flex items-center gap-2.5 px-3.5 py-2.5 !rounded-[14px] cursor-pointer">
                <span className="relative z-[1] flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={filters.hasTip}
                    onChange={(e) => handleFilterChange("hasTip", e.target.checked)}
                    className="w-4 h-4 rounded border-[var(--gray-300)] text-[var(--gray-900)]"
                  />
                  <span className="text-sm font-medium text-[var(--gray-700)]">Orders with tips only</span>
                </span>
              </label>

              <div className="flex gap-3 pt-1">
                <button
                  onClick={clearFilters}
                  className="clay-btn flex-1 !h-11 !rounded-[14px] text-[13px] font-semibold"
                >
                  <span className="relative z-[1]">Clear All</span>
                </button>
                <button
                  onClick={applyFilters}
                  className="clay-login-submit flex-1 !h-11 !min-h-0 !rounded-[14px] text-[13px] font-bold"
                >
                  <span className="relative z-[1]">Apply Filters</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Active Filters Summary */}
      {activeFilterCount > 0 && !showFilters && (
        <div className="px-4 pt-3">
          <div className="max-w-lg mx-auto clay-card !rounded-[20px] px-3.5 py-2.5">
            <div className="relative z-[1] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap min-w-0">
                <span className="text-sm text-[var(--gray-700)] font-medium">
                  {activeFilterCount} filter{activeFilterCount !== 1 ? "s" : ""} active
                </span>
                {appliedFilters.search && (
                  <span className="clay-chip text-xs font-semibold px-2 py-0.5 !rounded-full text-[var(--gray-700)]">
                    <span className="relative z-[1]">&quot;{appliedFilters.search}&quot;</span>
                  </span>
                )}
                {appliedFilters.startDate && (
                  <span className="clay-chip text-xs font-semibold px-2 py-0.5 !rounded-full text-[var(--gray-700)]">
                    <span className="relative z-[1]">From {appliedFilters.startDate}</span>
                  </span>
                )}
                {appliedFilters.endDate && (
                  <span className="clay-chip text-xs font-semibold px-2 py-0.5 !rounded-full text-[var(--gray-700)]">
                    <span className="relative z-[1]">To {appliedFilters.endDate}</span>
                  </span>
                )}
                {appliedFilters.paymentStatus && (
                  <span className="clay-chip text-xs font-semibold px-2 py-0.5 !rounded-full text-[var(--gray-700)]">
                    <span className="relative z-[1]">Payment: {appliedFilters.paymentStatus}</span>
                  </span>
                )}
                {appliedFilters.refundStatus && (
                  <span className="clay-chip text-xs font-semibold px-2 py-0.5 !rounded-full text-[var(--gray-700)]">
                    <span className="relative z-[1]">Refund: {appliedFilters.refundStatus}</span>
                  </span>
                )}
                {appliedFilters.orderType && (
                  <span className="clay-chip text-xs font-semibold px-2 py-0.5 !rounded-full text-[var(--gray-700)]">
                    <span className="relative z-[1]">
                      {appliedFilters.orderType === "in_person" ? "In-Person" : "Online"}
                    </span>
                  </span>
                )}
                {appliedFilters.hasTip && (
                  <span className="clay-chip text-xs font-semibold px-2 py-0.5 !rounded-full text-[var(--gray-700)]">
                    <span className="relative z-[1]">Has Tip</span>
                  </span>
                )}
              </div>
              <button
                onClick={clearFilters}
                className="text-sm text-[var(--gray-800)] font-semibold flex-shrink-0"
              >
                Clear
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Orders List */}
      <div className="px-4 py-5">
        <div className="max-w-lg mx-auto">
          {displayedOrders.length === 0 ? (
            <div className="clay-card !rounded-[28px] p-8 text-center">
              <div className="relative z-[1]">
                <div className="clay-chip w-16 h-16 mx-auto !rounded-full flex items-center justify-center mb-4">
                  <span className="relative z-[1]">
                    <svg className="w-8 h-8 text-[var(--gray-500)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                    </svg>
                  </span>
                </div>
                <h3 className="text-[17px] font-bold text-[var(--gray-800)] mb-2">No {activeTab} orders</h3>
                <p className="text-sm text-[var(--gray-500)]">
                  {activeTab === "active"
                    ? "New orders will appear here"
                    : activeTab === "completed"
                      ? "Completed orders will appear here"
                      : "Cancelled orders will appear here"}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {displayedOrders.map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  onComplete={handleCompleteOrder}
                  onRefund={openRefundModal}
                  isCompleting={completingOrderId === order.id}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Export date-range modal */}
      {showExportModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
          <div className="overlay absolute inset-0" onClick={() => setShowExportModal(false)} />
          <div className="relative w-full sm:max-w-md bottom-sheet sm:rounded-[28px] shadow-2xl bg-white p-5 animate-slide-up">
            <div className="sm:hidden flex justify-center pb-2">
              <div className="bottom-sheet-handle !m-0" />
            </div>
            <h2 className="text-[17px] font-bold text-[var(--gray-900)]">Export orders</h2>
            <p className="text-[13px] text-[var(--gray-500)] mt-1 leading-relaxed">
              Pick a date range. The file includes goods, tax, tip, Vehndr fee, estimated Stripe fee, and what you keep.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-semibold text-[var(--gray-600)] mb-1.5">From</label>
                <input
                  type="date"
                  value={exportStartDate}
                  onChange={(e) => setExportStartDate(e.target.value)}
                  className="input"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[var(--gray-600)] mb-1.5">To</label>
                <input
                  type="date"
                  value={exportEndDate}
                  onChange={(e) => setExportEndDate(e.target.value)}
                  className="input"
                />
              </div>
            </div>
            <p className="mt-3 text-[11px] text-[var(--gray-400)] leading-relaxed">
              Stripe fee is estimated (2.9% + $0.30). Vehndr fee is the actual platform fee from each sale.
            </p>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                className="clay-btn flex-1 !h-11 !rounded-[14px] text-[13px] font-semibold cursor-pointer"
              >
                <span className="relative z-[1]">Cancel</span>
              </button>
              <button
                type="button"
                onClick={exportToCSV}
                disabled={exporting}
                className="clay-login-submit flex-1 !h-11 !min-h-0 !rounded-[14px] text-[13px] font-bold cursor-pointer disabled:opacity-50"
              >
                <span className="relative z-[1]">{exporting ? "Exporting…" : "Download CSV"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Refund Modal */}
      {showRefundModal && refundOrder && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={closeRefundModal} />
          <div className="relative clay-card !rounded-t-[28px] sm:!rounded-[28px] w-full sm:max-w-md p-6 safe-area-bottom !shadow-[0_-8px_40px_rgba(40,35,30,0.18)]">
            <div className="relative z-[1]">
              <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-[var(--gray-200)] sm:hidden" />
              <h2 className="text-[18px] font-bold text-[var(--gray-900)] mb-4">Refund Order</h2>

              <div className="space-y-4">
                <div className="clay-chip !rounded-[16px] p-4">
                  <div className="relative z-[1]">
                    <p className="text-sm text-[var(--gray-500)]">Order Total</p>
                    <p className="text-[28px] font-bold text-[var(--gray-900)] leading-tight mt-1">
                      ${((refundOrder.total_cents || refundOrder.totalCents) / 100).toFixed(2)}
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-[var(--gray-700)] mb-2">
                    Refund Amount (USD)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={((refundOrder.total_cents || refundOrder.totalCents) / 100).toFixed(2)}
                    value={refundAmount}
                    onChange={(e) => setRefundAmount(e.target.value)}
                    className="input"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[var(--gray-700)] mb-2">
                    Reason
                  </label>
                  <select
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value)}
                    className="input"
                  >
                    <option value="requested_by_customer">Requested by customer</option>
                    <option value="duplicate">Duplicate charge</option>
                    <option value="fraudulent">Fraudulent</option>
                  </select>
                </div>

                <div className="clay-chip !rounded-[16px] p-3">
                  <div className="relative z-[1] flex items-start gap-2">
                    <svg className="w-5 h-5 text-[var(--amber-600)] flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    <p className="text-sm text-[var(--amber-700)]">
                      This will process a refund through Stripe. This action cannot be undone.
                    </p>
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    onClick={closeRefundModal}
                    disabled={refundingOrderId === refundOrder.id}
                    className="clay-btn flex-1 !h-11 !rounded-[14px] text-[13px] font-semibold disabled:opacity-50"
                  >
                    <span className="relative z-[1]">Cancel</span>
                  </button>
                  <button
                    onClick={handleRefundOrder}
                    disabled={refundingOrderId === refundOrder.id}
                    className="clay-login-submit flex-1 !h-11 !min-h-0 !rounded-[14px] text-[13px] font-bold disabled:opacity-50 !bg-[linear-gradient(180deg,#dc2626_0%,#b91c1c_55%,#991b1b_100%)]"
                  >
                    <span className="relative z-[1] flex items-center justify-center">
                      {refundingOrderId === refundOrder.id ? (
                        <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                      ) : (
                        "Process Refund"
                      )}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function OrderCard({ order, onComplete, onRefund, isCompleting }) {
  const [expanded, setExpanded] = useState(false);
  const date = new Date(order.created_at || order.createdAt);
  const totalCents = orderTotalCents(order);
  const tipCents = orderTipCents(order);
  const goodsCents = orderGoodsCents(order);
  const taxCents = orderTaxCents(order);
  const vehndrFeeCents = orderFeeCents(order);
  const stripeFeeCents = marketplaceStripeFeeCents(totalCents);
  const refundCents = orderRefundCents(order);
  const youKeepCents = Math.max(totalCents - vehndrFeeCents - stripeFeeCents - refundCents, 0);
  const total = totalCents / 100;
  const customerName = order.customer?.name || "Guest";
  const items = order.line_items || [];
  const refundStatus = order.refundStatus || order.refund_status;
  const paymentStatus = order.paymentStatus || order.payment_status;
  const orderNotes = (order.notes || "").trim();
  const saleType = orderSaleType(order);

  const statusColor =
    order.status === "confirmed" ? "text-[var(--info)]" :
    order.status === "pending" ? "text-[var(--amber-600)]" :
    order.status === "completed" ? "text-[var(--mint-700)]" :
    "text-[var(--gray-600)]";

  return (
    <div className="clay-card !rounded-[24px] overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="relative z-[1] w-full p-4 text-left"
      >
        <div className="flex items-start gap-3">
          <div className="clay-chip w-12 h-12 !rounded-full flex items-center justify-center flex-shrink-0">
            <span className={`relative z-[1] font-semibold ${statusColor}`}>
              {customerName.charAt(0).toUpperCase()}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-[var(--gray-900)] truncate">{customerName}</p>
                <p className="text-sm text-[var(--gray-500)] mt-0.5">
                  {items.length} item{items.length !== 1 ? "s" : ""}
                  <span className="text-[var(--gray-300)] mx-1.5">·</span>
                  <span className="text-xs text-[var(--gray-400)]">
                    {date.toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                  </span>
                </p>
              </div>
              <div className="flex items-start gap-1.5 flex-shrink-0">
                <div className="text-right">
                  <p className="font-bold text-[var(--gray-900)]">${total.toFixed(2)}</p>
                  {tipCents > 0 && (
                    <p className="text-[11px] font-semibold tabular-nums mt-0.5" style={{ color: "var(--mint-700)" }}>
                      +${dollars(tipCents)} tip
                    </p>
                  )}
                </div>
                <svg
                  className={`w-5 h-5 text-[var(--gray-400)] transition-transform flex-shrink-0 mt-0.5 ${expanded ? "rotate-180" : ""}`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 mt-2 pr-1">
              <span className="clay-chip text-[11px] font-bold px-2.5 py-0.5 !rounded-full text-[var(--gray-600)]">
                <span className="relative z-[1]">{saleType}</span>
              </span>
              <span className={`clay-chip text-[11px] font-bold px-2.5 py-0.5 !rounded-full ${statusColor}`}>
                <span className="relative z-[1]">{order.status}</span>
              </span>
              {refundStatus && refundStatus !== "none" && (
                <span className="clay-chip text-[11px] font-bold px-2.5 py-0.5 !rounded-full text-[var(--amber-600)]">
                  <span className="relative z-[1]">Refunded</span>
                </span>
              )}
            </div>
          </div>
        </div>
      </button>

      {expanded && (
        <div className="relative z-[1] border-t border-white/60 p-4 space-y-4">
          <div>
            <p className="text-sm font-medium text-[var(--gray-700)] mb-2">Customer</p>
            <div className="space-y-1 text-sm text-[var(--gray-600)]">
              <p>{customerName}</p>
              <p>{order.customer?.email}</p>
            </div>
          </div>

          {orderNotes && (
            <div>
              <p className="text-sm font-medium text-[var(--gray-700)] mb-2">Notes</p>
              <p className="clay-chip text-sm text-[var(--gray-600)] p-3 !rounded-[14px] whitespace-pre-wrap">
                <span className="relative z-[1] block">{orderNotes}</span>
              </p>
            </div>
          )}

          <div>
            <p className="text-sm font-medium text-[var(--gray-700)] mb-2">Items</p>
            <div className="space-y-2">
              {items.map((item, index) => (
                <div key={index} className="clay-chip flex items-center gap-3 p-3 !rounded-[14px]">
                  <div className="relative z-[1] flex items-center gap-3 w-full min-w-0">
                    {item.product?.images?.[0] && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.product.images[0]}
                        alt={item.product?.name}
                        className="w-12 h-12 rounded-[12px] object-cover flex-shrink-0"
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{item.product?.name || "Unknown"}</p>
                      <p className="text-xs text-[var(--gray-500)]">Qty: {item.quantity}</p>
                    </div>
                    <p className="font-semibold text-sm flex-shrink-0">
                      ${(((item.price_cents || item.priceCents) / 100) * item.quantity).toFixed(2)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="clay-chip !rounded-[14px] p-3">
            <div className="relative z-[1]">
              <p className="text-sm font-medium text-[var(--gray-700)] mb-2">Money breakdown</p>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-[var(--gray-600)]">Goods</span>
                  <span className="tabular-nums">${dollars(goodsCents)}</span>
                </div>
                {taxCents > 0 && (
                  <div className="flex justify-between">
                    <span className="text-[var(--gray-600)]">Tax</span>
                    <span className="tabular-nums">${dollars(taxCents)}</span>
                  </div>
                )}
                {tipCents > 0 && (
                  <div className="flex justify-between">
                    <span className="text-[var(--gray-600)]">Tip</span>
                    <span className="tabular-nums text-[var(--mint-700)] font-medium">+${dollars(tipCents)}</span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-white/60">
                  <span className="text-[var(--gray-600)]">Customer paid</span>
                  <span className="font-semibold tabular-nums">${dollars(totalCents)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--gray-600)]">Vehndr fee</span>
                  <span className="tabular-nums text-red-500">−${dollars(vehndrFeeCents)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--gray-600)]">Est. Stripe fee</span>
                  <span className="tabular-nums text-red-500">−${dollars(stripeFeeCents)}</span>
                </div>
                {refundCents > 0 && (
                  <div className="flex justify-between">
                    <span className="text-[var(--gray-600)]">Refunded</span>
                    <span className="tabular-nums text-red-500">−${dollars(refundCents)}</span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-white/60">
                  <span className="font-semibold text-[var(--gray-800)]">You keep</span>
                  <span className="font-bold tabular-nums" style={{ color: "var(--mint-700)" }}>
                    ${dollars(youKeepCents)}
                  </span>
                </div>
                <p className="text-[10px] text-[var(--gray-400)] leading-relaxed pt-0.5">
                  Stripe fee is estimated (2.9% + $0.30). Vehndr fee is the platform fee on this sale.
                </p>
              </div>
            </div>
          </div>

          {(order.status === "pending" || order.status === "confirmed") && (
            <div className="flex gap-2 pt-1">
              <button
                onClick={() => onComplete(order.id)}
                disabled={isCompleting}
                className="clay-login-submit flex-1 !h-11 !min-h-0 !rounded-[14px] text-[13px] font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <span className="relative z-[1] flex items-center gap-2">
                  {isCompleting ? (
                    <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                  ) : (
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                  {isCompleting ? "Completing..." : "Complete Order"}
                </span>
              </button>
              {paymentStatus === "succeeded" && (!refundStatus || refundStatus === "none") && (
                <button
                  onClick={() => onRefund(order)}
                  className="clay-btn !h-11 px-4 !rounded-[14px] text-[13px] font-semibold"
                >
                  <span className="relative z-[1]">Refund</span>
                </button>
              )}
            </div>
          )}

          {order.status === "completed" && paymentStatus === "succeeded" && (!refundStatus || refundStatus === "none") && (
            <div className="pt-1">
              <button
                onClick={() => onRefund(order)}
                className="clay-btn !h-11 px-4 !rounded-[14px] text-[13px] font-semibold w-full"
              >
                <span className="relative z-[1]">Refund</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

