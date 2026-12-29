"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import AuthGate from "../../../../components/AuthGate";
import { api } from "../../../../services/api";
import { listVendorInquiries } from "../../../../services/inquiries";
import { marketplaceRecipientPayoutCents } from "../../../../utils/marketplacePricing";
import { vendorTaxOptions, taxVendorFromInquiry } from "../../../../utils/salesTaxRates";
import {
  PACK_FILTER_ALL,
  InventorySearchAndPackFilters,
  filterInventoryItems,
  inventoryFiltersActive,
} from "../../../../components/inventory/InventoryListFilters";
import { MAX_PACK_LABELS_PER_ITEM, packIdsFromItem, packsFromItem } from "../../../../utils/inventoryPackHelpers";

const STATUSES = ["not_tracking", "need_to_buy", "in_stock"];
const FILTERS = [
  { value: "all", label: "All" },
  { value: "need_to_buy", label: "Need to buy" },
  { value: "in_stock", label: "In stock" },
];

const emptyItemForm = {
  name: "",
  quantity: "",
  buyQuantity: "",
  notes: "",
  status: "not_tracking",
  linkUrl: "",
  costDollars: "",
  packLocationIds: [],
};

const PACK_COLOR_KEYS = ["gray", "violet", "mint", "blush", "amber", "plum", "rose"];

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

const PACK_SWATCH = {
  gray: "bg-[var(--gray-400)]",
  violet: "bg-[var(--violet-500)]",
  mint: "bg-[var(--mint-500)]",
  blush: "bg-[#e879a8]",
  amber: "bg-[#f59e0b]",
  plum: "bg-[#9333ea]",
  rose: "bg-[#f43f5e]",
  sky: "bg-[#9333ea]",
};

const PACK_COLOR_LABELS = {
  gray: "Gray",
  violet: "Lavender",
  mint: "Green",
  blush: "Pink",
  amber: "Gold",
  plum: "Purple",
  rose: "Red",
};

function normalizePackColorKey(key) {
  const k = (key || "gray").toString();
  if (k === "sky") return "plum";
  return PACK_COLOR_KEYS.includes(k) ? k : "gray";
}

function PackColorPicker({ value, onChange, disabled, size = "sm" }) {
  const selected = normalizePackColorKey(value);
  const dot = size === "sm" ? "h-5 w-5" : "h-6 w-6";
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Label color">
      {PACK_COLOR_KEYS.map((key) => {
        const active = selected === key;
        return (
          <button
            key={key}
            type="button"
            disabled={disabled}
            title={PACK_COLOR_LABELS[key]}
            aria-label={PACK_COLOR_LABELS[key]}
            aria-checked={active}
            role="radio"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!disabled) onChange(key);
            }}
            className={`${dot} rounded-full border-2 cursor-pointer disabled:opacity-40 ${PACK_SWATCH[key]} ${
              active ? "border-[var(--gray-900)] ring-2 ring-[var(--gray-900)] ring-offset-1" : "border-white/90"
            }`}
          />
        );
      })}
    </div>
  );
}

const qtyInputClass =
  "w-8 h-7 clay-chip !rounded-[8px] px-0.5 text-[11px] font-semibold text-center outline-none box-border disabled:opacity-50 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none";

const needQtyInputClass = `${qtyInputClass} !bg-[var(--info-50)] text-[var(--info)] border border-[var(--info-100)]`;

const costInputClass =
  "w-9 h-7 clay-chip !rounded-[8px] px-0.5 text-[11px] font-semibold text-center outline-none box-border disabled:opacity-50";


function FieldLabel({ children, hint }) {
  return (
    <div className="mb-1.5">
      <p className="text-[11px] font-bold text-[var(--gray-700)]">{children}</p>
      {hint ? <p className="text-[10px] text-[var(--gray-400)] mt-0.5">{hint}</p> : null}
    </div>
  );
}

function statusEmoji(status) {
  if (status === "need_to_buy") return "🛍️";
  if (status === "in_stock") return "✅";
  return "⚪";
}

function dollarsFromCents(cents) {
  return `$${((cents || 0) / 100).toFixed(2)}`;
}

function centsFromDollarInput(raw) {
  if (raw === "" || raw == null) return null;
  const n = Number(String(raw).replace(/[^0-9.]/g, ""));
  if (Number.isNaN(n)) return null;
  return Math.max(0, Math.round(n * 100));
}

function dollarDraftFromCents(cents) {
  if (cents == null) return "";
  return (cents / 100).toFixed(2).replace(/\.00$/, "");
}

function normalizeLink(raw) {
  const trimmed = (raw || "").trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function parseQty(raw) {
  if (raw === "" || raw == null) return null;
  return Math.max(0, parseInt(raw, 10) || 0);
}

function itemCostCents(item) {
  return item.costCents ?? item.cost_cents ?? null;
}

function itemBuyQty(item) {
  return item.buyQuantity ?? item.buy_quantity ?? null;
}

function itemLinkUrl(item) {
  return item.linkUrl || item.link_url || "";
}

function packIdString(id) {
  if (id == null || id === "") return "";
  return String(id);
}

function normalizePackLocationIds(value) {
  if (Array.isArray(value)) return value.map((id) => String(id));
  if (value != null && value !== "") return [String(value)];
  return [];
}

function PackLabelPicker({ value, onChange, packLocations, disabled }) {
  const selectedIds = normalizePackLocationIds(value);
  const selected = new Set(selectedIds);
  const atMax = selected.size >= MAX_PACK_LABELS_PER_ITEM;

  const updateSelection = (updater) => {
    onChange((prev) => {
      const current = normalizePackLocationIds(prev);
      const next = updater(current);
      return normalizePackLocationIds(next);
    });
  };

  const toggle = (id) => {
    const sid = String(id);
    updateSelection((current) => {
      const set = new Set(current);
      if (set.has(sid)) return current.filter((x) => x !== sid);
      if (set.size >= MAX_PACK_LABELS_PER_ITEM) return current;
      return [...current, sid];
    });
  };

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Pack labels">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange([])}
          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border cursor-pointer disabled:opacity-50 ${
            selected.size === 0
              ? "border-[var(--gray-900)] bg-[var(--gray-900)] text-white"
              : "border-[var(--gray-200)] bg-white/90 text-[var(--gray-600)]"
          }`}
        >
          None
        </button>
        {packLocations.map((loc) => {
          const id = packIdString(loc.id);
          const active = selected.has(id);
          const key = loc.colorKey || loc.color_key || "gray";
          const tone = PACK_TAG_STYLES[key] || PACK_TAG_STYLES.gray;
          const blocked = !active && atMax;
          return (
            <button
              key={loc.id}
              type="button"
              disabled={disabled || blocked}
              onClick={() => toggle(id)}
              title={blocked ? `Up to ${MAX_PACK_LABELS_PER_ITEM} labels per item` : undefined}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border cursor-pointer disabled:opacity-40 max-w-[10rem] truncate ${
                active ? "border-[var(--gray-900)] ring-2 ring-[var(--gray-900)] ring-offset-1" : "border-transparent"
              } ${tone}`}
            >
              {loc.name}
            </button>
          );
        })}
      </div>
      <p className="text-[10px] text-[var(--gray-400)]">
        Tap labels to add or remove · up to {MAX_PACK_LABELS_PER_ITEM}
      </p>
    </div>
  );
}

function ItemPackTags({ item, packLocations }) {
  const packs = packsFromItem(item, packLocations);
  if (!packs.length) return null;
  return (
    <span className="inline-flex flex-wrap gap-1 max-w-full">
      {packs.map((pack) => (
        <ItemPackTag key={pack.id} pack={pack} />
      ))}
    </span>
  );
}

