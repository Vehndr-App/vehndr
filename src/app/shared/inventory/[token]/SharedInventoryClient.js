"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api } from "../../../../services/api";
import {
  PACK_FILTER_ALL,
  InventorySearchAndPackFilters,
  filterInventoryItems,
  inventoryFiltersActive,
} from "../../../../components/inventory/InventoryListFilters";
import { packsFromItem } from "../../../../utils/inventoryPackHelpers";
import { downloadSharedInventoryPdf, downloadSharedInventoryPng } from "../../../../utils/exportSharedInventory";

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

function statusLabel(status) {
  if (status === "need_to_buy") return "Need to buy";
  if (status === "in_stock") return "In stock";
  return "Not tracking";
}

function statusEmoji(status) {
  if (status === "need_to_buy") return "🛍️";
  if (status === "in_stock") return "✅";
  return "⚪";
}

function PackTag({ pack }) {
  if (!pack?.name) return null;
  let key = (pack.colorKey || pack.color_key || "gray").toString();
  if (key === "sky") key = "plum";
  const tone = PACK_TAG_STYLES[key] || PACK_TAG_STYLES.gray;
  return (
    <span className={`inline-flex max-w-[10rem] truncate rounded-full px-2 py-0.5 text-[9px] font-semibold ${tone}`}>
      {pack.name}
    </span>
  );
}

function ItemMeta({ item, packLocations }) {
  const qty = item.quantity != null && item.quantity !== "" ? item.quantity : null;
  const packs = packsFromItem(item, packLocations);
  return (
    <div className="mt-1 flex flex-wrap items-center gap-2">
      <span className="text-[10px] font-medium text-[var(--gray-500)]">{statusLabel(item.status)}</span>
      {qty != null ? (
        <span className="text-[10px] font-bold text-[var(--info)]">Qty {qty}</span>
      ) : null}
      {packs.map((pack) => (
        <PackTag key={pack.id || pack.name} pack={pack} />
      ))}
    </div>
  );
}

