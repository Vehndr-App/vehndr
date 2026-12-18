"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useAuth } from "../../../contexts/AuthContext";
import AuthGate from "../../../components/AuthGate";
import { api } from "../../../services/api";

const DAYS_OF_WEEK = [
  { value: 0, label: "Sunday", short: "Sun", letter: "S" },
  { value: 1, label: "Monday", short: "Mon", letter: "M" },
  { value: 2, label: "Tuesday", short: "Tue", letter: "T" },
  { value: 3, label: "Wednesday", short: "Wed", letter: "W" },
  { value: 4, label: "Thursday", short: "Thu", letter: "T" },
  { value: 5, label: "Friday", short: "Fri", letter: "F" },
  { value: 6, label: "Saturday", short: "Sat", letter: "S" },
];

const DAY_GROUPS = [
  { value: "weekdays", label: "Weekdays", days: [1, 2, 3, 4, 5] },
  { value: "weekends", label: "Weekends", days: [6, 0] },
  { value: "all", label: "Every Day", days: [0, 1, 2, 3, 4, 5, 6] },
];

const monthNames = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function generateCalendarDays(currentMonth) {
  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const days = [];
  for (let i = 0; i < firstDay; i++) {
    days.push(null);
  }
  for (let day = 1; day <= daysInMonth; day++) {
    days.push(new Date(year, month, day));
  }
  return days;
}

function formatClock(time) {
  if (!time) return "";
  return String(time).substring(0, 5);
}

export default function AvailabilityPage() {
  return (
    <AuthGate allowedRoles={["vendor"]}>
      <AvailabilityInner />
    </AuthGate>
  );
}

