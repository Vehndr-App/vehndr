const CRM_TEMPLATE_HEADERS = [
  "business_name",
  "contact_name",
  "contact_email",
  "contact_phone",
  "type",
  "category",
  "city",
  "website",
  "instagram",
  "source",
];

const CRM_TEMPLATE_EXAMPLE = [
  "Sample Coffee Cart",
  "Alex Rivera",
  "alex@example.com",
  "5125550100",
  "vendor",
  "Coffee / Beverages",
  "Austin",
  "https://example.com",
  "@samplecart",
  "instagram_outreach",
];

export const CRM_CSV_TEMPLATE_TEXT = `${CRM_TEMPLATE_HEADERS.join(",")}\n${CRM_TEMPLATE_EXAMPLE.map(escapeCsvField).join(",")}\n`;

function escapeCsvField(value) {
  const s = String(value ?? "");
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

/** Minimal RFC 4180-style parse for CRM imports. */
export function parseCrmCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  const pushField = () => {
    row.push(field);
    field = "";
  };

  const pushRow = () => {
    if (row.length === 1 && row[0] === "" && rows.length === 0) return;
    rows.push(row);
    row = [];
  };

  const src = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      pushField();
    } else if (ch === "\n") {
      pushField();
      pushRow();
    } else {
      field += ch;
    }
  }
  pushField();
  if (row.some((c) => c !== "") || rows.length > 0) pushRow();

  if (!rows.length) return [];

  const headers = rows[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
  return rows.slice(1).filter((cells) => cells.some((c) => String(c).trim() !== "")).map((cells) => {
    const obj = {};
    headers.forEach((key, idx) => {
      if (key) obj[key] = cells[idx]?.trim() ?? "";
    });
    return obj;
  });
}

export function downloadTextFile(filename, text, mime = "text/csv;charset=utf-8") {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadCrmImportTemplate() {
  downloadTextFile("crm-import-template.csv", CRM_CSV_TEMPLATE_TEXT);
}