"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api } from "../../../services/api";
import {
  HOMEPAGE_LANDING_EVENTS,
  HOMEPAGE_VENDOR_TYPE_LABELS,
  normalizeEventType,
  normalizeVendorCategory,
  normalizeVendorCategories,
} from "../../../constants/categories";

const LANDING_SLUGS = new Set(HOMEPAGE_LANDING_EVENTS.map((e) => e.slug));
const HOMEPAGE_TYPE_SET = new Set(
  HOMEPAGE_VENDOR_TYPE_LABELS.map((label) => normalizeVendorCategory(label)).filter(Boolean)
);

function buildDraft(vendor) {
  const categories = normalizeVendorCategories(vendor.categories || []);
  const eventTypes = (vendor.eventTypes || []).map(normalizeEventType).filter(Boolean);

  return {
    hideFromSearch: Boolean(vendor.hideFromSearch),
    eventTypes: eventTypes.filter((slug) => LANDING_SLUGS.has(slug)),
    categories: categories.filter((label) => HOMEPAGE_TYPE_SET.has(normalizeVendorCategory(label))),
    // Keep non-homepage values so Save doesn't wipe them
    preservedEventTypes: eventTypes.filter((slug) => !LANDING_SLUGS.has(slug)),
    preservedCategories: categories.filter(
      (label) => !HOMEPAGE_TYPE_SET.has(normalizeVendorCategory(label))
    ),
  };
}

function draftsEqual(a, b) {
  if (!a || !b) return false;
  if (a.hideFromSearch !== b.hideFromSearch) return false;
  if (a.eventTypes.length !== b.eventTypes.length) return false;
  if (a.categories.length !== b.categories.length) return false;
  const eventsA = [...a.eventTypes].sort().join("|");
  const eventsB = [...b.eventTypes].sort().join("|");
  if (eventsA !== eventsB) return false;
  const catsA = [...a.categories].sort().join("|");
  const catsB = [...b.categories].sort().join("|");
  return catsA === catsB;
}

function missingLabel(field) {
  if (field === "photos") return "Missing photos";
  if (field === "description") return "Missing description";
  if (field === "location") return "Missing location";
  if (field === "name") return "Missing name";
  return field;
}