function PackLabelsEditor({
  packLocations,
  newPackName,
  setNewPackName,
  newPackColorKey,
  setNewPackColorKey,
  onSubmitAdd,
  onRemove,
  onColorChange,
  addingPack,
}) {
  const [colorEditId, setColorEditId] = useState(null);

  return (
    <div className="space-y-2">
      {packLocations.length > 0 ? (
        <div className="space-y-1.5">
          <p className="text-[9px] font-bold uppercase tracking-wide text-[var(--gray-400)]">
            Tap a label to change color
          </p>
          <div className="flex flex-wrap gap-1.5">
            {packLocations.map((loc) => {
              const editing = colorEditId === loc.id;
              return (
                <div key={loc.id} className="inline-flex max-w-full flex-col gap-1">
                  <ItemPackTag
                    pack={loc}
                    disabled={addingPack}
                    active={editing}
                    onPress={() => setColorEditId(editing ? null : loc.id)}
                    onRemove={() => onRemove(loc)}
                  />
                  {editing ? (
                    <PackColorPicker
                      value={loc.colorKey || loc.color_key}
                      disabled={addingPack}
                      onChange={(key) => {
                        onColorChange(loc, key);
                        setColorEditId(null);
                      }}
                    />
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
      <div>
        <p className="text-[9px] font-bold uppercase tracking-wide text-[var(--gray-400)] mb-1">
          New label color
        </p>
        <PackColorPicker value={newPackColorKey} onChange={setNewPackColorKey} disabled={addingPack} />
      </div>
      <div className="flex gap-1.5">
        <input
          type="text"
          value={newPackName}
          onChange={(e) => setNewPackName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              e.stopPropagation();
              onSubmitAdd(e);
            }
          }}
          placeholder="Add bag name…"
          className="min-w-0 flex-1 rounded-full border border-[var(--gray-200)] bg-white px-2.5 py-1.5 text-[11px] outline-none h-8 relative z-[1]"
        />
        <button
          type="button"
          disabled={!newPackName.trim() || addingPack}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onSubmitAdd(e);
          }}
          className="clay-btn clay-btn-active !h-8 !rounded-full px-3 text-[10px] font-semibold cursor-pointer disabled:opacity-50 flex-shrink-0"
        >
          <span className="relative z-[1]">{addingPack ? "…" : "+"}</span>
        </button>
      </div>
    </div>
  );
}

function ItemPackTag({ pack, onRemove, onPress, active, disabled }) {
  if (!pack?.name) return null;
  const key = normalizePackColorKey(pack.colorKey || pack.color_key);
  const tone = PACK_TAG_STYLES[key] || PACK_TAG_STYLES.gray;
  const inner = (
    <>
      <span className="truncate">{pack.name}</span>
      {onRemove ? (
        <button
          type="button"
          disabled={disabled}
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full text-[11px] leading-none opacity-60 hover:opacity-100 cursor-pointer disabled:opacity-40"
          aria-label={`Remove ${pack.name}`}
        >
          ×
        </button>
      ) : null}
    </>
  );
  const className = `inline-flex max-w-[11rem] items-center gap-0.5 rounded-full pl-1.5 pr-1 py-0.5 text-[9px] font-semibold leading-tight ${tone} ${
    active ? "ring-2 ring-[var(--gray-900)] ring-offset-1" : ""
  }`;
  if (onPress) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onPress();
        }}
        className={`${className} cursor-pointer disabled:opacity-50`}
        title={`Packed in: ${pack.name}. Tap to change color.`}
      >
        {inner}
      </button>
    );
  }
  return (
    <span className={className} title={`Packed in: ${pack.name}`}>
      {inner}
    </span>
  );
}

function liveLineTotalCents(item, buyDrafts = {}, costDrafts = {}) {
  const buyRaw = Object.prototype.hasOwnProperty.call(buyDrafts, item.id)
    ? buyDrafts[item.id]
    : undefined;
  const costRaw = Object.prototype.hasOwnProperty.call(costDrafts, item.id)
    ? costDrafts[item.id]
    : undefined;
  const buy = buyRaw === undefined ? itemBuyQty(item) || 0 : parseQty(buyRaw) || 0;
  const unit =
    costRaw === undefined
      ? itemCostCents(item) || 0
      : centsFromDollarInput(costRaw) || 0;
  return buy * unit;
}

function summarizeItems(items, { qtyDrafts = {}, buyDrafts = {}, costDrafts = {} } = {}) {
  const neededQuantityTotal = items.reduce((sum, row) => {
    const hasDraft = Object.prototype.hasOwnProperty.call(qtyDrafts, row.id);
    const qty = hasDraft ? parseQty(qtyDrafts[row.id]) || 0 : row.quantity || 0;
    return sum + qty;
  }, 0);
  const buyQuantityTotal = items.reduce((sum, row) => {
    const hasDraft = Object.prototype.hasOwnProperty.call(buyDrafts, row.id);
    const buy = hasDraft ? parseQty(buyDrafts[row.id]) || 0 : itemBuyQty(row) || 0;
    return sum + buy;
  }, 0);
  // Always Buy × $/qty across the list so the box updates as people type
  const shoppingTotalCents = items.reduce(
    (sum, row) => sum + liveLineTotalCents(row, buyDrafts, costDrafts),
    0
  );

  return {
    itemCount: items.length,
    needToBuyCount: items.filter((row) => row.status === "need_to_buy").length,
    neededQuantityTotal,
    buyQuantityTotal,
    shoppingTotalCents,
    needToBuyCostCents: shoppingTotalCents,
  };
}

function StatusIcon({ status, size = "md" }) {
  const label =
    status === "need_to_buy" ? "Need to buy" : status === "in_stock" ? "In stock" : "Not tracking";
  const box = size === "sm" ? "h-7 w-7 text-[14px] rounded-[8px]" : "h-9 w-9 text-[18px] rounded-[10px]";
  return (
    <span
      className={`inline-flex items-center justify-center border border-[var(--gray-200)] bg-white/80 leading-none text-center ${box}`}
      title={label}
      aria-hidden="true"
    >
      <span className="flex h-full w-full items-center justify-center translate-y-[0.5px]">
        {statusEmoji(status)}
      </span>
    </span>
  );
}

