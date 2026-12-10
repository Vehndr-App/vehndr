"use client";

import AuthGate from "../../../components/AuthGate";
import { getCurrentUser } from "../../../services/auth";
import { api } from "../../../services/api";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { marketplaceStripeFeeCents } from "../../../utils/marketplacePricing";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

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
  const items = o.line_items || o.lineItems || [];
  if (items.length > 0) {
    return items.reduce((sum, item) => {
      const line =
        item.subtotal_cents ??
        item.subtotalCents ??
        (item.price_cents ?? item.priceCents ?? 0) * (item.quantity || 1);
      return sum + line;
    }, 0);
  }
  return Math.max(orderTotalCents(o) - orderTipCents(o), 0);
}
function orderTaxCents(o) {
  return Math.max(orderTotalCents(o) - orderGoodsCents(o) - orderTipCents(o), 0);
}
function orderSaleType(o) {
  const raw = o.sale_type || o.saleType;
  if (raw === "Proposal" || raw === "Store") return raw;
  if (raw === "Booking" || o.marketplace_booking_id || o.marketplaceBookingId) return "Proposal";
  const items = o.line_items || o.lineItems || [];
  const isProposal = items.some((item) => {
    const opts = item.selected_options || item.selectedOptions || {};
    return Boolean(opts.marketplaceBookingId || opts.saleType === "Booking" || opts.saleType === "Proposal");
  });
  if (isProposal) return "Proposal";
  return "Store";
}
function csvEscape(value) {
  const s = String(value ?? "");
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}
function dollars(cents) {
  return (cents / 100).toFixed(2);
}
function moneyLabel(cents) {
  return `$${dollars(cents)}`;
}

function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
function endOfDay(d) {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}
function toInputDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function rangeBounds(preset, customStart, customEnd) {
  const now = new Date();
  if (preset === "custom") {
    const start = customStart ? startOfDay(new Date(`${customStart}T00:00:00`)) : startOfDay(now);
    const end = customEnd ? endOfDay(new Date(`${customEnd}T00:00:00`)) : endOfDay(now);
    return { start, end };
  }
  if (preset === "all") {
    // Far past → now so every loaded order is included
    return { start: new Date(2000, 0, 1), end: endOfDay(now) };
  }
  const end = endOfDay(now);
  const start = startOfDay(now);
  if (preset === "today") return { start, end };
  if (preset === "week") {
    start.setDate(start.getDate() - 6);
    return { start, end };
  }
  if (preset === "month") {
    start.setMonth(start.getMonth() - 1);
    return { start, end };
  }
  if (preset === "quarter") {
    start.setMonth(start.getMonth() - 3);
    return { start, end };
  }
  // year
  start.setFullYear(start.getFullYear() - 1);
  return { start, end };
}

function chartBucket(preset, start, end) {
  const spanDays = Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60 * 24)));
  if (preset === "today") return "hour";
  if (preset === "all" || preset === "year" || spanDays > 120) return "month";
  if (preset === "quarter" || spanDays > 45) return "week";
  return "day";
}

function bucketKey(date, mode) {
  const d = new Date(date);
  if (mode === "hour") {
    return `${toInputDate(d)}T${String(d.getHours()).padStart(2, "0")}`;
  }
  if (mode === "month") {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }
  if (mode === "week") {
    const weekStart = startOfDay(d);
    weekStart.setDate(weekStart.getDate() - weekStart.getDay());
    return toInputDate(weekStart);
  }
  return toInputDate(d);
}