export default function SharedInventoryClient({ token }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [packFilter, setPackFilter] = useState(PACK_FILTER_ALL);
  const [exporting, setExporting] = useState(null);

  useEffect(() => {
    if (!token) return;
    let active = true;
    setLoading(true);
    api(`/api/shared/inventory_lists/${encodeURIComponent(token)}`)
      .then((res) => {
        if (active) {
          setData(res);
          setError(null);
        }
      })
      .catch(() => {
        if (active) {
          setData(null);
          setError("This list isn’t shared or the link is invalid.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const items = data?.items || [];
  const packLocations = data?.packLocations || data?.pack_locations || [];
  const hero = data?.vendorHeroImage || data?.vendor_hero_image;

  const filtered = useMemo(
    () =>
      filterInventoryItems(items, {
        statusFilter: "all",
        searchQuery,
        packFilter,
        packLocations,
      }),
    [items, searchQuery, packFilter, packLocations]
  );

  const grouped = useMemo(() => {
    const rows = [...filtered];
    rows.sort((a, b) => {
      const an = (a.packLocation?.name || "zzz").toLowerCase();
      const bn = (b.packLocation?.name || "zzz").toLowerCase();
      if (an !== bn) return an.localeCompare(bn);
      return (a.name || "").localeCompare(b.name || "");
    });
    return rows;
  }, [filtered]);

  const filtersActive = inventoryFiltersActive({ statusFilter: "all", searchQuery, packFilter });

  const runExport = async (kind) => {
    if (!data || items.length === 0 || exporting) return;
    try {
      setExporting(kind);
      if (kind === "png") {
        await downloadSharedInventoryPng(data, items, packLocations);
      } else {
        await downloadSharedInventoryPdf(data, items, packLocations);
      }
    } catch (err) {
      console.error(err);
      alert("Could not save file. Try again, or take a screenshot.");
    } finally {
      setExporting(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f6f8fc] flex items-center justify-center p-6">
        <p className="text-sm text-[var(--gray-500)]">Loading checklist…</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#f6f8fc] flex flex-col items-center justify-center p-6 text-center">
        <p className="text-[var(--gray-800)] font-semibold mb-2">{error || "List not found"}</p>
        <Link href="/" className="text-sm font-semibold text-[var(--violet-600)]">
          Go to Vehndr
        </Link>
      </div>
    );
  }

  const itemCount = data.itemCount ?? items.length;

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_40%,#fffdf8_100%)] pb-16">
      {hero ? (
        <div className="h-36 sm:h-44 w-full overflow-hidden bg-[var(--gray-200)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={hero} alt="" className="h-full w-full object-cover" />
        </div>
      ) : null}
      <div className={`px-4 pb-4 max-w-xl mx-auto ${hero ? "pt-4" : "pt-14"}`}>
        <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--gray-400)]">Inventory list</p>
        <h1 className="text-[22px] font-bold text-[var(--gray-900)] mt-1">{data.name}</h1>
        <p className="text-[12px] text-[var(--gray-500)] mt-1">
          {itemCount} {itemCount === 1 ? "item" : "items"}
          {data.vendorName ? ` · ${data.vendorName}` : ""}
        </p>
        <p className="text-[11px] text-[var(--gray-400)] mt-0.5">View only — for packing and setup help at the event.</p>

        {items.length > 0 ? (
          <div className="mt-4 rounded-[16px] border border-white/80 bg-white/80 px-3 py-3">
            <p className="text-[11px] font-bold text-[var(--gray-800)]">No service at the venue?</p>
            <p className="text-[10px] text-[var(--gray-500)] mt-0.5 leading-snug">
              Save the full list as a photo or PDF before you go. Opens offline in your gallery or files app.
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={Boolean(exporting)}
                onClick={() => runExport("png")}
                className="clay-btn clay-btn-active !h-10 !rounded-full px-4 text-[12px] font-semibold cursor-pointer disabled:opacity-50"
              >
                <span className="relative z-[1]">{exporting === "png" ? "Saving…" : "Save as image"}</span>
              </button>
              <button
                type="button"
                disabled={Boolean(exporting)}
                onClick={() => runExport("pdf")}
                className="clay-btn !h-10 !rounded-full px-4 text-[12px] font-semibold cursor-pointer disabled:opacity-50"
              >
                <span className="relative z-[1]">{exporting === "pdf" ? "Saving…" : "Save as PDF"}</span>
              </button>
            </div>
          </div>
        ) : null}
      </div>

      <div className="px-4 max-w-xl mx-auto space-y-3">
        <InventorySearchAndPackFilters
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          packFilter={packFilter}
          onPackFilterChange={setPackFilter}
          packLocations={packLocations}
        />

        <div className="rounded-[18px] border border-white/80 bg-white/75 shadow-sm overflow-hidden">
          <ul className="divide-y divide-[var(--gray-100)]">
            {grouped.length === 0 ? (
              <li className="px-4 py-8 text-center text-sm text-[var(--gray-500)]">
                {items.length === 0
                  ? "No items on this list yet."
                  : filtersActive
                    ? "Nothing matches your search or label filter."
                    : "No items on this list yet."}
              </li>
            ) : (
              grouped.map((item, index) => (
                <li key={`${item.name}-${index}`} className="px-3 py-2.5 flex items-start gap-2.5">
                  <span className="mt-0.5 text-base leading-none" aria-hidden>
                    {statusEmoji(item.status)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold text-[var(--gray-900)]">{item.name}</p>
                    {item.notes ? (
                      <p className="text-[11px] text-[var(--gray-600)] mt-0.5 whitespace-pre-line">{item.notes}</p>
                    ) : null}
                    <ItemMeta item={item} packLocations={packLocations} />
                  </div>
                </li>
              ))
            )}
          </ul>
        </div>
        <p className="text-center text-[11px] text-[var(--gray-400)] mt-6">
          Powered by{" "}
          <Link href="/" className="font-semibold text-[var(--gray-600)] underline">
            Vehndr
          </Link>
        </p>
      </div>
    </div>
  );
}