"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useAuth } from "../../../contexts/AuthContext";
import AuthGate from "../../../components/AuthGate";
import { api } from "../../../services/api";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function toLocalDateKey(d) {
  const x = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(x.getTime())) return "";
  const y = x.getFullYear();
  const m = String(x.getMonth() + 1).padStart(2, "0");
  const day = String(x.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseBookingDate(raw) {
  if (!raw) return null;
  // Prefer YYYY-MM-DD as local calendar day (avoid UTC shift)
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const [y, m, d] = raw.split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

function dollarsFromCents(cents) {
  return `$${((cents || 0) / 100).toFixed(2)}`;
}

function statusChipClass(status) {
  switch (status) {
    case "confirmed":
      return "text-[var(--mint-700)]";
    case "pending":
      return "text-[var(--amber-600)]";
    case "completed":
      return "text-[var(--info)]";
    case "cancelled":
      return "text-[var(--gray-500)]";
    default:
      return "text-[var(--gray-600)]";
  }
}

export default function VendorBookingsPage() {
  return (
    <AuthGate allowedRoles={["vendor"]}>
      <VendorBookingsInner />
    </AuthGate>
  );
}

function VendorBookingsInner() {
  const { user } = useAuth();
  const [currentMonth, setCurrentMonth] = useState(() => {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState("calendar"); // calendar | list
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  useEffect(() => {
    const fetchBookings = async () => {
      if (!user?.vendorId) return;
      try {
        setLoading(true);
        const response = await api(`/api/vendors/${user.vendorId}/bookings`);
        const bookingsData = response.bookings || response || [];
        const list = Array.isArray(bookingsData) ? bookingsData : [];

        const transformed = list.map((booking) => {
          const dateObj = parseBookingDate(booking.bookingDate || booking.booking_date);
          return {
            id: booking.id,
            customerName: booking.customerName || booking.customer_name || "Guest",
            customerEmail: booking.customerEmail || booking.customer_email || "",
            customerPhone: booking.customerPhone || booking.customer_phone || "",
            serviceName: booking.product?.name || "Service",
            serviceDescription: booking.product?.description || "",
            date: dateObj ? toLocalDateKey(dateObj) : (booking.bookingDate || booking.booking_date || ""),
            timeSlot: booking.startTime || booking.start_time || "",
            endTime: booking.endTime || booking.end_time || "",
            duration: booking.product?.duration || 0,
            price: booking.product?.price || booking.price_cents || booking.priceCents || 0,
            status: booking.status || "pending",
            employeeName: booking.employee?.name,
            createdAt: booking.createdAt || booking.created_at,
          };
        });

        setBookings(transformed);
      } catch (error) {
        console.error("Error fetching bookings:", error);
        setBookings([]);
      } finally {
        setLoading(false);
      }
    };

    fetchBookings();
  }, [user]);

  const selectedKey = toLocalDateKey(selectedDate);
  const selectedDateBookings = useMemo(
    () =>
      bookings
        .filter((b) => b.date === selectedKey)
        .sort((a, b) => String(a.timeSlot).localeCompare(String(b.timeSlot))),
    [bookings, selectedKey]
  );

  const bookingDates = useMemo(() => new Set(bookings.map((b) => b.date)), [bookings]);

  const upcomingBookings = useMemo(() => {
    const todayKey = toLocalDateKey(new Date());
    return bookings
      .filter((b) => b.date >= todayKey && b.status !== "cancelled")
      .sort((a, b) => `${a.date}${a.timeSlot}`.localeCompare(`${b.date}${b.timeSlot}`));
  }, [bookings]);

  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const days = [];
    for (let i = 0; i < firstDay; i++) days.push(null);
    for (let day = 1; day <= daysInMonth; day++) days.push(new Date(year, month, day));
    return days;
  }, [currentMonth]);

  const todayBookings = bookings.filter((b) => b.date === toLocalDateKey(new Date())).length;
  const weekBookings = bookings.filter((b) => {
    const bookingDate = parseBookingDate(b.date);
    if (!bookingDate) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const weekFromNow = new Date(today);
    weekFromNow.setDate(weekFromNow.getDate() + 7);
    return bookingDate >= today && bookingDate <= weekFromNow && b.status !== "cancelled";
  }).length;

  const updateBookingStatus = async (bookingId, newStatus) => {
    try {
      setUpdatingStatus(true);
      await api(`/api/bookings/${bookingId}/status`, {
        method: "PATCH",
        body: { status: newStatus },
      });
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? { ...b, status: newStatus } : b)));
      if (selectedBooking?.id === bookingId) {
        setSelectedBooking((prev) => ({ ...prev, status: newStatus }));
      }
    } catch (error) {
      console.error("Error updating booking status:", error);
      alert("Failed to update booking status");
    } finally {
      setUpdatingStatus(false);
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
            href="/dashboard"
            className="clay-btn !h-10 !w-10 !rounded-full !p-0 inline-flex items-center justify-center flex-shrink-0"
            aria-label="Back to dashboard"
          >
            <span className="relative z-[1]">
              <svg className="w-5 h-5 text-[var(--gray-700)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </span>
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="text-[20px] font-bold text-[var(--gray-900)]">Bookings</h1>
            <p className="text-[11px] text-[var(--gray-400)] mt-0.5 truncate">
              {todayBookings} today · {weekBookings} this week
            </p>
          </div>
          <div className="clay-chip !rounded-full p-0.5 flex gap-0.5 flex-shrink-0">
            {[
              { value: "calendar", label: "Cal" },
              { value: "list", label: "List" },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setView(opt.value)}
                className={`relative z-[1] h-8 px-3 rounded-full text-[11px] font-semibold cursor-pointer ${
                  view === opt.value
                    ? "clay-btn clay-btn-active !h-8 !rounded-full text-[var(--gray-900)]"
                    : "text-[var(--gray-500)]"
                }`}
              >
                <span className="relative z-[1]">{opt.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="px-4 pt-4 space-y-4 max-w-lg mx-auto">
        {view === "calendar" ? (
          <>
            <div className="clay-card !rounded-[28px] overflow-hidden">
              <div className="relative z-[1] px-4 pt-4 pb-4">
                <div className="flex items-center justify-between mb-3">
                  <button
                    type="button"
                    onClick={() =>
                      setCurrentMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
                    }
                    className="clay-btn !h-9 !w-9 !rounded-full !p-0 inline-flex items-center justify-center cursor-pointer"
                    aria-label="Previous month"
                  >
                    <span className="relative z-[1]">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <polyline points="15 18 9 12 15 6" />
                      </svg>
                    </span>
                  </button>
                  <h2 className="text-[15px] font-bold text-[var(--gray-900)]">
                    {MONTH_NAMES[currentMonth.getMonth()]} {currentMonth.getFullYear()}
                  </h2>
                  <button
                    type="button"
                    onClick={() =>
                      setCurrentMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))
                    }
                    className="clay-btn !h-9 !w-9 !rounded-full !p-0 inline-flex items-center justify-center cursor-pointer"
                    aria-label="Next month"
                  >
                    <span className="relative z-[1]">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <polyline points="9 18 15 12 9 6" />
                      </svg>
                    </span>
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-1 mb-1">
                  {["S", "M", "T", "W", "T", "F", "S"].map((day, i) => (
                    <div key={`${day}-${i}`} className="text-center text-[10px] font-bold text-[var(--gray-400)] py-1">
                      {day}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1">
                  {calendarDays.map((day, index) => {
                    if (!day) return <div key={`empty-${index}`} className="aspect-square" />;
                    const dateStr = toLocalDateKey(day);
                    const hasBookings = bookingDates.has(dateStr);
                    const isToday = toLocalDateKey(day) === toLocalDateKey(new Date());
                    const isSelected = toLocalDateKey(day) === selectedKey;
                    const count = bookings.filter((b) => b.date === dateStr).length;

                    return (
                      <button
                        key={dateStr}
                        type="button"
                        onClick={() => setSelectedDate(day)}
                        className={`aspect-square rounded-[14px] flex flex-col items-center justify-center relative cursor-pointer transition-colors ${
                          isSelected
                            ? "clay-btn clay-btn-active !rounded-[14px] text-[var(--gray-900)]"
                            : isToday
                              ? "clay-chip !rounded-[14px] text-[var(--gray-800)]"
                              : "text-[var(--gray-700)] hover:bg-white/50"
                        }`}
                      >
                        <span className="relative z-[1] text-[13px] font-semibold">{day.getDate()}</span>
                        {hasBookings && (
                          <span
                            className={`relative z-[1] mt-0.5 w-1.5 h-1.5 rounded-full ${
                              isSelected ? "bg-[var(--mint-600)]" : "bg-[var(--coral-500)]"
                            }`}
                            title={`${count} booking${count === 1 ? "" : "s"}`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="clay-card !rounded-[28px] overflow-hidden">
              <div className="relative z-[1] px-5 pt-4 pb-2">
                <p className="text-[10px] font-bold text-[var(--gray-400)] uppercase tracking-widest">
                  {selectedDate.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
                </p>
                <p className="text-[12px] text-[var(--gray-500)] mt-1">
                  {selectedDateBookings.length} booking{selectedDateBookings.length === 1 ? "" : "s"}
                </p>
              </div>
              <div className="relative z-[1] px-4 pb-4 space-y-2">
                {selectedDateBookings.length > 0 ? (
                  selectedDateBookings.map((booking) => (
                    <BookingCard key={booking.id} booking={booking} onOpen={() => setSelectedBooking(booking)} />
                  ))
                ) : (
                  <div className="text-center py-8">
                    <p className="text-sm text-[var(--gray-400)]">No bookings this day</p>
                    <Link
                      href="/dashboard/availability"
                      className="inline-block mt-3 text-[13px] font-semibold text-[var(--gray-700)] underline underline-offset-2"
                    >
                      Manage schedule
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="clay-card !rounded-[28px] overflow-hidden">
            <div className="relative z-[1] px-5 pt-4 pb-2">
              <p className="text-[10px] font-bold text-[var(--gray-400)] uppercase tracking-widest">Upcoming</p>
              <p className="text-[12px] text-[var(--gray-500)] mt-1">
                {upcomingBookings.length} booking{upcomingBookings.length === 1 ? "" : "s"}
              </p>
            </div>
            <div className="relative z-[1] px-4 pb-4 space-y-2">
              {upcomingBookings.length > 0 ? (
                upcomingBookings.map((booking) => (
                  <BookingCard
                    key={booking.id}
                    booking={booking}
                    showDate
                    onOpen={() => setSelectedBooking(booking)}
                  />
                ))
              ) : (
                <div className="text-center py-10">
                  <p className="text-sm text-[var(--gray-400)]">No upcoming bookings</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {selectedBooking && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setSelectedBooking(null)} />
          <div className="relative clay-card !rounded-t-[28px] sm:!rounded-[28px] w-full sm:max-w-md max-h-[88vh] overflow-y-auto p-6 safe-area-bottom !shadow-[0_-8px_40px_rgba(40,35,30,0.18)]">
            <div className="relative z-[1]">
              <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-[var(--gray-200)] sm:hidden" />
              <div className="flex items-start justify-between gap-3 mb-4">
                <div className="min-w-0">
                  <h2 className="text-[18px] font-bold text-[var(--gray-900)] truncate">
                    {selectedBooking.serviceName}
                  </h2>
                  <p className="text-[12px] text-[var(--gray-400)] mt-0.5">
                    {selectedBooking.timeSlot}
                    {selectedBooking.endTime ? ` – ${selectedBooking.endTime}` : ""}
                    {selectedBooking.duration ? ` · ${selectedBooking.duration} min` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedBooking(null)}
                  className="clay-btn !h-9 !w-9 !rounded-full !p-0 inline-flex items-center justify-center flex-shrink-0 cursor-pointer"
                  aria-label="Close"
                >
                  <span className="relative z-[1] text-[var(--gray-600)] text-lg leading-none">×</span>
                </button>
              </div>

              <div className="flex items-center justify-between mb-4">
                <span className="text-sm text-[var(--gray-500)]">Status</span>
                <span className={`clay-chip text-[11px] font-bold px-2.5 py-0.5 !rounded-full capitalize ${statusChipClass(selectedBooking.status)}`}>
                  <span className="relative z-[1]">{selectedBooking.status}</span>
                </span>
              </div>

              <div className="clay-chip !rounded-[16px] p-4 mb-4">
                <div className="relative z-[1]">
                  <p className="text-[13px] font-semibold text-[var(--gray-900)]">
                    {parseBookingDate(selectedBooking.date)?.toLocaleDateString("en-US", {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                      year: "numeric",
                    }) || selectedBooking.date}
                  </p>
                  <p className="text-[12px] text-[var(--gray-500)] mt-1">
                    {selectedBooking.customerName}
                    {selectedBooking.employeeName ? ` · ${selectedBooking.employeeName}` : ""}
                  </p>
                </div>
              </div>

              <div className="space-y-2 text-sm mb-5">
                {selectedBooking.customerEmail && (
                  <a href={`mailto:${selectedBooking.customerEmail}`} className="block text-[var(--gray-700)] underline underline-offset-2">
                    {selectedBooking.customerEmail}
                  </a>
                )}
                {selectedBooking.customerPhone && (
                  <a href={`tel:${selectedBooking.customerPhone}`} className="block text-[var(--gray-700)] underline underline-offset-2">
                    {selectedBooking.customerPhone}
                  </a>
                )}
                <div className="flex justify-between pt-2 border-t border-white/60">
                  <span className="text-[var(--gray-500)]">Price</span>
                  <span className="font-bold tabular-nums text-[var(--gray-900)]">
                    {dollarsFromCents(selectedBooking.price)}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {selectedBooking.status === "pending" && (
                  <>
                    <button
                      type="button"
                      onClick={() => updateBookingStatus(selectedBooking.id, "confirmed")}
                      disabled={updatingStatus}
                      className="clay-login-submit flex-1 !h-11 !min-h-0 !rounded-[14px] text-[13px] font-bold cursor-pointer disabled:opacity-50"
                    >
                      <span className="relative z-[1]">{updatingStatus ? "Updating…" : "Confirm"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateBookingStatus(selectedBooking.id, "cancelled")}
                      disabled={updatingStatus}
                      className="clay-btn flex-1 !h-11 !rounded-[14px] text-[13px] font-semibold cursor-pointer disabled:opacity-50"
                    >
                      <span className="relative z-[1]">Cancel</span>
                    </button>
                  </>
                )}
                {selectedBooking.status === "confirmed" && (
                  <>
                    <button
                      type="button"
                      onClick={() => updateBookingStatus(selectedBooking.id, "completed")}
                      disabled={updatingStatus}
                      className="clay-login-submit flex-1 !h-11 !min-h-0 !rounded-[14px] text-[13px] font-bold cursor-pointer disabled:opacity-50"
                    >
                      <span className="relative z-[1]">{updatingStatus ? "Updating…" : "Mark completed"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateBookingStatus(selectedBooking.id, "cancelled")}
                      disabled={updatingStatus}
                      className="clay-btn flex-1 !h-11 !rounded-[14px] text-[13px] font-semibold cursor-pointer disabled:opacity-50"
                    >
                      <span className="relative z-[1]">Cancel</span>
                    </button>
                  </>
                )}
                {(selectedBooking.status === "completed" || selectedBooking.status === "cancelled") && (
                  <button
                    type="button"
                    onClick={() => setSelectedBooking(null)}
                    className="clay-btn flex-1 !h-11 !rounded-[14px] text-[13px] font-semibold cursor-pointer"
                  >
                    <span className="relative z-[1]">Close</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function BookingCard({ booking, onOpen, showDate = false }) {
  const dateLabel = showDate
    ? parseBookingDate(booking.date)?.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })
    : null;

  return (
    <button
      type="button"
      onClick={onOpen}
      className="w-full text-left clay-chip !rounded-[18px] p-3.5 cursor-pointer"
    >
      <div className="relative z-[1] flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[14px] font-semibold text-[var(--gray-900)] truncate">
            {booking.timeSlot || "—"}
            {dateLabel ? ` · ${dateLabel}` : ""}
          </p>
          <p className="text-[13px] text-[var(--gray-700)] mt-0.5 truncate">{booking.serviceName}</p>
          <p className="text-[12px] text-[var(--gray-500)] mt-0.5 truncate">{booking.customerName}</p>
        </div>
        <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
          <span className={`clay-chip text-[10px] font-bold px-2 py-0.5 !rounded-full capitalize ${statusChipClass(booking.status)}`}>
            <span className="relative z-[1]">{booking.status}</span>
          </span>
          <span className="text-[13px] font-bold tabular-nums text-[var(--gray-900)]">
            {dollarsFromCents(booking.price)}
          </span>
        </div>
      </div>
    </button>
  );
}