function formatBucketLabel(key, mode) {
  if (mode === "hour") {
    const hour = Number(key.slice(11, 13));
    const ampm = hour >= 12 ? "pm" : "am";
    const h12 = hour % 12 || 12;
    return `${h12}${ampm}`;
  }
  if (mode === "month") {
    const [y, m] = key.split("-");
    return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString("en-US", {
      month: "short",
      year: "2-digit",
    });
  }
  const d = new Date(`${key}T12:00:00`);
  if (mode === "week") {
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

const PRESETS = [
  { value: "today", label: "Today" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "quarter", label: "Quarter" },
  { value: "year", label: "Year" },
  { value: "all", label: "All" },
  { value: "custom", label: "Custom" },
];

export default function SalesReportPage() {
  return (
    <AuthGate>
      <SalesReportInner />
    </AuthGate>
  );
}

function SalesReportInner() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [preset, setPreset] = useState("all");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [topMode, setTopMode] = useState("dollars"); // dollars | count
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const u = await getCurrentUser();
        if (!u?.vendorId) {
          setLoading(false);
          return;
        }
        const data = await api(`/api/vendors/${u.vendorId}/orders`);
        let list = data;
        if (typeof list === "string") {
          try {
            list = JSON.parse(list);
          } catch {
            list = [];
          }
        }
        if (!Array.isArray(list)) list = list?.orders || list?.data || [];
        setOrders(Array.isArray(list) ? list : []);
      } catch (err) {
        console.error("Failed to load orders for report", err);
        setOrders([]);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (preset !== "custom") return;
    if (customStart && customEnd) return;
    const { start, end } = rangeBounds("month");
    setCustomStart(toInputDate(start));
    setCustomEnd(toInputDate(end));
  }, [preset, customStart, customEnd]);

  const { start, end } = useMemo(
    () => rangeBounds(preset, customStart, customEnd),
    [preset, customStart, customEnd]
  );

  const report = useMemo(() => {
    const inRange = orders.filter((o) => {
      const date = new Date(orderCreatedAt(o));
      if (Number.isNaN(date.getTime())) return false;
      return date >= start && date <= end;
    });
    const paid = inRange.filter((o) => orderPaymentStatus(o) === "succeeded");
    const goods = paid.reduce((sum, o) => sum + orderGoodsCents(o), 0);
    const tax = paid.reduce((sum, o) => sum + orderTaxCents(o), 0);
    const tip = paid.reduce((sum, o) => sum + orderTipCents(o), 0);
    const gross = paid.reduce((sum, o) => sum + orderTotalCents(o), 0);
    const vehndrFees = paid.reduce((sum, o) => sum + orderFeeCents(o), 0);
    const stripeFees = paid.reduce((sum, o) => sum + marketplaceStripeFeeCents(orderTotalCents(o)), 0);
    const refunds = inRange.reduce((sum, o) => sum + orderRefundCents(o), 0);
    const youKeep = Math.max(gross - vehndrFees - stripeFees - refunds, 0);
    const count = paid.length;
    const avg = count > 0 ? gross / count : 0;

    const mode = chartBucket(preset, start, end);
    const buckets = new Map();
    // Seed empty buckets so the chart looks continuous
    if (mode === "hour") {
      for (let h = 0; h < 24; h++) {
        const key = `${toInputDate(start)}T${String(h).padStart(2, "0")}`;
        buckets.set(key, 0);
      }
    } else if (mode === "day") {
      const cursor = startOfDay(start);
      while (cursor <= end) {
        buckets.set(toInputDate(cursor), 0);
        cursor.setDate(cursor.getDate() + 1);
      }
    } else if (mode === "week") {
      const cursor = startOfDay(start);
      cursor.setDate(cursor.getDate() - cursor.getDay());
      while (cursor <= end) {
        buckets.set(toInputDate(cursor), 0);
        cursor.setDate(cursor.getDate() + 7);
      }
    } else {
      const cursor = new Date(start.getFullYear(), start.getMonth(), 1);
      const last = new Date(end.getFullYear(), end.getMonth(), 1);
      while (cursor <= last) {
        buckets.set(
          `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`,
          0
        );
        cursor.setMonth(cursor.getMonth() + 1);
      }
    }

    paid.forEach((o) => {
      const key = bucketKey(orderCreatedAt(o), mode);
      if (!buckets.has(key)) buckets.set(key, 0);
      buckets.set(key, buckets.get(key) + orderTotalCents(o));
    });

    const chart = Array.from(buckets.entries())
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([key, cents]) => ({
        key,
        label: formatBucketLabel(key, mode),
        gross: Number((cents / 100).toFixed(2)),
      }));

    const UNCATEGORIZED = "Uncategorized";
    const itemMap = new Map();
    const bumpItem = (id, name, cents, count) => {
      const prev = itemMap.get(id) || { id, name, cents: 0, count: 0 };
      prev.cents += cents;
      prev.count += count;
      prev.name = name;
      itemMap.set(id, prev);
    };

    paid.forEach((o) => {
      const items = o.line_items || o.lineItems || [];

      if (items.length === 0) {
        // Paid order with no lines — still count the money so nothing is dropped
        const fallbackCents = orderGoodsCents(o);
        if (fallbackCents > 0) {
          bumpItem("uncategorized", UNCATEGORIZED, fallbackCents, 1);
        }
        return;
      }

      items.forEach((item) => {
        const rawName = (item.product?.name || item.product_name || "").trim();
        const name = rawName || UNCATEGORIZED;
        const id = item.product_id || item.productId || `name:${name}`;
        const qty = item.quantity || 1;
        const line =
          item.subtotal_cents ??
          item.subtotalCents ??
          (item.price_cents ?? item.priceCents ?? 0) * qty;
        bumpItem(id, name, line, qty);
      });
    });

    const topItems = Array.from(itemMap.values()).sort((a, b) =>
      topMode === "count" ? b.count - a.count : b.cents - a.cents
    );

    return {
      inRange,
      paid,
      goods,
      tax,
      tip,
      gross,
      vehndrFees,
      stripeFees,
      refunds,
      youKeep,
      count,
      avg,
      chart,
      topItems,
      mode,
    };
  }, [orders, start, end, preset, topMode]);

  const exportToCSV = () => {
    if (exporting) return;
    setExporting(true);
    try {
      // Prefer the selected range; if that filter is empty, fall back to all loaded orders
      let filtered = report.inRange || [];
      if (filtered.length === 0) {
        filtered = orders;
      }
      if (!filtered.length) {
        alert("No orders to export yet for this account.");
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
          (o.line_items || o.lineItems || [])
            .map((item) => `${item.product?.name || item.product_name || "Unknown"} x${item.quantity || 1}`)
            .join("; ") || "";

        return [
          Number.isNaN(created.getTime()) ? "" : created.toLocaleDateString("en-US"),
          Number.isNaN(created.getTime())
            ? ""
            : created.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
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
      const url = URL.createObjectURL(blob);
      const rangeLabel = `${toInputDate(start)}_to_${toInputDate(end)}`;
      const filename = `vehndr-sales-report-${rangeLabel}.csv`;
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.rel = "noopener";
      link.style.display = "none";
      document.body.appendChild(link);
      link.click();
      // Fallback if the browser blocked the download attribute
      setTimeout(() => {
        try {
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
        } catch {
          /* ignore */
        }
      }, 1000);
    } catch (err) {
      console.error("Export failed:", err);
      alert("Failed to export orders. Please try again.");
    } finally {
      setExporting(false);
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
      <div className="sticky top-0 z-10 border-b border-white/50 bg-white/70 backdrop-blur-xl px-4 pt-12 pb-3.5 safe-area-top">
        <div className="max-w-lg mx-auto flex items-center gap-3">
          <Link
            href="/dashboard/orders"
            className="clay-btn !h-10 !w-10 !rounded-full !p-0 inline-flex items-center justify-center flex-shrink-0"
            aria-label="Back to Orders"
          >
            <span className="relative z-[1]">
              <svg className="w-5 h-5 text-[var(--gray-700)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </span>
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="text-[20px] font-bold text-[var(--gray-900)]">Sales report</h1>
            <p className="text-[11px] text-[var(--gray-400)] mt-0.5 truncate">
              What customers paid · paid orders only
            </p>
          </div>
          <button
            type="button"
            onClick={exportToCSV}
            className="clay-btn !h-10 px-3.5 !rounded-full text-[13px] font-semibold inline-flex items-center justify-center flex-shrink-0 cursor-pointer"
            aria-label="Export CSV"
            title="Download CSV for this date range"
          >
            <span className="relative z-[1]">{exporting ? "Exporting…" : "Export"}</span>
          </button>
        </div>
      </div>

      <div className="px-4 pt-4 space-y-4 max-w-lg mx-auto">
        {/* Date filters */}
        <div className="clay-card !rounded-[28px] overflow-hidden">
          <div className="relative z-[1] px-4 pt-4 pb-3">
            <p className="text-[10px] font-bold text-[var(--gray-400)] uppercase tracking-widest mb-2.5">
              Date range
            </p>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setPreset(opt.value)}
                  className={`h-8 px-3 rounded-full text-[12px] font-semibold cursor-pointer transition-colors ${
                    preset === opt.value
                      ? "clay-btn clay-btn-active !h-8 !rounded-full text-[var(--gray-900)]"
                      : "clay-chip !rounded-full text-[var(--gray-500)]"
                  }`}
                >
                  <span className="relative z-[1]">{opt.label}</span>
                </button>
              ))}
            </div>
            {preset === "custom" && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-[var(--gray-500)] mb-1">From</label>
                  <input
                    type="date"
                    value={customStart}
                    onChange={(e) => setCustomStart(e.target.value)}
                    className="input !h-10 !text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[var(--gray-500)] mb-1">To</label>
                  <input
                    type="date"
                    value={customEnd}
                    onChange={(e) => setCustomEnd(e.target.value)}
                    className="input !h-10 !text-[13px]"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Summary */}
        <div className="clay-card !rounded-[28px] overflow-hidden">
          <div className="relative z-[1] px-5 pt-5 pb-5">
            <p className="text-[10px] font-bold text-[var(--gray-400)] uppercase tracking-widest">
              Gross sales
            </p>
            <p className="text-[34px] font-bold tabular-nums leading-none mt-2 text-[var(--gray-900)]">
              {moneyLabel(report.gross)}
            </p>
            <p className="text-[12px] text-[var(--gray-500)] mt-2">
              Total customers paid in this range
            </p>

            <div className="mt-4 grid grid-cols-3 gap-2">
              <div className="clay-chip !rounded-[14px] px-2.5 py-2.5 text-center">
                <p className="relative z-[1] text-[10px] text-[var(--gray-400)] font-medium">Sales</p>
                <p className="relative z-[1] text-[15px] font-bold text-[var(--gray-800)] tabular-nums mt-0.5">
                  {report.count}
                </p>
              </div>
              <div className="clay-chip !rounded-[14px] px-2.5 py-2.5 text-center">
                <p className="relative z-[1] text-[10px] text-[var(--gray-400)] font-medium">Avg sale</p>
                <p className="relative z-[1] text-[15px] font-bold text-[var(--gray-800)] tabular-nums mt-0.5">
                  ${Math.round(report.avg / 100)}
                </p>
              </div>
              <div className="clay-chip !rounded-[14px] px-2.5 py-2.5 text-center">
                <p className="relative z-[1] text-[10px] text-[var(--gray-400)] font-medium">Refunds</p>
                <p className="relative z-[1] text-[15px] font-bold text-[var(--gray-800)] tabular-nums mt-0.5">
                  −${Math.round(report.refunds / 100)}
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2 text-sm border-t border-white/60 pt-3">
              <div className="flex justify-between">
                <span className="text-[var(--gray-500)]">Goods</span>
                <span className="font-medium tabular-nums text-[var(--gray-800)]">{moneyLabel(report.goods)}</span>
              </div>
              {report.tax > 0 && (
                <div className="flex justify-between">
                  <span className="text-[var(--gray-500)]">Tax</span>
                  <span className="font-medium tabular-nums text-[var(--gray-800)]">{moneyLabel(report.tax)}</span>
                </div>
              )}
              {report.tip > 0 && (
                <div className="flex justify-between">
                  <span className="text-[var(--gray-500)]">Tips</span>
                  <span className="font-medium tabular-nums text-[var(--mint-700)]">+{moneyLabel(report.tip)}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-white/60">
                <span className="text-[var(--gray-500)]">Customers paid</span>
                <span className="font-semibold tabular-nums text-[var(--gray-900)]">{moneyLabel(report.gross)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--gray-500)]">Vehndr fees</span>
                <span className="font-medium tabular-nums text-red-500">−{moneyLabel(report.vehndrFees)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--gray-500)]">Est. Stripe fees</span>
                <span className="font-medium tabular-nums text-red-500">−{moneyLabel(report.stripeFees)}</span>
              </div>
              {report.refunds > 0 && (
                <div className="flex justify-between">
                  <span className="text-[var(--gray-500)]">Refunds</span>
                  <span className="font-medium tabular-nums text-red-500">−{moneyLabel(report.refunds)}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-white/60">
                <span className="font-semibold text-[var(--gray-800)]">You keep</span>
                <span className="font-bold tabular-nums" style={{ color: "var(--mint-700)" }}>
                  {moneyLabel(report.youKeep)}
                </span>
              </div>
              <p className="text-[10px] text-[var(--gray-400)] leading-relaxed pt-1">
                Stripe fees are estimated (2.9% + $0.30 per paid order). Breakdown updates with the date filter above.
              </p>
            </div>
          </div>
        </div>

        {/* Chart */}
        <div className="clay-card !rounded-[28px] overflow-hidden">
          <div className="relative z-[1] px-5 pt-5 pb-4">
            <p className="text-[10px] font-bold text-[var(--gray-400)] uppercase tracking-widest">
              Gross over time
            </p>
            <p className="text-[12px] text-[var(--gray-500)] mt-1 mb-3">
              Customers paid · by {report.mode}
            </p>
            {report.chart.every((p) => p.gross === 0) ? (
              <div className="h-48 flex items-center justify-center">
                <p className="text-sm text-[var(--gray-400)]">No paid sales in this range</p>
              </div>
            ) : (
              <div className="h-52 -mx-1">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={report.chart} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="salesGrossFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#5b8c7a" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#5b8c7a" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 10, fill: "#A8A29E" }}
                      axisLine={false}
                      tickLine={false}
                      interval="preserveStartEnd"
                      minTickGap={24}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: "#A8A29E" }}
                      axisLine={false}
                      tickLine={false}
                      width={40}
                      tickFormatter={(v) => `$${v}`}
                    />
                    <Tooltip
                      formatter={(value) => [`$${Number(value || 0).toFixed(2)}`, "Gross"]}
                      contentStyle={{
                        borderRadius: 12,
                        border: "none",
                        boxShadow: "0 8px 24px rgba(40,35,30,0.12)",
                        fontSize: 12,
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="gross"
                      stroke="#5b8c7a"
                      strokeWidth={2}
                      fill="url(#salesGrossFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        {/* Top items */}
        <div className="clay-card !rounded-[28px] overflow-hidden">
          <div className="relative z-[1] px-5 pt-5 pb-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <p className="text-[10px] font-bold text-[var(--gray-400)] uppercase tracking-widest">
                  Top items
                </p>
                <p className="text-[12px] text-[var(--gray-500)] mt-1">From paid orders in this range</p>
              </div>
              <div className="clay-chip !rounded-full p-0.5 flex gap-0.5 flex-shrink-0">
                {[
                  { value: "dollars", label: "$" },
                  { value: "count", label: "Count" },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setTopMode(opt.value)}
                    className={`relative z-[1] h-8 px-3 rounded-full text-[11px] font-semibold cursor-pointer ${
                      topMode === opt.value
                        ? "clay-btn clay-btn-active !h-8 !rounded-full text-[var(--gray-900)]"
                        : "text-[var(--gray-500)]"
                    }`}
                  >
                    <span className="relative z-[1]">{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {report.topItems.length === 0 ? (
              <p className="text-sm text-[var(--gray-400)] py-6 text-center">No items yet</p>
            ) : (
              <ul className="space-y-2">
                {report.topItems.slice(0, 10).map((item, index) => {
                  const max =
                    topMode === "count"
                      ? report.topItems[0]?.count || 1
                      : report.topItems[0]?.cents || 1;
                  const value = topMode === "count" ? item.count : item.cents;
                  const width = Math.max(6, Math.round((value / max) * 100));
                  return (
                    <li key={item.id} className="relative">
                      <div
                        className="absolute inset-y-0 left-0 rounded-[14px] bg-[var(--mint-50)]/80"
                        style={{ width: `${width}%` }}
                      />
                      <div className="relative z-[1] flex items-center justify-between gap-3 px-3 py-2.5">
                        <div className="min-w-0 flex items-center gap-2">
                          <span className="text-[11px] font-bold text-[var(--gray-400)] w-4 tabular-nums">
                            {index + 1}
                          </span>
                          <span className="text-[13px] font-semibold text-[var(--gray-800)] truncate">
                            {item.name}
                          </span>
                        </div>
                        <span className="text-[13px] font-bold tabular-nums text-[var(--gray-900)] flex-shrink-0">
                          {topMode === "count" ? item.count : moneyLabel(item.cents)}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
