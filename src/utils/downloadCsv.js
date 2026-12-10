/**
 * Save/share a CSV in a way that works on desktop and phones
 * (iOS Safari / Capacitor WebView often ignore <a download>).
 */
export async function downloadCsv(filename, csvContent) {
  const safeName = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  // BOM helps Excel open UTF-8 correctly
  const withBom = `\uFEFF${csvContent}`;
  const blob = new Blob([withBom], { type: "text/csv;charset=utf-8;" });
  const file = new File([blob], safeName, { type: "text/csv" });

  // 1) Native share sheet (best on iPhone / Android / in-app WebView)
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    let canShareFiles = false;
    try {
      canShareFiles = typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
    } catch {
      canShareFiles = false;
    }

    if (canShareFiles) {
      try {
        await navigator.share({ files: [file], title: safeName });
        return "shared";
      } catch (err) {
        if (err?.name === "AbortError") return "cancelled";
        // fall through to other methods
      }
    }
  }

  // 2) Classic download link (desktop Chrome/Firefox/Safari)
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement("a");
    link.href = url;
    link.download = safeName;
    link.rel = "noopener";
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch {
    /* continue */
  }

  // 3) iOS / touch devices: open the file so the user can save/share from the browser
  const ua = typeof navigator !== "undefined" ? navigator.userAgent || "" : "";
  const isIOS =
    /iPad|iPhone|iPod/i.test(ua) ||
    (typeof navigator !== "undefined" && navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isTouch = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)")?.matches;

  if (isIOS || isTouch) {
    const dataUrl = `data:text/csv;charset=utf-8,${encodeURIComponent(withBom)}`;
    const opened = window.open(dataUrl, "_blank");
    if (!opened) {
      // Popup blocked — navigate this tab
      window.location.href = dataUrl;
    }
    setTimeout(() => URL.revokeObjectURL(url), 2500);
    return "opened";
  }

  setTimeout(() => URL.revokeObjectURL(url), 2500);
  return "downloaded";
}