function StatusPicker({ status, onChange, disabled }) {
  return (
    <div
      className="inline-flex items-center justify-center gap-px p-0.5 rounded-[9px] bg-white/70 border border-[var(--gray-200)] flex-shrink-0 self-center"
      role="group"
      aria-label="Item status"
    >
      {STATUSES.map((value) => {
        const selected = status === value;
        const label =
          value === "need_to_buy" ? "Need to buy" : value === "in_stock" ? "In stock" : "Not tracking";
        return (
          <button
            key={value}
            type="button"
            disabled={disabled}
            aria-pressed={selected}
            aria-label={label}
            title={label}
            onClick={(e) => {
              e.stopPropagation();
              if (!selected) onChange(value);
            }}
            className={`inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[12px] leading-none text-center cursor-pointer disabled:opacity-50 ${
              selected
                ? "bg-[var(--violet-50)] ring-2 ring-[var(--violet-400)]"
                : "opacity-45 hover:opacity-80"
            }`}
          >
            <span className="flex h-full w-full items-center justify-center translate-y-[0.5px]">
              {statusEmoji(value)}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function InlineQtyField({ label, value, disabled, onChange, onSave, ariaLabel, hideLabel, inputClassName }) {
  return (
    <label className="flex items-center gap-1 flex-shrink-0">
      {!hideLabel && label ? (
        <span className="text-[9px] font-bold uppercase tracking-wide text-[var(--gray-400)]">{label}</span>
      ) : null}
      <input
        type="number"
        min="0"
        inputMode="numeric"
        value={value}
        disabled={disabled}
        onChange={onChange}
        onBlur={onSave}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            e.currentTarget.blur();
          }
        }}
        onClick={(e) => e.stopPropagation()}
        aria-label={ariaLabel || label}
        className={inputClassName || qtyInputClass}
        placeholder="—"
      />
    </label>
  );
}

export default function InventoryListPage() {
  return (
    <AuthGate allowedRoles={["vendor"]}>
      <InventoryListDetail />
    </AuthGate>
  );
}

function InventoryListDetail() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const listId = params?.listId;
  const [list, setList] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [packFilter, setPackFilter] = useState(PACK_FILTER_ALL);
  const [error, setError] = useState(null);
  const [renaming, setRenaming] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [duplicatingList, setDuplicatingList] = useState(false);
  const [togglingBudget, setTogglingBudget] = useState(false);
  const [togglingShare, setTogglingShare] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [eventBudgetDraft, setEventBudgetDraft] = useState("");
  const [savingEventBudget, setSavingEventBudget] = useState(false);
  const [vendorEvents, setVendorEvents] = useState([]);
  const [selectedEventKey, setSelectedEventKey] = useState("");
  const [budgetSource, setBudgetSource] = useState("manual"); // "event" | "manual"
  const [editingItem, setEditingItem] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const [itemForm, setItemForm] = useState(emptyItemForm);
  const [savingItem, setSavingItem] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [qtyDrafts, setQtyDrafts] = useState({});
  const [buyDrafts, setBuyDrafts] = useState({});
  const [costDrafts, setCostDrafts] = useState({});
  const [savingFieldId, setSavingFieldId] = useState(null);
  const [showBudgetHelp, setShowBudgetHelp] = useState(false);
  const [expandedBudgetId, setExpandedBudgetId] = useState(null);
  const [showPackSection, setShowPackSection] = useState(false);
  const [newPackName, setNewPackName] = useState("");
  const [newPackColorKey, setNewPackColorKey] = useState("violet");
  const [addingPack, setAddingPack] = useState(false);

  const applyItemDrafts = (items) => {
    const nextQty = {};
    const nextBuy = {};
    const nextCost = {};
    (items || []).forEach((item) => {
      nextQty[item.id] = item.quantity == null ? "" : String(item.quantity);
      nextBuy[item.id] = itemBuyQty(item) == null ? "" : String(itemBuyQty(item));
      nextCost[item.id] = dollarDraftFromCents(itemCostCents(item));
    });
    setQtyDrafts(nextQty);
    setBuyDrafts(nextBuy);
    setCostDrafts(nextCost);
  };

  const loadList = useCallback(async () => {
    if (!listId) return;
    try {
      setLoading(true);
      setError(null);
      const data = await api(`/api/inventory_lists/${listId}`);
      setList(data);
      setNameDraft(data.name || "");
      const apiBudgetCents = data.eventBudgetCents ?? data.event_budget_cents;
      if (apiBudgetCents != null) {
        setEventBudgetDraft(dollarDraftFromCents(apiBudgetCents));
      } else if (typeof window !== "undefined") {
        const stored = window.localStorage.getItem(`vehndr_inventory_budget_${listId}`);
        setEventBudgetDraft(stored ?? "");
      }
      if (typeof window !== "undefined") {
        const storedEvent = window.localStorage.getItem(`vehndr_inventory_event_${listId}`);
        const storedSource = window.localStorage.getItem(`vehndr_inventory_budget_source_${listId}`);
        setSelectedEventKey(storedEvent ?? "");
        // Default to the event's earnings unless the vendor chose a custom amount
        setBudgetSource(storedEvent && storedSource !== "custom" ? "event" : "manual");
      }
      applyItemDrafts(data.items || []);
    } catch (err) {
      console.error(err);
      setError("Could not load list");
      setList(null);
    } finally {
      setLoading(false);
    }
  }, [listId]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  useEffect(() => {
    if (!list || searchParams?.get("rename") !== "1") return;
    setNameDraft(list.name || "");
    setRenaming(true);
    router.replace(`/dashboard/inventory/${listId}`, { scroll: false });
  }, [list, listId, searchParams, router]);

  useEffect(() => {
    listVendorInquiries()
      .then((inquiries) => {
        const seen = new Set();
        const opts = [];
        (Array.isArray(inquiries) ? inquiries : []).forEach((inq) => {
          const eventName = inq.event?.name || inq.eventName;
          if (!eventName) return;
          const key = String(inq.event?.id ?? inq.id);
          if (seen.has(key)) return;
          seen.add(key);
          // Same math as the vendor's proposal page ("Your payout"): the cash offer
          // (or the coordinator's budget if no offer yet) minus VEHNDR + Stripe fees.
          let payoutCents = inq.marketplaceBooking?.vendorPayoutCents ?? null;
          if (payoutCents == null && inq.coordinatorType !== "charges_fees") {
            const cashOffer = [inq.activeOffer, inq.lastOffer].find(
              (o) => o?.proposalType === "cash" && o.totalPriceCents > 0
            );
            const baseCents = cashOffer?.totalPriceCents ?? inq.budgetCents ?? 0;
            if (baseCents > 0) {
              const { collectTax, taxRate } = vendorTaxOptions(taxVendorFromInquiry(inq));
              const tipCents = inq.tipCents ?? 0;
              payoutCents = marketplaceRecipientPayoutCents(baseCents, tipCents, collectTax, taxRate);
            }
          }
          opts.push({ key, name: eventName, payoutCents });
        });
        setVendorEvents(opts);
      })
      .catch(() => {});
  }, []);

  const items = list?.items || [];
  const packLocations = list?.packLocations || list?.pack_locations || [];
  const shareToken = list?.shareToken ?? list?.share_token;
  const sharingEnabled = list?.sharingEnabled ?? list?.sharing_enabled ?? true;
  const shareUrl = useMemo(() => {
    if (!shareToken || typeof window === "undefined") return "";
    return `${window.location.origin}/shared/inventory/${encodeURIComponent(shareToken)}`;
  }, [shareToken]);
  const budgetEnabled = Boolean(list?.budgetEnabled ?? list?.budget_enabled);
  const filtered = useMemo(
    () =>
      filterInventoryItems(items, {
        statusFilter: filter,
        searchQuery,
        packFilter,
        packLocations,
      }),
    [items, filter, searchQuery, packFilter, packLocations]
  );
  const filtersActive = inventoryFiltersActive({ statusFilter: filter, searchQuery, packFilter });

  const totals = useMemo(
    () => summarizeItems(items, { qtyDrafts, buyDrafts, costDrafts }),
    [items, qtyDrafts, buyDrafts, costDrafts]
  );

  const patchListState = (nextItems, extra = {}) => {
    setList((prev) => ({
      ...prev,
      ...extra,
      items: nextItems,
      ...summarizeItems(nextItems, { qtyDrafts, buyDrafts, costDrafts }),
    }));
  };

  const updateItemInList = (itemId, updater) => {
    setList((prev) => {
      const prevItems = prev?.items || [];
      const nextItems = prevItems.map((row) =>
        row.id === itemId ? updater(row) : row
      );
      return {
        ...prev,
        items: nextItems,
        ...summarizeItems(nextItems, { qtyDrafts, buyDrafts, costDrafts }),
      };
    });
  };

  const saveName = async (e) => {
    e?.preventDefault?.();
    const name = nameDraft.trim();
    if (!name || !listId || savingName) return;
    try {
      setSavingName(true);
      const updated = await api(`/api/inventory_lists/${listId}`, {
        method: "PATCH",
        body: { inventory_list: { name } },
      });
      setList((prev) => ({ ...prev, ...updated, items: updated.items || prev?.items || [] }));
      setRenaming(false);
    } catch (err) {
      console.error(err);
      alert("Could not rename list");
    } finally {
      setSavingName(false);
    }
  };

  const saveEventBudget = async (rawValue) => {
    if (!listId) return;
    const cents = centsFromDollarInput(rawValue);
    const normalized = dollarDraftFromCents(cents);
    setEventBudgetDraft(normalized);
    if (typeof window !== "undefined") {
      if (normalized) {
        window.localStorage.setItem(`vehndr_inventory_budget_${listId}`, normalized);
      } else {
        window.localStorage.removeItem(`vehndr_inventory_budget_${listId}`);
      }
    }
    try {
      setSavingEventBudget(true);
      const updated = await api(`/api/inventory_lists/${listId}`, {
        method: "PATCH",
        body: { inventory_list: { event_budget_cents: cents } },
      });
      setList(updated);
    } catch {
      // Keep local value if API migration hasn't been deployed yet
    } finally {
      setSavingEventBudget(false);
    }
  };

  const toggleSharing = async () => {
    if (!listId || togglingShare) return;
    const next = !sharingEnabled;
    try {
      setTogglingShare(true);
      const updated = await api(`/api/inventory_lists/${listId}`, {
        method: "PATCH",
        body: { inventory_list: { sharing_enabled: next } },
      });
      setList((prev) => ({
        ...prev,
        ...updated,
        items: updated.items || prev?.items || [],
      }));
    } catch (err) {
      console.error(err);
      alert(err?.message || "Could not update sharing");
    } finally {
      setTogglingShare(false);
    }
  };

  const copyShareLink = async () => {
    if (!shareUrl) return;
    try {
      if (navigator.share) {
        await navigator.share({ title: list?.name || "Inventory list", url: shareUrl });
        return;
      }
    } catch {
      // fall through to copy
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 2000);
    } catch {
      window.prompt("Copy this link for your crew:", shareUrl);
    }
  };

  const toggleBudget = async () => {
    if (!listId || togglingBudget) return;
    const next = !budgetEnabled;
    try {
      setTogglingBudget(true);
      const updated = await api(`/api/inventory_lists/${listId}`, {
        method: "PATCH",
        body: { inventory_list: { budget_enabled: next } },
      });
      const saved = Boolean(updated?.budgetEnabled ?? updated?.budget_enabled);
      if (saved !== next) {
        alert("Budget mode isn’t live on the server yet. Push the API update, then try again.");
        return;
      }
      setList((prev) => ({
        ...prev,
        ...updated,
        items: updated.items || prev?.items || [],
      }));
    } catch (err) {
      console.error(err);
      alert(err?.message || "Could not update Budget mode");
    } finally {
      setTogglingBudget(false);
    }
  };

  const setItemStatus = async (item, status) => {
    if (!item?.id || item.status === status || savingFieldId === item.id) return;
    try {
      setSavingFieldId(item.id);
      const updated = await api(`/api/inventory_items/${item.id}`, {
        method: "PATCH",
        body: { inventory_item: { status } },
      });
      patchListState(items.map((row) => (row.id === item.id ? { ...row, ...updated } : row)));
    } catch (err) {
      console.error(err);
      alert("Could not update status");
    } finally {
      setSavingFieldId(null);
    }
  };

  const patchItemField = async (item, payload, { onSuccess, onFail } = {}) => {
    if (!item?.id || savingFieldId === item.id) return false;
    try {
      setSavingFieldId(item.id);
      const updated = await api(`/api/inventory_items/${item.id}`, {
        method: "PATCH",
        body: { inventory_item: payload },
      });
      onSuccess?.(updated);
      return true;
    } catch (err) {
      console.error(err);
      alert("Could not save");
      onFail?.();
      return false;
    } finally {
      setSavingFieldId(null);
    }
  };

  const saveQuantity = async (item) => {
    const nextQty = parseQty(qtyDrafts[item.id]);
    const current = item.quantity == null ? null : item.quantity;
    if (nextQty === current) {
      setQtyDrafts((prev) => ({ ...prev, [item.id]: nextQty == null ? "" : String(nextQty) }));
      return;
    }
    updateItemInList(item.id, (row) => ({ ...row, quantity: nextQty }));
    await patchItemField(
      item,
      { quantity: nextQty },
      {
        onSuccess: (updated) => {
          updateItemInList(item.id, (row) => ({
            ...row,
            ...updated,
            quantity: updated.quantity == null ? nextQty : updated.quantity,
          }));
          setQtyDrafts((prev) => ({
            ...prev,
            [item.id]: (updated.quantity == null ? nextQty : updated.quantity) == null
              ? ""
              : String(updated.quantity == null ? nextQty : updated.quantity),
          }));
        },
        onFail: () => {
          updateItemInList(item.id, () => item);
          setQtyDrafts((prev) => ({
            ...prev,
            [item.id]: item.quantity == null ? "" : String(item.quantity),
          }));
        },
      }
    );
  };

  const saveBuyQuantity = async (item) => {
    const nextBuy = parseQty(buyDrafts[item.id]);
    const current = itemBuyQty(item) == null ? null : itemBuyQty(item);
    if (nextBuy === current) {
      setBuyDrafts((prev) => ({ ...prev, [item.id]: nextBuy == null ? "" : String(nextBuy) }));
      return;
    }
    updateItemInList(item.id, (row) => ({
      ...row,
      buyQuantity: nextBuy,
      lineTotalCents: (nextBuy || 0) * (itemCostCents(row) || 0),
    }));
    await patchItemField(
      item,
      { buy_quantity: nextBuy },
      {
        onSuccess: (updated) => {
          const savedBuy = itemBuyQty(updated);
          const buy = savedBuy == null ? nextBuy : savedBuy;
          updateItemInList(item.id, (row) => ({
            ...row,
            ...updated,
            buyQuantity: buy,
            costCents: itemCostCents(updated) ?? itemCostCents(row),
            lineTotalCents: (buy || 0) * (itemCostCents(updated) || itemCostCents(row) || 0),
          }));
          setBuyDrafts((prev) => ({
            ...prev,
            [item.id]: buy == null ? "" : String(buy),
          }));
        },
        onFail: () => {
          updateItemInList(item.id, () => item);
          setBuyDrafts((prev) => ({
            ...prev,
            [item.id]: itemBuyQty(item) == null ? "" : String(itemBuyQty(item)),
          }));
        },
      }
    );
  };

  const saveCost = async (item) => {
    const nextCents = centsFromDollarInput(costDrafts[item.id]);
    const current = itemCostCents(item);
    if (nextCents === current) {
      setCostDrafts((prev) => ({ ...prev, [item.id]: dollarDraftFromCents(nextCents) }));
      return;
    }
    updateItemInList(item.id, (row) => {
      const buy = itemBuyQty(row) || parseQty(buyDrafts[item.id]) || 0;
      return {
        ...row,
        costCents: nextCents,
        lineTotalCents: buy * (nextCents || 0),
      };
    });
    await patchItemField(
      item,
      { cost_cents: nextCents },
      {
        onSuccess: (updated) => {
          const unit = itemCostCents(updated) ?? nextCents;
          updateItemInList(item.id, (row) => {
            const buyQty =
              itemBuyQty(updated) ?? itemBuyQty(row) ?? parseQty(buyDrafts[item.id]) ?? 0;
            return {
              ...row,
              ...updated,
              costCents: unit,
              buyQuantity: itemBuyQty(updated) ?? itemBuyQty(row),
              lineTotalCents: (buyQty || 0) * (unit || 0),
            };
          });
          setCostDrafts((prev) => ({
            ...prev,
            [item.id]: dollarDraftFromCents(unit),
          }));
        },
        onFail: () => {
          updateItemInList(item.id, () => item);
          setCostDrafts((prev) => ({
            ...prev,
            [item.id]: dollarDraftFromCents(itemCostCents(item)),
          }));
        },
      }
    );
  };

  const openAdd = () => {
    setItemForm(emptyItemForm);
    setEditingItem(null);
    setShowAdd(true);
  };

  const openEdit = (item) => {
    setEditingItem(item);
    setItemForm({
      name: item.name || "",
      quantity: item.quantity == null ? "" : String(item.quantity),
      buyQuantity: itemBuyQty(item) == null ? "" : String(itemBuyQty(item)),
      notes: item.notes || "",
      status: item.status || "not_tracking",
      linkUrl: itemLinkUrl(item),
      costDollars: dollarDraftFromCents(itemCostCents(item)),
      packLocationIds: packIdsFromItem(item),
    });
    setShowAdd(true);
  };

  const addPackLocation = async (e) => {
    e?.preventDefault?.();
    const name = newPackName.trim();
    if (!name || addingPack || !listId) return;
    try {
      setAddingPack(true);
      const created = await api(`/api/inventory_lists/${listId}/pack_locations`, {
        method: "POST",
        body: { pack_location: { name, color_key: normalizePackColorKey(newPackColorKey) } },
      });
      setList((prev) => ({
        ...prev,
        packLocations: [...(prev?.packLocations || prev?.pack_locations || []), created],
      }));
      setNewPackName("");
      if (showAdd) {
        setItemForm((f) => {
          const ids = f.packLocationIds || [];
          if (ids.length >= MAX_PACK_LABELS_PER_ITEM || ids.includes(String(created.id))) return f;
          return { ...f, packLocationIds: [...ids, String(created.id)] };
        });
      }
    } catch (err) {
      console.error(err);
      alert(err?.message || "Could not add bag");
    } finally {
      setAddingPack(false);
    }
  };

  const updatePackLocationColor = async (loc, colorKey) => {
    if (!loc?.id || addingPack) return;
    const key = normalizePackColorKey(colorKey);
    try {
      setAddingPack(true);
      const updated = await api(`/api/inventory_pack_locations/${loc.id}`, {
        method: "PATCH",
        body: { pack_location: { color_key: key } },
      });
      setList((prev) => {
        const prevLocs = prev?.packLocations || prev?.pack_locations || [];
        const nextLocs = prevLocs.map((p) => (p.id === loc.id ? { ...p, ...updated } : p));
        const nextItems = (prev?.items || []).map((row) => {
          const ids = packIdsFromItem(row);
          if (!ids.includes(String(loc.id))) return row;
          const nextPacks = (row.packLocations || row.pack_locations || packsFromItem(row, nextLocs)).map((p) =>
            String(p.id) === String(loc.id) ? { ...p, ...updated } : p
          );
          return { ...row, packLocations: nextPacks, packLocation: nextPacks[0] || null };
        });
        return { ...prev, packLocations: nextLocs, items: nextItems };
      });
    } catch (err) {
      console.error(err);
      alert(err?.message || "Could not update label color");
    } finally {
      setAddingPack(false);
    }
  };

  const removePackLocation = async (loc) => {
    if (!loc?.id || addingPack) return;
    if (!window.confirm(`Remove “${loc.name}”? It will be removed from any items that use it.`)) return;
    try {
      setAddingPack(true);
      await api(`/api/inventory_pack_locations/${loc.id}`, { method: "DELETE" });
      setList((prev) => {
        const prevLocs = prev?.packLocations || prev?.pack_locations || [];
        const nextLocs = prevLocs.filter((p) => p.id !== loc.id);
        const nextItems = (prev?.items || []).map((row) => {
          const ids = packIdsFromItem(row).filter((id) => id !== String(loc.id));
          if (ids.length === packIdsFromItem(row).length) return row;
          const nextPacks = packsFromItem(row, prevLocs).filter((p) => String(p.id) !== String(loc.id));
          return {
            ...row,
            packLocationIds: ids.map(Number),
            packLocations: nextPacks,
            packLocation: nextPacks[0] || null,
            packLocationId: nextPacks[0]?.id ?? null,
          };
        });
        return { ...prev, packLocations: nextLocs, items: nextItems };
      });
    } catch (err) {
      console.error(err);
      alert("Could not remove bag");
    } finally {
      setAddingPack(false);
    }
  };

  const saveItem = async (e) => {
    e.preventDefault();
    const name = itemForm.name.trim();
    if (!name || savingItem) return;
    const payload = {
      name,
      quantity: parseQty(itemForm.quantity),
      notes: itemForm.notes.trim() || null,
      status: itemForm.status,
      link_url: normalizeLink(itemForm.linkUrl),
    };
    if (budgetEnabled) {
      payload.buy_quantity = parseQty(itemForm.buyQuantity);
      payload.cost_cents = centsFromDollarInput(itemForm.costDollars);
    }
    payload.pack_location_ids = (itemForm.packLocationIds || [])
      .map((id) => Number(id))
      .filter((id) => !Number.isNaN(id));
    try {
      setSavingItem(true);
      if (editingItem) {
        const updated = await api(`/api/inventory_items/${editingItem.id}`, {
          method: "PATCH",
          body: { inventory_item: payload },
        });
        const nextItems = items.map((row) =>
          row.id === editingItem.id ? { ...row, ...updated } : row
        );
        patchListState(nextItems);
        applyItemDrafts(nextItems);
      } else {
        const created = await api(`/api/inventory_lists/${listId}/items`, {
          method: "POST",
          body: { inventory_item: payload },
        });
        const nextItems = [...items, created];
        patchListState(nextItems);
        applyItemDrafts(nextItems);
      }
      setShowAdd(false);
      setEditingItem(null);
    } catch (err) {
      console.error(err);
      alert(err?.message || "Could not save item");
    } finally {
      setSavingItem(false);
    }
  };

  const removeItemById = async (itemId) => {
    if (!itemId || deletingId || savingItem) return;
    if (!window.confirm("Remove this item?")) return;
    try {
      setDeletingId(itemId);
      await api(`/api/inventory_items/${itemId}`, { method: "DELETE" });
      patchListState(items.filter((row) => row.id !== itemId));
      if (editingItem?.id === itemId) {
        setShowAdd(false);
        setEditingItem(null);
      }
    } catch (err) {
      console.error(err);
      alert("Could not remove item");
    } finally {
      setDeletingId(null);
    }
  };

  const deleteItem = async () => {
    if (!editingItem) return;
    await removeItemById(editingItem.id);
  };

  const duplicateList = async () => {
    if (!listId || duplicatingList) return;
    const label = (list?.name || "this list").trim();
    if (
      !window.confirm(
        `Duplicate "${label}"? You'll get a full copy and can rename it right away.`
      )
    ) {
      return;
    }
    try {
      setDuplicatingList(true);
      const created = await api(`/api/inventory_lists/${listId}/duplicate`, { method: "POST" });
      if (created?.id) {
        router.push(`/dashboard/inventory/${created.id}?rename=1`);
        return;
      }
      alert("Could not duplicate list");
    } catch (err) {
      console.error(err);
      alert(err?.message || "Could not duplicate list");
    } finally {
      setDuplicatingList(false);
    }
  };

  const deleteList = async () => {
    if (!listId) return;
    if (!window.confirm("Delete this whole list?")) return;
    try {
      await api(`/api/inventory_lists/${listId}`, { method: "DELETE" });
      window.location.href = "/dashboard/inventory";
    } catch (err) {
      console.error(err);
      alert("Could not delete list");
    }
  };

  if (loading) {
    return (
      <div className="clay-home-experiment min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)] flex items-center justify-center pb-20">
        <div className="animate-pulse-soft">
          <div className="clay-chip w-12 h-12 !rounded-full" />
        </div>
      </div>
    );
  }

  if (!list) {
    return (
      <div className="clay-home-experiment min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)] pb-24 px-4 pt-16">
        <div className="max-w-lg mx-auto text-center">
          <p className="text-[var(--error)] mb-4">{error || "List not found"}</p>
          <Link href="/dashboard/inventory" className="text-[var(--violet-600)] font-semibold">
            Back to Inventory
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="clay-home-experiment min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)] pb-28">
      <div className="sticky top-0 z-10 border-b border-white/50 bg-white/70 backdrop-blur-xl px-4 pt-12 pb-3.5 safe-area-top">
        <div className="max-w-xl mx-auto flex items-center gap-3">
          <Link
            href="/dashboard/inventory"
            className="clay-btn !h-10 !w-10 !rounded-full !p-0 inline-flex items-center justify-center flex-shrink-0"
            aria-label="Back to inventory"
          >
            <span className="relative z-[1]">
              <svg className="w-5 h-5 text-[var(--gray-700)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </span>
          </Link>
          <button
            type="button"
            onClick={() => {
              setNameDraft(list.name || "");
              setRenaming(true);
            }}
            className="min-w-0 flex-1 text-left cursor-pointer"
          >
            <h1 className="text-[20px] font-bold text-[var(--gray-900)] truncate">{list.name}</h1>
            <p className="text-[11px] text-[var(--gray-400)] mt-0.5">Tap name to rename</p>
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="clay-btn clay-btn-active !h-10 !rounded-full px-3.5 text-[12px] font-semibold text-[var(--gray-900)] cursor-pointer"
          >
            <span className="relative z-[1]">Add item</span>
          </button>
        </div>
      </div>

      <div className="px-4 pt-4 space-y-3 max-w-xl mx-auto">
        <div className="clay-chip !rounded-full p-0.5 flex w-full gap-0.5">
          {FILTERS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setFilter(opt.value)}
              className={`relative z-[1] h-8 flex-1 px-2 rounded-full text-[11px] font-semibold cursor-pointer whitespace-nowrap text-center ${
                filter === opt.value
                  ? "clay-btn clay-btn-active !h-8 !rounded-full text-[var(--gray-900)]"
                  : "text-[var(--gray-500)]"
              }`}
            >
              <span className="relative z-[1]">{opt.label}</span>
            </button>
          ))}
        </div>

        <InventorySearchAndPackFilters
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          packFilter={packFilter}
          onPackFilterChange={setPackFilter}
          packLocations={packLocations}
        />

        <div className="inventory-pack-panel !rounded-[16px] px-3 py-2.5 space-y-2 relative z-[1]">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[12px] font-bold text-[var(--gray-900)]">Share with crew</p>
              <p className="text-[10px] text-[var(--gray-400)] mt-0.5">View only — no prices</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={sharingEnabled}
              disabled={togglingShare || !shareToken}
              onClick={toggleSharing}
              className={`relative h-7 w-12 shrink-0 rounded-full transition-colors cursor-pointer disabled:opacity-50 ${
                sharingEnabled ? "bg-[var(--mint-500)]" : "bg-[var(--gray-300)]"
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${
                  sharingEnabled ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>
          {sharingEnabled && shareUrl ? (
            <button
              type="button"
              onClick={copyShareLink}
              className="clay-btn clay-btn-active w-full !h-10 !rounded-full text-[12px] font-semibold cursor-pointer"
            >
              <span className="relative z-[1]">{shareCopied ? "Link copied!" : "Copy share link"}</span>
            </button>
          ) : (
            <p className="text-[10px] text-[var(--gray-500)]">Turn sharing on to send a link to someone helping at the event.</p>
          )}
        </div>

        <div className="inventory-pack-panel !rounded-[16px] px-3 py-2">
          <button
            type="button"
            onClick={() => setShowPackSection((v) => !v)}
            className="flex w-full items-center gap-2 text-left cursor-pointer relative z-[1]"
            aria-expanded={showPackSection}
          >
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-bold text-[var(--gray-900)]">Pack labels</p>
              <p className="text-[10px] text-[var(--gray-400)] truncate mt-0.5">
                {packLocations.length > 0
                  ? packLocations.map((l) => l.name).join(" · ")
                  : "Optional — tag items by bag or kit"}
              </p>
            </div>
            <span
              className={`text-[var(--gray-400)] text-sm transition-transform flex-shrink-0 ${showPackSection ? "rotate-180" : ""}`}
              aria-hidden
            >
              ▾
            </span>
          </button>
          {showPackSection ? (
            <div className="mt-2 pt-2 border-t border-[var(--gray-100)] relative z-[1]">
              <PackLabelsEditor
                packLocations={packLocations}
                newPackName={newPackName}
                setNewPackName={setNewPackName}
                newPackColorKey={newPackColorKey}
                setNewPackColorKey={setNewPackColorKey}
                onSubmitAdd={addPackLocation}
                onRemove={removePackLocation}
                onColorChange={updatePackLocationColor}
                addingPack={addingPack}
              />
            </div>
          ) : null}
        </div>

        <div className="inventory-pack-panel !rounded-[16px] px-3 py-2 flex items-center justify-between gap-3 relative z-[1]">
          <p className="text-[13px] font-bold text-[var(--gray-900)]">Budget mode</p>
          <button
            type="button"
            role="switch"
            aria-checked={budgetEnabled}
            disabled={togglingBudget}
            onClick={toggleBudget}
            className={`relative z-[1] h-7 w-12 rounded-full transition-colors cursor-pointer disabled:opacity-50 ${
              budgetEnabled ? "bg-[var(--mint-500)]" : "bg-[var(--gray-300)]"
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${
                budgetEnabled ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        {budgetEnabled ? (() => {
          const shoppingCents = totals.shoppingTotalCents ?? totals.needToBuyCostCents ?? 0;
          const selectedEvent = vendorEvents.find((ev) => ev.key === selectedEventKey) || null;
          const selectedEventPayoutCents =
            selectedEvent?.payoutCents != null && selectedEvent.payoutCents > 0
              ? selectedEvent.payoutCents
              : null;
          const usingEventPayout = budgetSource === "event" && selectedEventPayoutCents != null;
          const eventBudgetCents = usingEventPayout
            ? selectedEventPayoutCents
            : centsFromDollarInput(eventBudgetDraft);
          const hasEventBudget = eventBudgetCents != null && eventBudgetCents > 0;
          const profitCents = hasEventBudget ? eventBudgetCents - shoppingCents : null;
          const profitPct = hasEventBudget ? (profitCents / eventBudgetCents) * 100 : null;
          const isLoss = profitCents != null && profitCents < 0;

          return (
          <div className="clay-card !rounded-[22px] overflow-hidden">
            <div
              className="relative z-[1] px-4 py-3.5 space-y-3"
              style={{
                background:
                  "linear-gradient(165deg, rgba(16,185,129,0.12) 0%, rgba(255,255,255,0.9) 55%, rgba(42,169,255,0.08) 100%)",
              }}
            >
              <div className="flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--mint-700)]">
                    Shopping total
                  </p>
                  <p className="text-[28px] font-bold tracking-tight text-[var(--gray-900)] leading-none mt-1 tabular-nums">
                    {dollarsFromCents(shoppingCents)}
                  </p>
                  <p className="text-[11px] text-[var(--gray-500)] mt-1.5">
                    Buy × $/qty · updates as you type
                  </p>
                </div>
                <div className="flex flex-col gap-1.5 flex-shrink-0">
                  <div className="clay-chip !rounded-[12px] px-2.5 py-1.5 text-right min-w-[72px]">
                    <p className="text-[9px] font-bold uppercase tracking-wide text-[var(--info)]">Need</p>
                    <p className="text-[15px] font-bold text-[var(--gray-900)] tabular-nums leading-none mt-0.5">
                      {totals.neededQuantityTotal}
                    </p>
                  </div>
                  <div className="clay-chip !rounded-[12px] px-2.5 py-1.5 text-right min-w-[72px]">
                    <p className="text-[9px] font-bold uppercase tracking-wide text-[var(--gray-400)]">Buy</p>
                    <p className="text-[15px] font-bold text-[var(--gray-900)] tabular-nums leading-none mt-0.5">
                      {totals.buyQuantityTotal}
                    </p>
                  </div>
                </div>
              </div>

              {/* Event selector (optional) + Event budget input + Profitability */}
              <div className="pt-3 border-t border-black/5 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="event-link-select" className="text-[12px] font-bold text-[var(--gray-800)] flex-shrink-0">
                    Event <span className="font-normal text-[var(--gray-400)]">(optional)</span>
                  </label>
                  <select
                    id="event-link-select"
                    value={selectedEventKey}
                    onChange={(e) => {
                      const nextKey = e.target.value;
                      setSelectedEventKey(nextKey);
                      if (typeof window !== "undefined") {
                        if (nextKey) {
                          window.localStorage.setItem(`vehndr_inventory_event_${listId}`, nextKey);
                        } else {
                          window.localStorage.removeItem(`vehndr_inventory_event_${listId}`);
                          window.localStorage.removeItem(`vehndr_inventory_budget_source_${listId}`);
                        }
                      }
                      if (nextKey) {
                        const match = vendorEvents.find((ev) => ev.key === nextKey);
                        if (match?.payoutCents != null && match.payoutCents > 0) {
                          setBudgetSource("event");
                          if (typeof window !== "undefined") {
                            window.localStorage.setItem(`vehndr_inventory_budget_source_${listId}`, "event");
                          }
                          saveEventBudget(dollarDraftFromCents(match.payoutCents));
                        } else {
                          setBudgetSource("manual");
                          if (typeof window !== "undefined") {
                            window.localStorage.setItem(`vehndr_inventory_budget_source_${listId}`, "custom");
                          }
                        }
                      } else {
                        setBudgetSource("manual");
                      }
                    }}
                    className="max-w-[210px] w-full h-9 clay-chip !rounded-[12px] px-2.5 text-[12px] font-semibold text-[var(--gray-800)] outline-none truncate"
                  >
                    <option value="">No event (manual budget)</option>
                    {vendorEvents.map((ev) => (
                      <option key={ev.key} value={ev.key}>
                        {ev.name}{ev.payoutCents ? ` (${dollarsFromCents(ev.payoutCents)})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedEvent && selectedEventPayoutCents != null ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[var(--gray-500)] font-medium">Budget source</span>
                    <div className="inline-flex rounded-full p-0.5 bg-white/80 border border-black/5">
                      <button
                        type="button"
                        onClick={() => {
                          setBudgetSource("event");
                          if (typeof window !== "undefined") {
                            window.localStorage.setItem(`vehndr_inventory_budget_source_${listId}`, "event");
                          }
                          saveEventBudget(dollarDraftFromCents(selectedEventPayoutCents));
                        }}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                          usingEventPayout
                            ? "bg-[var(--violet-600)] text-white shadow-sm"
                            : "text-[var(--gray-600)] hover:text-[var(--gray-900)]"
                        }`}
                      >
                        Event earnings
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBudgetSource("manual");
                          if (typeof window !== "undefined") {
                            window.localStorage.setItem(`vehndr_inventory_budget_source_${listId}`, "custom");
                          }
                        }}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                          !usingEventPayout
                            ? "bg-[var(--violet-600)] text-white shadow-sm"
                            : "text-[var(--gray-600)] hover:text-[var(--gray-900)]"
                        }`}
                      >
                        Custom
                      </button>
                    </div>
                  </div>
                ) : null}

                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="event-budget-input" className="text-[12px] font-bold text-[var(--gray-800)]">
                    Vendor event budget
                  </label>
                  <div className="relative flex items-center w-36">
                    <span className="absolute left-3 text-[13px] font-semibold text-[var(--gray-400)] pointer-events-none">$</span>
                    <input
                      id="event-budget-input"
                      type="text"
                      inputMode="decimal"
                      value={usingEventPayout ? dollarDraftFromCents(selectedEventPayoutCents) : eventBudgetDraft}
                      disabled={savingEventBudget}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (usingEventPayout) {
                          setBudgetSource("manual");
                          if (typeof window !== "undefined") {
                            window.localStorage.setItem(`vehndr_inventory_budget_source_${listId}`, "custom");
                          }
                        }
                        setEventBudgetDraft(val);
                        if (typeof window !== "undefined") {
                          window.localStorage.setItem(`vehndr_inventory_budget_${listId}`, val);
                        }
                      }}
                      onBlur={(e) => saveEventBudget(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.currentTarget.blur();
                        }
                      }}
                      placeholder="0.00"
                      className="w-full h-9 clay-chip !rounded-[12px] pl-6 pr-3 text-[13px] font-bold text-right text-[var(--gray-900)] outline-none tabular-nums"
                    />
                  </div>
                </div>

                {hasEventBudget ? (
                  <div
                    className={`rounded-[14px] px-3 py-2.5 flex items-center justify-between gap-3 ${
                      isLoss
                        ? "bg-[var(--coral-50)] border border-[var(--coral-100)]"
                        : "bg-[var(--mint-50)] border border-[var(--mint-100)]"
                    }`}
                  >
                    <div>
                      <p className={`text-[10px] font-bold uppercase tracking-wide ${isLoss ? "text-[var(--coral-600)]" : "text-[var(--mint-700)]"}`}>
                        Profitability
                      </p>
                      <p className={`text-[18px] font-bold tabular-nums leading-tight mt-0.5 ${isLoss ? "text-[var(--coral-600)]" : "text-[var(--mint-700)]"}`}>
                        {isLoss ? `-${dollarsFromCents(Math.abs(profitCents))}` : dollarsFromCents(profitCents)}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[13px] font-bold tabular-nums ${
                        isLoss
                          ? "bg-white/80 text-[var(--coral-600)]"
                          : "bg-white/80 text-[var(--mint-700)]"
                      }`}
                    >
                      {profitPct >= 0 ? "+" : ""}
                      {profitPct.toFixed(1).replace(/\.0$/, "")}%
                    </span>
                  </div>
                ) : (
                  <p className="text-[11px] text-[var(--gray-400)]">
                    Enter your vendor event budget to see profit in dollars and %.
                  </p>
                )}
              </div>
            </div>
          </div>
          );
        })() : null}

        <div className="px-1 text-[11px] text-[var(--gray-500)] flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span>⚪ Not tracking</span>
          <span>🛍️ Need to buy</span>
          <span>✅ In stock</span>
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <p className="text-[13px] font-bold text-[var(--gray-900)]">Items</p>
          <button
            type="button"
            onClick={openAdd}
            className="clay-btn clay-btn-active !h-9 !rounded-full px-3.5 text-[12px] font-semibold text-[var(--gray-900)] cursor-pointer inline-flex items-center gap-1.5"
          >
            <span className="relative z-[1] inline-flex items-center gap-1.5">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
              </svg>
              Add item
            </span>
          </button>
        </div>

        {filtered.length === 0 ? (
          <div className="clay-card !rounded-[22px] px-5 py-8 text-center">
            <div className="relative z-[1]">
              <p className="text-[14px] text-[var(--gray-500)] mb-4">
                {items.length === 0
                  ? "No items yet. Add cups, napkins, findings…"
                  : filtersActive
                    ? "Nothing matches your search or filters."
                    : "Nothing in this filter."}
              </p>
              {items.length === 0 ? (
                <button
                  type="button"
                  onClick={openAdd}
                  className="clay-btn clay-btn-active !h-11 !rounded-full px-5 text-[13px] font-semibold cursor-pointer"
                >
                  <span className="relative z-[1]">Add item</span>
                </button>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="clay-card !rounded-[22px] overflow-hidden p-0">
            <div className="relative z-[1]">
              {budgetEnabled ? (
                <>
                  <div className="flex items-center gap-1 px-2 py-1.5 border-b border-[var(--gray-100)] bg-white/50">
                    <button
                      type="button"
                      onClick={() => setShowBudgetHelp((v) => !v)}
                      className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[var(--gray-200)] bg-white text-[10px] font-bold text-[var(--gray-500)] cursor-pointer flex-shrink-0"
                      aria-expanded={showBudgetHelp}
                      aria-label="What do these columns mean?"
                      title="What do these columns mean?"
                    >
                      i
                    </button>
                    <div className="min-w-0 flex-1 text-[9px] font-bold uppercase tracking-wide text-[var(--gray-400)]">
                      Item
                    </div>
                    {/* Phone: only Total in the compact row. Desktop: all columns. */}
                    <div className="hidden sm:flex items-center gap-1 flex-shrink-0 text-[9px] font-bold uppercase tracking-wide text-[var(--gray-400)]">
                      <span className="w-8 text-center text-[var(--info)]">Need</span>
                      <span className="w-8 text-center">Buy</span>
                      <span className="w-9 text-center">$/qty</span>
                    </div>
                    <div className="w-12 text-center text-[9px] font-bold uppercase tracking-wide text-[var(--gray-400)] flex-shrink-0">
                      Total
                    </div>
                    <div className="w-[80px] sm:w-[52px] flex-shrink-0" aria-hidden="true" />
                  </div>
                  {showBudgetHelp ? (
                    <div className="px-3 py-2.5 border-b border-[var(--gray-100)] bg-[var(--violet-50)]/60 text-[11px] text-[var(--gray-700)] space-y-1.5">
                      <p>
                        <span className="font-bold">Need</span> — how many you want for the event (ex: 10 glitter packs).
                      </p>
                      <p>
                        <span className="font-bold">Buy</span> — how many you’re purchasing now (ex: 5, if you already have some).
                      </p>
                      <p>
                        <span className="font-bold">$/qty</span> — price for one (unit cost).
                      </p>
                      <p>
                        <span className="font-bold">Total</span> — Buy × $/qty. Shopping total adds these up for every item.
                      </p>
                      <p className="text-[var(--gray-500)] sm:hidden">
                        On your phone, tap the arrow on a row to edit Need, Buy, and $/qty.
                      </p>
                    </div>
                  ) : null}
                </>
              ) : null}
              <ul className="divide-y divide-[var(--gray-100)]">
                {filtered.map((item) => {
                  const link = itemLinkUrl(item);
                  const lineTotal = liveLineTotalCents(item, buyDrafts, costDrafts);
                  const budgetExpanded = expandedBudgetId === item.id;
                  const renderBudgetFields = () => (
                    <>
                      <div className="w-8 flex justify-center flex-shrink-0">
                        <InlineQtyField
                          hideLabel
                          value={qtyDrafts[item.id] ?? ""}
                          disabled={savingFieldId === item.id}
                          onChange={(e) =>
                            setQtyDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          onSave={() => saveQuantity(item)}
                          ariaLabel={`Needed quantity for ${item.name}`}
                          inputClassName={needQtyInputClass}
                        />
                      </div>
                      <div className="w-8 flex justify-center flex-shrink-0">
                        <InlineQtyField
                          hideLabel
                          value={buyDrafts[item.id] ?? ""}
                          disabled={savingFieldId === item.id}
                          onChange={(e) =>
                            setBuyDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          onSave={() => saveBuyQuantity(item)}
                          ariaLabel={`Buy quantity for ${item.name}`}
                        />
                      </div>
                      <div className="w-9 flex justify-center flex-shrink-0">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={costDrafts[item.id] ?? ""}
                          disabled={savingFieldId === item.id}
                          onChange={(e) =>
                            setCostDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          onBlur={() => saveCost(item)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              e.currentTarget.blur();
                            }
                          }}
                          onClick={(e) => e.stopPropagation()}
                          aria-label={`Price per qty for ${item.name}`}
                          className={costInputClass}
                          placeholder="—"
                        />
                      </div>
                    </>
                  );
                  return (
                    <li
                      key={item.id}
                      className={budgetEnabled ? "px-2 py-1.5" : "px-2 py-1.5 flex items-center gap-1 min-h-[40px]"}
                    >
                      {budgetEnabled ? (
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-1 min-h-[40px]">
                            <StatusPicker
                              status={item.status}
                              disabled={savingFieldId === item.id}
                              onChange={(status) => setItemStatus(item, status)}
                            />
                            <button
                              type="button"
                              onClick={() => openEdit(item)}
                              className="min-w-0 flex-1 basis-0 overflow-hidden text-left cursor-pointer px-0.5 flex flex-col items-start gap-0.5"
                              title={item.name}
                            >
                              <span className="block w-full text-[12px] font-semibold text-[var(--gray-900)] truncate">
                                {item.name}
                              </span>
                              <ItemPackTags item={item} packLocations={packLocations} />
                            </button>
                            <div className="hidden sm:flex items-center gap-1 flex-shrink-0">
                              {renderBudgetFields()}
                            </div>
                            <div className="w-12 flex-shrink-0 text-center">
                              <span className="text-[11px] font-bold text-[var(--gray-900)] tabular-nums">
                                {lineTotal > 0 ? dollarsFromCents(lineTotal) : "—"}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedBudgetId((prev) => (prev === item.id ? null : item.id))
                              }
                              className="sm:hidden inline-flex h-6 w-6 items-center justify-center rounded-full border border-[var(--gray-200)] bg-white text-[var(--gray-500)] flex-shrink-0 cursor-pointer"
                              aria-expanded={budgetExpanded}
                              aria-label={
                                budgetExpanded
                                  ? `Hide numbers for ${item.name}`
                                  : `Edit numbers for ${item.name}`
                              }
                            >
                              <svg
                                className={`w-3.5 h-3.5 transition-transform ${budgetExpanded ? "rotate-180" : ""}`}
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                              >
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                              </svg>
                            </button>
                            {link ? (
                              <a
                                href={link}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="clay-btn !h-6 !w-6 !rounded-full !p-0 inline-flex items-center justify-center flex-shrink-0"
                                aria-label={`Open link for ${item.name}`}
                                title="Open link"
                              >
                                <span className="relative z-[1]">
                                  <svg className="w-3.5 h-3.5 text-[var(--info)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                                  </svg>
                                </span>
                              </a>
                            ) : (
                              <div className="w-6 flex-shrink-0" aria-hidden="true" />
                            )}
                            <button
                              type="button"
                              onClick={() => removeItemById(item.id)}
                              disabled={deletingId === item.id}
                              className="clay-btn !h-6 !w-6 !rounded-full !p-0 inline-flex items-center justify-center flex-shrink-0 cursor-pointer disabled:opacity-50"
                              aria-label={`Remove ${item.name}`}
                            >
                              <span className="relative z-[1]">
                                <svg className="w-3.5 h-3.5 text-[var(--error)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3m-7 0h8" />
                                </svg>
                              </span>
                            </button>
                          </div>
                          {budgetExpanded ? (
                            <div className="sm:hidden flex items-center justify-end gap-2 pl-[2px] pb-0.5">
                              <span className="text-[9px] font-bold uppercase tracking-wide text-[var(--info)] w-8 text-center">
                                Need
                              </span>
                              <span className="text-[9px] font-bold uppercase tracking-wide text-[var(--gray-400)] w-8 text-center">
                                Buy
                              </span>
                              <span className="text-[9px] font-bold uppercase tracking-wide text-[var(--gray-400)] w-9 text-center">
                                $/qty
                              </span>
                            </div>
                          ) : null}
                          {budgetExpanded ? (
                            <div className="sm:hidden flex items-center justify-end gap-2 pb-0.5">
                              {renderBudgetFields()}
                            </div>
                          ) : null}
                        </div>
                      ) : (
                        <>
                          <StatusPicker
                            status={item.status}
                            disabled={savingFieldId === item.id}
                            onChange={(status) => setItemStatus(item, status)}
                          />
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            className="min-w-0 flex-1 basis-0 overflow-hidden text-left cursor-pointer px-0.5 flex flex-col items-start gap-0.5"
                            title={item.name}
                          >
                            <span className="block w-full text-[12px] font-semibold text-[var(--gray-900)] truncate">
                              {item.name}
                            </span>
                            <ItemPackTags item={item} packLocations={packLocations} />
                          </button>
                          <InlineQtyField
                            label="Qty"
                            value={qtyDrafts[item.id] ?? ""}
                            disabled={savingFieldId === item.id}
                            onChange={(e) =>
                              setQtyDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                            }
                            onSave={() => saveQuantity(item)}
                            ariaLabel={`Quantity for ${item.name}`}
                            inputClassName={needQtyInputClass}
                          />
                          {link ? (
                            <a
                              href={link}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="clay-btn !h-6 !w-6 !rounded-full !p-0 inline-flex items-center justify-center flex-shrink-0"
                              aria-label={`Open link for ${item.name}`}
                              title="Open link"
                            >
                              <span className="relative z-[1]">
                                <svg className="w-3.5 h-3.5 text-[var(--info)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                                </svg>
                              </span>
                            </a>
                          ) : (
                            <div className="w-6 flex-shrink-0" aria-hidden="true" />
                          )}
                          <button
                            type="button"
                            onClick={() => removeItemById(item.id)}
                            disabled={deletingId === item.id}
                            className="clay-btn !h-6 !w-6 !rounded-full !p-0 inline-flex items-center justify-center flex-shrink-0 cursor-pointer disabled:opacity-50"
                            aria-label={`Remove ${item.name}`}
                          >
                            <span className="relative z-[1]">
                              <svg className="w-3.5 h-3.5 text-[var(--error)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3m-7 0h8" />
                              </svg>
                            </span>
                          </button>
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={duplicateList}
          disabled={duplicatingList}
          className="w-full text-center text-[12px] font-semibold text-[var(--gray-800)] py-2 cursor-pointer disabled:opacity-50"
        >
          {duplicatingList ? "Copying list…" : "Duplicate list"}
        </button>
        <button
          type="button"
          onClick={deleteList}
          className="w-full text-center text-[12px] font-medium text-[var(--error)] py-2 cursor-pointer"
        >
          Delete list
        </button>
      </div>

      {renaming ? (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 px-4 pb-6 sm:pb-0">
          <form onSubmit={saveName} className="clay-card !rounded-[28px] w-full max-w-md p-5">
            <div className="relative z-[1]">
              <h2 className="text-[17px] font-bold text-[var(--gray-900)] mb-3">Rename list</h2>
              <input
                autoFocus
                type="text"
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                className="w-full clay-chip !rounded-[14px] px-3.5 py-3 text-[14px] outline-none"
              />
              <div className="flex gap-2 mt-4">
                <button
                  type="button"
                  onClick={() => setRenaming(false)}
                  className="clay-btn flex-1 !h-11 !rounded-full text-[13px] font-semibold cursor-pointer"
                >
                  <span className="relative z-[1]">Cancel</span>
                </button>
                <button
                  type="submit"
                  disabled={!nameDraft.trim() || savingName}
                  className="clay-btn clay-btn-active flex-1 !h-11 !rounded-full text-[13px] font-semibold cursor-pointer disabled:opacity-50"
                >
                  <span className="relative z-[1]">{savingName ? "Saving…" : "Save"}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      ) : null}

      {showAdd ? (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 px-4 pb-6 sm:pb-0">
          <form
            onSubmit={saveItem}
            className="clay-card !rounded-[28px] w-full max-w-md p-5 mx-auto max-h-[85vh] overflow-y-auto"
          >
            <div className="relative z-[1] space-y-3">
              <h2 className="text-[17px] font-bold text-[var(--gray-900)]">
                {editingItem ? "Edit item" : "Add item"}
              </h2>
              <div>
                <FieldLabel>Name</FieldLabel>
                <input
                  autoFocus
                  type="text"
                  value={itemForm.name}
                  onChange={(e) => setItemForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. Gold Glitter"
                  className="w-full clay-chip !rounded-[14px] px-3.5 py-3 text-[14px] outline-none box-border"
                />
              </div>
              <div className="rounded-[14px] border border-[var(--gray-100)] bg-white/70 px-3 py-2.5 space-y-2">
                <FieldLabel
                  hint={
                    packLocations.length
                      ? `Tap labels (up to ${MAX_PACK_LABELS_PER_ITEM}) — e.g. outer bag and inner kit`
                      : "Add a name below, then tap it"
                  }
                >
                  Pack label
                </FieldLabel>
                {packLocations.length > 0 ? (
                  <PackLabelPicker
                    value={itemForm.packLocationIds}
                    disabled={savingItem}
                    packLocations={packLocations}
                    onChange={(next) =>
                      setItemForm((f) => {
                        const prev = f.packLocationIds || [];
                        const resolved = typeof next === "function" ? next(prev) : next;
                        return { ...f, packLocationIds: normalizePackLocationIds(resolved) };
                      })
                    }
                  />
                ) : (
                  <p className="text-[11px] text-[var(--gray-500)]">No labels yet.</p>
                )}
                <PackLabelsEditor
                  packLocations={packLocations}
                  newPackName={newPackName}
                  setNewPackName={setNewPackName}
                  newPackColorKey={newPackColorKey}
                  setNewPackColorKey={setNewPackColorKey}
                  onSubmitAdd={addPackLocation}
                  onRemove={removePackLocation}
                  onColorChange={updatePackLocationColor}
                  addingPack={addingPack}
                />
              </div>
              <div>
                <FieldLabel hint={budgetEnabled ? "How many you want for the event" : "Optional"}>
                  {budgetEnabled ? "Need" : "Quantity"}
                </FieldLabel>
                <input
                  type="number"
                  min="0"
                  inputMode="numeric"
                  value={itemForm.quantity}
                  onChange={(e) => setItemForm((f) => ({ ...f, quantity: e.target.value }))}
                  placeholder={budgetEnabled ? "e.g. 10" : "Optional"}
                  className={`w-full clay-chip !rounded-[14px] px-3.5 py-3 text-[14px] outline-none box-border ${
                    budgetEnabled ? "!bg-[var(--info-50)] text-[var(--info)] border border-[var(--info-100)]" : ""
                  }`}
                />
              </div>
              {budgetEnabled ? (
                <>
                  <div>
                    <FieldLabel hint="How many you’re purchasing now">Buy</FieldLabel>
                    <input
                      type="number"
                      min="0"
                      inputMode="numeric"
                      value={itemForm.buyQuantity}
                      onChange={(e) => setItemForm((f) => ({ ...f, buyQuantity: e.target.value }))}
                      placeholder="e.g. 5"
                      className="w-full clay-chip !rounded-[14px] px-3.5 py-3 text-[14px] outline-none box-border"
                    />
                  </div>
                  <div>
                    <FieldLabel hint="Price for one — Total = Buy × $/qty">$/qty</FieldLabel>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={itemForm.costDollars}
                      onChange={(e) => setItemForm((f) => ({ ...f, costDollars: e.target.value }))}
                      placeholder="e.g. 2.50"
                      className="w-full clay-chip !rounded-[14px] px-3.5 py-3 text-[14px] outline-none box-border"
                    />
                  </div>
                </>
              ) : null}
              <div>
                <FieldLabel hint="Paste any website — https:// is added if needed">Link</FieldLabel>
                <input
                  type="text"
                  inputMode="url"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={itemForm.linkUrl}
                  onChange={(e) => setItemForm((f) => ({ ...f, linkUrl: e.target.value }))}
                  placeholder="amazon.com or https://…"
                  className="w-full clay-chip !rounded-[14px] px-3.5 py-3 text-[14px] outline-none box-border"
                />
              </div>
              <div>
                <FieldLabel>Notes</FieldLabel>
                <textarea
                  value={itemForm.notes}
                  onChange={(e) => setItemForm((f) => ({ ...f, notes: e.target.value }))}
                  placeholder="Optional"
                  rows={2}
                  className="w-full clay-chip !rounded-[14px] px-3.5 py-3 text-[14px] outline-none resize-none box-border"
                />
              </div>
              <p className="text-[11px] font-semibold text-[var(--gray-500)]">Status</p>
              <div className="grid grid-cols-3 gap-2">
                {STATUSES.map((status) => {
                  const selected = itemForm.status === status;
                  const label =
                    status === "not_tracking"
                      ? "Not tracking"
                      : status === "need_to_buy"
                        ? "Need to buy"
                        : "In stock";
                  const selectedTone =
                    status === "need_to_buy"
                      ? "bg-[var(--amber-50)] text-[var(--amber-700)] border-[var(--amber-300)]"
                      : status === "in_stock"
                        ? "bg-[var(--mint-50)] text-[var(--mint-800)] border-[var(--mint-300)]"
                        : "bg-[var(--violet-50)] text-[var(--violet-800)] border-[var(--violet-300)]";
                  return (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setItemForm((f) => ({ ...f, status }))}
                      aria-pressed={selected}
                      className={`flex flex-col items-center gap-1.5 rounded-[16px] border-2 px-2 py-2.5 text-[10px] font-bold leading-tight cursor-pointer transition-all ${
                        selected
                          ? `${selectedTone} shadow-sm scale-[1.02]`
                          : "border-transparent bg-white/60 text-[var(--gray-400)] opacity-70"
                      }`}
                    >
                      <StatusIcon status={status} />
                      <span>{label}</span>
                      {selected ? (
                        <span className="text-[9px] font-semibold uppercase tracking-wide">Selected</span>
                      ) : (
                        <span className="h-3" />
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowAdd(false);
                    setEditingItem(null);
                  }}
                  className="clay-btn flex-1 !h-11 !rounded-full text-[13px] font-semibold cursor-pointer"
                >
                  <span className="relative z-[1]">Cancel</span>
                </button>
                <button
                  type="submit"
                  disabled={!itemForm.name.trim() || savingItem}
                  className="clay-btn clay-btn-active flex-1 !h-11 !rounded-full text-[13px] font-semibold cursor-pointer disabled:opacity-50"
                >
                  <span className="relative z-[1]">{savingItem ? "Saving…" : "Save"}</span>
                </button>
              </div>
              {editingItem ? (
                <button
                  type="button"
                  onClick={deleteItem}
                  className="w-full text-center text-[12px] font-medium text-[var(--error)] py-1 cursor-pointer"
                >
                  Delete item
                </button>
              ) : null}
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
