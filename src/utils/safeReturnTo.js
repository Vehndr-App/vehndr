/** Allow in-app relative paths only (open redirect guard). */
export function safeReturnTo(value, fallback = "/buyer-dashboard") {
  if (typeof value !== "string") return fallback;
  const path = value.trim();
  if (!path.startsWith("/") || path.startsWith("//")) return fallback;
  return path;
}