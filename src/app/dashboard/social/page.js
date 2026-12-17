"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import AuthGate from "../../../components/AuthGate";
import { useAuth } from "../../../contexts/AuthContext";
import { api } from "../../../services/api";

const PLATFORMS = [
  { id: "instagram", label: "Instagram" },
  { id: "facebook", label: "Facebook" },
  { id: "tiktok", label: "TikTok" },
  { id: "other", label: "Other" },
];

const FORMATS = [
  { id: "carousel", label: "Carousel", bg: "#EDE7FF", ink: "#5B21B6" },
  { id: "talking_head_video", label: "Talking Head Video", bg: "#DCFCE7", ink: "#166534" },
  { id: "video", label: "Video", bg: "#FFEDD5", ink: "#9A3412" },
  { id: "story", label: "Story", bg: "#FCE7F3", ink: "#9F1239" },
  { id: "email", label: "Email", bg: "#E5E7EB", ink: "#374151" },
];

const STATUSES = [
  { id: "planning", label: "Planning", group: "todo", bg: "#F1F1EF", ink: "#37352F", dot: "#9B9A97" },
  { id: "idea", label: "Idea", group: "todo", bg: "#FCE7F3", ink: "#9F1239", dot: "#EC4899" },
  { id: "to_capture", label: "To Capture", group: "todo", bg: "#FAEEDA", ink: "#9A3412", dot: "#D9730D" },
  { id: "editing", label: "Editing", group: "in_progress", bg: "#E0F2FE", ink: "#075985", dot: "#0EA5E9" },
  {
    id: "ready_for_review",
    label: "Ready For Review",
    group: "in_progress",
    bg: "#EDE7FF",
    ink: "#5B21B6",
    dot: "#8B5CF6",
  },
  {
    id: "needs_adjustments",
    label: "Needs Adjustments",
    group: "complete",
    bg: "#FEE2E2",
    ink: "#991B1B",
    dot: "#EF4444",
  },
  { id: "approved", label: "Approved", group: "complete", bg: "#DCFCE7", ink: "#166534", dot: "#22C55E" },
  {
    id: "posted_scheduled",
    label: "Posted/ Scheduled",
    group: "complete",
    bg: "#DCFCE7",
    ink: "#166534",
    dot: "#22C55E",
  },
];

const STATUS_GROUPS = [
  { id: "todo", label: "To-do" },
  { id: "in_progress", label: "In progress" },
  { id: "complete", label: "Complete" },
];

const LEGACY_STATUS_MAP = {
  planned: "planning",
  posted: "posted_scheduled",
};

const NOTE_COLORS = [
  {
    id: "blue",
    label: "Blue",
    src: "/social/sticky-note-blue.png?v=pastel3",
    ink: "#1a3f6b",
    swatch: "#d7ebff",
  },
  {
    id: "yellow",
    label: "Yellow",
    src: "/social/sticky-note-yellow.png?v=pastel3",
    ink: "#6b5a2a",
    swatch: "#fff3b8",
  },
  {
    id: "pink",
    label: "Pink",
    src: "/social/sticky-note-pink-hot.png?v=1",
    ink: "#8a2a5e",
    swatch: "#FF8AD0",
  },
  {
    id: "mint",
    label: "Mint",
    src: "/social/sticky-note-mint.png?v=pastel3",
    ink: "#2f5c4a",
    swatch: "#d4f5e6",
  },
  {
    id: "lavender",
    label: "Lavender",
    src: "/social/sticky-note-lavender.png?v=pastel3",
    ink: "#4f3f72",
    swatch: "#e6dbff",
  },
  {
    id: "peach",
    label: "Peach",
    src: "/social/sticky-note-peach.png?v=pastel3",
    ink: "#7a4a32",
    swatch: "#ffe0cc",
  },
];

