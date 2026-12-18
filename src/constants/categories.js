// Shared category catalog for the Vehndr marketplace.
// Keep the string exports below backward-compatible for existing imports/API payloads.

const slugify = (value) =>
  value
    .toString()
    .trim()
    .toLowerCase()
    // Keep "&" as a separator so "Food & Drink" → food-drink (matches parent slugs)
    .replace(/&/g, " ")
    .replace(/\//g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export const EVENT_TYPE_DEFINITIONS = [
  { label: "Weddings", icon: "💍", color: "var(--coral-100)" },
  { label: "Festivals", icon: "🎪", color: "var(--magenta-100)" },
  { label: "Corporate Events", icon: "💼", color: "var(--info-100)" },
  { label: "Private Parties", icon: "🥳", color: "var(--violet-100)" },
  { label: "Birthday Parties", icon: "🎂", color: "var(--amber-100)" },
  { label: "Wellness Events", icon: "🧘", color: "var(--mint-100)" },
  { label: "Retreats", icon: "🌿", color: "var(--mint-100)" },
  { label: "Brand Activations", icon: "📣", color: "var(--info-50)" },
  { label: "Nightlife / Club Events", icon: "🪩", color: "var(--violet-50)" },
  { label: "Markets / Pop-Ups", icon: "🛍️", color: "var(--amber-50)" },
  { label: "Seasonal", icon: "🍂", color: "var(--amber-50)" },
  { label: "Conferences", icon: "🎤", color: "var(--violet-50)" },
  { label: "Fundraisers / Nonprofit Events", icon: "❤️", color: "var(--coral-50)" },
  { label: "Baby Showers", icon: "🍼", color: "var(--magenta-50)" },
  { label: "Bachelorette / Bachelor Parties", icon: "🍾", color: "var(--amber-50)" },
  { label: "Kids / Family Events", icon: "🧸", color: "var(--mint-50)" },
  { label: "Holiday Events", icon: "🎄", color: "var(--mint-50)" },
  { label: "Fashion Shows", icon: "👗", color: "var(--magenta-100)" },
  { label: "Art Shows", icon: "🎨", color: "var(--magenta-50)" },
  { label: "Launch Parties", icon: "🚀", color: "var(--violet-100)" },
  { label: "Community Events", icon: "🤝", color: "var(--gray-100)" }
];

export const EVENT_TYPES = EVENT_TYPE_DEFINITIONS.map((eventType) => ({
  ...eventType,
  slug: slugify(eventType.label)
}));

