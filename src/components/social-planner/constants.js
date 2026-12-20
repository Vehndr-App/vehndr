export const PLATFORMS = [
  { id: "instagram", label: "Instagram" },
  { id: "facebook", label: "Facebook" },
  { id: "tiktok", label: "TikTok" },
  { id: "youtube", label: "YouTube" },
  { id: "other", label: "Other" },
];

export const FORMATS = [
  { id: "carousel", label: "Carousel", bg: "#EDE7FF", ink: "#5B21B6" },
  { id: "talking_head_video", label: "Talking Head Video", bg: "#DCFCE7", ink: "#166534" },
  { id: "video", label: "Video", bg: "#FFEDD5", ink: "#9A3412" },
  { id: "story", label: "Story", bg: "#FCE7F3", ink: "#9F1239" },
  { id: "email", label: "Email", bg: "#E5E7EB", ink: "#374151" },
  { id: "interview", label: "Interview", bg: "#E0F2FE", ink: "#075985" },
];

export const STATUSES = [
  { id: "draft", label: "Draft", bg: "#F1F1EF", ink: "#37352F", dot: "#9B9A97" },
  { id: "to_do", label: "To Do", bg: "#FEF3C7", ink: "#92400E", dot: "#F59E0B" },
  { id: "in_progress", label: "In Progress", bg: "#E0F2FE", ink: "#075985", dot: "#0EA5E9" },
  { id: "in_review", label: "In Review", bg: "#EDE7FF", ink: "#5B21B6", dot: "#8B5CF6" },
  { id: "requires_edits", label: "Requires Edits", bg: "#FEE2E2", ink: "#991B1B", dot: "#EF4444" },
  { id: "ready", label: "Ready", bg: "#CCFBF1", ink: "#115E59", dot: "#14B8A6" },
  { id: "scheduled", label: "Scheduled", bg: "#DCFCE7", ink: "#166534", dot: "#22C55E" },
  { id: "published", label: "Published", bg: "#E5E7EB", ink: "#111827", dot: "#111827" },
];

export const DEFAULT_STATUS = "draft";

const LEGACY_STATUS_MAP = {
  planned: "draft",
  planning: "draft",
  idea: "draft",
  to_capture: "to_do",
  editing: "in_progress",
  ready_for_review: "in_review",
  needs_adjustments: "requires_edits",
  approved: "ready",
  posted: "published",
  posted_scheduled: "published",
};

export const CAPTION_EMOJIS = [
  "✨", "❤️", "🔥", "🙌", "😊", "🎉", "💯", "👏",
  "😍", "🫶", "📌", "🛍️", "📍", "🗓️", "💬", "🔗",
];

export const NOTE_COLORS = [
  { id: "blue", label: "Blue", src: "/social/sticky-note-blue.png?v=noheart2", ink: "#1a3f6b", swatch: "#d7ebff", accent: "#60A5FA" },
  { id: "yellow", label: "Yellow", src: "/social/sticky-note-yellow.png?v=noheart2", ink: "#6b5a2a", swatch: "#fff3b8", accent: "#EAB308" },
  { id: "pink", label: "Pink", src: "/social/sticky-note-pink-hot.png?v=noheart2", ink: "#8a2a5e", swatch: "#FF8AD0", accent: "#EC4899" },
  { id: "mint", label: "Mint", src: "/social/sticky-note-mint.png?v=noheart2", ink: "#2f5c4a", swatch: "#d4f5e6", accent: "#10B981" },
  { id: "lavender", label: "Lavender", src: "/social/sticky-note-lavender.png?v=noheart2", ink: "#4f3f72", swatch: "#e6dbff", accent: "#8B5CF6" },
  { id: "peach", label: "Peach", src: "/social/sticky-note-peach.png?v=noheart2", ink: "#7a4a32", swatch: "#ffe0cc", accent: "#F97316" },
];

export const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export const CLAY_BG = "clay-home-experiment relative min-h-[100dvh] bg-[#f6e9f2]";

export const PLANNER_PAGE_BG = {
  backgroundColor: "#f6e9f2",
  backgroundImage: "url(/social/planner-bg.png?v=3)",
  backgroundSize: "cover",
  backgroundPosition: "center",
  backgroundRepeat: "no-repeat",
};

export const GLASS_PANEL_STYLE = {
  background: "rgba(255,255,255,0.22)",
  backdropFilter: "blur(18px) saturate(1.35)",
  WebkitBackdropFilter: "blur(18px) saturate(1.35)",
  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.7), 0 10px 28px rgba(80,90,120,0.12)",
};

export const CAL_BAR_COLORS = [
  "#f6e27a", "#c4b5fd", "#86efac", "#f9a8d4", "#a78bfa", "#5eead4", "#fdba74",
];

export const emptyForm = () => ({
  title: "",
  caption: "",
  notes: "",
  plannedOn: "",
  plannedTime: "",
  noteColor: "blue",
  format: "",
  platforms: [],
  links: [{ label: "", url: "" }],
  status: DEFAULT_STATUS,
});

export function noteColorOf(post) {
  const id = (post.noteColor || post.note_color || "blue").toString();
  return NOTE_COLORS.find((c) => c.id === id) || NOTE_COLORS[0];
}

export function formatOf(post) {
  const id = (post.format || "").toString();
  return FORMATS.find((f) => f.id === id) || null;
}

export function normalizeStatusId(raw) {
  const id = (raw || DEFAULT_STATUS).toString();
  return LEGACY_STATUS_MAP[id] || id;
}