const MONTH_NAMES = [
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

const CLAY_BG =
  "clay-home-experiment min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)]";

const emptyForm = () => ({
  title: "",
  caption: "",
  plannedOn: "",
  plannedTime: "",
  noteColor: "blue",
  format: "",
  platforms: [],
  links: [""],
  status: "planning",
});

function noteColorOf(post) {
  const id = (post.noteColor || post.note_color || "blue").toString();
  return NOTE_COLORS.find((c) => c.id === id) || NOTE_COLORS[0];
}

function formatOf(post) {
  const id = (post.format || "").toString();
  return FORMATS.find((f) => f.id === id) || null;
}

function normalizeStatusId(raw) {
  const id = (raw || "planning").toString();
  return LEGACY_STATUS_MAP[id] || id;
}

function statusOf(postOrId) {
  const id = normalizeStatusId(
    typeof postOrId === "string" ? postOrId : postOrId?.status
  );
  return STATUSES.find((s) => s.id === id) || STATUSES[0];
}

function isPostedStatus(status) {
  return statusOf(status).id === "posted_scheduled";
}

function withNormalizedStatus(post) {
  if (!post || typeof post !== "object") return post;
  return { ...post, status: normalizeStatusId(post.status) };
}

function stickyTilt(post) {
  const seed = String(post.id || "").split("").reduce((n, ch) => n + ch.charCodeAt(0), 0);
  const tilts = [-4, -2.5, -1, 1.5, 2.5, 4];
  return tilts[seed % tilts.length];
}

const CAL_BAR_COLORS = [
  "#f6e27a",
  "#c4b5fd",
  "#86efac",
  "#f9a8d4",
  "#a78bfa",
  "#5eead4",
  "#fdba74",
];

function platformLabel(id) {
  return PLATFORMS.find((p) => p.id === id)?.label || id;
}

function formatLabel(id) {
  return FORMATS.find((f) => f.id === id)?.label || id;
}

function toLocalDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function postDateKey(post) {
  const raw = post.plannedOn || post.planned_on;
  if (!raw) return "";
  return String(raw).slice(0, 10);
}

function postTimeKey(post) {
  return (post.plannedTime || post.planned_time || "").toString().slice(0, 5);
}

function postTitle(post) {
  const title = (post.title || "").trim();
  if (title) return title;
  const caption = (post.caption || "").trim();
  if (!caption) return "Untitled post";
  const firstLine = caption.split("\n")[0].trim();
  return firstLine.length > 40 ? `${firstLine.slice(0, 40)}…` : firstLine;
}

function formatTime(value, { compact = false } = {}) {
  if (!value) return "";
  const [h, m] = String(value).slice(0, 5).split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return String(value).slice(0, 5);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  // Always show AM/PM (some locales hide it)
  const labeled = d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  if (!compact) return labeled;
  // Compact calendar: "10 AM" or "10:30 AM"
  if (m === 0) {
    return d
      .toLocaleTimeString("en-US", { hour: "numeric", hour12: true })
      .replace(/\s+/g, " ");
  }
  return labeled.replace(/\s+/g, " ");
}

/** Accepts "2:30 PM", "14:30", "2pm", "2:05 a.m." → "HH:MM" or null */
function parseTypedTime(raw) {
  const text = String(raw || "").trim().toLowerCase().replace(/\./g, "");
  if (!text) return null;

  const ampmMatch = text.match(/\b(am|pm)\b/);
  const isPm = ampmMatch ? ampmMatch[1] === "pm" : null;
  const isAm = ampmMatch ? ampmMatch[1] === "am" : null;

  const nums = text.match(/(\d{1,2})(?::(\d{2}))?/);
  if (!nums) return null;
  let h = parseInt(nums[1], 10);
  let m = nums[2] != null ? parseInt(nums[2], 10) : 0;
  if (Number.isNaN(h) || Number.isNaN(m) || m > 59) return null;

  if (isPm || isAm) {
    if (h < 1 || h > 12) return null;
    if (isPm && h !== 12) h += 12;
    if (isAm && h === 12) h = 0;
  } else if (h > 23) {
    return null;
  }

  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function generateCalendarDays(currentMonth) {
  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const days = [];
  for (let i = 0; i < firstDay; i++) days.push(null);
  for (let day = 1; day <= daysInMonth; day++) {
    days.push(new Date(year, month, day));
  }
  return days;
}

function formatDate(value) {
  if (!value) return "";
  const d = new Date(`${value}T12:00:00`);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function sortPosts(list) {
  return [...list].sort((a, b) => {
    const dateCmp = postDateKey(a).localeCompare(postDateKey(b));
    if (dateCmp !== 0) return dateCmp;
    const timeA = postTimeKey(a) || "99:99";
    const timeB = postTimeKey(b) || "99:99";
    return timeA.localeCompare(timeB);
  });
}

function localStoreKey(vendorId) {
  return `vehndr_social_posts_${vendorId}`;
}

function readLocalPosts(vendorId) {
  if (typeof window === "undefined" || !vendorId) return [];
  try {
    const raw = window.localStorage.getItem(localStoreKey(vendorId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(withNormalizedStatus) : [];
  } catch {
    return [];
  }
}

function writeLocalPosts(vendorId, posts) {
  if (typeof window === "undefined" || !vendorId) return;
  try {
    window.localStorage.setItem(localStoreKey(vendorId), JSON.stringify(posts));
  } catch {
    // ignore quota / private mode
  }
}

function makeLocalPost(fields) {
  const now = new Date().toISOString();
  return {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    title: fields.title || null,
    caption: fields.caption,
    plannedOn: fields.plannedOn,
    plannedTime: fields.plannedTime || null,
    noteColor: fields.noteColor || "blue",
    format: fields.format || null,
    platforms: fields.platforms || [],
    links: Array.isArray(fields.links) ? fields.links.filter(Boolean) : [],
    status: normalizeStatusId(fields.status || "planning"),
    createdAt: now,
    updatedAt: now,
    _local: true,
  };
}

function postLinks(post) {
  const list = post?.links;
  return Array.isArray(list) ? list.map((u) => String(u || "").trim()).filter(Boolean) : [];
}

function cleanLinks(list) {
  return (Array.isArray(list) ? list : [])
    .map((u) => String(u || "").trim())
    .filter(Boolean);
}

function StickyNote({ post, compact = false, onClick, className = "" }) {
  const color = noteColorOf(post);
  const timeLabel = formatTime(postTimeKey(post), { compact });
  const fullTimeLabel = formatTime(postTimeKey(post));
  const tilt = stickyTilt(post);
  const status = statusOf(post);
  const Tag = onClick ? "button" : "div";

  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={`sticky-note relative block text-left ${
        onClick ? "cursor-pointer transition-transform hover:scale-[1.04] hover:z-10" : ""
      } ${compact ? "w-full" : "w-full max-w-[220px]"} ${className}`}
      style={{
        transform: `rotate(${tilt}deg)`,
        filter: "drop-shadow(3px 6px 8px rgba(40,35,30,0.22))",
        color: color.ink,
      }}
      title={`${postTitle(post)}${fullTimeLabel ? ` · ${fullTimeLabel}` : ""}`}
    >
      <div className={`relative ${compact ? "aspect-[1199/1128]" : "aspect-[1199/1128]"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={color.src}
          alt=""
          draggable={false}
          className="pointer-events-none absolute inset-0 h-full w-full object-contain select-none"
        />
        {compact ? (
          <div className="absolute inset-[20%_12%_26%_12%] flex flex-col items-center justify-center text-center">
            {timeLabel ? (
              <p className="w-full whitespace-nowrap text-[6.5px] font-extrabold leading-none tracking-tight opacity-90">
                {timeLabel}
              </p>
            ) : null}
            <p className="mt-0.5 w-full truncate text-[8px] font-extrabold leading-tight">
              {postTitle(post)}
            </p>
          </div>
        ) : (
          <div className="absolute inset-[20%_16%_26%_16%] flex flex-col text-center">
            {fullTimeLabel ? (
              <p className="text-[11px] font-bold leading-tight opacity-80">
                {fullTimeLabel}
              </p>
            ) : null}
            <p className="mt-1 line-clamp-2 text-[14px] font-extrabold leading-snug">
              {postTitle(post)}
            </p>
            <p className="mt-1 text-[10px] font-semibold opacity-70">
              {status.label}
              {formatOf(post) ? ` · ${formatOf(post).label}` : ""}
            </p>
            {postLinks(post).length > 0 ? (
              <p className="mt-1 line-clamp-1 text-[9px] font-semibold opacity-65">
                {postLinks(post)[0]}
                {postLinks(post).length > 1 ? ` +${postLinks(post).length - 1}` : ""}
              </p>
            ) : null}
            {post.caption && post.caption !== post.title ? (
              <p className="mt-1.5 line-clamp-3 text-[11px] leading-snug opacity-85">
                {post.caption}
              </p>
            ) : null}
          </div>
        )}
      </div>
    </Tag>
  );
}

export default function SocialPlannerPage() {
  return (
    <AuthGate allowedRoles={["vendor"]}>
      <SocialPlannerInner />
    </AuthGate>
  );
}

function SocialPlannerInner() {
  const { user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState("todo");
  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedKey, setSelectedKey] = useState(() => toLocalDateKey(new Date()));
  const [usingLocal, setUsingLocal] = useState(false);
  /** Which sticky is showing when a day has more than one post */
  const [dayFlip, setDayFlip] = useState({});
  const [pickerPanel, setPickerPanel] = useState(null); // "date" | "time" | null
  const [pickerMonth, setPickerMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [typedTime, setTypedTime] = useState("");
  const [typedTimeError, setTypedTimeError] = useState(null);

  const loadPosts = useCallback(async () => {
    if (!user?.vendorId) return;
    try {
      setLoading(true);
      setError(null);
      const data = await api(`/api/vendors/${user.vendorId}/social_posts`);
      setUsingLocal(false);
      setPosts(sortPosts((data.posts || []).map(withNormalizedStatus)));
    } catch (err) {
      console.error(err);
      // Live API doesn't have Social Planner yet — use this device for now
      const local = readLocalPosts(user.vendorId);
      setUsingLocal(true);
      setPosts(sortPosts(local));
      setError(null);
    } finally {
      setLoading(false);
    }
  }, [user?.vendorId]);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  const stats = useMemo(() => {
    const todo = posts.filter((p) => statusOf(p).group === "todo").length;
    const inProgress = posts.filter((p) => statusOf(p).group === "in_progress").length;
    const complete = posts.filter((p) => statusOf(p).group === "complete").length;
    return { todo, inProgress, complete, total: posts.length };
  }, [posts]);

  const calendarDays = useMemo(
    () => generateCalendarDays(currentMonth),
    [currentMonth]
  );

  const postsByDate = useMemo(() => {
    const map = new Map();
    posts.forEach((post) => {
      const key = postDateKey(post);
      if (!key) return;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(post);
    });
    map.forEach((list, key) => {
      map.set(key, sortPosts(list));
    });
    return map;
  }, [posts]);

  const selectedDatePosts = useMemo(() => {
    return postsByDate.get(selectedKey) || [];
  }, [postsByDate, selectedKey]);

  const visiblePosts = useMemo(() => {
    return sortPosts(
      (posts || []).filter((post) => {
        const group = statusOf(post).group;
        if (filter === "todo") return group === "todo";
        if (filter === "in_progress") return group === "in_progress";
        if (filter === "complete") return group === "complete";
        return true;
      })
    );
  }, [posts, filter]);

  const openCreate = (dateKey) => {
    const plannedOn = dateKey || selectedKey || toLocalDateKey(new Date());
    setEditingId(null);
    setForm({
      ...emptyForm(),
      plannedOn,
      plannedTime: "10:00",
      noteColor: "blue",
      format: "",
    });
    const d = new Date(`${plannedOn}T12:00:00`);
    if (!Number.isNaN(d.getTime())) {
      setPickerMonth(new Date(d.getFullYear(), d.getMonth(), 1));
    }
    setPickerPanel(null);
    setShowForm(true);
  };

  const openEdit = (post) => {
    const plannedOn = postDateKey(post);
    setEditingId(post.id);
    setForm({
      title: post.title || "",
      caption: post.caption || "",
      plannedOn,
      plannedTime: postTimeKey(post),
      noteColor: noteColorOf(post).id,
      format: post.format || "",
      platforms: Array.isArray(post.platforms) ? [...post.platforms] : [],
      links: postLinks(post).length > 0 ? postLinks(post) : [""],
      status: normalizeStatusId(post.status || "planning"),
    });
    const d = new Date(`${plannedOn}T12:00:00`);
    if (!Number.isNaN(d.getTime())) {
      setPickerMonth(new Date(d.getFullYear(), d.getMonth(), 1));
    }
    setPickerPanel(null);
    setShowForm(true);
  };

  const pickerDays = useMemo(
    () => generateCalendarDays(pickerMonth),
    [pickerMonth]
  );

  const TIME_SECTIONS = useMemo(() => {
    const make = (startH, endH) => {
      const opts = [];
      for (let h = startH; h < endH; h++) {
        for (const m of [0, 30]) {
          opts.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
        }
      }
      return opts;
    };
    return [
      { id: "morning", label: "Morning", times: make(6, 12) },
      { id: "afternoon", label: "Afternoon", times: make(12, 17) },
      { id: "evening", label: "Evening", times: make(17, 22) },
      {
        id: "night",
        label: "Night / early",
        times: [...make(22, 24), ...make(0, 6)],
      },
    ];
  }, []);

  const togglePlatform = (id) => {
    setForm((prev) => {
      const has = prev.platforms.includes(id);
      return {
        ...prev,
        platforms: has
          ? prev.platforms.filter((p) => p !== id)
          : [...prev.platforms, id],
      };
    });
  };

  const persistLocal = (nextPosts) => {
    writeLocalPosts(user.vendorId, nextPosts);
    setPosts(sortPosts(nextPosts));
    setUsingLocal(true);
  };

  const savePost = async (e) => {
    e.preventDefault();
    if (!user?.vendorId || saving) return;
    const title = form.title.trim();
    const caption = form.caption.trim() || title;
    if ((!caption && !title) || !form.plannedOn) return;

    const fields = {
      title: title || null,
      caption,
      plannedOn: form.plannedOn,
      plannedTime: form.plannedTime || null,
      noteColor: form.noteColor || "blue",
      format: form.format || null,
      platforms: form.platforms,
      links: cleanLinks(form.links),
      status: normalizeStatusId(form.status || "planning"),
    };

    const body = {
      social_post: {
        title: fields.title,
        caption: fields.caption,
        planned_on: fields.plannedOn,
        planned_time: fields.plannedTime,
        note_color: fields.noteColor,
        format: fields.format,
        platforms: fields.platforms,
        links: fields.links,
        status: fields.status,
      },
    };

    try {
      setSaving(true);
      setError(null);

      const saveLocally = () => {
        let next;
        if (editingId) {
          next = posts.map((p) =>
            p.id === editingId
              ? {
                  ...p,
                  ...fields,
                  plannedOn: fields.plannedOn,
                  plannedTime: fields.plannedTime,
                  updatedAt: new Date().toISOString(),
                }
              : p
          );
        } else {
          next = [makeLocalPost(fields), ...posts];
        }
        persistLocal(next);
        setSelectedKey(fields.plannedOn);
        setShowForm(false);
        setEditingId(null);
        setForm(emptyForm());
      };

      if (usingLocal || String(editingId || "").startsWith("local-")) {
        saveLocally();
        return;
      }

      try {
        if (editingId) {
          const updated = await api(
            `/api/vendors/${user.vendorId}/social_posts/${editingId}`,
            { method: "PATCH", body }
          );
          setPosts((prev) =>
            sortPosts(prev.map((p) => (p.id === editingId ? updated : p)))
          );
          setSelectedKey(postDateKey(updated) || form.plannedOn);
        } else {
          const created = await api(`/api/vendors/${user.vendorId}/social_posts`, {
            method: "POST",
            body,
          });
          setPosts((prev) => sortPosts([created, ...prev]));
          setSelectedKey(postDateKey(created) || form.plannedOn);
        }
        setShowForm(false);
        setEditingId(null);
        setForm(emptyForm());
      } catch (apiErr) {
        console.error(apiErr);
        saveLocally();
      }
    } catch (err) {
      console.error(err);
      setError(err?.message || "Could not save post");
    } finally {
      setSaving(false);
    }
  };

  const markPosted = async (post) => {
    if (!user?.vendorId) return;
    const applyLocal = () => {
      const next = posts.map((p) =>
        p.id === post.id ? { ...p, status: "posted_scheduled" } : p
      );
      persistLocal(next);
    };

    if (usingLocal || String(post.id).startsWith("local-")) {
      applyLocal();
      return;
    }

    try {
      setError(null);
      const updated = await api(
        `/api/vendors/${user.vendorId}/social_posts/${post.id}`,
        {
          method: "PATCH",
          body: { social_post: { status: "posted_scheduled" } },
        }
      );
      setPosts((prev) => prev.map((p) => (p.id === post.id ? updated : p)));
    } catch (err) {
      console.error(err);
      applyLocal();
    }
  };

  const deletePost = async (post) => {
    if (!user?.vendorId) return;
    if (!window.confirm("Delete this planned post?")) return;

    const applyLocal = () => {
      persistLocal(posts.filter((p) => p.id !== post.id));
    };

    if (usingLocal || String(post.id).startsWith("local-")) {
      applyLocal();
      return;
    }

    try {
      setError(null);
      await api(`/api/vendors/${user.vendorId}/social_posts/${post.id}`, {
        method: "DELETE",
      });
      setPosts((prev) => prev.filter((p) => p.id !== post.id));
    } catch (err) {
      console.error(err);
      applyLocal();
    }
  };

  const selectDay = (day) => {
    const key = toLocalDateKey(day);
    setSelectedKey(key);
    setCurrentMonth(new Date(day.getFullYear(), day.getMonth(), 1));
  };

  const renderPostCard = (post) => {
    const posted = isPostedStatus(post.status);
    return (
      <div key={post.id} className="space-y-2">
        <StickyNote
          post={post}
          onClick={() => openEdit(post)}
          className="rounded-[4px]"
        />
        <div className="flex flex-wrap gap-2 px-1">
          <button
            type="button"
            onClick={() => openEdit(post)}
            className="clay-btn !h-9 !rounded-full !px-3 text-[12px] font-semibold"
          >
            <span className="relative z-[1]">Edit</span>
          </button>
          {!posted ? (
            <button
              type="button"
              onClick={() => markPosted(post)}
              className="clay-login-submit !h-9 !rounded-full !px-3 text-[12px] font-semibold"
            >
              <span className="relative z-[1]">Mark posted</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => deletePost(post)}
            className="clay-btn !h-9 !rounded-full !px-3 text-[12px] font-semibold"
          >
            <span className="relative z-[1] text-red-600">Delete</span>
          </button>
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className={`${CLAY_BG} flex items-center justify-center pb-20`}>
        <div className="animate-pulse-soft">
          <div className="vehndr-glass-panel relative !w-16 !h-16 !rounded-[22px]" />
        </div>
      </div>
    );
  }

  const todayKey = toLocalDateKey(new Date());
  const selectedLabel = (() => {
    const d = new Date(`${selectedKey}T12:00:00`);
    if (Number.isNaN(d.getTime())) return selectedKey;
    return d.toLocaleDateString(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
    });
  })();

  return (
    <div className={`${CLAY_BG} pb-28`}>
      <header className="sticky top-0 z-30 border-b border-white/50 bg-white/75 backdrop-blur-xl px-4 pt-12 pb-4 safe-area-top">
        <div className="mx-auto flex max-w-lg items-center gap-3">
          <Link
            href="/dashboard"
            className="clay-btn clay-icon-btn !w-10 !h-10 !rounded-full flex items-center justify-center"
            aria-label="Back to dashboard"
          >
            <svg
              className="relative z-[1] h-5 w-5 text-[var(--gray-600)]"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </Link>
          <div className="relative z-[1] min-w-0 flex-1">
            <h1 className="text-h2">Social Planner</h1>
            <p className="mt-0.5 text-xs text-[var(--gray-500)]">
              Plan captions and post times
            </p>
          </div>
          <button
            type="button"
            onClick={() => openCreate()}
            className="clay-login-submit !h-10 !px-4 !rounded-full text-sm font-semibold flex-shrink-0"
          >
            <span className="relative z-[1]">Add post</span>
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-lg space-y-4 px-4 py-5">
        {usingLocal ? (
          <div className="vehndr-glass-panel relative !rounded-[20px] px-3.5 py-2.5">
            <p className="relative z-[1] text-center text-[12px] text-[var(--gray-600)]">
              Saving on this device for now (server planner not live yet).
            </p>
          </div>
        ) : null}

        <div className="relative overflow-hidden rounded-[28px] p-3 shadow-[0_20px_50px_rgba(80,90,140,0.22)] sm:p-4">
          {/* Soft pastel glow behind the frost */}
          <div
            aria-hidden
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(165deg, #9fd4ff 0%, #c4b5fd 42%, #fbcfe8 78%, #bfdbfe 100%)",
            }}
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -left-8 top-6 h-36 w-36 rounded-full bg-[#fde68a]/80 blur-2xl"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -right-6 top-24 h-44 w-44 rounded-full bg-[#e9d5ff]/90 blur-3xl"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute bottom-8 left-1/3 h-40 w-40 rounded-full bg-[#fda4af]/55 blur-3xl"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute bottom-16 right-8 h-28 w-28 rounded-full bg-white/70 blur-2xl"
          />

          {/* Clear frosted calendar panel */}
          <div
            className="relative z-10 overflow-hidden rounded-[22px] border border-white/55 px-3 pb-4 pt-4 sm:px-4"
            style={{
              background:
                "linear-gradient(165deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.12) 45%, rgba(255,255,255,0.18) 100%)",
              backdropFilter: "blur(28px) saturate(1.6)",
              WebkitBackdropFilter: "blur(28px) saturate(1.6)",
              boxShadow:
                "inset 0 1px 0 rgba(255,255,255,0.65), inset 0 -1px 0 rgba(255,255,255,0.2), 0 12px 32px rgba(60,70,120,0.18)",
            }}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() =>
                  setCurrentMonth(
                    (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                  )
                }
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/50 bg-white/25 text-white backdrop-blur-md"
                aria-label="Previous month"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <h2 className="text-center text-[22px] font-semibold tracking-tight text-white drop-shadow-[0_1px_8px_rgba(40,50,90,0.35)] sm:text-[26px]">
                {MONTH_NAMES[currentMonth.getMonth()].toUpperCase()}
                <span className="ml-2 text-[12px] font-medium tracking-wide text-white/80 sm:text-[13px]">
                  {currentMonth.getFullYear()}
                </span>
              </h2>
              <button
                type="button"
                onClick={() =>
                  setCurrentMonth(
                    (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
                  )
                }
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/50 bg-white/25 text-white backdrop-blur-md"
                aria-label="Next month"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>

            <div className="mb-3 flex h-1.5 overflow-hidden rounded-full">
              {CAL_BAR_COLORS.map((c) => (
                <div key={c} className="h-full flex-1" style={{ background: c }} />
              ))}
            </div>

            <div className="mb-0 grid grid-cols-7 border-b border-white/40">
              {["S", "M", "T", "W", "Th", "F", "S"].map((day, i) => (
                <div
                  key={`${day}-${i}`}
                  className={`py-1.5 text-center text-[10px] font-semibold tracking-wide ${
                    i === 0 ? "text-[#ff8fa3]" : "text-white/90"
                  }`}
                >
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 border-l border-t border-white/35">
              {calendarDays.map((day, index) => {
                if (!day) {
                  return (
                    <div
                      key={`empty-${index}`}
                      className="min-h-[96px] border-b border-r border-white/35 bg-white/0 sm:min-h-[110px]"
                    />
                  );
                }
                const dateStr = toLocalDateKey(day);
                const dayPosts = postsByDate.get(dateStr) || [];
                const isToday = dateStr === todayKey;
                const isSelected = dateStr === selectedKey;
                const isSunday = day.getDay() === 0;
                const flipIndex =
                  dayPosts.length > 0
                    ? (dayFlip[dateStr] || 0) % dayPosts.length
                    : 0;
                const activePost = dayPosts[flipIndex] || null;
                const stackBehind = dayPosts.length > 1
                  ? [
                      dayPosts[(flipIndex + 1) % dayPosts.length],
                      dayPosts.length > 2
                        ? dayPosts[(flipIndex + 2) % dayPosts.length]
                        : null,
                    ].filter(Boolean)
                  : [];

                const cycleDayNote = (e) => {
                  e?.stopPropagation?.();
                  e?.preventDefault?.();
                  if (dayPosts.length < 2) {
                    selectDay(day);
                    return;
                  }
                  setDayFlip((prev) => {
                    const cur = (prev[dateStr] || 0) % dayPosts.length;
                    return { ...prev, [dateStr]: (cur + 1) % dayPosts.length };
                  });
                };

                return (
                  <div
                    key={dateStr}
                    role="button"
                    tabIndex={0}
                    onClick={() => selectDay(day)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        selectDay(day);
                      }
                    }}
                    className={`relative min-h-[78px] border-b border-r border-white/35 p-0.5 text-left transition sm:min-h-[110px] sm:p-1 cursor-pointer ${
                      isSelected
                        ? "bg-white/30"
                        : isToday
                          ? "bg-white/15"
                          : "bg-transparent hover:bg-white/15"
                    }`}
                  >
                    <span
                      className={`absolute left-0.5 top-0.5 z-[7] text-[11px] font-semibold leading-none ${
                        isToday
                          ? "inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-[10px] text-[var(--gray-900)]"
                          : isSunday
                            ? "text-[#ff8fa3]"
                            : "text-white"
                      }`}
                    >
                      {day.getDate()}
                    </span>

                    {activePost ? (
                      <div className="absolute inset-x-0 bottom-0 top-[14px] flex flex-col items-center justify-start sm:top-5">
                        <div
                          className="relative flex w-full flex-1 items-start justify-center pt-0"
                          onClick={(e) => {
                            e.stopPropagation();
                            selectDay(day);
                            openEdit(activePost);
                          }}
                        >
                          {/* Peek stack behind the front sticky */}
                          {stackBehind
                            .slice()
                            .reverse()
                            .map((post, i, arr) => {
                              const depth = arr.length - i;
                              return (
                                <div
                                  key={`behind-${post.id}`}
                                  aria-hidden
                                  className="pointer-events-none absolute left-1/2 top-0 w-[88%]"
                                  style={{
                                    transform: `translateX(calc(-50% + ${depth * 2}px)) translateY(${depth * 2}px) rotate(${depth * 3}deg)`,
                                    opacity: 0.55,
                                    zIndex: depth,
                                  }}
                                >
                                  <StickyNote
                                    post={post}
                                    compact
                                    className="w-full !max-w-none"
                                  />
                                </div>
                              );
                            })}

                          <div
                            className="relative z-[5] w-[96%] max-w-[72px] sm:w-[86%] sm:max-w-none"
                            style={{
                              filter: "drop-shadow(2px 4px 8px rgba(30,40,80,0.28))",
                            }}
                          >
                            <StickyNote
                              key={activePost.id}
                              post={activePost}
                              compact
                              className="w-full !max-w-none"
                            />
                            {dayPosts.length > 1 ? (
                              <span className="pointer-events-none absolute -right-0.5 -top-0.5 inline-flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-white/95 px-1 text-[7px] font-bold text-[var(--gray-800)] shadow-sm">
                                {flipIndex + 1}/{dayPosts.length}
                              </span>
                            ) : null}
                          </div>
                        </div>

                        {dayPosts.length > 1 ? (
                          <button
                            type="button"
                            aria-label="Show next sticky note"
                            onClick={cycleDayNote}
                            className="relative z-[6] mb-0.5 mt-auto inline-flex items-center gap-1 rounded-full bg-white/35 px-1.5 py-0.5 text-[7px] font-semibold text-white backdrop-blur-sm"
                          >
                            Next note
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>

            <p className="mt-3 text-center text-[11px] text-white/80">
              Tap a sticky to edit · use Next note to flip a stack
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {[
            { label: "To-do", value: stats.todo },
            { label: "In progress", value: stats.inProgress },
            { label: "Complete", value: stats.complete },
          ].map((card) => (
            <div key={card.label} className="vehndr-glass-panel relative !rounded-[22px] p-3.5">
              <p className="relative z-[1] text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--gray-400)]">
                {card.label}
              </p>
              <p className="relative z-[1] mt-1 text-2xl font-bold text-[var(--gray-900)]">
                {card.value}
              </p>
            </div>
          ))}
        </div>

        <div className="vehndr-glass-panel relative !rounded-[24px] px-4 py-4">
          <div className="relative z-[1]">
            <div className="mb-3 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--gray-400)]">
                  Selected day
                </p>
                <p className="mt-0.5 text-[14px] font-semibold text-[var(--gray-900)]">
                  {selectedLabel}
                </p>
                <p className="mt-0.5 text-[12px] text-[var(--gray-500)]">
                  {selectedDatePosts.length} post
                  {selectedDatePosts.length === 1 ? "" : "s"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openCreate(selectedKey)}
                className="clay-login-submit !h-9 !px-3 !rounded-full text-[12px] font-semibold flex-shrink-0"
              >
                <span className="relative z-[1]">Add here</span>
              </button>
            </div>
            {selectedDatePosts.length === 0 ? (
              <p className="text-[13px] text-[var(--gray-500)]">
                Nothing planned for this day yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {selectedDatePosts.map((post) => (
                  <StickyNote
                    key={post.id}
                    post={post}
                    onClick={() => openEdit(post)}
                    className="w-full rounded-[4px]"
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {[
            { id: "todo", label: "To-do" },
            { id: "in_progress", label: "In progress" },
            { id: "complete", label: "Complete" },
            { id: "all", label: "All" },
          ].map((tab) => {
            const on = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`clay-btn !h-10 !rounded-full !px-4 text-[12px] font-semibold flex-shrink-0 ${
                  on ? "clay-btn-active" : ""
                }`}
              >
                <span className="relative z-[1]">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {error ? (
          <div className="vehndr-glass-panel relative !rounded-[20px] px-3 py-2.5">
            <p className="relative z-[1] text-center text-sm text-red-700">{error}</p>
          </div>
        ) : null}

        <div>
          <p className="mb-2 px-1 text-[10px] font-bold uppercase tracking-widest text-[var(--gray-400)]">
            {filter === "todo"
              ? "To-do"
              : filter === "in_progress"
                ? "In progress"
                : filter === "complete"
                  ? "Complete"
                  : "All posts"}
          </p>
          {visiblePosts.length === 0 ? (
            <div className="vehndr-glass-panel relative !rounded-[28px] px-6 py-10 text-center">
              <div className="relative z-[1]">
                <h2 className="mb-1 text-[16px] font-bold text-[var(--gray-900)]">
                  {filter === "complete"
                    ? "Nothing complete yet"
                    : filter === "in_progress"
                      ? "Nothing in progress yet"
                      : filter === "todo"
                        ? "Nothing in to-do yet"
                        : "No posts yet"}
                </h2>
                <p className="mb-5 text-[13px] text-[var(--gray-500)]">
                  Add a title, pick a day and time, then write your caption.
                </p>
                {filter !== "complete" ? (
                  <button
                    type="button"
                    onClick={() => openCreate()}
                    className="clay-login-submit !h-11 !px-5 !rounded-full text-[13px] font-semibold"
                  >
                    <span className="relative z-[1]">Add post</span>
                  </button>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="space-y-3">{visiblePosts.map(renderPostCard)}</div>
          )}
        </div>
      </div>

      {showForm ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-10 backdrop-blur-sm sm:items-center sm:px-4 sm:pb-4">
          <form
            onSubmit={savePost}
            className="vehndr-glass-panel relative flex w-full max-w-md flex-col !rounded-[28px]"
            style={{
              maxHeight: "min(92vh, 720px)",
              overflow: "hidden",
            }}
          >
            <div className="relative z-[1] flex min-h-0 flex-1 flex-col">
              <div className="flex-shrink-0 border-b border-black/5 px-5 pb-3 pt-5">
                <h2 className="text-[18px] font-bold text-[var(--gray-900)]">
                  {editingId ? "Edit post" : "New post"}
                </h2>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 [-webkit-overflow-scrolling:touch]">
                <label className="mb-1.5 block text-[12px] font-semibold text-[var(--gray-500)]">
                  Title
                </label>
                <input
                  type="text"
                  autoFocus
                  value={form.title}
                  onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="Short name for this post"
                  className="w-full px-3.5 py-3 text-[14px] text-[var(--gray-900)] outline-none placeholder:text-[var(--gray-400)]"
                />
                <label className="mb-1.5 mt-3 block text-[12px] font-semibold text-[var(--gray-500)]">
                  Caption
                </label>
                <textarea
                  value={form.caption}
                  onChange={(e) => setForm((prev) => ({ ...prev, caption: e.target.value }))}
                  rows={3}
                  placeholder="What do you want to say? (optional if you added a title)"
                  className="w-full min-h-[72px] resize-y px-3.5 py-3 text-[14px] text-[var(--gray-900)] outline-none placeholder:text-[var(--gray-400)]"
                />
                <p className="mb-1.5 mt-3 text-[12px] font-semibold text-[var(--gray-500)]">
                  Website links
                </p>
                <div className="space-y-2">
                  {(form.links.length > 0 ? form.links : [""]).map((link, index) => (
                    <div key={`link-${index}`} className="flex gap-2">
                      <input
                        type="url"
                        value={link}
                        onChange={(e) => {
                          const value = e.target.value;
                          setForm((prev) => {
                            const next = [...(prev.links.length ? prev.links : [""])];
                            next[index] = value;
                            return { ...prev, links: next };
                          });
                        }}
                        placeholder="https://…"
                        className="min-w-0 flex-1 px-3.5 py-2.5 text-[14px] text-[var(--gray-900)] outline-none placeholder:text-[var(--gray-400)]"
                      />
                      {(form.links.length > 1 || link.trim()) && (
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => {
                              const next = prev.links.filter((_, i) => i !== index);
                              return { ...prev, links: next.length ? next : [""] };
                            })
                          }
                          className="clay-btn !h-10 !rounded-full !px-3 text-[12px] font-semibold"
                          aria-label="Remove link"
                        >
                          <span className="relative z-[1]">Remove</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      links: [...(prev.links.length ? prev.links : [""]), ""],
                    }))
                  }
                  className="clay-btn mt-2 !h-9 !rounded-full !px-3 text-[12px] font-semibold"
                >
                  <span className="relative z-[1]">Add another link</span>
                </button>
                <p className="mb-1.5 mt-3 text-[12px] font-semibold text-[var(--gray-500)]">
                  When
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      setPickerPanel((p) => (p === "date" ? null : "date"))
                    }
                    className={`clay-btn !h-auto !rounded-[18px] px-3 py-2.5 text-left ${
                      pickerPanel === "date" ? "clay-btn-active" : ""
                    }`}
                  >
                    <span className="relative z-[1] block">
                      <span className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--gray-500)]">
                        Date
                      </span>
                      <span className="mt-0.5 block text-[13px] font-bold text-[var(--gray-900)]">
                        {form.plannedOn
                          ? formatDate(form.plannedOn)
                          : "Pick a day"}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPickerPanel((p) => {
                        const next = p === "time" ? null : "time";
                        if (next === "time") {
                          setTypedTime(
                            form.plannedTime ? formatTime(form.plannedTime) : ""
                          );
                          setTypedTimeError(null);
                        }
                        return next;
                      })
                    }
                    className={`clay-btn !h-auto !rounded-[18px] px-3 py-2.5 text-left ${
                      pickerPanel === "time" ? "clay-btn-active" : ""
                    }`}
                  >
                    <span className="relative z-[1] block">
                      <span className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--gray-500)]">
                        Time
                      </span>
                      <span className="mt-0.5 block text-[13px] font-bold text-[var(--gray-900)]">
                        {form.plannedTime
                          ? formatTime(form.plannedTime)
                          : "Pick a time"}
                      </span>
                    </span>
                  </button>
                </div>

                {pickerPanel === "date" ? (
                  <div className="clay-calendar-glass relative mt-2.5 !rounded-[22px] p-3">
                    <div className="relative z-[1]">
                      <div className="mb-2 flex items-center justify-between">
                        <button
                          type="button"
                          aria-label="Previous month"
                          onClick={() =>
                            setPickerMonth(
                              (prev) =>
                                new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                            )
                          }
                          className="clay-btn clay-icon-btn !h-8 !w-8 !rounded-full inline-flex items-center justify-center"
                        >
                          <span className="relative z-[1] text-[14px]">‹</span>
                        </button>
                        <p className="text-[13px] font-bold text-[var(--gray-900)]">
                          {MONTH_NAMES[pickerMonth.getMonth()]}{" "}
                          {pickerMonth.getFullYear()}
                        </p>
                        <button
                          type="button"
                          aria-label="Next month"
                          onClick={() =>
                            setPickerMonth(
                              (prev) =>
                                new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
                            )
                          }
                          className="clay-btn clay-icon-btn !h-8 !w-8 !rounded-full inline-flex items-center justify-center"
                        >
                          <span className="relative z-[1] text-[14px]">›</span>
                        </button>
                      </div>
                      <div className="mb-1 grid grid-cols-7 gap-0.5">
                        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
                          <div
                            key={`${d}-${i}`}
                            className="py-1 text-center text-[9px] font-bold text-[var(--gray-400)]"
                          >
                            {d}
                          </div>
                        ))}
                      </div>
                      <div className="grid grid-cols-7 gap-0.5">
                        {pickerDays.map((day, index) => {
                          if (!day) {
                            return (
                              <div key={`p-empty-${index}`} className="aspect-square" />
                            );
                          }
                          const key = toLocalDateKey(day);
                          const selected = key === form.plannedOn;
                          const isToday = key === toLocalDateKey(new Date());
                          return (
                            <button
                              key={key}
                              type="button"
                              onClick={() => {
                                setForm((prev) => ({ ...prev, plannedOn: key }));
                                setPickerPanel(null);
                              }}
                              className={`clay-btn aspect-square !h-auto !rounded-[12px] !p-0 text-[12px] font-semibold ${
                                selected
                                  ? "clay-btn-active"
                                  : isToday
                                    ? "clay-btn-active opacity-80"
                                    : ""
                              }`}
                            >
                              <span className="relative z-[1]">{day.getDate()}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : null}

                {pickerPanel === "time" ? (
                  <div className="clay-calendar-glass relative mt-2.5 overflow-hidden !rounded-[22px]">
                    <div className="relative z-[1] border-b border-white/50 px-4 py-3">
                      <p className="text-center text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--gray-400)]">
                        Post at
                      </p>
                      <p className="mt-0.5 text-center text-[22px] font-bold text-[var(--gray-900)]">
                        {form.plannedTime
                          ? formatTime(form.plannedTime)
                          : "Pick a time"}
                      </p>
                      <label className="mb-1 mt-3 block text-[11px] font-semibold text-[var(--gray-500)]">
                        Or type a time
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          inputMode="text"
                          value={typedTime}
                          onChange={(e) => {
                            setTypedTime(e.target.value);
                            setTypedTimeError(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key !== "Enter") return;
                            e.preventDefault();
                            const parsed = parseTypedTime(typedTime);
                            if (!parsed) {
                              setTypedTimeError("Try 2:30 PM or 14:30");
                              return;
                            }
                            setForm((prev) => ({ ...prev, plannedTime: parsed }));
                            setTypedTime(formatTime(parsed));
                            setTypedTimeError(null);
                            setPickerPanel(null);
                          }}
                          placeholder="e.g. 2:30 PM"
                          className="min-w-0 flex-1 !rounded-[14px] px-3 py-2.5 text-[14px] font-semibold text-[var(--gray-900)] placeholder:font-normal placeholder:text-[var(--gray-400)]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const parsed = parseTypedTime(typedTime);
                            if (!parsed) {
                              setTypedTimeError("Try 2:30 PM or 14:30");
                              return;
                            }
                            setForm((prev) => ({ ...prev, plannedTime: parsed }));
                            setTypedTime(formatTime(parsed));
                            setTypedTimeError(null);
                            setPickerPanel(null);
                          }}
                          className="clay-search-submit !h-auto flex-shrink-0 !rounded-[14px] px-3.5 py-2.5 text-[12px] font-bold"
                        >
                          <span className="relative z-[1]">Set</span>
                        </button>
                      </div>
                      {typedTimeError ? (
                        <p className="mt-1.5 text-[11px] font-medium text-red-600">
                          {typedTimeError}
                        </p>
                      ) : (
                        <p className="mt-1.5 text-[10px] text-[var(--gray-400)]">
                          Type like 2:30 PM or 14:30, then Set
                        </p>
                      )}
                    </div>
                    <div className="relative z-[1] max-h-[180px] overflow-y-auto overscroll-contain px-2 py-2">
                      {TIME_SECTIONS.map((section) => (
                        <div key={section.id} className="mb-2">
                          <p className="sticky top-0 z-[1] bg-white/80 px-2 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--gray-500)] backdrop-blur-sm">
                            {section.label}
                          </p>
                          <div className="grid grid-cols-3 gap-1.5 px-1 pb-1">
                            {section.times.map((t) => {
                              const on = form.plannedTime === t;
                              return (
                                <button
                                  key={t}
                                  type="button"
                                  onClick={() => {
                                    setForm((prev) => ({
                                      ...prev,
                                      plannedTime: t,
                                    }));
                                    setTypedTime(formatTime(t));
                                    setTypedTimeError(null);
                                    setPickerPanel(null);
                                  }}
                                  className={`clay-btn !h-10 !rounded-[14px] text-[12px] font-semibold ${
                                    on ? "clay-btn-active" : ""
                                  }`}
                                >
                                  <span className="relative z-[1]">
                                    {formatTime(t)}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
                <p className="mb-1.5 mt-3 text-[12px] font-semibold text-[var(--gray-500)]">
                  Sticky note color
                </p>
                <div className="flex flex-wrap gap-2">
                  {NOTE_COLORS.map((c) => {
                    const on = form.noteColor === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, noteColor: c.id }))}
                        className={`h-11 w-11 overflow-hidden rounded-[10px] border-2 bg-white/50 p-0.5 transition ${
                          on
                            ? "scale-110 border-[var(--gray-900)] shadow-[0_4px_12px_rgba(40,35,30,0.25)]"
                            : "border-white/80"
                        }`}
                        aria-label={c.label}
                        title={c.label}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={c.src}
                          alt=""
                          className="h-full w-full object-contain"
                          draggable={false}
                        />
                      </button>
                    );
                  })}
                </div>
                <div className="mt-4 flex justify-center overflow-visible py-2">
                  <StickyNote
                    post={{
                      id: "preview",
                      title: form.title.trim() || form.caption.trim() || "Your sticky note",
                      caption: form.caption.trim(),
                      plannedTime: form.plannedTime,
                      noteColor: form.noteColor,
                      format: form.format,
                      status: form.status || "planning",
                      platforms: form.platforms,
                    }}
                    className="!max-w-[180px] pointer-events-none"
                  />
                </div>
                <p className="mb-1.5 mt-3 text-[12px] font-semibold text-[var(--gray-500)]">
                  Format
                </p>
                <div className="flex flex-wrap gap-2">
                  {FORMATS.map((f) => {
                    const on = form.format === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            format: prev.format === f.id ? "" : f.id,
                          }))
                        }
                        className={`rounded-full px-3 py-1.5 text-[12px] font-semibold transition ${
                          on
                            ? "scale-105 shadow-[0_3px_10px_rgba(40,35,30,0.18)] ring-2 ring-[var(--gray-900)] ring-offset-1"
                            : "opacity-90 hover:opacity-100"
                        }`}
                        style={{ backgroundColor: f.bg, color: f.ink }}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>
                <p className="mb-1.5 mt-3 text-[12px] font-semibold text-[var(--gray-500)]">
                  Platforms
                </p>
                <div className="flex flex-wrap gap-2">
                  {PLATFORMS.map((p) => {
                    const on = form.platforms.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => togglePlatform(p.id)}
                        className={`clay-btn !h-9 !rounded-full !px-3 text-[12px] font-semibold ${
                          on ? "clay-btn-active" : ""
                        }`}
                      >
                        <span className="relative z-[1]">{p.label}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="mb-1.5 mt-3 text-[12px] font-semibold text-[var(--gray-500)]">
                  Status
                </p>
                <div className="space-y-3 pb-2">
                  {STATUS_GROUPS.map((group) => (
                    <div key={group.id}>
                      <p className="mb-1.5 text-[10px] font-bold uppercase tracking-widest text-[var(--gray-400)]">
                        {group.label}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {STATUSES.filter((s) => s.group === group.id).map((s) => {
                          const on = form.status === s.id;
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => setForm((prev) => ({ ...prev, status: s.id }))}
                              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-semibold transition ${
                                on
                                  ? "scale-105 shadow-[0_3px_10px_rgba(40,35,30,0.18)] ring-2 ring-[var(--gray-900)] ring-offset-1"
                                  : "opacity-90 hover:opacity-100"
                              }`}
                              style={{ backgroundColor: s.bg, color: s.ink }}
                            >
                              <span
                                className="h-2 w-2 flex-shrink-0 rounded-full"
                                style={{ backgroundColor: s.dot }}
                                aria-hidden
                              />
                              {s.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-shrink-0 gap-2 border-t border-black/5 bg-white/70 px-5 py-3 backdrop-blur-md">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setEditingId(null);
                    setForm(emptyForm());
                    setPickerPanel(null);
                  }}
                  className="clay-btn !h-11 flex-1 !rounded-full text-[13px] font-semibold"
                >
                  <span className="relative z-[1]">Cancel</span>
                </button>
                <button
                  type="submit"
                  disabled={
                    (!form.caption.trim() && !form.title.trim()) ||
                    !form.plannedOn ||
                    saving
                  }
                  className="clay-login-submit !h-11 flex-1 !rounded-full text-[13px] font-semibold disabled:opacity-50"
                >
                  <span className="relative z-[1]">
                    {saving ? "Saving…" : editingId ? "Save" : "Add"}
                  </span>
                </button>
              </div>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