const vendorCategoryDefinitions = [
  { label: "Food & Drink", parent: null, icon: "🍕", color: "var(--coral-100)" },
  { label: "Bar / Beverage", parent: "food-drink", icon: "🍸", color: "var(--coral-50)" },
  { label: "Catering", parent: "food-drink", icon: "🍽️", color: "var(--coral-100)" },
  { label: "Desserts / Cakes", parent: "food-drink", icon: "🧁", color: "var(--amber-50)" },
  { label: "Coffee / Matcha / Tea", parent: "food-drink", icon: "☕", color: "var(--amber-100)" },
  { label: "Wellness", parent: null, icon: "💆", color: "var(--mint-100)" },
  { label: "Beauty", parent: null, icon: "💄", color: "var(--amber-100)" },
  { label: "Hair & Makeup", parent: "beauty", groups: ["wedding-vendors"], icon: "💋", color: "var(--amber-50)" },
  { label: "Fashion / Apparel", parent: null, icon: "👗", color: "var(--magenta-100)" },
  { label: "Artisan Goods", parent: null, icon: "🧺", color: "var(--violet-50)" },
  { label: "Handmade / Craft Vendors", parent: "artisan-goods", icon: "🧶", color: "var(--violet-50)" },
  { label: "Jewelry / Accessories", parent: "fashion-apparel", icon: "💍", color: "var(--magenta-50)" },
  { label: "Wedding Vendors", parent: null, icon: "💒", color: "var(--coral-100)" },
  { label: "Florals", parent: "wedding-vendors", icon: "💐", color: "var(--mint-100)" },
  { label: "Decor / Styling", parent: "wedding-vendors", icon: "🎈", color: "var(--coral-50)" },
  { label: "Rentals", parent: null, groups: ["wedding-vendors"], icon: "⛺", color: "var(--amber-50)" },
  { label: "Venues", parent: null, icon: "🏛️", color: "var(--info-50)" },
  { label: "Photo & Video", parent: null, groups: ["wedding-vendors"], icon: "🎬", color: "var(--magenta-50)" },
  { label: "Content Creators", parent: "photo-video", icon: "📱", color: "var(--magenta-100)" },
  { label: "DJs / Music", parent: null, icon: "🎵", color: "var(--violet-100)" },
  { label: "Live Musicians", parent: "performers", icon: "🎸", color: "var(--violet-50)" },
  { label: "Performers", parent: null, icon: "🎭", color: "var(--coral-50)" },
  { label: "Dancers / Go-Go Dancers", parent: "performers", icon: "💃", color: "var(--coral-50)" },
  { label: "Aerialists / Circus Acts", parent: "performers", icon: "🎪", color: "var(--violet-50)" },
  { label: "Fire Performers", parent: "performers", icon: "🔥", color: "var(--coral-100)" },
  { label: "Character Entertainment / Princesses", parent: "performers", icon: "👑", color: "var(--amber-100)" },
  { label: "Atmosphere Models", parent: "performers", groups: ["staff"], icon: "✨", color: "var(--magenta-50)" },
  { label: "Brand Ambassadors", parent: "staff", icon: "📣", color: "var(--info-50)" },
  { label: "Promo Staff", parent: "staff", icon: "📋", color: "var(--info-100)" },
  { label: "Event Staff", parent: "staff", icon: "👥", color: "var(--gray-100)" },
  { label: "Security", parent: "staff", icon: "🛡️", color: "var(--gray-100)" },
  { label: "AV / Lighting / Sound", parent: "production", icon: "🔊", color: "var(--violet-100)" },
  { label: "Production", parent: null, icon: "🎛️", color: "var(--violet-50)" },
  { label: "Event Planners", parent: "wedding-vendors", icon: "📝", color: "var(--coral-100)" },
  { label: "Event Coordinators", parent: "wedding-vendors", icon: "🤝", color: "var(--coral-50)" },
  { label: "Sponsorship / Brand Partners", parent: "brand-partners", icon: "🤝", color: "var(--info-50)" },
  { label: "Speakers / Workshop Hosts", parent: "workshops", icon: "🎤", color: "var(--violet-50)" },
  { label: "Artists / Live Painters", parent: "experiences", icon: "🎨", color: "var(--magenta-50)" },
  { label: "Interactive Experiences", parent: "experiences", icon: "🪄", color: "var(--mint-100)" },
  { label: "Kids Entertainment", parent: "experiences", icon: "🧸", color: "var(--amber-50)" },
  { label: "Transportation", parent: null, icon: "🚗", color: "var(--info-100)" }
];

export const VENDOR_CATEGORY_TREE = vendorCategoryDefinitions.map((category) => ({
  ...category,
  slug: slugify(category.label)
}));

export const VENDOR_CATEGORIES = VENDOR_CATEGORY_TREE.map((category) => category.label);

export const PARENT_CATEGORY_EXAMPLES = {
  performers: [
    "Dancers / Go-Go Dancers",
    "Aerialists / Circus Acts",
    "Fire Performers",
    "Character Entertainment / Princesses",
    "Live Musicians"
  ],
  "wedding-vendors": [
    "Florals",
    "Hair & Makeup",
    "Photo & Video",
    "Catering",
    "Desserts / Cakes",
    "Decor / Styling",
    "Rentals",
    "Event Planners"
  ],
  experiences: [
    "Glitter Bar",
    "Photo Booth",
    "Tarot",
    "Permanent Jewelry",
    "Live Art",
    "Massage",
    "IV Therapy",
    "Cold Plunge",
    "Interactive Experiences"
  ]
};

