import { packsFromItem } from "./inventoryPackHelpers";

function statusLabel(status) {
  if (status === "need_to_buy") return "Need to buy";
  if (status === "in_stock") return "In stock";
  return "Not tracking";
}

function safeFileName(name) {
  return (name || "inventory-list")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .toLowerCase()
    .slice(0, 60) || "inventory-list";
}

function sortItemsForExport(items) {
  const rows = [...(items || [])];
  rows.sort((a, b) => {
    const ap = packsFromItem(a, [])[0]?.name || "zzz";
    const bp = packsFromItem(b, [])[0]?.name || "zzz";
    if (ap.toLowerCase() !== bp.toLowerCase()) return ap.toLowerCase().localeCompare(bp.toLowerCase());
    return (a.name || "").localeCompare(b.name || "");
  });
  return rows;
}

function itemExportLines(item, packLocations) {
  const lines = [];
  const name = item.name || "Item";
  const qty = item.quantity != null && item.quantity !== "" ? ` · Qty ${item.quantity}` : "";
  lines.push(`${name}${qty}`);
  lines.push(`   ${statusLabel(item.status)}`);
  const packs = packsFromItem(item, packLocations);
  if (packs.length) {
    lines.push(`   Labels: ${packs.map((p) => p.name).join(", ")}`);
  }
  if (item.notes) {
    String(item.notes)
      .split(/\n/)
      .forEach((note) => {
        if (note.trim()) lines.push(`   Note: ${note.trim()}`);
      });
  }
  return lines;
}

function buildDocumentLines(data, items, packLocations) {
  const sorted = sortItemsForExport(items);
  const generated = new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date());

  const header = [
    data?.name || "Inventory list",
    data?.vendorName ? `Vendor: ${data.vendorName}` : null,
    `${sorted.length} item${sorted.length === 1 ? "" : "s"}`,
    `Saved ${generated}`,
    "View only — no prices",
    "",
  ].filter((line) => line !== null);

  const body = [];
  sorted.forEach((item, index) => {
    if (index > 0) body.push("");
    body.push(...itemExportLines(item, packLocations));
  });

  return [...header, ...body];
}

function wrapCanvasLine(ctx, text, maxWidth) {
  const words = text.split(/\s+/);
  const lines = [];
  let current = "";
  words.forEach((word) => {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  });
  if (current) lines.push(current);
  return lines.length ? lines : [""];
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function downloadSharedInventoryPng(data, items, packLocations) {
  const lines = buildDocumentLines(data, items, packLocations);
  const width = 900;
  const padding = 40;
  const fontSize = 15;
  const lineHeight = 22;
  const maxTextWidth = width - padding * 2;

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not create image");

  ctx.font = `600 ${fontSize + 6}px system-ui, -apple-system, sans-serif`;
  const titleLines = wrapCanvasLine(ctx, lines[0] || "Inventory list", maxTextWidth);
  ctx.font = `${fontSize}px system-ui, -apple-system, sans-serif`;
  const wrapped = [];
  lines.slice(1).forEach((line) => {
    if (!line) {
      wrapped.push("");
      return;
    }
    wrapCanvasLine(ctx, line, maxTextWidth).forEach((l) => wrapped.push(l));
  });

  const height = padding * 2 + titleLines.length * (lineHeight + 4) + wrapped.length * lineHeight + 24;
  canvas.width = width;
  canvas.height = Math.max(height, 200);

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  let y = padding;
  ctx.fillStyle = "#111827";
  ctx.font = `700 ${fontSize + 8}px system-ui, -apple-system, sans-serif`;
  titleLines.forEach((line) => {
    ctx.fillText(line, padding, y + fontSize + 6);
    y += lineHeight + 6;
  });

  y += 8;
  ctx.font = `${fontSize}px system-ui, -apple-system, sans-serif`;
  wrapped.forEach((line) => {
    if (!line) {
      y += lineHeight / 2;
      return;
    }
    const bold = line.startsWith("   ") === false && !line.startsWith("Saved") && line.includes(" item");
    ctx.font = `${bold ? "600" : "400"} ${fontSize}px system-ui, -apple-system, sans-serif`;
    ctx.fillStyle = line.trimStart().startsWith("Note:") ? "#4b5563" : "#111827";
    ctx.fillText(line, padding, y + fontSize);
    y += lineHeight;
  });

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not create PNG"))), "image/png");
  });

  downloadBlob(blob, `${safeFileName(data?.name)}-checklist.png`);
}

export async function downloadSharedInventoryPdf(data, items, packLocations) {
  const { jsPDF } = await import("jspdf");
  const lines = buildDocumentLines(data, items, packLocations);
  const doc = new jsPDF({ unit: "pt", format: "letter" });
  const margin = 48;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const maxWidth = pageWidth - margin * 2;
  let y = margin;

  const addPageIfNeeded = (needed) => {
    if (y + needed > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
  };

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  const title = lines[0] || "Inventory list";
  doc.splitTextToSize(title, maxWidth).forEach((line) => {
    addPageIfNeeded(20);
    doc.text(line, margin, y);
    y += 20;
  });

  y += 6;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);

  lines.slice(1).forEach((line) => {
    if (!line) {
      y += 8;
      return;
    }
    const isItemName = !line.startsWith("   ");
    doc.setFont("helvetica", isItemName ? "bold" : "normal");
    doc.splitTextToSize(line, maxWidth).forEach((chunk) => {
      addPageIfNeeded(14);
      doc.text(chunk, margin, y);
      y += 14;
    });
  });

  doc.save(`${safeFileName(data?.name)}-checklist.pdf`);
}