function parseEventDate(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Cover / primary image first, then extra carousel slides (no duplicates). */
export function eventCoverImageUrls(event) {
  const cover = event?.coverImage || event?.cover_image || event?.image;
  const carousel = (event?.carouselImages || event?.carousel_images || [])
    .map((img) => (typeof img === "string" ? img : img?.url))
    .filter(Boolean);
  const urls = [];
  const add = (url) => {
    if (!url || String(url).startsWith("data:")) return;
    if (!urls.includes(url)) urls.push(url);
  };
  add(cover);
  carousel.forEach(add);
  return urls;
}

export function formatEventScheduleLine(event, timeZone = "America/Chicago") {
  const start = parseEventDate(event?.startDate ?? event?.start_date);
  if (!start) return "";
  const end = parseEventDate(event?.endDate ?? event?.end_date);
  const opts = { timeZone };
  const dateFmt = new Intl.DateTimeFormat("en-US", {
    ...opts,
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const timeFmt = new Intl.DateTimeFormat("en-US", {
    ...opts,
    hour: "numeric",
    minute: "2-digit",
  });
  const dayKey = (d) =>
    new Intl.DateTimeFormat("en-US", {
      ...opts,
      year: "numeric",
      month: "numeric",
      day: "numeric",
    }).format(d);

  const startDate = dateFmt.format(start);
  const startTime = timeFmt.format(start);
  if (!end) return `${startDate} · ${startTime}`;
  const endTime = timeFmt.format(end);
  if (dayKey(start) === dayKey(end)) {
    return `${startDate} · ${startTime} – ${endTime}`;
  }
  return `${startDate} · ${startTime} → ${dateFmt.format(end)} · ${endTime}`;
}

export function scheduleLineFromFormFields({ startDay, startTime, endDay, endTime }) {
  if (!startDay) return "";
  const st = startTime || "12:00";
  const startDate = `${startDay}T${st.length === 5 ? st : "12:00"}`;
  let endDate = null;
  if (endDay) {
    const et = endTime || st || "12:00";
    endDate = `${endDay}T${et.length === 5 ? et : "12:00"}`;
  }
  return formatEventScheduleLine({ startDate, endDate });
}