export const HOMEPAGE_VENDOR_GROUPS = [
  { label: "Food & Drink", slug: "food-drink", icon: "🍕", color: "var(--coral-100)" },
  { label: "Wellness", slug: "wellness", icon: "💆", color: "var(--mint-100)" },
  { label: "Beauty", slug: "beauty", icon: "💄", color: "var(--amber-100)" },
  { label: "Fashion / Apparel", slug: "fashion-apparel", icon: "👗", color: "var(--magenta-100)" },
  { label: "Wedding Vendors", slug: "wedding-vendors", icon: "💒", color: "var(--coral-100)" },
  { label: "Venues", slug: "venues", icon: "🏛️", color: "var(--info-50)" },
  { label: "Rentals", slug: "rentals", icon: "⛺", color: "var(--amber-50)" },
  { label: "Photo & Video", slug: "photo-video", icon: "🎬", color: "var(--magenta-50)" },
  { label: "DJs / Music", slug: "djs-music", icon: "🎵", color: "var(--violet-100)" },
  { label: "Performers", slug: "performers", icon: "🎭", color: "var(--coral-50)" },
  { label: "Event Staff", slug: "staff", icon: "👥", color: "var(--gray-100)" },
  { label: "Interactive Experiences", slug: "experiences", icon: "🪄", color: "var(--mint-100)" },
  { label: "Speakers / Workshop Hosts", slug: "workshops", icon: "🎤", color: "var(--violet-50)" }
];

/** Homepage Vendors-mode browse: event types → vendor-type chips (locked Dec 4, 2026). */
export const LANDING_ALL_EVENT_SLUG = "all";

export const LANDING_EVENT_BROWSE = [
  {
    slug: LANDING_ALL_EVENT_SLUG,
    label: "All",
    tagline: "Book local vendors for every part of your event",
    icon: "✨",
    useHeroVideo: true,
    imageSrc: "/landing/all-v3.jpg",
    videoSrc: "/landing/all-v3.mp4",
    placeholderGradient: "linear-gradient(145deg, #1a1420 0%, #3d2a4a 50%, #1a1420 100%)",
    vendorTypeLabels: [
      "Food & Drink",
      "Wellness",
      "Beauty",
      "Fashion / Apparel",
      "Venues",
      "Rentals",
      "Photo & Video",
      "DJs / Music",
      "Performers",
      "Event Staff",
      "Interactive Experiences",
      "Speakers / Workshop Hosts",
    ],
  },
  {
    slug: "weddings",
    label: "Weddings",
    tagline: "Book vendors for your wedding",
    icon: "💍",
    imageSrc: "/landing/landing-weddings.jpg",
    videoSrc: "/landing/landing-weddings.mp4",
    placeholderGradient: "linear-gradient(145deg, #4a2c3a 0%, #8b4557 42%, #c4786a 100%)",
    vendorTypeLabels: [
      "Florals",
      "Photo & Video",
      "Hair & Makeup",
      "Catering",
      "DJs / Music",
      "Venues",
      "Decor / Styling",
      "Rentals",
      "Event Planners",
      "Interactive Experiences",
    ],
  },
  {
    slug: "festivals",
    label: "Festivals",
    tagline: "Food, music, and production for festivals",
    icon: "🎪",
    imageSrc: "/landing/landing-festivals-v3.jpg",
    videoSrc: "/landing/landing-festivals-v3.mp4",
    placeholderGradient: "linear-gradient(145deg, #3b1d4a 0%, #6b3fa0 40%, #e07a5f 100%)",
    vendorTypeLabels: [
      "Food & Drink",
      "DJs / Music",
      "Performers",
      "AV / Lighting / Sound",
      "Photo & Video",
      "Event Staff",
      "Security",
      "Interactive Experiences",
      "Brand Ambassadors",
    ],
  },
  {
    slug: "wellness-events",
    label: "Health & Wellness",
    tagline: "Vendors for wellness events & retreats",
    icon: "🧘",
    imageSrc: "/landing/landing-wellness.jpg",
    videoSrc: "/landing/landing-wellness.mp4",
    placeholderGradient: "linear-gradient(145deg, #1a3d36 0%, #2f6f62 45%, #7cbc9a 100%)",
    vendorTypeLabels: [
      "Wellness",
      "Beauty",
      "Speakers / Workshop Hosts",
      "Catering",
      "Venues",
      "Photo & Video",
      "Interactive Experiences",
      "Event Staff",
    ],
  },
  {
    slug: "birthday-parties",
    label: "Birthdays",
    tagline: "Cake, entertainment, and more for birthdays",
    icon: "🎂",
    imageSrc: "/landing/landing-birthdays-v2.jpg",
    videoSrc: "/landing/landing-birthdays-v2.mp4",
    placeholderGradient: "linear-gradient(145deg, #5b2a1a 0%, #c45c26 42%, #f0a05a 100%)",
    vendorTypeLabels: [
      "Catering",
      "Desserts / Cakes",
      "DJs / Music",
      "Photo & Video",
      "Decor / Styling",
      "Kids Entertainment",
      "Performers",
      "Venues",
      "Rentals",
    ],
  },
  {
    slug: "corporate-events",
    label: "Corporate",
    tagline: "Book vendors for corporate events",
    icon: "💼",
    imageSrc: "/landing/landing-corporate.jpg",
    videoSrc: "/landing/landing-corporate.mp4",
    placeholderGradient: "linear-gradient(145deg, #1e293b 0%, #334155 45%, #64748b 100%)",
    vendorTypeLabels: [
      "Catering",
      "AV / Lighting / Sound",
      "Photo & Video",
      "Speakers / Workshop Hosts",
      "Event Staff",
      "Venues",
      "DJs / Music",
      "Brand Ambassadors",
      "Interactive Experiences",
    ],
  },
  {
    slug: "markets-pop-ups",
    label: "Markets",
    tagline: "Makers, food, and fashion for markets",
    icon: "🛍️",
    imageSrc: "/landing/landing-markets-v3.jpg",
    videoSrc: "/landing/landing-markets-v3.mp4",
    placeholderGradient: "linear-gradient(145deg, #3d2b1f 0%, #8b6914 40%, #d4a373 100%)",
    vendorTypeLabels: [
      "Artisan Goods",
      "Handmade / Craft Vendors",
      "Food & Drink",
      "Fashion / Apparel",
      "Jewelry / Accessories",
      "Beauty",
      "Coffee / Matcha / Tea",
      "Interactive Experiences",
    ],
  },
];