function AvailabilityInner() {
  const { user } = useAuth();
  const [availabilities, setAvailabilities] = useState([]);
  const [dateAvailabilities, setDateAvailabilities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const [vendorSettings, setVendorSettings] = useState({
    bookingAdvanceMinutes: 60,
  });
  const [calendarMonth, setCalendarMonth] = useState(new Date());
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(null);
  const [fromOnboarding, setFromOnboarding] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      setFromOnboarding(params.get("from") === "onboarding");
    }
  }, []);

  const [modalForm, setModalForm] = useState({
    mode: "recurring",
    selectedDays: [1],
    dayGroup: "",
    selectedDates: [],
    isBlocked: false,
    startTime: "09:00",
    endTime: "17:00",
    slotDuration: 30,
    employeeCount: 1,
    breakDuration: 0,
  });

  useEffect(() => {
    fetchAvailabilities();
    fetchDateAvailabilities();
    fetchVendorSettings();
  }, [user]);

  const fetchAvailabilities = async () => {
    if (!user?.vendorId) return;

    try {
      setLoading(true);
      const response = await api(`/api/vendors/${user.vendorId}/availabilities`);
      setAvailabilities(response.vendorAvailabilities || response);
    } catch (error) {
      console.error("Error fetching availabilities:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchDateAvailabilities = async () => {
    if (!user?.vendorId) return;

    try {
      const startDate = new Date();
      const endDate = new Date();
      endDate.setMonth(endDate.getMonth() + 6);

      const response = await api(
        `/api/vendors/${user.vendorId}/date_availabilities?start_date=${startDate.toISOString().split("T")[0]}&end_date=${endDate.toISOString().split("T")[0]}`
      );
      setDateAvailabilities(response.vendorDateAvailabilities || response);
    } catch (error) {
      console.error("Error fetching date availabilities:", error);
    }
  };

  const fetchVendorSettings = async () => {
    if (!user?.vendorId) return;

    try {
      const response = await api(`/api/vendors/${user.vendorId}`);
      setVendorSettings({
        bookingAdvanceMinutes: response.bookingAdvanceMinutes || 60,
      });
    } catch (error) {
      console.error("Error fetching vendor settings:", error);
    }
  };

  const getDateInfo = (date) => {
    if (!date) return null;

    const dateStr = date.toISOString().split("T")[0];
    const dayOfWeek = date.getDay();

    const specificDate = dateAvailabilities.find((da) => da.date === dateStr);
    if (specificDate) {
      return {
        type: "specific",
        isBlocked: specificDate.isBlocked,
        data: specificDate,
      };
    }

    const recurring = availabilities.find((a) => a.dayOfWeek === dayOfWeek);
    if (recurring) {
      return {
        type: "recurring",
        isBlocked: false,
        data: recurring,
      };
    }

    return null;
  };

  const calendarDays = useMemo(() => {
    return generateCalendarDays(calendarMonth);
  }, [calendarMonth]);

  const openDaysCount = availabilities.length;
  const specialDatesCount = dateAvailabilities.length;

  const resetModalForm = () => {
    setModalForm({
      mode: "recurring",
      selectedDays: [1],
      dayGroup: "",
      selectedDates: [],
      isBlocked: false,
      startTime: "09:00",
      endTime: "17:00",
      slotDuration: 30,
      employeeCount: 1,
      breakDuration: 0,
    });
  };

  const openAddModal = (preselectedDate = null) => {
    resetModalForm();
    if (preselectedDate) {
      setModalForm((prev) => ({
        ...prev,
        mode: "specific",
        selectedDates: [preselectedDate.toISOString()],
      }));
    }
    setEditingItem(null);
    setShowAddModal(true);
  };

  const openEditModal = (type, data) => {
    setEditingItem({ type, data });
    if (type === "recurring") {
      setModalForm({
        mode: "recurring",
        selectedDays: [data.dayOfWeek],
        dayGroup: "",
        selectedDates: [],
        isBlocked: false,
        startTime: data.startTime.substring(0, 5),
        endTime: data.endTime.substring(0, 5),
        slotDuration: data.slotDuration,
        employeeCount: data.employeeCount,
        breakDuration: data.breakDuration || 0,
      });
    } else {
      setModalForm({
        mode: "specific",
        selectedDays: [],
        dayGroup: "",
        selectedDates: [data.date],
        isBlocked: data.isBlocked,
        startTime: data.startTime?.substring(0, 5) || "09:00",
        endTime: data.endTime?.substring(0, 5) || "17:00",
        slotDuration: data.slotDuration || 30,
        employeeCount: data.employeeCount || 1,
        breakDuration: data.breakDuration || 0,
      });
    }
    setShowAddModal(true);
  };

  const handleModalSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);

    try {
      if (modalForm.mode === "recurring") {
        if (editingItem?.type === "recurring") {
          await api(`/api/vendors/${user.vendorId}/availabilities/${editingItem.data.id}`, {
            method: "PATCH",
            body: JSON.stringify({
              vendor_availability: {
                day_of_week: modalForm.selectedDays[0],
                start_time: modalForm.startTime,
                end_time: modalForm.endTime,
                slot_duration: parseInt(modalForm.slotDuration),
                employee_count: parseInt(modalForm.employeeCount),
                break_duration: parseInt(modalForm.breakDuration),
              },
            }),
          });
          setSuccessMessage("Schedule updated!");
        } else {
          await Promise.all(
            modalForm.selectedDays.map((dayOfWeek) =>
              api(`/api/vendors/${user.vendorId}/availabilities`, {
                method: "POST",
                body: JSON.stringify({
                  vendor_availability: {
                    day_of_week: dayOfWeek,
                    start_time: modalForm.startTime,
                    end_time: modalForm.endTime,
                    slot_duration: parseInt(modalForm.slotDuration),
                    employee_count: parseInt(modalForm.employeeCount),
                    break_duration: parseInt(modalForm.breakDuration),
                  },
                }),
              })
            )
          );
          setSuccessMessage(
            `Added ${modalForm.selectedDays.length} recurring ${
              modalForm.selectedDays.length === 1 ? "day" : "days"
            }!`
          );
        }
        fetchAvailabilities();
      } else {
        if (editingItem?.type === "specific") {
          await api(
            `/api/vendors/${user.vendorId}/date_availabilities/${editingItem.data.id}`,
            {
              method: "PATCH",
              body: JSON.stringify({
                vendor_date_availability: {
                  date: modalForm.selectedDates[0],
                  is_blocked: modalForm.isBlocked,
                  ...(!modalForm.isBlocked && {
                    start_time: modalForm.startTime,
                    end_time: modalForm.endTime,
                    slot_duration: parseInt(modalForm.slotDuration),
                    employee_count: parseInt(modalForm.employeeCount),
                    break_duration: parseInt(modalForm.breakDuration),
                  }),
                },
              }),
            }
          );
          setSuccessMessage("Date updated!");
        } else {
          await api(`/api/vendors/${user.vendorId}/date_availabilities`, {
            method: "POST",
            body: JSON.stringify({
              dates: modalForm.selectedDates.map(
                (d) => new Date(d).toISOString().split("T")[0]
              ),
              vendor_date_availability: {
                is_blocked: modalForm.isBlocked,
                ...(!modalForm.isBlocked && {
                  start_time: modalForm.startTime,
                  end_time: modalForm.endTime,
                  slot_duration: parseInt(modalForm.slotDuration),
                  employee_count: parseInt(modalForm.employeeCount),
                  break_duration: parseInt(modalForm.breakDuration),
                }),
              },
            }),
          });
          setSuccessMessage(
            `Added ${modalForm.selectedDates.length} ${
              modalForm.selectedDates.length === 1 ? "date" : "dates"
            }!`
          );
        }
        fetchDateAvailabilities();
      }

      setShowAddModal(false);
      setEditingItem(null);
      resetModalForm();
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (error) {
      console.error("Error saving:", error);
      alert("Failed to save. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (type, id) => {
    if (!confirm("Delete this availability?")) return;

    try {
      if (type === "recurring") {
        await api(`/api/vendors/${user.vendorId}/availabilities/${id}`, {
          method: "DELETE",
        });
        fetchAvailabilities();
      } else {
        await api(`/api/vendors/${user.vendorId}/date_availabilities/${id}`, {
          method: "DELETE",
        });
        fetchDateAvailabilities();
      }
      setSuccessMessage("Deleted!");
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (error) {
      console.error("Error deleting:", error);
      alert("Failed to delete.");
    }
  };

  const handleCalendarDateClick = (date) => {
    const dateInfo = getDateInfo(date);
    if (dateInfo) {
      setSelectedCalendarDate({ date, info: dateInfo });
    } else {
      openAddModal(date);
    }
  };

  const closeAddModal = () => {
    setShowAddModal(false);
    setEditingItem(null);
    resetModalForm();
  };

  if (loading) {
    return (
      <div className="clay-home-experiment min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)] flex items-center justify-center">
        <div className="animate-pulse-soft">
          <div className="clay-card !w-16 !h-16 !rounded-[22px] bg-[var(--violet-200)]" />
        </div>
      </div>
    );
  }

  return (
    <div className="clay-home-experiment min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)] pb-28">
      {successMessage && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 animate-slide-up">
          <div className="clay-card !rounded-[18px] bg-[var(--violet-600)] text-white px-5 py-3 flex items-center gap-3">
            <svg
              className="w-5 h-5 relative z-[1]"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
            <span className="relative z-[1] font-medium">{successMessage}</span>
          </div>
        </div>
      )}

      <header className="sticky top-0 z-30 border-b border-white/50 bg-white/75 backdrop-blur-xl px-4 pt-12 pb-4 safe-area-top">
        <div className="max-w-lg mx-auto lg:max-w-5xl">
          <div className="flex items-center gap-3">
            <Link
              href={fromOnboarding ? "/dashboard/setup" : "/dashboard"}
              className="clay-btn clay-icon-btn !w-10 !h-10 !rounded-full flex items-center justify-center"
              aria-label={fromOnboarding ? "Back to setup" : "Back"}
            >
              <svg
                className="w-5 h-5 text-[var(--gray-600)] relative z-[1]"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 19l-7-7 7-7"
                />
              </svg>
            </Link>
            <div className="relative z-[1] min-w-0 flex-1">
              <h1 className="text-h2">Calendar</h1>
              <p className="text-xs text-[var(--gray-500)] mt-0.5">
                Set your weekly hours and special dates
              </p>
            </div>
            <button
              type="button"
              onClick={() => openAddModal()}
              className="clay-login-submit !h-10 !px-4 !rounded-full text-sm font-semibold flex-shrink-0"
            >
              <span className="relative z-[1] flex items-center gap-1.5">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                >
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                Add
              </span>
            </button>
          </div>
          {fromOnboarding && (
            <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-[var(--gray-900)] px-3.5 py-2 text-xs text-white">
              <span>You&apos;re in profile setup</span>
              <Link
                href="/dashboard/setup"
                className="font-semibold underline underline-offset-2 shrink-0"
              >
                ← Return to setup
              </Link>
            </div>
          )}
        </div>
      </header>

      <div className="px-4 py-5">
        <div className="max-w-lg mx-auto lg:max-w-5xl space-y-5">
          {/* Quick stats */}
          <div className="grid grid-cols-2 gap-3">
            <div className="clay-card !rounded-[24px] p-4 bg-white/90">
              <p className="relative z-[1] text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--gray-400)]">
                Weekly days
              </p>
              <p className="relative z-[1] mt-1 text-2xl font-bold text-[var(--gray-900)]">
                {openDaysCount}
                <span className="text-sm font-medium text-[var(--gray-400)]"> / 7</span>
              </p>
            </div>
            <div className="clay-card !rounded-[24px] p-4 bg-white/90">
              <p className="relative z-[1] text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--gray-400)]">
                Special dates
              </p>
              <p className="relative z-[1] mt-1 text-2xl font-bold text-[var(--gray-900)]">
                {specialDatesCount}
              </p>
            </div>
          </div>

          {/* Legend */}
          <div className="clay-card !rounded-[22px] px-4 py-3 bg-white/85">
            <div className="relative z-[1] flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[var(--gray-600)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[var(--violet-500)]" />
                Weekly
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[var(--magenta-500)]" />
                Special
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[var(--brand-pink-500)]" />
                Blocked
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full border-2 border-[var(--gray-300)] bg-white" />
                Open to set
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Calendar */}
            <div className="lg:col-span-2 clay-card !rounded-[28px] p-5 bg-white/90">
              <div className="relative z-[1]">
                <div className="flex items-center justify-between mb-5">
                  <button
                    type="button"
                    onClick={() =>
                      setCalendarMonth(
                        (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1)
                      )
                    }
                    className="clay-btn clay-icon-btn !w-10 !h-10 !rounded-full flex items-center justify-center"
                    aria-label="Previous month"
                  >
                    <svg
                      className="relative z-[1] w-5 h-5 text-[var(--gray-600)]"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M15 19l-7-7 7-7"
                      />
                    </svg>
                  </button>
                  <h2 className="font-display text-xl text-[var(--gray-900)] tracking-tight">
                    {monthNames[calendarMonth.getMonth()]} {calendarMonth.getFullYear()}
                  </h2>
                  <button
                    type="button"
                    onClick={() =>
                      setCalendarMonth(
                        (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1)
                      )
                    }
                    className="clay-btn clay-icon-btn !w-10 !h-10 !rounded-full flex items-center justify-center"
                    aria-label="Next month"
                  >
                    <svg
                      className="relative z-[1] w-5 h-5 text-[var(--gray-600)]"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 5l7 7-7 7"
                      />
                    </svg>
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-1.5 mb-2">
                  {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                    <div
                      key={day}
                      className="text-center text-[11px] font-semibold uppercase tracking-wide text-[var(--gray-400)] py-1"
                    >
                      {day}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1.5">
                  {calendarDays.map((day, index) => {
                    if (!day) return <div key={`empty-${index}`} className="aspect-square" />;

                    const isToday = day.toDateString() === new Date().toDateString();
                    const isPast = day < new Date().setHours(0, 0, 0, 0);
                    const dateInfo = getDateInfo(day);

                    let tone = "bg-white/70 text-[var(--gray-700)] hover:bg-white";
                    let dot = "";
                    if (dateInfo?.isBlocked) {
                      tone = "bg-[var(--brand-pink-100)] text-[var(--brand-pink-600)]";
                      dot = "bg-[var(--brand-pink-500)]";
                    } else if (dateInfo?.type === "specific") {
                      tone = "bg-[var(--magenta-100)] text-[var(--magenta-700)]";
                      dot = "bg-[var(--magenta-500)]";
                    } else if (dateInfo?.type === "recurring") {
                      tone = "bg-[var(--violet-100)] text-[var(--violet-700)]";
                      dot = "bg-[var(--violet-500)]";
                    }

                    return (
                      <button
                        key={day.toISOString()}
                        type="button"
                        onClick={() => !isPast && handleCalendarDateClick(day)}
                        disabled={isPast}
                        className={`aspect-square rounded-2xl text-sm font-semibold transition-all relative flex flex-col items-center justify-center gap-1 ${
                          isPast
                            ? "text-[var(--gray-300)] cursor-not-allowed bg-transparent"
                            : `${tone} cursor-pointer`
                        } ${isToday ? "ring-2 ring-[var(--violet-400)] ring-offset-1 ring-offset-transparent" : ""}`}
                      >
                        <span>{day.getDate()}</span>
                        {dateInfo && !isPast && (
                          <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
                        )}
                      </button>
                    );
                  })}
                </div>

                <p className="text-xs text-[var(--gray-500)] text-center mt-4">
                  Tap a day to view or set hours
                </p>
              </div>
            </div>

            {/* Sidebar */}
            <div className="space-y-5">
              <div className="clay-card !rounded-[28px] p-5 bg-white/90">
                <div className="relative z-[1] flex items-center justify-between mb-4">
                  <div>
                    <h3 className="font-semibold text-[var(--gray-900)]">Weekly hours</h3>
                    <p className="text-xs text-[var(--gray-500)] mt-0.5">
                      Your normal schedule
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      resetModalForm();
                      setModalForm((prev) => ({ ...prev, mode: "recurring" }));
                      setShowAddModal(true);
                    }}
                    className="clay-btn !h-9 !px-3 !rounded-full text-xs font-semibold text-[var(--violet-700)]"
                  >
                    <span className="relative z-[1]">+ Add</span>
                  </button>
                </div>
                <div className="relative z-[1] space-y-2">
                  {DAYS_OF_WEEK.map((day) => {
                    const avail = availabilities.find((a) => a.dayOfWeek === day.value);
                    return (
                      <button
                        key={day.value}
                        type="button"
                        onClick={() => avail && openEditModal("recurring", avail)}
                        disabled={!avail}
                        className={`w-full flex items-center justify-between py-2.5 px-3 rounded-2xl text-left transition-colors ${
                          avail
                            ? "bg-[var(--violet-50)] hover:bg-[var(--violet-100)] cursor-pointer"
                            : "bg-[var(--gray-50)] cursor-default"
                        }`}
                      >
                        <span
                          className={`text-sm font-semibold ${
                            avail ? "text-[var(--violet-700)]" : "text-[var(--gray-400)]"
                          }`}
                        >
                          {day.short}
                        </span>
                        <span
                          className={`text-sm ${
                            avail ? "text-[var(--violet-600)]" : "text-[var(--gray-400)]"
                          }`}
                        >
                          {avail
                            ? `${formatClock(avail.startTime)} – ${formatClock(avail.endTime)}`
                            : "Closed"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="clay-card !rounded-[28px] p-5 bg-white/90">
                <div className="relative z-[1]">
                  <h3 className="font-semibold text-[var(--gray-900)] mb-1">Advance notice</h3>
                  <p className="text-xs text-[var(--gray-500)] mb-3">
                    How far ahead customers must book
                  </p>
                  <select
                    value={vendorSettings.bookingAdvanceMinutes}
                    onChange={async (e) => {
                      const newValue = parseInt(e.target.value);
                      setVendorSettings({
                        ...vendorSettings,
                        bookingAdvanceMinutes: newValue,
                      });
                      try {
                        await api(`/api/vendors/${user.vendorId}`, {
                          method: "PATCH",
                          body: JSON.stringify({
                            vendor: { booking_advance_minutes: newValue },
                          }),
                        });
                        setSuccessMessage("Updated!");
                        setTimeout(() => setSuccessMessage(null), 3000);
                      } catch (error) {
                        console.error("Error:", error);
                      }
                    }}
                    className="input text-sm !rounded-2xl"
                  >
                    <option value="0">No advance notice</option>
                    <option value="15">15 minutes</option>
                    <option value="30">30 minutes</option>
                    <option value="60">1 hour</option>
                    <option value="120">2 hours</option>
                    <option value="1440">24 hours</option>
                    <option value="2880">48 hours</option>
                  </select>
                </div>
              </div>

              {dateAvailabilities.length > 0 && (
                <div className="clay-card !rounded-[28px] p-5 bg-white/90">
                  <div className="relative z-[1] flex items-center justify-between mb-4">
                    <div>
                      <h3 className="font-semibold text-[var(--gray-900)]">Special dates</h3>
                      <p className="text-xs text-[var(--gray-500)] mt-0.5">
                        Overrides for one day
                      </p>
                    </div>
                    <span className="clay-chip !px-2.5 !py-1 text-[11px] font-semibold text-[var(--gray-600)]">
                      {dateAvailabilities.length}
                    </span>
                  </div>
                  <div className="relative z-[1] space-y-2 max-h-64 overflow-y-auto">
                    {dateAvailabilities.slice(0, 10).map((da) => {
                      const date = new Date(da.date);
                      return (
                        <button
                          key={da.id}
                          type="button"
                          onClick={() => openEditModal("specific", da)}
                          className={`w-full flex items-center justify-between py-2.5 px-3 rounded-2xl text-left transition-colors ${
                            da.isBlocked
                              ? "bg-[var(--brand-pink-100)] hover:bg-[var(--brand-pink-100)]"
                              : "bg-[var(--magenta-50)] hover:bg-[var(--magenta-100)]"
                          }`}
                        >
                          <span
                            className={`text-sm font-semibold ${
                              da.isBlocked
                                ? "text-[var(--brand-pink-600)]"
                                : "text-[var(--magenta-700)]"
                            }`}
                          >
                            {date.toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                            })}
                          </span>
                          <span
                            className={`text-sm ${
                              da.isBlocked
                                ? "text-[var(--brand-pink-600)]"
                                : "text-[var(--magenta-600)]"
                            }`}
                          >
                            {da.isBlocked
                              ? "Blocked"
                              : `${formatClock(da.startTime)} – ${formatClock(da.endTime)}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Date detail sheet */}
      {selectedCalendarDate && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/35 backdrop-blur-sm"
          onClick={() => setSelectedCalendarDate(null)}
        >
          <div
            className="relative clay-card !rounded-t-[28px] sm:!rounded-[28px] bg-white/95 w-full sm:max-w-sm max-h-[90vh] overflow-y-auto safe-area-bottom"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative z-[1] p-5">
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--gray-400)]">
                    {selectedCalendarDate.info.isBlocked
                      ? "Blocked"
                      : selectedCalendarDate.info.type === "specific"
                        ? "Special date"
                        : "Weekly hours"}
                  </p>
                  <h3 className="text-lg font-semibold text-[var(--gray-900)] mt-1">
                    {selectedCalendarDate.date.toLocaleDateString("en-US", {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                    })}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCalendarDate(null)}
                  className="clay-btn clay-icon-btn !w-9 !h-9 !rounded-full flex items-center justify-center"
                  aria-label="Close"
                >
                  <svg
                    className="relative z-[1] w-4 h-4 text-[var(--gray-600)]"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              </div>

              {selectedCalendarDate.info.isBlocked ? (
                <p className="text-sm text-[var(--gray-600)] mb-5">
                  This date is blocked. Customers can’t book it.
                </p>
              ) : (
                <div className="clay-card !rounded-[22px] p-4 mb-5 bg-[linear-gradient(165deg,#ffffff_0%,#f7f6f4_100%)] space-y-2.5">
                  <div className="relative z-[1] flex justify-between text-sm">
                    <span className="text-[var(--gray-500)]">Hours</span>
                    <span className="font-semibold text-[var(--gray-900)]">
                      {formatClock(selectedCalendarDate.info.data.startTime)} –{" "}
                      {formatClock(selectedCalendarDate.info.data.endTime)}
                    </span>
                  </div>
                  <div className="relative z-[1] flex justify-between text-sm">
                    <span className="text-[var(--gray-500)]">Slot</span>
                    <span className="font-semibold text-[var(--gray-900)]">
                      {selectedCalendarDate.info.data.slotDuration} min
                    </span>
                  </div>
                  <div className="relative z-[1] flex justify-between text-sm">
                    <span className="text-[var(--gray-500)]">Capacity</span>
                    <span className="font-semibold text-[var(--gray-900)]">
                      {selectedCalendarDate.info.data.employeeCount} at once
                    </span>
                  </div>
                </div>
              )}

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    openEditModal(
                      selectedCalendarDate.info.type,
                      selectedCalendarDate.info.data
                    );
                    setSelectedCalendarDate(null);
                  }}
                  className="clay-login-submit flex-1 !h-11 !rounded-full text-sm font-semibold"
                >
                  <span className="relative z-[1]">Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleDelete(
                      selectedCalendarDate.info.type,
                      selectedCalendarDate.info.data.id
                    );
                    setSelectedCalendarDate(null);
                  }}
                  className="clay-btn flex-1 !h-11 !rounded-full text-sm font-semibold text-[var(--brand-pink-600)]"
                >
                  <span className="relative z-[1]">Delete</span>
                </button>
              </div>

              {selectedCalendarDate.info.type === "recurring" && (
                <button
                  type="button"
                  onClick={() => {
                    resetModalForm();
                    setModalForm((prev) => ({
                      ...prev,
                      mode: "specific",
                      selectedDates: [selectedCalendarDate.date.toISOString()],
                      startTime: selectedCalendarDate.info.data.startTime.substring(0, 5),
                      endTime: selectedCalendarDate.info.data.endTime.substring(0, 5),
                      slotDuration: selectedCalendarDate.info.data.slotDuration,
                      employeeCount: selectedCalendarDate.info.data.employeeCount,
                    }));
                    setShowAddModal(true);
                    setSelectedCalendarDate(null);
                  }}
                  className="w-full mt-3 clay-btn !h-11 !rounded-full text-sm font-medium text-[var(--gray-600)]"
                >
                  <span className="relative z-[1]">Override this date only</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="relative clay-card !rounded-t-[28px] sm:!rounded-[28px] bg-white/95 w-full sm:max-w-lg max-h-[92vh] overflow-y-auto safe-area-bottom">
            <div className="relative z-[1] sticky top-0 bg-white/90 backdrop-blur-xl border-b border-white/60 px-5 py-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-[var(--gray-900)]">
                    {editingItem ? "Edit availability" : "Add availability"}
                  </h2>
                  <p className="text-xs text-[var(--gray-500)] mt-0.5">
                    Weekly hours or one-off dates
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeAddModal}
                  className="clay-btn clay-icon-btn !w-9 !h-9 !rounded-full flex items-center justify-center"
                  aria-label="Close"
                >
                  <svg
                    className="relative z-[1] w-4 h-4 text-[var(--gray-600)]"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              </div>
            </div>

            <form onSubmit={handleModalSubmit} className="relative z-[1] p-5 space-y-5">
              {!editingItem && (
                <div className="flex gap-1 clay-card !rounded-full p-1.5 bg-white/80">
                  <button
                    type="button"
                    onClick={() =>
                      setModalForm((prev) => ({
                        ...prev,
                        mode: "recurring",
                        selectedDates: [],
                      }))
                    }
                    className={`relative z-[1] flex-1 rounded-full py-2.5 text-sm font-semibold transition-colors ${
                      modalForm.mode === "recurring"
                        ? "clay-btn clay-btn-active text-[var(--violet-700)]"
                        : "text-[var(--gray-600)]"
                    }`}
                  >
                    <span className="relative z-[1]">Weekly days</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setModalForm((prev) => ({
                        ...prev,
                        mode: "specific",
                        selectedDays: [],
                      }))
                    }
                    className={`relative z-[1] flex-1 rounded-full py-2.5 text-sm font-semibold transition-colors ${
                      modalForm.mode === "specific"
                        ? "clay-btn clay-btn-active text-[var(--violet-700)]"
                        : "text-[var(--gray-600)]"
                    }`}
                  >
                    <span className="relative z-[1]">Specific dates</span>
                  </button>
                </div>
              )}

              {modalForm.mode === "recurring" && (
                <div>
                  <label className="block text-sm font-medium text-[var(--gray-700)] mb-3">
                    {editingItem ? "Day" : "Select days"}
                  </label>
                  {editingItem ? (
                    <div className="clay-card !rounded-[18px] p-3 bg-white/80 text-sm text-[var(--gray-700)]">
                      <span className="relative z-[1]">
                        {DAYS_OF_WEEK.find((d) => d.value === modalForm.selectedDays[0])
                          ?.label}
                      </span>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap gap-2 mb-3">
                        {DAY_GROUPS.map((group) => (
                          <button
                            key={group.value}
                            type="button"
                            onClick={() =>
                              setModalForm((prev) => ({
                                ...prev,
                                selectedDays: group.days,
                                dayGroup: group.value,
                              }))
                            }
                            className={`px-3 py-1.5 rounded-full text-sm font-semibold transition-colors ${
                              modalForm.dayGroup === group.value
                                ? "clay-btn clay-btn-active text-[var(--violet-700)]"
                                : "clay-btn text-[var(--gray-600)]"
                            }`}
                          >
                            <span className="relative z-[1]">{group.label}</span>
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-7 gap-2">
                        {DAYS_OF_WEEK.map((day) => {
                          const isSelected = modalForm.selectedDays.includes(day.value);
                          return (
                            <button
                              key={day.value}
                              type="button"
                              onClick={() => {
                                const newDays = isSelected
                                  ? modalForm.selectedDays.filter((d) => d !== day.value)
                                  : [...modalForm.selectedDays, day.value];
                                setModalForm((prev) => ({
                                  ...prev,
                                  selectedDays: newDays,
                                  dayGroup: "",
                                }));
                              }}
                              className={`aspect-square rounded-2xl text-xs font-semibold transition-all ${
                                isSelected
                                  ? "bg-[var(--violet-600)] text-white shadow-[0_6px_16px_rgba(124,58,237,0.25)]"
                                  : "bg-white/80 border border-white text-[var(--gray-600)] hover:bg-white"
                              }`}
                            >
                              {day.letter}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              )}

              {modalForm.mode === "specific" && (
                <div>
                  <label className="block text-sm font-medium text-[var(--gray-700)] mb-3">
                    {editingItem ? "Date" : "Select dates"}
                  </label>
                  {editingItem ? (
                    <div className="clay-card !rounded-[18px] p-3 bg-white/80 text-sm text-[var(--gray-700)]">
                      <span className="relative z-[1]">
                        {new Date(modalForm.selectedDates[0]).toLocaleDateString("en-US", {
                          weekday: "long",
                          month: "long",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </span>
                    </div>
                  ) : (
                    <div className="clay-card !rounded-[22px] p-4 bg-white/80">
                      <div className="relative z-[1]">
                        <div className="flex items-center justify-between mb-3">
                          <button
                            type="button"
                            onClick={() =>
                              setCalendarMonth(
                                (prev) =>
                                  new Date(prev.getFullYear(), prev.getMonth() - 1)
                              )
                            }
                            className="clay-btn clay-icon-btn !w-8 !h-8 !rounded-full flex items-center justify-center"
                          >
                            <svg
                              className="relative z-[1] w-4 h-4"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M15 19l-7-7 7-7"
                              />
                            </svg>
                          </button>
                          <span className="text-sm font-semibold">
                            {monthNames[calendarMonth.getMonth()]}{" "}
                            {calendarMonth.getFullYear()}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setCalendarMonth(
                                (prev) =>
                                  new Date(prev.getFullYear(), prev.getMonth() + 1)
                              )
                            }
                            className="clay-btn clay-icon-btn !w-8 !h-8 !rounded-full flex items-center justify-center"
                          >
                            <svg
                              className="relative z-[1] w-4 h-4"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M9 5l7 7-7 7"
                              />
                            </svg>
                          </button>
                        </div>
                        <div className="grid grid-cols-7 gap-1 mb-1">
                          {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
                            <div
                              key={i}
                              className="text-center text-xs text-[var(--gray-400)] py-1"
                            >
                              {d}
                            </div>
                          ))}
                        </div>
                        <div className="grid grid-cols-7 gap-1">
                          {calendarDays.map((day, index) => {
                            if (!day) return <div key={`e-${index}`} className="w-8 h-8" />;
                            const isPast = day < new Date().setHours(0, 0, 0, 0);
                            const isSelected = modalForm.selectedDates.some(
                              (d) => new Date(d).toDateString() === day.toDateString()
                            );
                            return (
                              <button
                                key={day.toISOString()}
                                type="button"
                                disabled={isPast}
                                onClick={() => {
                                  const dateStr = day.toISOString();
                                  const newDates = isSelected
                                    ? modalForm.selectedDates.filter(
                                        (d) =>
                                          new Date(d).toDateString() !== day.toDateString()
                                      )
                                    : [...modalForm.selectedDates, dateStr];
                                  setModalForm((prev) => ({
                                    ...prev,
                                    selectedDates: newDates,
                                  }));
                                }}
                                className={`w-8 h-8 rounded-full text-xs font-semibold transition-all ${
                                  isPast
                                    ? "text-[var(--gray-300)] cursor-not-allowed"
                                    : isSelected
                                      ? "bg-[var(--violet-600)] text-white"
                                      : "hover:bg-white text-[var(--gray-700)]"
                                }`}
                              >
                                {day.getDate()}
                              </button>
                            );
                          })}
                        </div>
                        {modalForm.selectedDates.length > 0 && (
                          <div className="mt-3 px-3 py-2 rounded-2xl bg-[var(--violet-50)] text-sm font-medium text-[var(--violet-700)]">
                            {modalForm.selectedDates.length} date
                            {modalForm.selectedDates.length !== 1 && "s"} selected
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <label className="mt-4 flex items-center gap-3 clay-card !rounded-[20px] p-3.5 bg-white/80 cursor-pointer">
                    <input
                      type="checkbox"
                      id="isBlocked"
                      checked={modalForm.isBlocked}
                      onChange={(e) =>
                        setModalForm((prev) => ({
                          ...prev,
                          isBlocked: e.target.checked,
                        }))
                      }
                      className="relative z-[1] w-5 h-5 rounded border-[var(--gray-300)] text-[var(--brand-pink-600)] focus:ring-[var(--brand-pink-500)]"
                    />
                    <span className="relative z-[1] flex-1">
                      <span className="block font-semibold text-[var(--gray-900)] text-sm">
                        Block these dates
                      </span>
                      <span className="block text-xs text-[var(--gray-500)]">
                        No bookings allowed
                      </span>
                    </span>
                  </label>
                </div>
              )}

              {!modalForm.isBlocked && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-[var(--gray-700)] mb-2">
                        Start
                      </label>
                      <input
                        type="time"
                        value={modalForm.startTime}
                        onChange={(e) =>
                          setModalForm((prev) => ({
                            ...prev,
                            startTime: e.target.value,
                          }))
                        }
                        className="input !rounded-2xl"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-[var(--gray-700)] mb-2">
                        End
                      </label>
                      <input
                        type="time"
                        value={modalForm.endTime}
                        onChange={(e) =>
                          setModalForm((prev) => ({
                            ...prev,
                            endTime: e.target.value,
                          }))
                        }
                        className="input !rounded-2xl"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-[var(--gray-700)] mb-2">
                        Slot length
                      </label>
                      <select
                        value={modalForm.slotDuration}
                        onChange={(e) =>
                          setModalForm((prev) => ({
                            ...prev,
                            slotDuration: e.target.value,
                          }))
                        }
                        className="input !rounded-2xl"
                      >
                        <option value="15">15 min</option>
                        <option value="30">30 min</option>
                        <option value="45">45 min</option>
                        <option value="60">60 min</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-[var(--gray-700)] mb-2">
                        Capacity
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="20"
                        value={modalForm.employeeCount}
                        onChange={(e) =>
                          setModalForm((prev) => ({
                            ...prev,
                            employeeCount: e.target.value,
                          }))
                        }
                        className="input !rounded-2xl"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[var(--gray-700)] mb-2">
                      Break between
                    </label>
                    <select
                      value={modalForm.breakDuration}
                      onChange={(e) =>
                        setModalForm((prev) => ({
                          ...prev,
                          breakDuration: e.target.value,
                        }))
                      }
                      className="input !rounded-2xl"
                    >
                      <option value="0">No break</option>
                      <option value="15">15 min</option>
                      <option value="30">30 min</option>
                      <option value="45">45 min</option>
                      <option value="60">60 min</option>
                    </select>
                  </div>
                </>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeAddModal}
                  className="clay-btn flex-1 !h-11 !rounded-full font-semibold text-[var(--gray-700)]"
                >
                  <span className="relative z-[1]">Cancel</span>
                </button>
                <button
                  type="submit"
                  disabled={
                    saving ||
                    (modalForm.mode === "recurring" &&
                      modalForm.selectedDays.length === 0) ||
                    (modalForm.mode === "specific" &&
                      modalForm.selectedDates.length === 0)
                  }
                  className="clay-login-submit flex-1 !h-11 !rounded-full font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span className="relative z-[1]">
                    {saving ? "Saving..." : editingItem ? "Update" : "Add"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