export default function AdminVendorCategoriesPage() {
  const [vendors, setVendors] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all"); // all | incomplete | no_events | hidden
  const [savingId, setSavingId] = useState(null);
  const [saveMessage, setSaveMessage] = useState({});

  const fetchVendors = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api("/api/admin/vendors?per_page=200&sort_by=name&sort_direction=asc");
      const list = res.vendors || [];
      setVendors(list);
      const nextDrafts = {};
      list.forEach((vendor) => {
        nextDrafts[vendor.id] = buildDraft(vendor);
      });
      setDrafts(nextDrafts);
    } catch (err) {
      setError(err.message || "Failed to load vendors");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchVendors();
  }, [fetchVendors]);

  const visibleVendors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vendors.filter((vendor) => {
      if (q) {
        const hay = `${vendor.name || ""} ${vendor.location || ""} ${vendor.ownerEmail || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filter === "incomplete") return vendor.profileIncomplete;
      if (filter === "hidden") return vendor.hideFromSearch;
      if (filter === "no_events") {
        const draft = drafts[vendor.id];
        const landingCount = draft?.eventTypes?.length || 0;
        return landingCount === 0;
      }
      return true;
    });
  }, [vendors, search, filter, drafts]);

  const dirtyCount = useMemo(() => {
    return vendors.reduce((count, vendor) => {
      const draft = drafts[vendor.id];
      const original = buildDraft(vendor);
      return draftsEqual(draft, original) ? count : count + 1;
    }, 0);
  }, [vendors, drafts]);

  const updateDraft = (vendorId, updater) => {
    setDrafts((prev) => {
      const current = prev[vendorId];
      if (!current) return prev;
      return {
        ...prev,
        [vendorId]: typeof updater === "function" ? updater(current) : { ...current, ...updater },
      };
    });
    setSaveMessage((prev) => {
      if (!prev[vendorId]) return prev;
      const next = { ...prev };
      delete next[vendorId];
      return next;
    });
  };

  const toggleEvent = (vendorId, slug) => {
    updateDraft(vendorId, (current) => ({
      ...current,
      eventTypes: current.eventTypes.includes(slug)
        ? current.eventTypes.filter((s) => s !== slug)
        : [...current.eventTypes, slug],
    }));
  };

  const toggleCategory = (vendorId, label) => {
    const normalized = normalizeVendorCategory(label);
    updateDraft(vendorId, (current) => ({
      ...current,
      categories: current.categories.includes(normalized)
        ? current.categories.filter((c) => c !== normalized)
        : [...current.categories, normalized],
    }));
  };

  const saveVendor = async (vendor) => {
    const draft = drafts[vendor.id];
    if (!draft) return;

    try {
      setSavingId(vendor.id);
      setSaveMessage((prev) => ({ ...prev, [vendor.id]: null }));

      const res = await api(`/api/admin/vendors/${vendor.id}`, {
        method: "PATCH",
        body: {
          vendor: {
            hide_from_search: draft.hideFromSearch,
            event_types: [
              ...draft.preservedEventTypes,
              ...draft.eventTypes.map(normalizeEventType).filter(Boolean),
            ],
            categories: normalizeVendorCategories([
              ...draft.preservedCategories,
              ...draft.categories,
            ]),
          },
        },
      });

      setVendors((prev) => prev.map((v) => (v.id === vendor.id ? res.vendor : v)));
      setDrafts((prev) => ({
        ...prev,
        [vendor.id]: buildDraft(res.vendor),
      }));
      setSaveMessage((prev) => ({ ...prev, [vendor.id]: { type: "ok", text: "Saved" } }));
    } catch (err) {
      setSaveMessage((prev) => ({
        ...prev,
        [vendor.id]: { type: "error", text: err.message || "Save failed" },
      }));
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto">
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--gray-400)] mb-1">
          Admin
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-[var(--gray-900)]">
          Vendor categories
        </h1>
        <p className="mt-2 text-sm text-[var(--gray-600)] max-w-2xl">
          Check homepage event types and vendor types for each vendor. Toggle
          “Hide from search” to keep incomplete profiles off the public browse.
        </p>
      </div>

      <div className="bg-white border border-[var(--gray-200)] rounded-2xl p-4 sm:p-5 mb-5 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search vendors…"
            className="w-full sm:max-w-sm px-3 py-2 rounded-lg border border-[var(--gray-200)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--violet-500)]"
          />
          <div className="flex flex-wrap gap-2 text-xs text-[var(--gray-500)]">
            <span>{visibleVendors.length} shown</span>
            {dirtyCount > 0 && (
              <span className="text-[var(--amber-700)] font-medium">
                {dirtyCount} unsaved
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: "all", label: "All" },
            { id: "incomplete", label: "Incomplete profile" },
            { id: "no_events", label: "No event types" },
            { id: "hidden", label: "Hidden from search" },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                filter === item.id
                  ? "bg-[var(--gray-900)] text-white"
                  : "bg-[var(--gray-100)] text-[var(--gray-700)] hover:bg-[var(--gray-200)]"
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={fetchVendors}
            className="px-3 py-1.5 rounded-full text-sm font-medium bg-white border border-[var(--gray-200)] text-[var(--gray-700)] hover:bg-[var(--gray-50)]"
          >
            Refresh
          </button>
        </div>
      </div>

      {loading && (
        <div className="text-sm text-[var(--gray-500)] py-12 text-center">Loading vendors…</div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 text-red-700 px-4 py-3 text-sm mb-4">
          {error}
        </div>
      )}

      {!loading && !error && visibleVendors.length === 0 && (
        <div className="text-sm text-[var(--gray-500)] py-12 text-center">
          No vendors match this filter.
        </div>
      )}

      <div className="space-y-4">
        {visibleVendors.map((vendor) => {
          const draft = drafts[vendor.id] || buildDraft(vendor);
          const dirty = !draftsEqual(draft, buildDraft(vendor));
          const missing = vendor.missingProfileFields || [];
          const thumb = vendor.profileImage || vendor.heroImage;

          return (
            <article
              key={vendor.id}
              className="bg-white border border-[var(--gray-200)] rounded-2xl p-4 sm:p-5 shadow-sm"
            >
              <div className="flex flex-col sm:flex-row gap-4 sm:items-start">
                <div className="flex gap-3 min-w-0 flex-1">
                  <div className="w-16 h-16 rounded-xl overflow-hidden bg-[var(--gray-100)] flex-shrink-0">
                    {thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={thumb} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[var(--gray-400)] text-xs">
                        No photo
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold text-[var(--gray-900)] truncate">
                        {vendor.name || "(unnamed)"}
                      </h2>
                      {vendor.slug && (
                        <Link
                          href={`/vendors/${vendor.slug}`}
                          target="_blank"
                          className="text-xs font-medium text-[var(--violet-700)] hover:underline"
                        >
                          View store
                        </Link>
                      )}
                    </div>
                    <p className="text-sm text-[var(--gray-500)] mt-0.5">
                      {vendor.location || "No location"}
                      {vendor.ownerEmail ? ` · ${vendor.ownerEmail}` : ""}
                    </p>
                    {vendor.description ? (
                      <p className="text-sm text-[var(--gray-600)] mt-2 line-clamp-2">
                        {vendor.description}
                      </p>
                    ) : (
                      <p className="text-sm text-[var(--gray-400)] mt-2 italic">No description</p>
                    )}
                    {missing.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {missing.map((field) => (
                          <span
                            key={field}
                            className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200"
                          >
                            {missingLabel(field)}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 self-start px-3 py-2 rounded-xl border border-[var(--gray-200)] bg-[var(--gray-50)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.hideFromSearch}
                    onChange={(e) =>
                      updateDraft(vendor.id, { hideFromSearch: e.target.checked })
                    }
                    className="rounded border-[var(--gray-300)] text-[var(--violet-600)] focus:ring-[var(--violet-500)]"
                  />
                  <span className="text-sm font-medium text-[var(--gray-800)]">
                    Hide from search
                  </span>
                </label>
              </div>

              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                <fieldset>
                  <legend className="text-xs font-semibold uppercase tracking-wider text-[var(--gray-400)] mb-2">
                    Event types (homepage)
                  </legend>
                  <div className="flex flex-wrap gap-2">
                    {HOMEPAGE_LANDING_EVENTS.map((event) => {
                      const checked = draft.eventTypes.includes(event.slug);
                      return (
                        <label
                          key={event.slug}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-sm cursor-pointer transition-colors ${
                            checked
                              ? "bg-[var(--violet-50)] border-[var(--violet-300)] text-[var(--violet-900)]"
                              : "bg-white border-[var(--gray-200)] text-[var(--gray-700)] hover:border-[var(--gray-300)]"
                          }`}
                        >
                          <input
                            type="checkbox"
                            className="sr-only"
                            checked={checked}
                            onChange={() => toggleEvent(vendor.id, event.slug)}
                          />
                          {event.label}
                        </label>
                      );
                    })}
                  </div>
                </fieldset>

                <fieldset>
                  <legend className="text-xs font-semibold uppercase tracking-wider text-[var(--gray-400)] mb-2">
                    Vendor types (homepage)
                  </legend>
                  <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto pr-1">
                    {HOMEPAGE_VENDOR_TYPE_LABELS.map((label) => {
                      const normalized = normalizeVendorCategory(label);
                      const checked = draft.categories.includes(normalized);
                      return (
                        <label
                          key={label}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-sm cursor-pointer transition-colors ${
                            checked
                              ? "bg-[var(--mint-50)] border-[var(--mint-300)] text-[var(--gray-900)]"
                              : "bg-white border-[var(--gray-200)] text-[var(--gray-700)] hover:border-[var(--gray-300)]"
                          }`}
                        >
                          <input
                            type="checkbox"
                            className="sr-only"
                            checked={checked}
                            onChange={() => toggleCategory(vendor.id, label)}
                          />
                          {label}
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3 justify-between">
                <div className="text-xs text-[var(--gray-500)]">
                  {draft.preservedEventTypes.length > 0 && (
                    <span className="mr-3">
                      Also on file: {draft.preservedEventTypes.join(", ")}
                    </span>
                  )}
                  {draft.preservedCategories.length > 0 && (
                    <span>Other categories kept: {draft.preservedCategories.join(", ")}</span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {saveMessage[vendor.id] && (
                    <span
                      className={`text-sm ${
                        saveMessage[vendor.id].type === "ok"
                          ? "text-emerald-700"
                          : "text-red-600"
                      }`}
                    >
                      {saveMessage[vendor.id].text}
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={!dirty || savingId === vendor.id}
                    onClick={() => saveVendor(vendor)}
                    className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
                      dirty
                        ? "bg-[var(--gray-900)] text-white hover:bg-[var(--gray-800)]"
                        : "bg-[var(--gray-100)] text-[var(--gray-400)] cursor-not-allowed"
                    }`}
                  >
                    {savingId === vendor.id ? "Saving…" : "Save"}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