export const DEFAULT_LANDING_EVENT_SLUG = LANDING_ALL_EVENT_SLUG;

/** Homepage event tabs (excludes All) — used by Admin categorization tools */
export const HOMEPAGE_LANDING_EVENTS = LANDING_EVENT_BROWSE.filter(
  (event) => event.slug !== LANDING_ALL_EVENT_SLUG
).map((event) => ({
  slug: event.slug,
  label: event.label,
}));

/** Unique vendor-type chips used across homepage event browse */
export const HOMEPAGE_VENDOR_TYPE_LABELS = Array.from(
  new Set(
    LANDING_EVENT_BROWSE.flatMap((event) => event.vendorTypeLabels || [])
  )
);

export const GENERIC_CATEGORY_LABELS = ["Other", "Uncategorized", "Services", "Service"];

export const CATEGORY_SYNONYMS = {
  "Food & Beverage": "Food & Drink",
  "Food/Beverage": "Food & Drink",
  "Health & Wellness": "Wellness",
  "Clothing/Accessories": "Fashion / Apparel",
  "Clothing & Accessories": "Fashion / Apparel",
  Fashion: "Fashion / Apparel",
  "DJ/Music": "DJs / Music",
  "DJs/Music": "DJs / Music",
  Photography: "Photo & Video",
  Videography: "Photo & Video",
  "Photography & Videography": "Photo & Video",
  "Photo & Video": "Photo & Video",
  Venue: "Venues",
  Florist: "Florals",
  Decor: "Decor / Styling",
  Bakery: "Desserts / Cakes",
  Bartender: "Bar / Beverage",
  Entertainment: "Performers",
  Beauty: "Beauty",
  Rentals: "Rentals"
};

export const EVENT_TYPE_SYNONYMS = {
  wedding: "weddings",
  party: "private-parties",
  parties: "private-parties",
  birthday: "birthday-parties",
  birthdays: "birthday-parties",
  corporate: "corporate-events",
  festival: "festivals",
  concert: "festivals",
  wellness: "wellness-events",
  "health-wellness": "wellness-events",
  "health-wellness-events": "wellness-events",
  retreat: "retreats",
  market: "markets-pop-ups",
  markets: "markets-pop-ups",
  popup: "markets-pop-ups",
  "pop-up": "markets-pop-ups",
  conference: "conferences",
  fundraiser: "fundraisers-nonprofit-events",
  nonprofit: "fundraisers-nonprofit-events",
  holiday: "holiday-events",
  fashion: "fashion-shows",
  art: "art-shows",
  launch: "launch-parties",
  community: "community-events"
};

