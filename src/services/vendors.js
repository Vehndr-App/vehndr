import { api } from "./api";
import { readFile } from "fs/promises";
import path from "path";

/** Local preview fallback when the live API can't be reached from this machine. */
async function readPreviewVendorCache() {
  if (typeof window !== "undefined") return null;
  if (process.env.NODE_ENV === "production") return null;
  try {
    const file = path.join(process.cwd(), "data", "preview-vendors-cache.json");
    const raw = await readFile(file, "utf8");
    const parsed = JSON.parse(raw);
    const vendors = Array.isArray(parsed) ? parsed : parsed?.vendors;
    return Array.isArray(vendors) ? vendors : null;
  } catch {
    return null;
  }
}

export async function listVendors(params = {}) {
  const queryParams = new URLSearchParams();
  if (params.search) queryParams.set("search", params.search);
  if (params.category) queryParams.set("category", params.category);
  if (params.eventType) queryParams.set("event_type", params.eventType);
  if (params.minPrice) queryParams.set("min_price", params.minPrice);
  if (params.maxPrice) queryParams.set("max_price", params.maxPrice);
  if (params.location) queryParams.set("location", params.location);

  const queryString = queryParams.toString();
  const url = `/api/vendors${queryString ? `?${queryString}` : ""}`;

  try {
    const res = await api(url);
    if (Array.isArray(res)) return res;
    if (Array.isArray(res?.vendors)) return res.vendors;
    if (Array.isArray(res?.data)) return res.data;
    return [];
  } catch (error) {
    console.error("Failed to fetch vendors:", error);
    const cached = await readPreviewVendorCache();
    if (cached?.length) {
      console.warn(`Using preview vendor cache (${cached.length} vendors)`);
      return cached;
    }
    return [];
  }
}

export async function getVendorProfile(vendorId) {
  const res = await api(`/api/vendors/${vendorId}`);
  return res?.vendor ?? res?.data ?? res;
}

export async function getVendorProducts(vendorId) {
  const res = await api(`/api/vendors/${vendorId}/products`);
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.products)) return res.products;
  if (Array.isArray(res?.data)) return res.data;
  return [];
}