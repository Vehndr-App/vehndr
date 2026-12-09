"use client";

import {
  getStorefrontEventTypeOptions,
  getStorefrontVendorTypeOptions,
  normalizeEventType,
  normalizeVendorCategory,
} from "../../constants/categories";

const STOREFRONT_VENDOR_TYPES = getStorefrontVendorTypeOptions();
const STOREFRONT_EVENT_TYPES = getStorefrontEventTypeOptions();
const STOREFRONT_VENDOR_LABELS = new Set(STOREFRONT_VENDOR_TYPES.map((option) => option.label));
const STOREFRONT_EVENT_SLUGS = new Set(STOREFRONT_EVENT_TYPES.map((option) => option.slug));

export default function CategoryFields({
  categories = [],
  eventTypes = [],
  onCategoriesChange,
  onEventTypesChange,
  showEventTypes = true,
}) {
  const gradientStyle = (baseColor) => ({
    backgroundImage: `linear-gradient(135deg, color-mix(in srgb, ${baseColor} 75%, white), color-mix(in srgb, ${baseColor} 35%, white))`,
  });

  const toggleCategory = (label) => {
    const normalized = normalizeVendorCategory(label);
    if (!normalized) return;
    if (categories.includes(normalized)) {
      onCategoriesChange(categories.filter((c) => c !== normalized));
    } else {
      onCategoriesChange([...categories, normalized]);
    }
  };

  const toggleEventType = (slug) => {
    const normalized = normalizeEventType(slug);
    if (!onEventTypesChange || !normalized) return;
    if (eventTypes.includes(normalized)) {
      onEventTypesChange(eventTypes.filter((t) => t !== normalized));
    } else {
      onEventTypesChange([...eventTypes, normalized]);
    }
  };

  const visibleEventTypeSlugs = STOREFRONT_EVENT_TYPES.map((eventType) => eventType.slug);
  const allVisibleEventTypesSelected =
    visibleEventTypeSlugs.length > 0 &&
    visibleEventTypeSlugs.every((slug) => eventTypes.includes(slug));

  const toggleAllVisibleEventTypes = () => {
    if (!onEventTypesChange) return;
    if (allVisibleEventTypesSelected) {
      onEventTypesChange(eventTypes.filter((slug) => !visibleEventTypeSlugs.includes(slug)));
      return;
    }
    onEventTypesChange(Array.from(new Set([...eventTypes, ...visibleEventTypeSlugs])));
  };

  const legacyCategories = categories.filter((category) => !STOREFRONT_VENDOR_LABELS.has(category));
  const legacyEventTypes = eventTypes.filter((slug) => !STOREFRONT_EVENT_SLUGS.has(slug));

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-[var(--gray-700)] mb-1">
          What do you offer?
        </p>
        <p className="text-xs text-[var(--gray-500)] mb-3">
          Pick the same vendor types shoppers browse on the home page.
        </p>
        <div className="flex flex-wrap gap-2">
          {STOREFRONT_VENDOR_TYPES.map((category) => {
            const isActive = categories.includes(category.label);
            return (
              <button
                key={category.slug}
                type="button"
                onClick={() => toggleCategory(category.label)}
                className={`chip ${isActive ? "chip-active" : "chip-outlined"}`}
                style={!isActive ? gradientStyle(category.color || "var(--gray-100)") : undefined}
              >
                {isActive && (
                  <svg className="w-3.5 h-3.5 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                )}
                <span className="mr-1">{category.icon || "✨"}</span>
                <span>{category.label}</span>
              </button>
            );
          })}
        </div>

        {legacyCategories.length > 0 && (
          <div className="mt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--gray-500)] mb-2">
              Older tags on your profile
            </p>
            <p className="text-xs text-[var(--gray-500)] mb-2">
              Tap to remove tags that aren’t used on the home page anymore.
            </p>
            <div className="flex flex-wrap gap-2">
              {legacyCategories.map((category) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => toggleCategory(category)}
                  className="chip chip-active"
                >
                  <svg className="w-3.5 h-3.5 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  <span>{category}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {showEventTypes && onEventTypesChange && (
        <div className="border-t border-[var(--gray-100)] pt-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-[var(--gray-700)]">
                What events do you book?
              </p>
              <p className="text-xs text-[var(--gray-500)] mt-0.5">
                These match the event tabs on the home page. Leave blank if you’re open to any.
              </p>
            </div>
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--gray-600)] cursor-pointer select-none flex-shrink-0">
              <input
                type="checkbox"
                className="h-3.5 w-3.5 rounded border-[var(--gray-300)]"
                checked={allVisibleEventTypesSelected}
                onChange={toggleAllVisibleEventTypes}
              />
              Select all
            </label>
          </div>
          <div className="flex flex-wrap gap-2 mt-3">
            {STOREFRONT_EVENT_TYPES.map((et) => {
              const isActive = eventTypes.includes(et.slug);
              return (
                <button
                  key={et.slug}
                  type="button"
                  onClick={() => toggleEventType(et.slug)}
                  className={`chip text-xs ${isActive ? "chip-active" : "chip-outlined"}`}
                  style={!isActive ? gradientStyle(et.color || "var(--gray-100)") : undefined}
                >
                  <span className="mr-1">{et.icon || "🎉"}</span>
                  <span>{et.label}</span>
                </button>
              );
            })}
          </div>

          {legacyEventTypes.length > 0 && (
            <div className="mt-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--gray-500)] mb-2">
                Older event types
              </p>
              <div className="flex flex-wrap gap-2">
                {legacyEventTypes.map((slug) => (
                  <button
                    key={slug}
                    type="button"
                    onClick={() => toggleEventType(slug)}
                    className="chip chip-active text-xs"
                  >
                    <svg className="w-3.5 h-3.5 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    <span>{slug}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {categories.length === 0 && (
        <p className="text-sm text-[var(--error)]">Select at least one category</p>
      )}
    </div>
  );
}