export function statusOf(postOrId) {
  const id = normalizeStatusId(
    typeof postOrId === "string" ? postOrId : postOrId?.status
  );
  return STATUSES.find((s) => s.id === id) || STATUSES[0];
}

export function isPublishedStatus(status) {
  return statusOf(status).id === "published";
}

export function withNormalizedStatus(post) {
  if (!post || typeof post !== "object") return post;
  return { ...post, status: normalizeStatusId(post.status) };
}

export function stickyTilt(post) {
  const seed = String(post.id || "").split("").reduce((n, ch) => n + ch.charCodeAt(0), 0);
  const tilts = [-4, -2.5, -1, 1.5, 2.5, 4];
  return tilts[seed % tilts.length];
}

export function platformLabel(id) {
  return PLATFORMS.find((p) => p.id === id)?.label || id;
}

export function toLocalDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function dateFromKey(key) {
  const d = new Date(`${key}T12:00:00`);
  return Number.isNaN(d.getTime()) ? new Date() : d;
}

export function addDays(key, amount) {
  const d = dateFromKey(key);
  d.setDate(d.getDate() + amount);
  return toLocalDateKey(d);
}

export function postDateKey(post) {
  const raw = post.plannedOn || post.planned_on;
  if (!raw) return "";
  return String(raw).slice(0, 10);
}

export function postTimeKey(post) {
  return (post.plannedTime || post.planned_time || "").toString().slice(0, 5);
}

export function postTitle(post) {
  const title = (post.title || "").trim();
  if (title) return title;
  const caption = (post.caption || "").trim();
  if (!caption) return "Untitled post";
  const firstLine = caption.split("\n")[0].trim();
  return firstLine.length > 40 ? `${firstLine.slice(0, 40)}…` : firstLine;
}

export function formatTime(value, { compact = false } = {}) {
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
  if (m === 0) {
    return d
      .toLocaleTimeString("en-US", { hour: "numeric", hour12: true })
      .replace(/\s+/g, " ");
  }
  return labeled.replace(/\s+/g, " ");
}

/** Accepts "2:30 PM", "14:30", "2pm", "2:05 a.m." → "HH:MM" or null */
export function parseTypedTime(raw) {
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

export function generateCalendarDays(currentMonth) {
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

/** Sunday-first week containing the given date key */
export function weekKeys(key) {
  const d = dateFromKey(key);
  const start = addDays(key, -d.getDay());
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function formatDate(value) {
  if (!value) return "";
  const d = new Date(`${value}T12:00:00`);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export function formatLongDate(value) {
  if (!value) return "";
  const d = new Date(`${value}T12:00:00`);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

/** MM/DD/YYYY */
export function formatDateNumeric(value) {
  if (!value) return "";
  const d = new Date(`${value}T12:00:00`);
  if (Number.isNaN(d.getTime())) return value;
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${m}/${day}/${d.getFullYear()}`;
}

export function sortPosts(list) {
  return [...list].sort((a, b) => {
    const dateCmp = postDateKey(a).localeCompare(postDateKey(b));
    if (dateCmp !== 0) return dateCmp;
    const timeA = postTimeKey(a) || "99:99";
    const timeB = postTimeKey(b) || "99:99";
    return timeA.localeCompare(timeB);
  });
}

function localStoreKey(ownerKey) {
  return `vehndr_social_posts_${ownerKey}`;
}

export function readLocalPosts(ownerKey) {
  if (typeof window === "undefined" || !ownerKey) return [];
  try {
    const raw = window.localStorage.getItem(localStoreKey(ownerKey));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(withNormalizedStatus) : [];
  } catch {
    return [];
  }
}

export function writeLocalPosts(ownerKey, posts) {
  if (typeof window === "undefined" || !ownerKey) return;
  try {
    window.localStorage.setItem(localStoreKey(ownerKey), JSON.stringify(posts));
  } catch {
    // ignore quota / private mode
  }
}

export function emptyLinkRow() {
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

export function postLinks(post) {
  const list = post?.links;
  if (!Array.isArray(list)) return [];
  return list.map(normalizeLinkItem).filter(Boolean);
}

export function cleanLinks(list) {
  return (Array.isArray(list) ? list : []).map(normalizeLinkItem).filter(Boolean);
}

export function linkDisplayText(item) {
  const link = normalizeLinkItem(item);
  if (!link) return "";
  return link.label || link.url;
}

export function makeLocalPost(fields) {
  const now = new Date().toISOString();
  return {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    title: fields.title || null,
    caption: fields.caption,
    notes: fields.notes || null,
    plannedOn: fields.plannedOn,
    plannedTime: fields.plannedTime || null,
    noteColor: fields.noteColor || "blue",
    format: fields.format || null,
    platforms: fields.platforms || [],
    links: cleanLinks(fields.links),
    status: normalizeStatusId(fields.status || DEFAULT_STATUS),
    createdAt: now,
    updatedAt: now,
    _local: true,
  };
}

/** Searches title, caption, links, format, platforms, and status. */
export function postMatchesSearch(post, query) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return true;
  const haystack = [
    post.title,
    post.caption,
    post.notes,
    formatOf(post)?.label,
    statusOf(post).label,
    ...(Array.isArray(post.platforms) ? post.platforms.map(platformLabel) : []),
    ...postLinks(post).flatMap((l) => [l.label, l.url]),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return q.split(/\s+/).every((word) => haystack.includes(word));
}

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Copy caption as plain text + HTML so line breaks survive paste. */
export async function copyCaptionText(caption) {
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
