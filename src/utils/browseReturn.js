const KEY = "vehndr:browseReturn";

/** Remember the home browse URL so store Back can return there. */
export function setBrowseReturn(href) {
  try {
    if (typeof window === "undefined") return;
    if (!href || typeof href !== "string") return;
    sessionStorage.setItem(KEY, href);
  } catch {
    /* private mode / blocked storage */
  }
}

/** Home browse URL, or null if unknown / not a home path. */
export function getBrowseReturn() {
  try {
    if (typeof window === "undefined") return null;
    const value = sessionStorage.getItem(KEY);
    if (!value || !value.startsWith("/")) return null;
    // Only allow the landing page (with optional query)
    if (value === "/" || value.startsWith("/?")) return value;
    return null;
  } catch {
    return null;
  }
}
