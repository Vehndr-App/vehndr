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
  "next_follow_up",
  "notes",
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
  "2026-01-15",
  "Met at farmers market",
];

export const CRM_IMPORT_FIELD_OPTIONS = [
  { id: "", label: "Ignore" },
  { id: "business_name", label: "Business name", required: true },
  { id: "contact_name", label: "Contact name" },
  { id: "contact_email", label: "Email" },
  { id: "contact_phone", label: "Phone" },
  { id: "type", label: "Type (vendor / coordinator)" },
  { id: "category", label: "Category" },
  { id: "city", label: "City" },
  { id: "website", label: "Website" },
  { id: "instagram", label: "Instagram" },
  { id: "source", label: "Source" },
  { id: "next_follow_up_at", label: "Next follow-up date" },
  { id: "notes", label: "Notes" },
];

const HEADER_ALIASES = {
  business_name: "business_name",
  business: "business_name",
  contact_name: "contact_name",
  contact: "contact_name",
  name: "contact_name",
  email: "contact_email",
  contact_email: "contact_email",
  phone: "contact_phone",
  contact_phone: "contact_phone",
  type: "type",
  pipeline: "type",
  category: "category",
  city: "city",
  website: "website",
  website_url: "website",
  instagram: "instagram",
  instagram_url: "instagram",
  source: "source",
  next_follow_up: "next_follow_up_at",
  next_follow_up_at: "next_follow_up_at",
  follow_up_date: "next_follow_up_at",
  follow_up: "next_follow_up_at",
  notes: "notes",
  note: "notes",
};

export const CRM_CSV_TEMPLATE_TEXT = `${CRM_TEMPLATE_HEADERS.join(",")}\n${CRM_TEMPLATE_EXAMPLE.map(escapeCsvField).join(",")}\n`;

function escapeCsvField(value) {
  const s = String(value ?? "");
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function normalizeHeaderKey(header) {
  const key = header.trim().toLowerCase().replace(/\s+/g, "_");
  return HEADER_ALIASES[key] || key;
}

/** @returns {{ headers: string[], rows: Record<string,string>[] }} */
export function parseCrmCsv(text) {
  const table = parseCsvTable(text);
  if (!table.length) return { headers: [], rows: [] };

  const headers = table[0].map((h) => h.trim());
  const rows = table
    .slice(1)
    .filter((cells) => cells.some((c) => String(c).trim() !== ""))
    .map((cells) => {
      const obj = {};
      headers.forEach((header, idx) => {
        if (header) obj[header] = cells[idx]?.trim() ?? "";
      });
      return obj;
    });

  return { headers, rows };
}

function parseCsvTable(text) {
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
  return rows;
}

/** @param {string[]} headers */
export function buildDefaultColumnMapping(headers) {
  const mapping = {};
  headers.forEach((header) => {
    const guessed = normalizeHeaderKey(header);
    const valid = CRM_IMPORT_FIELD_OPTIONS.some((o) => o.id === guessed);
    mapping[header] = valid ? guessed : "";
  });
  return mapping;
}

/** @param {Record<string,string>[]} rawRows */
export function applyColumnMapping(rawRows, mapping) {
  return rawRows.map((raw) => {
    const out = {};
    Object.entries(raw).forEach(([header, value]) => {
      const target = mapping[header];
      if (!target) return;
      if (target === "website") out.website_url = value;
      else if (target === "instagram") out.instagram_url = value;
      else if (target === "next_follow_up_at") out.next_follow_up_at = value;
      else out[target] = value;
    });
    return out;
  });
}

export function mappingWarnings(headers, mapping) {
  return headers
    .filter((h) => !mapping[h])
    .map((h) => `Column "${h}" will be ignored`);
}

export function businessNameMapped(mapping) {
  return Object.values(mapping).includes("business_name");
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