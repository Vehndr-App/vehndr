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
  { id: "youtube", label: "YouTube" },
  { id: "other", label: "Other" },
];

const FORMATS = [
  { id: "carousel", label: "Carousel", bg: "#EDE7FF", ink: "#5B21B6" },
  { id: "talking_head_video", label: "Talking Head Video", bg: "#DCFCE7", ink: "#166534" },
  { id: "video", label: "Video", bg: "#FFEDD5", ink: "#9A3412" },
  { id: "story", label: "Story", bg: "#FCE7F3", ink: "#9F1239" },
  { id: "email", label: "Email", bg: "#E5E7EB", ink: "#374151" },
  { id: "interview", label: "Interview", bg: "#E0F2FE", ink: "#075985" },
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
    group: "in_progress",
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

const CAPTION_EMOJIS = [
  "✨",
  "❤️",
  "🔥",
  "🙌",
  "😊",
  "🎉",
  "💯",
  "👏",
  "😍",
  "🫶",
  "📌",
  "🛍️",
  "📍",
  "🗓️",
  "💬",
  "🔗",
];

const NOTE_COLORS = [
  {
    id: "blue",
    label: "Blue",
    src: "/social/sticky-note-blue.png?v=noheart2",
    ink: "#1a3f6b",
    swatch: "#d7ebff",
  },
  {
    id: "yellow",
    label: "Yellow",
    src: "/social/sticky-note-yellow.png?v=noheart2",
    ink: "#6b5a2a",
    swatch: "#fff3b8",
  },
  {
    id: "pink",
    label: "Pink",
    src: "/social/sticky-note-pink-hot.png?v=noheart2",
    ink: "#8a2a5e",
    swatch: "#FF8AD0",
  },
  {
    id: "mint",
    label: "Mint",
    src: "/social/sticky-note-mint.png?v=noheart2",
    ink: "#2f5c4a",
    swatch: "#d4f5e6",
  },
  {
    id: "lavender",
    label: "Lavender",
    src: "/social/sticky-note-lavender.png?v=noheart2",
    ink: "#4f3f72",
    swatch: "#e6dbff",
  },
  {
    id: "peach",
    label: "Peach",
    src: "/social/sticky-note-peach.png?v=noheart2",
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
  "clay-home-experiment relative min-h-[100dvh] bg-[#f6e9f2]";

const PLANNER_PAGE_BG = {
  backgroundColor: "#f6e9f2",
  backgroundImage: "url(/social/planner-bg.png?v=3)",
  backgroundSize: "cover",
  backgroundPosition: "center",
  backgroundRepeat: "no-repeat",
};

const emptyForm = () => ({
  title: "",
  caption: "",
  plannedOn: "",
  plannedTime: "",
  noteColor: "blue",
  format: "",
  platforms: [],
  links: [{ label: "", url: "" }],
  status: "idea",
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
  const id = (raw || "idea").toString();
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
  while (days.length % 7 !== 0) days.push(null);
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

/** MM/DD/YYYY */
function formatDateNumeric(value) {
  if (!value) return "";
  const d = new Date(`${value}T12:00:00`);
  if (Number.isNaN(d.getTime())) return value;
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${m}/${day}/${d.getFullYear()}`;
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
    links: cleanLinks(fields.links),
    status: normalizeStatusId(fields.status || "idea"),
    createdAt: now,
    updatedAt: now,
    _local: true,
  };
}

function emptyLinkRow() {
  return { label: "", url: "" };
}

function normalizeLinkItem(item) {
  if (item == null) return null;
  if (typeof item === "string") {
    const url = item.trim();
    return url ? { label: "", url } : null;
  }
  if (typeof item === "object") {
    const url = String(item.url || "").trim();
    if (!url) return null;
    return {
      label: String(item.label || "").trim(),
      url,
    };
  }
  return null;
}

function postLinks(post) {
  const list = post?.links;
  if (!Array.isArray(list)) return [];
  return list.map(normalizeLinkItem).filter(Boolean);
}

function cleanLinks(list) {
  return (Array.isArray(list) ? list : []).map(normalizeLinkItem).filter(Boolean);
}

function linkDisplayText(item) {
  const link = normalizeLinkItem(item);
  if (!link) return "";
  return link.label || link.url;
}

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Copy caption as plain text + HTML so line breaks survive paste. */
async function copyCaptionText(caption) {
  const plain = String(caption || "");
  if (!plain.trim()) return false;

  const html = `<meta charset="utf-8"><div>${escapeHtml(plain).replace(
    /\r\n|\r|\n/g,
    "<br>"
  )}</div>`;

  try {
    if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/plain": new Blob([plain], { type: "text/plain" }),
          "text/html": new Blob([html], { type: "text/html" }),
        }),
      ]);
      return true;
    }
  } catch {
    // fall through to plain text
  }

  try {
    await navigator.clipboard.writeText(plain);
    return true;
  } catch {
    return false;
  }
}

function StickyNote({ post, compact = false, showDate = false, onClick, className = "" }) {
  const color = noteColorOf(post);
  const timeLabel = formatTime(postTimeKey(post), { compact });
  const fullTimeLabel = formatTime(postTimeKey(post));
  const dateLabel = showDate ? formatDateNumeric(postDateKey(post)) : "";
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
      title={`${postTitle(post)}${dateLabel ? ` · ${dateLabel}` : ""}${fullTimeLabel ? ` · ${fullTimeLabel}` : ""}`}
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
          <div
            className={`absolute ${
              showDate ? "inset-[26%_14%_24%_14%]" : "inset-[22%_14%_24%_14%]"
            } flex min-h-0 flex-col overflow-hidden text-center`}
          >
            {dateLabel ? (
              <p className="shrink-0 text-[10px] font-extrabold leading-tight tracking-wide opacity-85">
                {dateLabel}
              </p>
            ) : null}
            {fullTimeLabel ? (
              <p
                className={`shrink-0 text-[11px] font-bold leading-tight opacity-80 ${
                  dateLabel ? "mt-0.5" : ""
                }`}
              >
                {fullTimeLabel}
              </p>
            ) : null}
            <p className="mt-1 shrink-0 line-clamp-2 text-[14px] font-extrabold leading-snug">
              {postTitle(post)}
            </p>
            <p className="mt-1 shrink-0 truncate text-[10px] font-semibold opacity-70">
              {status.label}
              {formatOf(post) ? ` · ${formatOf(post).label}` : ""}
            </p>
            {postLinks(post).length > 0 ? (
              <p className="mt-1 shrink-0 truncate text-[9px] font-semibold opacity-65">
                {linkDisplayText(postLinks(post)[0])}
                {postLinks(post).length > 1 ? ` +${postLinks(post).length - 1}` : ""}
              </p>
            ) : null}
            {post.caption && post.caption !== post.title ? (
              <p className="mt-1.5 min-h-0 line-clamp-2 overflow-hidden text-ellipsis text-[11px] leading-snug opacity-85">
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
    <AuthGate allowedRoles={["vendor", "coordinator", "admin"]}>
      <SocialPlannerInner />
    </AuthGate>
  );
}

function SocialPlannerInner() {
  const { user } = useAuth();
  const ownerKey = user?.vendorId || user?.id;
  const postsEndpoint = user?.vendorId
    ? `/api/vendors/${user.vendorId}/social_posts`
    : "/api/social_posts";
  const backHref =
    user?.role === "admin"
      ? "/admin"
      : user?.role === "coordinator"
      ? "/coordinator-dashboard"
      : "/dashboard";
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState("todo");
  const [postsView, setPostsView] = useState(() => {
    if (typeof window === "undefined") return "stickies";
    try {
      const saved = window.localStorage.getItem("vehndr-social-posts-view");
      return saved === "table" || saved === "stickies" ? saved : "stickies";
    } catch {
      return "stickies";
    }
  });
  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedKey, setSelectedKey] = useState(() => toLocalDateKey(new Date()));
  const [usingLocal, setUsingLocal] = useState(false);
  /** Which sticky is showing when a day has more than one post */
  const [dayFlip, setDayFlip] = useState({});
  const [captionCopied, setCaptionCopied] = useState(false);
  const [pickerPanel, setPickerPanel] = useState(null); // "date" | "time" | null
  const [pickerMonth, setPickerMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [typedTime, setTypedTime] = useState("");
  const [typedTimeError, setTypedTimeError] = useState(null);
  const [captureFilters, setCaptureFilters] = useState({
    title: "",
    format: "",
    status: "",
    description: "",
    date: "",
    dateSort: "newest",
  });
  const [showDateSortMenu, setShowDateSortMenu] = useState(false);

  const loadPosts = useCallback(async () => {
    if (!ownerKey) return;
    try {
      setLoading(true);
      setError(null);
      const data = await api(postsEndpoint);
      setUsingLocal(false);
      setPosts(sortPosts((data.posts || []).map(withNormalizedStatus)));
    } catch (err) {
      console.error(err);
      // Live API doesn't have Social Planner yet — use this device for now
      const local = readLocalPosts(ownerKey);
      setUsingLocal(true);
      setPosts(sortPosts(local));
      setError(null);
    } finally {
      setLoading(false);
    }
  }, [ownerKey, postsEndpoint]);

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

  const visiblePosts = useMemo(() => {
    const filtered = (posts || []).filter((post) => {
      const group = statusOf(post).group;
      if (filter === "todo") return group === "todo";
      if (filter === "in_progress") return group === "in_progress";
      if (filter === "complete") return group === "complete";
      return true;
    });
    // Left → right by due date (soonest first)
    return [...filtered].sort((a, b) => {
      const dateA = postDateKey(a) || "";
      const dateB = postDateKey(b) || "";
      const dateCmp = dateA.localeCompare(dateB);
      if (dateCmp !== 0) return dateCmp;
      const timeA = postTimeKey(a) || "00:00";
      const timeB = postTimeKey(b) || "00:00";
      return timeA.localeCompare(timeB);
    });
  }, [posts, filter]);

  const captureRows = useMemo(() => {
    const titleQ = captureFilters.title.trim().toLowerCase();
    const formatQ = captureFilters.format.trim().toLowerCase();
    const statusQ = (captureFilters.status || "").trim().toLowerCase();
    const descQ = captureFilters.description.trim().toLowerCase();
    const dateQ = (captureFilters.date || "").trim().toLowerCase();
    const newestFirst = (captureFilters.dateSort || "newest") !== "oldest";

    const filtered = (posts || []).filter((post) => {
      const title = postTitle(post).toLowerCase();
      const formatLabel = (formatOf(post)?.label || post.format || "").toLowerCase();
      const statusLabel = statusOf(post).label.toLowerCase();
      const description = (post.caption || "").toLowerCase();
      const date = (postDateKey(post) || "").toLowerCase();
      const dateNumeric = formatDateNumeric(postDateKey(post)).toLowerCase();

      if (titleQ && !title.includes(titleQ)) return false;
      if (formatQ && formatQ !== "all" && !formatLabel.includes(formatQ)) return false;
      if (statusQ && statusQ !== "all" && !statusLabel.includes(statusQ)) return false;
      if (descQ && !description.includes(descQ)) return false;
      if (dateQ && !date.includes(dateQ) && !dateNumeric.includes(dateQ)) return false;
      return true;
    });

    return [...filtered].sort((a, b) => {
      const dateA = postDateKey(a) || "";
      const dateB = postDateKey(b) || "";
      const dateCmp = dateA.localeCompare(dateB);
      if (dateCmp !== 0) return newestFirst ? -dateCmp : dateCmp;
      const timeA = postTimeKey(a) || "00:00";
      const timeB = postTimeKey(b) || "00:00";
      const timeCmp = timeA.localeCompare(timeB);
      return newestFirst ? -timeCmp : timeCmp;
    });
  }, [posts, captureFilters]);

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
      links:
        postLinks(post).length > 0
          ? postLinks(post).map((l) => ({ label: l.label || "", url: l.url }))
          : [emptyLinkRow()],
      status: normalizeStatusId(post.status || "idea"),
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
    writeLocalPosts(ownerKey, nextPosts);
    setPosts(sortPosts(nextPosts));
    setUsingLocal(true);
  };

  const savePost = async (e) => {
    e.preventDefault();
    if (!ownerKey || saving) return;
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
      status: normalizeStatusId(form.status || "idea"),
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
            `${postsEndpoint}/${editingId}`,
            { method: "PATCH", body }
          );
          setPosts((prev) =>
            sortPosts(prev.map((p) => (p.id === editingId ? updated : p)))
          );
          setSelectedKey(postDateKey(updated) || form.plannedOn);
        } else {
          const created = await api(postsEndpoint, {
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
    if (!ownerKey) return;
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
        `${postsEndpoint}/${post.id}`,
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

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm());
    setPickerPanel(null);
    setCaptionCopied(false);
  };

  const copyFormCaption = async () => {
    const ok = await copyCaptionText(form.caption);
    if (!ok) {
      setError("Couldn’t copy caption. Try selecting the text instead.");
      return;
    }
    setCaptionCopied(true);
    window.setTimeout(() => setCaptionCopied(false), 1800);
  };

  const insertCaptionEmoji = (emoji) => {
    setForm((prev) => ({
      ...prev,
      caption: `${prev.caption || ""}${emoji}`,
    }));
  };

  const deletePost = async (post) => {
    if (!ownerKey || !post?.id) return;
    if (!window.confirm("Delete this post? This can’t be undone.")) return;

    const applyLocal = () => {
      persistLocal(posts.filter((p) => p.id !== post.id));
    };

    if (usingLocal || String(post.id).startsWith("local-")) {
      applyLocal();
      if (editingId === post.id) closeForm();
      return;
    }

    try {
      setError(null);
      await api(`${postsEndpoint}/${post.id}`, {
        method: "DELETE",
      });
      setPosts((prev) => prev.filter((p) => p.id !== post.id));
      if (editingId === post.id) closeForm();
    } catch (err) {
      console.error(err);
      applyLocal();
      if (editingId === post.id) closeForm();
    }
  };

  const duplicatePost = async (post) => {
    if (!ownerKey || !post || saving) return;

    const baseTitle = (post.title || postTitle(post) || "").trim();
    const fields = {
      title: baseTitle ? `${baseTitle} (copy)` : null,
      caption: (post.caption || "").trim() || baseTitle || "Untitled post",
      plannedOn: postDateKey(post) || selectedKey || toLocalDateKey(new Date()),
      plannedTime: postTimeKey(post) || null,
      noteColor: noteColorOf(post).id,
      format: post.format || null,
      platforms: Array.isArray(post.platforms) ? [...post.platforms] : [],
      links: cleanLinks(postLinks(post)),
      status: normalizeStatusId(post.status || "idea"),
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
        const created = makeLocalPost(fields);
        persistLocal([created, ...posts]);
        setSelectedKey(fields.plannedOn);
        openEdit(created);
      };

      if (usingLocal || String(post.id).startsWith("local-")) {
        saveLocally();
        return;
      }

      try {
        const created = await api(postsEndpoint, {
          method: "POST",
          body,
        });
        setPosts((prev) => sortPosts([withNormalizedStatus(created), ...prev]));
        setSelectedKey(postDateKey(created) || fields.plannedOn);
        openEdit(withNormalizedStatus(created));
      } catch (err) {
        console.error(err);
        saveLocally();
      }
    } catch (err) {
      console.error(err);
      setError(err?.message || "Could not copy post");
    } finally {
      setSaving(false);
    }
  };

  const duplicateFromForm = () => {
    const title = form.title.trim();
    const caption = form.caption.trim() || title;
    if ((!caption && !title) || !form.plannedOn) {
      setError("Add a title or caption and a date before copying.");
      return;
    }
    duplicatePost({
      id: editingId || "form-draft",
      title: title || null,
      caption,
      plannedOn: form.plannedOn,
      planned_on: form.plannedOn,
      plannedTime: form.plannedTime || null,
      planned_time: form.plannedTime || null,
      noteColor: form.noteColor,
      note_color: form.noteColor,
      format: form.format || null,
      platforms: form.platforms,
      links: form.links,
      status: form.status || "idea",
    });
  };

  const selectDay = (day) => {
    const key = toLocalDateKey(day);
    setSelectedKey(key);
    setCurrentMonth(new Date(day.getFullYear(), day.getMonth(), 1));
  };

  const renderPostCard = (post) => {
    const posted = isPostedStatus(post.status);
    const actionBtn =
      "inline-flex h-8 w-full items-center justify-center rounded-[10px] border border-black/10 bg-white/70 px-2 text-[11px] font-semibold text-[var(--gray-800)] shadow-[0_1px_2px_rgba(40,35,30,0.06)] backdrop-blur-sm transition hover:bg-white disabled:opacity-50";
    return (
      <div key={post.id} className="w-[200px] flex-shrink-0 space-y-2">
        <StickyNote
          post={post}
          showDate
          onClick={() => openEdit(post)}
          className="!max-w-none rounded-[4px]"
        />
        <div className="grid grid-cols-2 gap-1.5 px-0.5">
          <button type="button" onClick={() => openEdit(post)} className={actionBtn}>
            Edit
          </button>
          <button
            type="button"
            onClick={() => duplicatePost(post)}
            disabled={saving}
            className={actionBtn}
          >
            Copy
          </button>
          {!posted ? (
            <button
              type="button"
              onClick={() => markPosted(post)}
              className="inline-flex h-8 w-full items-center justify-center rounded-[10px] border border-black/15 bg-[var(--gray-900)] px-2 text-[11px] font-semibold text-white shadow-[0_1px_2px_rgba(40,35,30,0.1)] transition hover:bg-black"
            >
              Mark posted
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => deletePost(post)}
            className={`${actionBtn} text-red-600 hover:bg-red-50 ${posted ? "col-span-2" : ""}`}
          >
            Delete
          </button>
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className={`${CLAY_BG} flex items-center justify-center pb-8`} style={PLANNER_PAGE_BG}>
        <div className="animate-pulse-soft">
          <div className="vehndr-glass-panel relative !w-16 !h-16 !rounded-[22px]" />
        </div>
      </div>
    );
  }

  const todayKey = toLocalDateKey(new Date());

  return (
    <div className={`${CLAY_BG} pb-8`} style={PLANNER_PAGE_BG}>
      <header className="sticky top-0 z-30 border-b border-white/50 bg-white/70 backdrop-blur-xl px-4 pt-12 pb-4 safe-area-top">
        <div className="mx-auto flex w-full max-w-lg items-center gap-3 lg:max-w-6xl">
          <Link
            href={backHref}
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

      <div className="mx-auto w-full max-w-lg space-y-4 px-4 py-5 sm:px-5 lg:max-w-6xl">
        {usingLocal ? (
          <div className="vehndr-glass-panel relative !rounded-[20px] px-3.5 py-2.5">
            <p className="relative z-[1] text-center text-[12px] text-[var(--gray-600)]">
              Saving on this device for now (server planner not live yet).
            </p>
          </div>
        ) : null}

        <div className="relative overflow-hidden rounded-[28px] p-1 sm:p-1.5">
          {/* Frosted glass calendar — transparent so page background shows through */}
          <div
            className="relative z-10 overflow-hidden rounded-[22px] border border-white/60 px-3 pb-4 pt-4 sm:px-4"
            style={{
              background: "rgba(255,255,255,0.22)",
              backdropFilter: "blur(18px) saturate(1.35)",
              WebkitBackdropFilter: "blur(18px) saturate(1.35)",
              boxShadow:
                "inset 0 1px 0 rgba(255,255,255,0.7), 0 10px 28px rgba(80,90,120,0.12)",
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
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-black/10 bg-white/45 text-[var(--gray-700)] backdrop-blur-md"
                aria-label="Previous month"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <h2 className="text-center text-[22px] font-semibold tracking-tight text-[var(--gray-900)] sm:text-[26px]">
                {MONTH_NAMES[currentMonth.getMonth()].toUpperCase()}
                <span className="ml-2 text-[12px] font-medium tracking-wide text-[var(--gray-500)] sm:text-[13px]">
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
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-black/10 bg-white/45 text-[var(--gray-700)] backdrop-blur-md"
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

            <div className="mb-0 grid grid-cols-7 border-b border-black/10">
              {["S", "M", "T", "W", "Th", "F", "S"].map((day, i) => (
                <div
                  key={`${day}-${i}`}
                  className="py-1.5 text-center text-[10px] font-semibold tracking-wide text-[var(--gray-800)]"
                >
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 border-l border-t border-black/10 auto-rows-[108px] sm:auto-rows-[128px] lg:auto-rows-[140px]">
              {calendarDays.map((day, index) => {
                if (!day) {
                  return (
                    <div
                      key={`empty-${index}`}
                      className="h-full border-b border-r border-black/10 bg-transparent"
                    />
                  );
                }
                const dateStr = toLocalDateKey(day);
                const dayPosts = postsByDate.get(dateStr) || [];
                const isToday = dateStr === todayKey;
                const isSelected = dateStr === selectedKey;
                const flipIndex =
                  dayPosts.length > 0
                    ? (dayFlip[dateStr] || 0) % dayPosts.length
                    : 0;
                const activePost = dayPosts[flipIndex] || null;
                const peekCount = Math.min(2, Math.max(0, dayPosts.length - 1));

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
                    className={`relative h-full overflow-hidden border-b border-r border-black/10 p-0.5 text-left transition sm:p-1 cursor-pointer ${
                      isSelected
                        ? "bg-white/45"
                        : isToday
                          ? "bg-white/30"
                          : "bg-transparent hover:bg-white/25"
                    }`}
                  >
                    <button
                      type="button"
                      aria-label={`Add post on ${dateStr}`}
                      title="Add post"
                      onClick={(e) => {
                        e.stopPropagation();
                        selectDay(day);
                        openCreate(dateStr);
                      }}
                      className="absolute left-1 top-1 z-[8] inline-flex h-[16px] w-[16px] items-center justify-center rounded-[5px] border border-black/15 bg-white/85 text-[var(--gray-700)] shadow-[0_1px_2px_rgba(40,35,30,0.06)] transition hover:bg-white hover:scale-105"
                    >
                      <svg
                        className="h-[9px] w-[9px]"
                        viewBox="0 0 12 12"
                        fill="none"
                        aria-hidden
                      >
                        <path
                          d="M6 2.25v7.5M2.25 6h7.5"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                        />
                      </svg>
                    </button>

                    <span
                      className={`absolute right-1 top-1 z-[7] text-[11px] font-semibold leading-none ${
                        isToday
                          ? "inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--gray-900)] px-1 text-[10px] text-white"
                          : "text-[var(--gray-900)]"
                      }`}
                    >
                      {day.getDate()}
                    </span>

                    {activePost ? (
                      <div className="absolute inset-x-0.5 bottom-0.5 top-[22px] z-[4] flex min-h-0 flex-col items-center overflow-hidden">
                        <div
                          className="relative flex min-h-0 w-full flex-1 items-center justify-center overflow-visible px-0.5"
                          onClick={(e) => {
                            e.stopPropagation();
                            selectDay(day);
                            openEdit(activePost);
                          }}
                        >
                          {/* Soft paper peeks — no full stickies behind (keeps cell tidy) */}
                          {Array.from({ length: peekCount }).map((_, i) => {
                            const depth = peekCount - i;
                            return (
                              <div
                                key={`peek-${dateStr}-${depth}`}
                                aria-hidden
                                className="pointer-events-none absolute left-1/2 top-1/2 h-[66%] w-[66%] max-h-[44px] max-w-[48px] rounded-[4px] border border-black/10 bg-white/70"
                                style={{
                                  transform: `translate(calc(-50% + ${depth * 3}px), calc(-54% + ${depth * 2}px)) rotate(${depth * 4}deg)`,
                                  zIndex: depth,
                                }}
                              />
                            );
                          })}

                          <div
                            className="relative z-[5] mb-0.5 w-[72%] max-h-[44px] max-w-[52px] sm:max-h-[52px] sm:max-w-[60px] lg:max-h-[58px] lg:max-w-[68px]"
                            style={{
                              filter: "drop-shadow(1px 2px 4px rgba(30,40,80,0.2))",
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

                        {/* Fixed gap under sticky — status always the same distance away */}
                        <div className="relative z-[6] mt-0.5 flex w-full flex-shrink-0 flex-col items-center gap-0.5 px-0.5">
                          <span
                            className="inline-flex max-w-full items-center gap-0.5 truncate rounded-full px-1 py-0.5 text-[6px] font-bold leading-none"
                            style={{
                              backgroundColor: statusOf(activePost).bg,
                              color: statusOf(activePost).ink,
                            }}
                            title={statusOf(activePost).label}
                          >
                            <span
                              className="h-1.5 w-1.5 flex-shrink-0 rounded-full"
                              style={{ backgroundColor: statusOf(activePost).dot }}
                              aria-hidden
                            />
                            <span className="truncate">{statusOf(activePost).label}</span>
                          </span>

                          {dayPosts.length > 1 ? (
                            <button
                              type="button"
                              aria-label="Show next sticky note"
                              onClick={cycleDayNote}
                              className="inline-flex items-center gap-1 rounded-full bg-white/85 px-1.5 py-0.5 text-[7px] font-semibold text-[var(--gray-700)]"
                            >
                              Next note
                            </button>
                          ) : (
                            <span className="h-[14px] w-px opacity-0" aria-hidden />
                          )}
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>

            <p className="mt-3 text-center text-[11px] text-[var(--gray-500)]">
              Tap + to add · tap a sticky to edit · Next note to flip a stack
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

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="px-1 text-[10px] font-bold uppercase tracking-widest text-[var(--gray-400)]">
            Your posts
          </p>
          <div
            className="inline-flex rounded-full border border-black/10 bg-white/55 p-0.5 backdrop-blur-md"
            role="group"
            aria-label="Choose post view"
          >
            {[
              { id: "stickies", label: "Stickies" },
              { id: "table", label: "Table" },
            ].map((opt) => {
              const on = postsView === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setPostsView(opt.id);
                    try {
                      window.localStorage.setItem("vehndr-social-posts-view", opt.id);
                    } catch {
                      /* ignore */
                    }
                  }}
                  className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition ${
                    on
                      ? "bg-[var(--gray-900)] text-white shadow-sm"
                      : "text-[var(--gray-600)] hover:text-[var(--gray-900)]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {postsView === "stickies" ? (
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
        ) : null}

        {error ? (
          <div className="vehndr-glass-panel relative !rounded-[20px] px-3 py-2.5">
            <p className="relative z-[1] text-center text-sm text-red-700">{error}</p>
          </div>
        ) : null}

        {postsView === "stickies" ? (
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
              <div className="-mx-4 flex gap-6 overflow-x-auto px-4 pb-2 [-webkit-overflow-scrolling:touch] [scrollbar-width:thin]">
                {visiblePosts.map(renderPostCard)}
              </div>
            )}
          </div>
        ) : (
          <div className="vehndr-glass-panel relative overflow-hidden !rounded-[10px] lg:!rounded-[12px]">
            <div className="relative z-[1] px-3 pt-3 pb-2 sm:px-4">
              <p className="text-[13px] text-[var(--gray-500)]">
                Filter columns · type a date or use the sort icon.
              </p>
            </div>
            <div className="relative z-[1] w-full overflow-x-auto lg:overflow-visible">
              <table className="w-full table-fixed border-collapse text-left">
                <colgroup>
                  <col className="w-[18%]" />
                  <col className="w-[16%]" />
                  <col className="w-[20%]" />
                  <col className="w-[16%]" />
                  <col className="w-[30%]" />
                </colgroup>
                <thead>
                  <tr className="border-y border-black/5 bg-white/40">
                    {[
                      { key: "status", label: "Status" },
                      { key: "date", label: "Date" },
                      { key: "title", label: "Title" },
                      { key: "format", label: "Format" },
                      { key: "description", label: "Description" },
                    ].map((col) => (
                      <th
                        key={col.key}
                        className="box-border px-3 py-2.5 align-bottom text-[11px] font-bold uppercase tracking-wide text-[var(--gray-500)]"
                      >
                        <div className="mb-1.5 flex items-center gap-1 leading-none">
                          {col.key === "date" ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setShowDateSortMenu((open) => !open);
                              }}
                              className="inline-flex items-center gap-1 font-bold uppercase tracking-wide text-[var(--gray-500)] hover:text-[var(--gray-800)]"
                            >
                              {col.label}
                              <svg
                                className="h-3 w-3"
                                viewBox="0 0 16 16"
                                fill="none"
                                aria-hidden
                              >
                                <path
                                  d="M4 3v10M4 13l-2-2M4 13l2-2M8 4h6M8 8h4M8 12h2"
                                  stroke="currentColor"
                                  strokeWidth="1.5"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </svg>
                            </button>
                          ) : (
                            col.label
                          )}
                        </div>
                        {col.key === "format" ? (
                          <select
                            value={captureFilters.format}
                            onChange={(e) =>
                              setCaptureFilters((prev) => ({
                                ...prev,
                                format: e.target.value,
                              }))
                            }
                            className="box-border h-8 w-full rounded-[10px] border border-black/10 bg-white/80 px-2 text-[12px] font-semibold normal-case tracking-normal text-[var(--gray-800)] outline-none"
                          >
                            <option value="">All</option>
                            {FORMATS.map((f) => (
                              <option key={f.id} value={f.label}>
                                {f.label}
                              </option>
                            ))}
                          </select>
                        ) : col.key === "status" ? (
                          <select
                            value={captureFilters.status || ""}
                            onChange={(e) =>
                              setCaptureFilters((prev) => ({
                                ...prev,
                                status: e.target.value,
                              }))
                            }
                            className="box-border h-8 w-full rounded-[10px] border border-black/10 bg-white/80 px-2 text-[12px] font-semibold normal-case tracking-normal text-[var(--gray-800)] outline-none"
                          >
                            <option value="">All</option>
                            {STATUSES.map((s) => (
                              <option key={s.id} value={s.label}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                        ) : col.key === "date" ? (
                          <div className="relative">
                            <input
                              type="search"
                              value={captureFilters.date || ""}
                              onChange={(e) =>
                                setCaptureFilters((prev) => ({
                                  ...prev,
                                  date: e.target.value,
                                }))
                              }
                              placeholder="MM/DD/YYYY"
                              className="box-border h-8 w-full rounded-[10px] border border-black/10 bg-white/80 px-2 text-[12px] font-medium normal-case tracking-normal text-[var(--gray-800)] outline-none placeholder:text-[var(--gray-400)]"
                            />
                            {showDateSortMenu ? (
                              <div className="absolute left-0 top-[calc(100%+4px)] z-30 min-w-[10.5rem] overflow-hidden rounded-[12px] border border-black/10 bg-white shadow-[0_8px_24px_rgba(40,35,30,0.16)]">
                                {[
                                  { id: "newest", label: "Newest first" },
                                  { id: "oldest", label: "Oldest first" },
                                ].map((opt) => {
                                  const on = (captureFilters.dateSort || "newest") === opt.id;
                                  return (
                                    <button
                                      key={opt.id}
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setCaptureFilters((prev) => ({
                                          ...prev,
                                          dateSort: opt.id,
                                        }));
                                        setShowDateSortMenu(false);
                                      }}
                                      className={`flex w-full items-center whitespace-nowrap px-3 py-2 text-left text-[12px] font-semibold normal-case tracking-normal ${
                                        on
                                          ? "bg-[var(--gray-100)] text-[var(--gray-900)]"
                                          : "text-[var(--gray-700)] hover:bg-[var(--gray-50)]"
                                      }`}
                                    >
                                      {opt.label}
                                    </button>
                                  );
                                })}
                              </div>
                            ) : null}
                          </div>
                        ) : (
                          <input
                            type="search"
                            value={captureFilters[col.key]}
                            onChange={(e) =>
                              setCaptureFilters((prev) => ({
                                ...prev,
                                [col.key]: e.target.value,
                              }))
                            }
                            placeholder="Filter…"
                            className="box-border h-8 w-full rounded-[10px] border border-black/10 bg-white/80 px-2 text-[12px] font-medium normal-case tracking-normal text-[var(--gray-800)] outline-none placeholder:text-[var(--gray-400)]"
                          />
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {captureRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-3 py-8 text-center text-[13px] text-[var(--gray-500)]"
                      >
                        No matching posts yet.
                      </td>
                    </tr>
                  ) : (
                    captureRows.map((post) => {
                      const format = formatOf(post);
                      const status = statusOf(post);
                      return (
                        <tr
                          key={`capture-${post.id}`}
                          className="border-b border-black/5 hover:bg-white/35 cursor-pointer"
                          onClick={() => openEdit(post)}
                        >
                          <td className="box-border px-3 py-2.5 align-middle text-[12px]">
                            <span
                              className="inline-flex max-w-full items-center gap-1.5 truncate rounded-full px-2 py-0.5 text-[11px] font-semibold"
                              style={{ backgroundColor: status.bg, color: status.ink }}
                            >
                              <span
                                className="h-1.5 w-1.5 flex-shrink-0 rounded-full"
                                style={{ backgroundColor: status.dot }}
                              />
                              {status.label}
                            </span>
                          </td>
                          <td className="box-border px-3 py-2.5 align-middle text-[12px] font-semibold text-[var(--gray-800)]">
                            <span className="block truncate">
                              {formatDateNumeric(postDateKey(post)) || "—"}
                            </span>
                          </td>
                          <td className="box-border px-3 py-2.5 align-middle text-[13px] font-semibold text-[var(--gray-900)]">
                            <span className="line-clamp-2 break-words">{postTitle(post)}</span>
                          </td>
                          <td className="box-border px-3 py-2.5 align-middle text-[12px]">
                            {format ? (
                              <span
                                className="inline-flex max-w-full truncate rounded-full px-2 py-0.5 text-[11px] font-semibold"
                                style={{ backgroundColor: format.bg, color: format.ink }}
                              >
                                {format.label}
                              </span>
                            ) : (
                              <span className="text-[var(--gray-400)]">—</span>
                            )}
                          </td>
                          <td className="box-border px-3 py-2.5 align-middle text-[12px] text-[var(--gray-600)]">
                            <span className="line-clamp-2 break-words">
                              {(post.caption || "").trim() || "—"}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <div className="relative z-[1] flex items-center justify-center py-2.5">
              <button
                type="button"
                onClick={() => openCreate()}
                aria-label="Add content"
                title="Add content"
                className="relative inline-flex h-7 w-7 items-center justify-center overflow-hidden rounded-full border border-white/25 text-white shadow-[0_2px_6px_rgba(0,0,0,0.28)] transition hover:scale-110"
                style={{
                  background: "linear-gradient(180deg, #3a3a3a 0%, #111 55%, #000 100%)",
                }}
              >
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-x-[18%] top-[2px] h-[45%] rounded-full bg-gradient-to-b from-white/40 to-transparent"
                />
                <svg
                  className="relative z-[1] h-[11px] w-[11px]"
                  viewBox="0 0 12 12"
                  fill="none"
                  aria-hidden
                >
                  <path
                    d="M6 1.75v8.5M1.75 6h8.5"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>
          </div>
        )}
      </div>

      {showForm ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] pt-[max(2.5rem,env(safe-area-inset-top,0px))] backdrop-blur-sm sm:items-center sm:px-5 sm:pb-6 sm:pt-10">
          <form
            onSubmit={savePost}
            className="vehndr-glass-panel relative flex w-full max-w-md flex-col !rounded-[28px]"
            style={{
              maxHeight: "min(86dvh, 720px)",
              overflow: "hidden",
            }}
          >
            <div className="relative z-[1] flex min-h-0 flex-1 flex-col">
              <div className="flex flex-shrink-0 items-start justify-between gap-3 border-b border-black/5 px-5 pb-3 pt-5">
                <h2 className="text-[18px] font-bold text-[var(--gray-900)]">
                  {editingId ? "Edit post" : "New post"}
                </h2>
                <div className="mt-0.5 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={duplicateFromForm}
                    disabled={saving}
                    className="text-[12px] font-semibold text-[var(--gray-700)] disabled:opacity-50"
                  >
                    Copy
                  </button>
                  {editingId ? (
                    <button
                      type="button"
                      onClick={() => {
                        const post = posts.find((p) => p.id === editingId);
                        if (post) deletePost(post);
                      }}
                      className="text-[12px] font-semibold text-red-600"
                    >
                      Delete
                    </button>
                  ) : null}
                </div>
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
                <div className="mb-1.5 mt-3 flex items-center justify-between gap-2">
                  <label className="text-[12px] font-semibold text-[var(--gray-500)]">
                    Caption
                  </label>
                  <button
                    type="button"
                    onClick={copyFormCaption}
                    disabled={!form.caption.trim()}
                    className="clay-btn !h-8 !rounded-full !px-3 text-[11px] font-semibold disabled:opacity-40"
                  >
                    <span className="relative z-[1]">
                      {captionCopied ? "Copied!" : "Copy caption"}
                    </span>
                  </button>
                </div>
                <div className="-mx-1 mb-2 flex gap-1.5 overflow-x-auto px-1 pb-1 [-webkit-overflow-scrolling:touch] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {CAPTION_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => insertCaptionEmoji(emoji)}
                      className="inline-flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full border border-black/8 bg-white/70 text-[16px] transition hover:bg-white hover:scale-105"
                      aria-label={`Add ${emoji} to caption`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
                <textarea
                  value={form.caption}
                  onChange={(e) => setForm((prev) => ({ ...prev, caption: e.target.value }))}
                  rows={4}
                  placeholder="What do you want to say? (optional if you added a title)"
                  className="w-full min-h-[88px] resize-y whitespace-pre-wrap px-3.5 py-3 text-[14px] leading-relaxed text-[var(--gray-900)] outline-none placeholder:text-[var(--gray-400)]"
                />
                <p className="mt-1.5 text-[11px] text-[var(--gray-400)]">
                  Swipe emojis · tap to add · line breaks stay when you copy
                </p>
                <p className="mb-1.5 mt-3 text-[12px] font-semibold text-[var(--gray-500)]">
                  Website links
                </p>
                <div className="space-y-2">
                  {(form.links.length > 0 ? form.links : [emptyLinkRow()]).map((link, index) => {
                    const row = link && typeof link === "object" ? link : emptyLinkRow();
                    const hasContent = Boolean(
                      String(row.label || "").trim() || String(row.url || "").trim()
                    );
                    return (
                      <div key={`link-${index}`} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={row.label || ""}
                          onChange={(e) => {
                            const value = e.target.value;
                            setForm((prev) => {
                              const base = prev.links.length ? prev.links : [emptyLinkRow()];
                              const next = base.map((item, i) =>
                                i === index
                                  ? {
                                      label: value,
                                      url:
                                        item && typeof item === "object"
                                          ? item.url || ""
                                          : "",
                                    }
                                  : item
                              );
                              return { ...prev, links: next };
                            });
                          }}
                          placeholder="Label"
                          className="w-[30%] min-w-[72px] flex-shrink-0 px-2.5 py-2.5 text-[13px] font-semibold text-[var(--gray-900)] outline-none placeholder:text-[var(--gray-400)]"
                        />
                        <input
                          type="url"
                          value={row.url || ""}
                          onChange={(e) => {
                            const value = e.target.value;
                            setForm((prev) => {
                              const base = prev.links.length ? prev.links : [emptyLinkRow()];
                              const next = base.map((item, i) =>
                                i === index
                                  ? {
                                      label:
                                        item && typeof item === "object"
                                          ? item.label || ""
                                          : "",
                                      url: value,
                                    }
                                  : item
                              );
                              return { ...prev, links: next };
                            });
                          }}
                          placeholder="https://…"
                          className="min-w-0 flex-1 px-2.5 py-2.5 text-[14px] text-[var(--gray-900)] outline-none placeholder:text-[var(--gray-400)]"
                        />
                        {(form.links.length > 1 || hasContent) && (
                          <button
                            type="button"
                            onClick={() =>
                              setForm((prev) => {
                                const next = prev.links.filter((_, i) => i !== index);
                                return {
                                  ...prev,
                                  links: next.length ? next : [emptyLinkRow()],
                                };
                              })
                            }
                            className="clay-btn !h-9 !rounded-full !px-2.5 text-[11px] font-semibold"
                            aria-label="Remove link"
                          >
                            <span className="relative z-[1]">×</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      links: [
                        ...(prev.links.length ? prev.links : [emptyLinkRow()]),
                        emptyLinkRow(),
                      ],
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
                      status: form.status || "idea",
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

              <div className="flex flex-shrink-0 gap-2 border-t border-black/5 bg-white/70 px-5 pt-3 pb-[max(0.85rem,env(safe-area-inset-bottom,0px))] backdrop-blur-md">
                <button
                  type="button"
                  onClick={closeForm}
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
