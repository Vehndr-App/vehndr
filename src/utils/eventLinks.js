const MARKER = "[[vehndr-links]]";

export const LINK_ICONS = ["🔗", "🎁", "🎵", "📍", "🅿️", "👗", "🎟️", "🍽️", "📸", "💬", "🛒", "ℹ️"];

export function suggestLinkIcon(url) {
  const text = String(url || "").toLowerCase();
  if (/spotify|music\.apple|soundcloud|playlist/.test(text)) return "🎵";
  if (/maps\.google|maps\.apple|goo\.gl\/maps|parking/.test(text)) return "📍";
  if (/amazon|registry|gift/.test(text)) return "🎁";
  if (/instagram|tiktok|photos/.test(text)) return "📸";
  if (/ticket|eventbrite/.test(text)) return "🎟️";
  return "🔗";
}

export function normalizeEventLink(link) {
  const rawUrl = String(link?.url || "").trim().replace(/\s+/g, "");
  if (!rawUrl) return null;
  const url = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
  try {
    const parsed = new URL(url);
    if (!["http:", "https:"].includes(parsed.protocol)) return null;
    if (!parsed.hostname || !parsed.hostname.includes(".")) return null;
  } catch (_) {
    return null;
  }
  const icon = LINK_ICONS.includes(link?.icon) ? link.icon : suggestLinkIcon(url);
  const title = String(link?.title || "").trim().slice(0, 40);
  return { url, title, icon };
}

export function normalizeEventLinks(links) {
  return (Array.isArray(links) ? links : []).map(normalizeEventLink).filter(Boolean).slice(0, 3);
}

export function unpackEventLinks(event) {
  if (!event || typeof event !== "object") return event;
  const raw = String(event.description || "");
  const markerAt = raw.indexOf(MARKER);
  let description = raw;
  let links = Array.isArray(event.customLinks) ? event.customLinks : [];
  if (markerAt !== -1) {
    description = raw.slice(0, markerAt).trim();
    if (!links.length) {
      try {
        links = JSON.parse(raw.slice(markerAt + MARKER.length).trim());
      } catch (_) {
        links = [];
      }
    }
  }
  return {
    ...event,
    description,
    customLinks: normalizeEventLinks(links),
  };
}

export function packEventDescription(description, links) {
  const clean = unpackEventLinks({ description }).description.trim();
  const normalized = normalizeEventLinks(links);
  if (!normalized.length) return clean || null;
  return `${clean}${clean ? "\n\n" : ""}${MARKER}${JSON.stringify(normalized)}`;
}

export function unpackEventList(data) {
  if (Array.isArray(data)) return data.map(unpackEventLinks);
  if (Array.isArray(data?.events)) return { ...data, events: data.events.map(unpackEventLinks) };
  return data;
}
