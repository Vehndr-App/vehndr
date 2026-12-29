export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.vehndr.com").replace(/\/$/, "");

export const API_BASE = (
  process.env.API_PROXY_TARGET ||
  process.env.NEXT_PUBLIC_API_URL ||
  SITE_URL
).replace(/\/$/, "");

export async function fetchSharedList(token) {
  if (!token) return null;
  try {
    const res = await fetch(
      `${API_BASE}/api/shared/inventory_lists/${encodeURIComponent(token)}`,
      { next: { revalidate: 60 } }
    );
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

export function itemCountLabel(count) {
  const n = Number(count) || 0;
  return `${n} ${n === 1 ? "item" : "items"}`;
}

export function pickCoverImageUrl(data) {
  return data?.vendorHeroImage || data?.vendor_hero_image || null;
}

export async function coverToDataUrl(imageUrl) {
  if (!imageUrl || !imageUrl.startsWith("http")) return null;
  try {
    const imgRes = await fetch(imageUrl);
    if (!imgRes.ok) return null;
    const buf = await imgRes.arrayBuffer();
    if (buf.byteLength > 4_500_000) return null;
    const contentType = imgRes.headers.get("content-type") || "image/jpeg";
    return `data:${contentType};base64,${Buffer.from(buf).toString("base64")}`;
  } catch {
    return null;
  }
}