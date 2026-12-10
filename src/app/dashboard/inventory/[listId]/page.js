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

function nextStatus(current) {
  const i = STATUSES.indexOf(current);
  return STATUSES[(i + 1) % STATUSES.length];
}

function StatusIcon({ status }) {
  if (status === "need_to_buy") {
    return (
      <span
        className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[var(--amber-50)] text-[var(--amber-600)] border border-[var(--amber-200)]"
        title="Need to buy"
      >
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v3m0 3h.01M12 5a7 7 0 100 14 7 7 0 000-14z" />
        </svg>
      </span>
    );
  }
  if (status === "in_stock") {
    return (
      <span
        className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[var(--mint-50)] text-[var(--mint-700)] border border-[var(--mint-200)]"
        title="In stock"
      >
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
        </svg>
      </span>
    );
  }
  return (
    <span
      className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/70 text-[var(--gray-400)] border border-[var(--gray-200)]"
      title="Not tracking"
    >
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <circle cx="12" cy="12" r="7" strokeWidth={1.75} />
      </svg>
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
  const [editingItem, setEditingItem] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const [itemForm, setItemForm] = useState({ name: "", quantity: "", notes: "", status: "not_tracking" });
  const [savingItem, setSavingItem] = useState(false);

  const loadList = useCallback(async () => {
    if (!listId) return;
    try {
      setLoading(true);
      setError(null);
      const data = await api(`/api/inventory_lists/${listId}`);
      setList(data);
      setNameDraft(data.name || "");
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
  const filtered = useMemo(() => {
    if (filter === "all") return items;
    return items.filter((item) => item.status === filter);
  }, [items, filter]);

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

  const cycleStatus = async (item, e) => {
    e?.stopPropagation?.();
    const status = nextStatus(item.status);
    try {
      const updated = await api(`/api/inventory_items/${item.id}`, {
        method: "PATCH",
        body: { inventory_item: { status } },
      });
      setList((prev) => {
        const nextItems = (prev?.items || []).map((row) =>
          row.id === item.id ? { ...row, ...updated } : row
        );
        return {
          ...prev,
          items: nextItems,
          itemCount: nextItems.length,
          needToBuyCount: nextItems.filter((row) => row.status === "need_to_buy").length,
        };
      });
    } catch (err) {
      console.error(err);
      alert("Could not update status");
    }
  };

  const openAdd = () => {
    setItemForm({ name: "", quantity: "", notes: "", status: "not_tracking" });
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
    };
    try {
      setSavingItem(true);
      if (editingItem) {
        const updated = await api(`/api/inventory_items/${editingItem.id}`, {
          method: "PATCH",
          body: { inventory_item: payload },
        });
        setList((prev) => ({
          ...prev,
          items: (prev?.items || []).map((row) => (row.id === editingItem.id ? { ...row, ...updated } : row)),
        }));
      } else {
        const created = await api(`/api/inventory_lists/${listId}/items`, {
          method: "POST",
          body: { inventory_item: payload },
        });
        setList((prev) => ({
          ...prev,
          items: [...(prev?.items || []), created],
        }));
      }
      setShowAdd(false);
      setEditingItem(null);
    } catch (err) {
      console.error(err);
      alert("Could not save item");
    } finally {
      setSavingItem(false);
    }
  };

  const deleteItem = async () => {
    if (!editingItem || savingItem) return;
    if (!window.confirm("Delete this item?")) return;
    try {
      setSavingItem(true);
      await api(`/api/inventory_items/${editingItem.id}`, { method: "DELETE" });
      setList((prev) => ({
        ...prev,
        items: (prev?.items || []).filter((row) => row.id !== editingItem.id),
      }));
      setShowAdd(false);
      setEditingItem(null);
    } catch (err) {
      console.error(err);
      alert("Could not delete item");
    } finally {
      setSavingItem(false);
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
              {filtered.map((item) => (
                <li key={item.id} className="flex items-center gap-2 px-3 py-2.5">
                  <button
                    type="button"
                    onClick={(e) => cycleStatus(item, e)}
                    className="flex-shrink-0 cursor-pointer"
                    aria-label={`Status: ${item.status}. Tap to change.`}
                  >
                    <StatusIcon status={item.status} />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className="min-w-0 flex-1 text-left cursor-pointer py-1"
                  >
                    <span className="block text-[14px] font-semibold text-[var(--gray-900)] truncate">
                      {item.name}
                    </span>
                    {item.quantity != null ? (
                      <span className="text-[11px] text-[var(--gray-500)]">Qty {item.quantity}</span>
                    ) : null}
                  </button>
                </li>
              ))}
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
          <form onSubmit={saveItem} className="clay-card !rounded-[28px] w-full max-w-md p-5">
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
                className="w-full clay-chip !rounded-[14px] px-3.5 py-3 text-[14px] outline-none"
              />
              <input
                type="number"
                min="0"
                inputMode="numeric"
                value={itemForm.quantity}
                onChange={(e) => setItemForm((f) => ({ ...f, quantity: e.target.value }))}
                placeholder="Quantity (optional)"
                className="w-full clay-chip !rounded-[14px] px-3.5 py-3 text-[14px] outline-none"
              />
              <textarea
                value={itemForm.notes}
                onChange={(e) => setItemForm((f) => ({ ...f, notes: e.target.value }))}
                placeholder="Notes (optional)"
                rows={2}
                className="w-full clay-chip !rounded-[14px] px-3.5 py-3 text-[14px] outline-none resize-none"
              />
              <div className="flex gap-1.5">
                {STATUSES.map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setItemForm((f) => ({ ...f, status }))}
                    className={`flex-1 clay-chip !rounded-[14px] py-2 text-[11px] font-semibold cursor-pointer ${
                      itemForm.status === status ? "ring-2 ring-[var(--violet-400)]" : ""
                    }`}
                  >
                    {status === "not_tracking" ? "Not tracking" : status === "need_to_buy" ? "Need to buy" : "In stock"}
                  </button>
                ))}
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
