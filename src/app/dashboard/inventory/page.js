"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthGate from "../../../components/AuthGate";
import { useAuth } from "../../../contexts/AuthContext";
import { api } from "../../../services/api";

export default function InventoryPage() {
  return (
    <AuthGate allowedRoles={["vendor"]}>
      <InventoryHome />
    </AuthGate>
  );
}

function InventoryHome() {
  const { user } = useAuth();
  const router = useRouter();
  const [lists, setLists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [newName, setNewName] = useState("");
  const [saving, setSaving] = useState(false);
  const [duplicatingId, setDuplicatingId] = useState(null);
  const [error, setError] = useState(null);

  const loadLists = useCallback(async () => {
    if (!user?.vendorId) return;
    try {
      setLoading(true);
      setError(null);
      const data = await api(`/api/vendors/${user.vendorId}/inventory_lists`);
      setLists(data.lists || []);
    } catch (err) {
      console.error(err);
      setError("Could not load lists");
      setLists([]);
    } finally {
      setLoading(false);
    }
  }, [user?.vendorId]);

  useEffect(() => {
    loadLists();
  }, [loadLists]);

  const createList = async (e) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name || !user?.vendorId || saving) return;
    try {
      setSaving(true);
      setError(null);
      const created = await api(`/api/vendors/${user.vendorId}/inventory_lists`, {
        method: "POST",
        body: { inventory_list: { name } },
      });
      setNewName("");
      setShowNew(false);
      setLists((prev) => [created, ...prev]);
      if (created?.id) {
        window.location.href = `/dashboard/inventory/${created.id}`;
      }
    } catch (err) {
      console.error(err);
      setError("Could not create list");
    } finally {
      setSaving(false);
    }
  };

  const duplicateList = async (id, listName) => {
    if (!id || duplicatingId) return;
    const label = (listName || "this list").trim();
    if (
      !window.confirm(
        `Duplicate "${label}"? You'll get a full copy and can rename it right away.`
      )
    ) {
      return;
    }
    try {
      setDuplicatingId(id);
      setError(null);
      const created = await api(`/api/inventory_lists/${id}/duplicate`, { method: "POST" });
      if (created?.id) {
        router.push(`/dashboard/inventory/${created.id}?rename=1`);
        return;
      }
      setError("Could not duplicate list");
    } catch (err) {
      console.error(err);
      setError("Could not duplicate list");
    } finally {
      setDuplicatingId(null);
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

  return (
    <div className="clay-home-experiment min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)] pb-24">
      <div className="sticky top-0 z-10 border-b border-white/50 bg-white/70 backdrop-blur-xl px-4 pt-12 pb-3.5 safe-area-top">
        <div className="max-w-lg mx-auto flex items-center gap-3">
          <Link
            href="/dashboard"
            className="clay-btn !h-10 !w-10 !rounded-full !p-0 inline-flex items-center justify-center flex-shrink-0"
            aria-label="Back to dashboard"
          >
            <span className="relative z-[1]">
              <svg className="w-5 h-5 text-[var(--gray-700)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </span>
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="text-[20px] font-bold text-[var(--gray-900)]">Inventory</h1>
            <p className="text-[11px] text-[var(--gray-400)] mt-0.5 truncate">
              Booth supplies and shopping lists
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNew(true)}
            className="clay-btn clay-btn-active !h-10 !rounded-full px-3.5 text-[12px] font-semibold text-[var(--gray-900)] cursor-pointer"
          >
            <span className="relative z-[1]">New list</span>
          </button>
        </div>
      </div>

      <div className="px-4 pt-4 space-y-3 max-w-lg mx-auto">
        {error ? (
          <p className="text-sm text-[var(--error)] text-center py-2">{error}</p>
        ) : null}

        {lists.length === 0 ? (
          <div className="clay-card !rounded-[28px] px-6 py-10 text-center">
            <div className="relative z-[1]">
              <div className="clay-chip w-14 h-14 mx-auto !rounded-full flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-[var(--gray-500)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                </svg>
              </div>
              <h2 className="text-[16px] font-bold text-[var(--gray-900)] mb-1">No lists yet</h2>
              <p className="text-[13px] text-[var(--gray-500)] mb-5">
                Make a list for a festival, restock, or materials.
              </p>
              <button
                type="button"
                onClick={() => setShowNew(true)}
                className="clay-btn clay-btn-active !h-11 !rounded-full px-5 text-[13px] font-semibold cursor-pointer"
              >
                <span className="relative z-[1]">New list</span>
              </button>
            </div>
          </div>
        ) : (
          lists.map((list) => {
            const need = list.needToBuyCount ?? list.need_to_buy_count ?? 0;
            const count = list.itemCount ?? list.item_count ?? 0;
            const budgetOn = Boolean(list.budgetEnabled ?? list.budget_enabled);
            const needCost = list.needToBuyCostCents ?? list.need_to_buy_cost_cents ?? 0;
            const buyTotal = list.buyQuantityTotal ?? list.buy_quantity_total ?? 0;
            const duplicating = duplicatingId === list.id;
            return (
              <div key={list.id} className="clay-card !rounded-[22px] px-4 py-4">
                <div className="relative z-[1] flex items-center gap-2">
                  <Link href={`/dashboard/inventory/${list.id}`} className="min-w-0 flex-1 flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <h2 className="text-[15px] font-bold text-[var(--gray-900)] truncate">{list.name}</h2>
                      <p className="text-[12px] text-[var(--gray-500)] mt-0.5">
                        {count} item{count === 1 ? "" : "s"}
                        {need > 0 ? ` · ${need} need to buy` : ""}
                        {budgetOn && buyTotal > 0 ? ` · buy ${buyTotal}` : ""}
                        {budgetOn && needCost > 0
                          ? ` · $${(needCost / 100).toFixed(2)}`
                          : budgetOn
                            ? " · Budget on"
                            : ""}
                      </p>
                    </div>
                    <svg className="w-5 h-5 text-[var(--gray-400)] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </Link>
                  <div className="relative group flex-shrink-0">
                    <button
                      type="button"
                      disabled={Boolean(duplicatingId)}
                      onClick={() => duplicateList(list.id, list.name)}
                      className="clay-btn !h-10 !w-10 !rounded-full !p-0 inline-flex items-center justify-center cursor-pointer disabled:opacity-50"
                      aria-label={duplicating ? "Duplicating list" : "Duplicate list"}
                    >
                      <span className="relative z-[1]">
                        {duplicating ? (
                          <span className="text-[10px] font-bold text-[var(--gray-600)]">…</span>
                        ) : (
                          <svg className="w-5 h-5 text-[var(--gray-700)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                            />
                          </svg>
                        )}
                      </span>
                    </button>
                    {!duplicatingId ? (
                      <span
                        role="tooltip"
                        className="pointer-events-none absolute right-0 bottom-full mb-2 px-2.5 py-1 rounded-[10px] bg-[var(--gray-900)] text-white text-[11px] font-semibold whitespace-nowrap opacity-0 scale-95 group-hover:opacity-100 group-hover:scale-100 group-focus-within:opacity-100 group-focus-within:scale-100 transition-all z-20 shadow-md"
                      >
                        Duplicate
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {showNew ? (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 px-4 pb-6 sm:pb-0">
          <form
            onSubmit={createList}
            className="clay-card !rounded-[28px] w-full max-w-md p-5"
          >
            <div className="relative z-[1]">
              <h2 className="text-[17px] font-bold text-[var(--gray-900)] mb-3">New list</h2>
              <input
                autoFocus
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Austin Festival"
                className="w-full clay-chip !rounded-[14px] px-3.5 py-3 text-[14px] outline-none"
              />
              <div className="flex gap-2 mt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowNew(false);
                    setNewName("");
                  }}
                  className="clay-btn flex-1 !h-11 !rounded-full text-[13px] font-semibold cursor-pointer"
                >
                  <span className="relative z-[1]">Cancel</span>
                </button>
                <button
                  type="submit"
                  disabled={!newName.trim() || saving}
                  className="clay-btn clay-btn-active flex-1 !h-11 !rounded-full text-[13px] font-semibold cursor-pointer disabled:opacity-50"
                >
                  <span className="relative z-[1]">{saving ? "Creating…" : "Create"}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