const categoryBySlug = new Map(VENDOR_CATEGORY_TREE.map((category) => [category.slug, category]));
const categoryByLabel = new Map(VENDOR_CATEGORY_TREE.map((category) => [category.label.toLowerCase(), category]));
const synonymBySlug = new Map(
  Object.entries(CATEGORY_SYNONYMS).map(([alias, canonical]) => [slugify(alias), canonical])
);

export const CATEGORY_DISPLAY = VENDOR_CATEGORY_TREE.reduce((acc, category) => {
  acc[category.label] = {
    icon: category.icon,
    label: category.label,
    color: category.color,
    slug: category.slug,
    parent: category.parent
  };
  return acc;
}, {});

Object.entries(CATEGORY_SYNONYMS).forEach(([alias, canonical]) => {
  const display = CATEGORY_DISPLAY[canonical];
  if (display) {
    CATEGORY_DISPLAY[alias] = display;
  }
});

export const LANDING_EVENTS_CATEGORIES = [
  { slug: "all", label: "All", icon: "✨" },
  { slug: "festivals", label: "Festivals", icon: "🎪" },
  { slug: "wellness-events", label: "Health & Wellness", icon: "🧘" },
  { slug: "conferences", label: "Conference", icon: "🎤" },
  { slug: "markets-pop-ups", label: "Markets", icon: "🛍️" },
  { slug: "seasonal", label: "Seasonal", icon: "🍂" },
  { slug: "community-events", label: "Community", icon: "🤝" },
];

export const EVENT_TYPE_DISPLAY = EVENT_TYPES.reduce((acc, type) => {
  acc[type.slug] = type.label;
  acc[type.label] = type.label;
  return acc;
}, {});

export const EVENT_TYPE_META = EVENT_TYPES.reduce((acc, type) => {
  acc[type.slug] = {
    label: type.label,
    icon: type.icon || "🎉",
    slug: type.slug,
    color: type.color || "var(--gray-100)"
  };
  acc[type.label] = {
    label: type.label,
    icon: type.icon || "🎉",
    slug: type.slug,
    color: type.color || "var(--gray-100)"
  };
  return acc;
}, {});

export function normalizeVendorCategory(category) {
  if (!category) return "";
  const trimmed = category.toString().trim();
  if (GENERIC_CATEGORY_LABELS.some((label) => label.toLowerCase() === trimmed.toLowerCase())) {
    return "";
  }
  const slug = slugify(trimmed);
  const synonym = synonymBySlug.get(slug);
  if (synonym) return synonym;
  const bySlug = categoryBySlug.get(slug);
  if (bySlug) return bySlug.label;
  const byLabel = categoryByLabel.get(trimmed.toLowerCase());
  return byLabel?.label || trimmed;
}

export function normalizeVendorCategories(categories = []) {
  return Array.from(new Set(categories.map(normalizeVendorCategory).filter(Boolean)));
}

export function normalizeEventType(eventType) {
  if (!eventType) return "";
  const slug = slugify(eventType);
  if (EVENT_TYPE_SYNONYMS[slug]) return EVENT_TYPE_SYNONYMS[slug];
  return EVENT_TYPES.find((type) => type.slug === slug || type.label.toLowerCase() === eventType.toString().toLowerCase())?.slug || slug;
}

export function getVendorCategory(category) {
  const normalized = normalizeVendorCategory(category);
  return categoryByLabel.get(normalized.toLowerCase()) || categoryBySlug.get(slugify(normalized)) || null;
}

export function getVendorCategoryLabel(category) {
  const normalized = normalizeVendorCategory(category);
  return CATEGORY_DISPLAY[normalized]?.label || normalized;
}

export function expandVendorCategoryFilter(category) {
  if (!category) return [];
  const normalized = normalizeVendorCategory(category);
  const slug = slugify(normalized);
  const group = HOMEPAGE_VENDOR_GROUPS.find((item) => item.slug === slug || slugify(item.label) === slug);
  const targetSlug = group?.slug || getVendorCategory(normalized)?.slug || slug;
  const matches = VENDOR_CATEGORY_TREE.filter((item) => {
    const groups = item.groups || [];
    return item.slug === targetSlug || item.parent === targetSlug || groups.includes(targetSlug);
  }).map((item) => item.label);

  const exampleMatches = PARENT_CATEGORY_EXAMPLES[targetSlug] || [];
  return Array.from(new Set([normalized, ...matches, ...exampleMatches.map(normalizeVendorCategory)]));
}

