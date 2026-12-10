"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AuthGate from "../../../../components/AuthGate";
import { api } from "../../../../services/api";

const STATUSES = ["not_tracking", "need_to_buy", "in_stock"];
const FILTERS = [
  { value: "all", label: "All" },
  { value: "need_to_buy", label: "Need to buy" },
  { value: "in_stock", label: "In stock" },
];

const emptyItemForm = {
  name: "",
  quantity: "",
  notes: "",
  status: "not_tracking",
  linkUrl: "",
  costDollars: "",
};

function nextStatus(current) {
  const i = STATUSES.indexOf(current);
  return STATUSES[(i + 1) % STATUSES.length];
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

function itemCostCents(item) {
  return item.costCents ?? item.cost_cents ?? null;
}

function itemLinkUrl(item) {
  return item.linkUrl || item.link_url || "";
}

function summarizeItems(items) {
  return {
    itemCount: items.length,
    needToBuyCount: items.filter((row) => row.status === "need_to_buy").length,
    needToBuyCostCents: items.reduce(
      (sum, row) => sum + (row.status === "need_to_buy" ? (itemCostCents(row) || 0) : 0),
      0
    ),
  };
}

function StatusIcon({ status }) {
  const label =
    status === "need_to_buy" ? "Need to buy" : status === "in_stock" ? "In stock" : "Not tracking";
  return (
    <span
      className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--gray-200)] bg-white/80 text-[18px] leading-none"
      title={label}
      aria-hidden="true"
    >
      {statusEmoji(status)}
    </span>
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
  const listId = params?.listId;
  const [list, setList] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [error, setError] = useState(null);
  const [renaming, setRenaming] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [togglingBudget, setTogglingBudget] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const [itemForm, setItemForm] = useState(emptyItemForm);
  const [savingItem, setSavingItem] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [qtyDrafts, setQtyDrafts] = useState({});
  const [costDrafts, setCostDrafts] = useState({});
  const [savingQtyId, setSavingQtyId] = useState(null);
  const [savingCostId, setSavingCostId] = useState(null);

  const applyItemDrafts = (items) => {
    const nextQty = {};
    const nextCost = {};
    (items || []).forEach((item) => {
      nextQty[item.id] = item.quantity == null ? "" : String(item.quantity);
      nextCost[item.id] = dollarDraftFromCents(itemCostCents(item));
    });
    setQtyDrafts(nextQty);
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

  const items = list?.items || [];
  const budgetEnabled = Boolean(list?.budgetEnabled ?? list?.budget_enabled);
  const filtered = useMemo(() => {
    if (filter === "all") return items;
    return items.filter((item) => item.status === filter);
  }, [items, filter]);

  const needToBuyTotalCents = useMemo(() => {
    return items.reduce(
      (sum, row) => sum + (row.status === "need_to_buy" ? (itemCostCents(row) || 0) : 0),
      0
    );
  }, [items]);

  const patchListState = (nextItems, extra = {}) => {
    setList((prev) => ({
      ...prev,
      ...extra,
      items: nextItems,
      ...summarizeItems(nextItems),
    }));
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

  const cycleStatus = async (item, e) => {
    e?.stopPropagation?.();
    const status = nextStatus(item.status);
    try {
      const updated = await api(`/api/inventory_items/${item.id}`, {
        method: "PATCH",
        body: { inventory_item: { status } },
      });
      const nextItems = items.map((row) => (row.id === item.id ? { ...row, ...updated } : row));
      patchListState(nextItems);
    } catch (err) {
      console.error(err);
      alert("Could not update status");
    }
  };

  const saveQuantity = async (item) => {
    if (!item?.id || savingQtyId === item.id) return;
    const raw = qtyDrafts[item.id];
    const nextQty =
      raw === "" || raw == null ? null : Math.max(0, parseInt(raw, 10) || 0);
    const current = item.quantity == null ? null : item.quantity;
    if (nextQty === current) {
      setQtyDrafts((prev) => ({
        ...prev,
        [item.id]: nextQty == null ? "" : String(nextQty),
      }));
      return;
    }
    try {
      setSavingQtyId(item.id);
      const updated = await api(`/api/inventory_items/${item.id}`, {
        method: "PATCH",
        body: { inventory_item: { quantity: nextQty } },
      });
      const nextItems = items.map((row) => (row.id === item.id ? { ...row, ...updated } : row));
      patchListState(nextItems);
      setQtyDrafts((prev) => ({
        ...prev,
        [item.id]: updated.quantity == null ? "" : String(updated.quantity),
      }));
    } catch (err) {
      console.error(err);
      alert("Could not update quantity");
      setQtyDrafts((prev) => ({
        ...prev,
        [item.id]: item.quantity == null ? "" : String(item.quantity),
      }));
    } finally {
      setSavingQtyId(null);
    }
  };

  const saveCost = async (item) => {
    if (!item?.id || savingCostId === item.id) return;
    const nextCents = centsFromDollarInput(costDrafts[item.id]);
    const current = itemCostCents(item);
    if (nextCents === current) {
      setCostDrafts((prev) => ({
        ...prev,
        [item.id]: dollarDraftFromCents(nextCents),
      }));
      return;
    }
    try {
      setSavingCostId(item.id);
      const updated = await api(`/api/inventory_items/${item.id}`, {
        method: "PATCH",
        body: { inventory_item: { cost_cents: nextCents } },
      });
      const nextItems = items.map((row) => (row.id === item.id ? { ...row, ...updated } : row));
      patchListState(nextItems);
      setCostDrafts((prev) => ({
        ...prev,
        [item.id]: dollarDraftFromCents(itemCostCents(updated)),
      }));
    } catch (err) {
      console.error(err);
      alert("Could not update cost");
      setCostDrafts((prev) => ({
        ...prev,
        [item.id]: dollarDraftFromCents(itemCostCents(item)),
      }));
    } finally {
      setSavingCostId(null);
    }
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
      notes: item.notes || "",
      status: item.status || "not_tracking",
      linkUrl: itemLinkUrl(item),
      costDollars: dollarDraftFromCents(itemCostCents(item)),
    });
    setShowAdd(true);
  };

  const saveItem = async (e) => {
    e.preventDefault();
    const name = itemForm.name.trim();
    if (!name || savingItem) return;
    const quantity =
      itemForm.quantity === "" || itemForm.quantity == null
        ? null
        : Math.max(0, parseInt(itemForm.quantity, 10) || 0);
    const payload = {
      name,
      quantity,
      notes: itemForm.notes.trim() || null,
      status: itemForm.status,
      link_url: normalizeLink(itemForm.linkUrl),
      cost_cents: budgetEnabled ? centsFromDollarInput(itemForm.costDollars) : undefined,
    };
    if (!budgetEnabled) delete payload.cost_cents;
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
        setQtyDrafts((prev) => ({
          ...prev,
          [editingItem.id]: updated.quantity == null ? "" : String(updated.quantity),
        }));
        setCostDrafts((prev) => ({
          ...prev,
          [editingItem.id]: dollarDraftFromCents(itemCostCents(updated)),
        }));
      } else {
        const created = await api(`/api/inventory_lists/${listId}/items`, {
          method: "POST",
          body: { inventory_item: payload },
        });
        const nextItems = [...items, created];
        patchListState(nextItems);
        setQtyDrafts((prev) => ({
          ...prev,
          [created.id]: created.quantity == null ? "" : String(created.quantity),
        }));
        setCostDrafts((prev) => ({
          ...prev,
          [created.id]: dollarDraftFromCents(itemCostCents(created)),
        }));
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
      const nextItems = items.filter((row) => row.id !== itemId);
      patchListState(nextItems);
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
        <div className="max-w-lg mx-auto flex items-center gap-3">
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

      <div className="px-4 pt-4 space-y-3 max-w-lg mx-auto">
        <div className="clay-chip !rounded-full p-0.5 flex gap-0.5 overflow-x-auto">
          {FILTERS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setFilter(opt.value)}
              className={`relative z-[1] h-8 px-3 rounded-full text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                filter === opt.value
                  ? "clay-btn clay-btn-active !h-8 !rounded-full text-[var(--gray-900)]"
                  : "text-[var(--gray-500)]"
              }`}
            >
              <span className="relative z-[1]">{opt.label}</span>
            </button>
          ))}
        </div>

        <div className="clay-chip !rounded-[18px] px-3.5 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[13px] font-bold text-[var(--gray-900)]">Budget mode</p>
            <p className="text-[11px] text-[var(--gray-500)] mt-0.5">
              Show costs and shopping links
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={budgetEnabled}
            disabled={togglingBudget}
            onClick={toggleBudget}
            className={`relative h-8 w-14 rounded-full transition-colors cursor-pointer disabled:opacity-50 ${
              budgetEnabled ? "bg-[var(--mint-500)]" : "bg-[var(--gray-300)]"
            }`}
          >
            <span
              className={`absolute top-1 left-1 h-6 w-6 rounded-full bg-white shadow transition-transform ${
                budgetEnabled ? "translate-x-6" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        {budgetEnabled ? (
          <div className="clay-card !rounded-[22px] px-4 py-3.5">
            <div className="relative z-[1] flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold text-[var(--gray-500)]">Need to buy total</p>
                <p className="text-[22px] font-bold text-[var(--gray-900)] tracking-tight">
                  {dollarsFromCents(needToBuyTotalCents)}
                </p>
              </div>
              <p className="text-[12px] text-[var(--gray-500)] text-right">
                {(list.needToBuyCount ?? summarizeItems(items).needToBuyCount)} item
                {(list.needToBuyCount ?? summarizeItems(items).needToBuyCount) === 1 ? "" : "s"}
              </p>
            </div>
          </div>
        ) : null}

        <div className="clay-chip !rounded-[16px] px-3 py-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-[var(--gray-600)]">
          <span className="font-semibold text-[var(--gray-500)]">Key:</span>
          <span className="inline-flex items-center gap-1">
            <span aria-hidden="true">⚪</span> Not tracking
          </span>
          <span className="inline-flex items-center gap-1">
            <span aria-hidden="true">🛍️</span> Need to buy
          </span>
          <span className="inline-flex items-center gap-1">
            <span aria-hidden="true">✅</span> In stock
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="clay-card !rounded-[22px] px-5 py-8 text-center">
            <div className="relative z-[1]">
              <p className="text-[14px] text-[var(--gray-500)] mb-4">
                {items.length === 0 ? "No items yet. Add cups, napkins, findings…" : "Nothing in this filter."}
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
            <ul className="relative z-[1] divide-y divide-[var(--gray-100)]">
              {filtered.map((item) => {
                const link = itemLinkUrl(item);
                return (
                  <li key={item.id} className="flex items-center gap-2 px-3.5 py-2.5">
                    <button
                      type="button"
                      onClick={(e) => cycleStatus(item, e)}
                      className="flex-shrink-0 cursor-pointer"
                      aria-label={`Status: ${item.status}. Tap to change.`}
                    >
                      <StatusIcon status={item.status} />
                    </button>
                    <div className="min-w-0 flex-1 py-1">
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        className="w-full text-left cursor-pointer"
                      >
                        <span className="block text-[14px] font-semibold text-[var(--gray-900)] truncate">
                          {item.name}
                        </span>
                      </button>
                      {link ? (
                        <a
                          href={link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] font-semibold text-[var(--info)] underline truncate inline-block max-w-full"
                        >
                          Open link
                        </a>
                      ) : null}
                    </div>
                    <label className="flex flex-col items-center justify-center gap-0.5 flex-shrink-0">
                      <span className="text-[10px] font-semibold text-[var(--gray-400)] leading-none">Qty</span>
                      <input
                        type="number"
                        min="0"
                        inputMode="numeric"
                        value={qtyDrafts[item.id] ?? ""}
                        disabled={savingQtyId === item.id}
                        onChange={(e) =>
                          setQtyDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                        onBlur={() => saveQuantity(item)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            e.currentTarget.blur();
                          }
                        }}
                        onClick={(e) => e.stopPropagation()}
                        aria-label={`Quantity for ${item.name}`}
                        className="w-14 clay-chip !rounded-[12px] px-1 py-1.5 text-[13px] font-semibold text-center outline-none box-border disabled:opacity-50 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        placeholder="—"
                      />
                    </label>
                    {budgetEnabled ? (
                      <label className="flex flex-col items-center justify-center gap-0.5 flex-shrink-0">
                        <span className="text-[10px] font-semibold text-[var(--gray-400)] leading-none">Cost</span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={costDrafts[item.id] ?? ""}
                          disabled={savingCostId === item.id}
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
                          aria-label={`Cost for ${item.name}`}
                          className="w-16 clay-chip !rounded-[12px] px-1 py-1.5 text-[13px] font-semibold text-center outline-none box-border disabled:opacity-50"
                          placeholder="$"
                        />
                      </label>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => removeItemById(item.id)}
                      disabled={deletingId === item.id}
                      className="clay-btn !h-9 !w-9 !rounded-full !p-0 inline-flex items-center justify-center flex-shrink-0 cursor-pointer disabled:opacity-50"
                      aria-label={`Remove ${item.name}`}
                    >
                      <span className="relative z-[1]">
                        <svg className="w-4 h-4 text-[var(--error)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3m-7 0h8" />
                        </svg>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <p className="text-center text-[11px] text-[var(--gray-400)] pt-2">
          Amazon shopping coming soon
        </p>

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
          <form onSubmit={saveItem} className="clay-card !rounded-[28px] w-full max-w-md p-5 mx-auto max-h-[85vh] overflow-y-auto">
            <div className="relative z-[1] space-y-3">
              <h2 className="text-[17px] font-bold text-[var(--gray-900)]">
                {editingItem ? "Edit item" : "Add item"}
              </h2>
              <input
                autoFocus
                type="text"
                value={itemForm.name}
                onChange={(e) => setItemForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Name"
                className="w-full clay-chip !rounded-[14px] px-3.5 py-3 text-[14px] outline-none box-border"
              />
              <input
                type="number"
                min="0"
                inputMode="numeric"
                value={itemForm.quantity}
                onChange={(e) => setItemForm((f) => ({ ...f, quantity: e.target.value }))}
                placeholder="Quantity (optional)"
                className="w-full clay-chip !rounded-[14px] px-3.5 py-3 text-[14px] outline-none box-border"
              />
              {budgetEnabled ? (
                <input
                  type="text"
                  inputMode="decimal"
                  value={itemForm.costDollars}
                  onChange={(e) => setItemForm((f) => ({ ...f, costDollars: e.target.value }))}
                  placeholder="Cost (optional) e.g. 12.50"
                  className="w-full clay-chip !rounded-[14px] px-3.5 py-3 text-[14px] outline-none box-border"
                />
              ) : null}
              <input
                type="url"
                inputMode="url"
                value={itemForm.linkUrl}
                onChange={(e) => setItemForm((f) => ({ ...f, linkUrl: e.target.value }))}
                placeholder="Link (optional)"
                className="w-full clay-chip !rounded-[14px] px-3.5 py-3 text-[14px] outline-none box-border"
              />
              <textarea
                value={itemForm.notes}
                onChange={(e) => setItemForm((f) => ({ ...f, notes: e.target.value }))}
                placeholder="Notes (optional)"
                rows={2}
                className="w-full clay-chip !rounded-[14px] px-3.5 py-3 text-[14px] outline-none resize-none box-border"
              />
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
