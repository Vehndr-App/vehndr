const DEAL_PREFIX = /^\[deal:(hiring_vendor|charges_fees|no_fees)\]\s*/;

export const VENDOR_ARRANGEMENTS = [
  {
    value: "hiring_vendor",
    label: "Hiring a vendor",
    description: "I'm paying the vendor to work at my event",
  },
  {
    value: "charges_fees",
    label: "Charging vending fees",
    description: "Vendors pay a fee to sell at my event",
  },
  {
    value: "no_fees",
    label: "Free to vend",
    description: "No fees — vendors join at no cost",
  },
];

export function readDealNote(note) {
  const text = String(note || "");
  const match = text.match(DEAL_PREFIX);
  return {
    arrangement: match ? match[1] : "",
    note: text.replace(DEAL_PREFIX, "").trim(),
  };
}

export function writeDealNote(arrangement, note) {
  const clean = readDealNote(note).note;
  if (!arrangement) return clean || null;
  return clean ? `[deal:${arrangement}] ${clean}` : `[deal:${arrangement}]`;
}

export function resolveVendorArrangement(event) {
  if (event?.vendorArrangement) return event.vendorArrangement;
  const fromNote = readDealNote(event?.vendorFeeNote).arrangement;
  if (fromNote) return fromNote;
  if (event?.vendorFeeCents > 0) return "charges_fees";
  if (event?.vendorFeeCents === 0) return "no_fees";
  const note = readDealNote(event?.vendorFeeNote).note.toLowerCase();
  if (note.includes("free")) return "no_fees";
  if (note.includes("hir")) return "hiring_vendor";
  return "";
}

function money(cents) {
  if (cents == null || cents <= 0) return "";
  return `$${(cents / 100).toLocaleString()}`;
}

export function vendorDealSummary(event) {
  const arrangement = resolveVendorArrangement(event);
  const amount = money(event?.vendorFeeCents);
  const note = readDealNote(event?.vendorFeeNote).note;

  if (arrangement === "hiring_vendor") {
    return {
      title: "Hiring a vendor",
      detail: amount ? `Budget ${amount}` : "The host pays the vendor",
      note,
    };
  }
  if (arrangement === "charges_fees") {
    return {
      title: "Vending fee",
      detail: amount || "Vendors pay a fee to join",
      note,
    };
  }
  if (arrangement === "no_fees") {
    return {
      title: "Free to vend",
      detail: "No fees to join",
      note,
    };
  }
  if (note) return { title: "Vendor fee", detail: note, note: "" };
  return null;
}