export function vendorMatchesCategory(vendorCategories = [], filter) {
  const selected = expandVendorCategoryFilter(filter).map(slugify);
  if (selected.length === 0) return true;
  const vendorSlugs = normalizeVendorCategories(vendorCategories).map(slugify);
  return vendorSlugs.some((slug) => selected.includes(slug));
}

export function vendorMatchesAnyCategory(vendorCategories = [], filters = []) {
  const activeFilters = Array.isArray(filters) ? filters.filter(Boolean) : [filters].filter(Boolean);
  if (activeFilters.length === 0) return true;
  return activeFilters.some((filter) => vendorMatchesCategory(vendorCategories, filter));
}

export function isLandingAllEvent(slug) {
  const value = (slug || "").toString().trim().toLowerCase();
  return !value || value === LANDING_ALL_EVENT_SLUG || value === "all-events";
}

export function resolveLandingEventSlug(slug) {
  if (isLandingAllEvent(slug)) return LANDING_ALL_EVENT_SLUG;
  return normalizeEventType(slug) || DEFAULT_LANDING_EVENT_SLUG;
}

export function getLandingEventBrowse(slug) {
  const normalized = resolveLandingEventSlug(slug);
  return (
    LANDING_EVENT_BROWSE.find((event) => event.slug === normalized) ||
    LANDING_EVENT_BROWSE[0]
  );
}

export function getLandingVendorTypes(eventSlug) {
  const event = getLandingEventBrowse(eventSlug);
  return (event.vendorTypeLabels || [])
    .map((label) => {
      const meta = getVendorCategory(label) || CATEGORY_DISPLAY[label];
      const group = HOMEPAGE_VENDOR_GROUPS.find(
        (item) =>
          item.slug === (meta?.slug || slugify(label)) ||
          slugify(item.label) === slugify(label) ||
          slugify(item.label) === slugify(meta?.label || "")
      );
      if (!meta && !group) {
        return { label, slug: slugify(label), icon: "✨", color: "var(--gray-100)" };
      }
      return {
        label: meta?.label || group?.label || label,
        slug: group?.slug || meta?.slug || slugify(label),
        icon: meta?.icon || group?.icon || "✨",
        color: meta?.color || group?.color || "var(--gray-100)",
      };
    })
    .filter(Boolean);
}

/** Edit Storefront / onboarding: same vendor-type chips as the landing page browse. */
export function getStorefrontVendorTypeOptions() {
  return Array.from(
    new Map(
      HOMEPAGE_VENDOR_TYPE_LABELS.map((label) => {
        const meta = getVendorCategory(label) || CATEGORY_DISPLAY[label] || {};
        const option = {
          label: meta.label || label,
          slug: meta.slug || slugify(label),
          icon: meta.icon || "✨",
          color: meta.color || "var(--gray-100)",
        };
        return [option.label, option];
      })
    ).values()
  ).sort((a, b) => a.label.localeCompare(b.label));
}

/** Edit Storefront / onboarding: same event tabs as the landing page (excludes All). */
export function getStorefrontEventTypeOptions() {
  return LANDING_EVENT_BROWSE.filter((event) => event.slug !== LANDING_ALL_EVENT_SLUG).map(
    (event) => ({
      slug: event.slug,
      label: event.label,
      icon: event.icon || EVENT_TYPE_META[event.slug]?.icon || "🎉",
      color: EVENT_TYPE_META[event.slug]?.color || "var(--gray-100)",
    })
  );
}

export function vendorMatchesEventType(vendor, eventTypeSlug, options = {}) {
  if (!eventTypeSlug || isLandingAllEvent(eventTypeSlug)) return true;
  const requireExplicit = options.requireExplicit === true;
  const normalized = normalizeEventType(eventTypeSlug);
  const types = (vendor?.eventTypes || vendor?.event_types || [])
    .map(normalizeEventType)
    .filter(Boolean);
  // Blank list usually means "open to any" — except on the homepage event browse,
  // where we only show vendors who explicitly chose that event type.
  if (types.length === 0) return !requireExplicit;
  return types.includes(normalized);
}

export { slugify as categorySlug };
