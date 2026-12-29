"use client";

const PACK_TAG_STYLES = {
  gray: "bg-[var(--gray-100)] text-[var(--gray-700)]",
  violet: "bg-[var(--violet-50)] text-[var(--violet-700)]",
  mint: "bg-[var(--mint-50)] text-[var(--mint-700)]",
  blush: "bg-[#fff0f5] text-[#9d3d5c]",
  amber: "bg-[#fff8eb] text-[#9a6700]",
  plum: "bg-[#f3e8ff] text-[#6b21a8]",
  rose: "bg-[#fff1f2] text-[#be123c]",
  sky: "bg-[#f3e8ff] text-[#6b21a8]",
};

export const PACK_FILTER_ALL = "all";
export const PACK_FILTER_NONE = "none";

function normalizePackColorKey(key) {
  const k = (key || "gray").toString();
  if (k === "sky") return "plum";
  return k;
}

export function packIdFromItem(item) {
  if (!item) return null;
  const embedded = item.packLocation || item.pack_location;
  if (embedded?.id != null) return embedded.id;
  const nested = embedded?.id ?? item.pack_location?.id;
  return item.packLocationId ?? item.pack_location_id ?? nested ?? null;
}

export function packFromItem(item, packLocations) {
  const embedded = item?.packLocation || item?.pack_location;
  if (embedded?.name) return embedded;
  const id = packIdFromItem(item);
  if (id == null) return null;
  return (packLocations || []).find((p) => String(p.id) === String(id)) || embedded || null;
}

export function filterInventoryItems(items, { statusFilter, searchQuery, packFilter, packLocations }) {
  let rows = items || [];
  if (statusFilter && statusFilter !== "all") {
    rows = rows.filter((item) => item.status === statusFilter);
  }
  const q = (searchQuery || "").trim().toLowerCase();
  if (q) {
    rows = rows.filter((item) => {
      const name = (item.name || "").toLowerCase();
      const notes = (item.notes || "").toLowerCase();
      const pack = packFromItem(item, packLocations);
      const packName = (pack?.name || "").toLowerCase();
      return name.includes(q) || notes.includes(q) || packName.includes(q);
    });
  }
  if (packFilter && packFilter !== PACK_FILTER_ALL) {
    rows = rows.filter((item) => {
      const id = packIdFromItem(item);
      if (packFilter === PACK_FILTER_NONE) return id == null || id === "";
      return id != null && String(id) === String(packFilter);
    });
  }
  return rows;
}

export function inventoryFiltersActive({ statusFilter, searchQuery, packFilter }) {
  return (
    (statusFilter && statusFilter !== "all") ||
    Boolean((searchQuery || "").trim()) ||
    (packFilter && packFilter !== PACK_FILTER_ALL)
  );
}

function PackFilterChip({ pack, selected, onClick }) {
  if (!pack?.name) return null;
  const key = normalizePackColorKey(pack.colorKey || pack.color_key);
  const tone = PACK_TAG_STYLES[key] || PACK_TAG_STYLES.gray;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`shrink-0 inline-flex max-w-[9rem] items-center rounded-full px-2.5 py-1 text-[10px] font-semibold cursor-pointer transition-all ${tone} ${
        selected ? "ring-2 ring-[var(--gray-900)] ring-offset-1" : "opacity-85 hover:opacity-100"
      }`}
    >
      <span className="truncate">{pack.name}</span>
    </button>
  );
}

export function InventorySearchAndPackFilters({
  searchQuery,
  onSearchChange,
  packFilter = PACK_FILTER_ALL,
  onPackFilterChange,
  packLocations = [],
}) {
  const packs = packLocations || [];
  const showPackRow = packs.length > 0 && onPackFilterChange;

  return (
    <div className="space-y-2">
      <label className="block relative">
        <span className="sr-only">Search items</span>
        <svg
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--gray-400)]"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          aria-hidden
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search items…"
          className="w-full clay-chip !rounded-full pl-10 pr-9 py-2.5 text-[13px] outline-none"
          autoComplete="off"
        />
        {searchQuery ? (
          <button
            type="button"
            onClick={() => onSearchChange("")}
            className="absolute right-2 top-1/2 -translate-y-1/2 h-7 w-7 rounded-full text-[var(--gray-500)] text-lg leading-none cursor-pointer hover:bg-black/5"
            aria-label="Clear search"
          >
            ×
          </button>
        ) : null}
      </label>

      {showPackRow ? (
        <div>
          <p className="text-[10px] font-bold text-[var(--gray-500)] mb-1.5">Filter by pack label</p>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              aria-pressed={packFilter === PACK_FILTER_ALL}
              onClick={() => onPackFilterChange(PACK_FILTER_ALL)}
              className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold cursor-pointer ${
                packFilter === PACK_FILTER_ALL
                  ? "clay-btn clay-btn-active !h-auto !rounded-full text-[var(--gray-900)]"
                  : "text-[var(--gray-500)] bg-white/50 border border-white/80"
              }`}
            >
              <span className="relative z-[1]">All labels</span>
            </button>
            <button
              type="button"
              aria-pressed={packFilter === PACK_FILTER_NONE}
              onClick={() => onPackFilterChange(PACK_FILTER_NONE)}
              className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold cursor-pointer ${
                packFilter === PACK_FILTER_NONE
                  ? "clay-btn clay-btn-active !h-auto !rounded-full text-[var(--gray-900)]"
                  : "text-[var(--gray-500)] bg-white/50 border border-white/80"
              }`}
            >
              <span className="relative z-[1]">No label</span>
            </button>
            {packs.map((loc) => (
              <PackFilterChip
                key={loc.id}
                pack={loc}
                selected={String(packFilter) === String(loc.id)}
                onClick={() => onPackFilterChange(String(loc.id))}
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}