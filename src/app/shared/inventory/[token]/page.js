import SharedInventoryClient from "./SharedInventoryClient";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://www.vehndr.com";
const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ||
  process.env.API_PROXY_TARGET ||
  "https://vehndr-api-9f3b664fe80f.herokuapp.com";

async function fetchSharedListForMeta(token) {
  if (!token) return null;
  try {
    const res = await fetch(
      `${API_BASE}/api/shared/inventory_lists/${encodeURIComponent(token)}`,
      { next: { revalidate: 60 } }
    );
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

function itemCountLabel(count) {
  const n = Number(count) || 0;
  return `${n} ${n === 1 ? "item" : "items"}`;
}

export async function generateMetadata({ params }) {
  const { token } = await params;
  const data = await fetchSharedListForMeta(token);

  if (!data?.name) {
    return {
      title: "Inventory checklist",
      robots: { index: false, follow: false },
    };
  }

  const listName = data.name.trim();
  const vendorName = (data.vendorName || data.vendor_name || "").trim();
  const itemCount = data.itemCount ?? data.item_count ?? data.items?.length ?? 0;
  const hero = data.vendorHeroImage || data.vendor_hero_image;
  const url = `${SITE_URL}/shared/inventory/${encodeURIComponent(token)}`;

  const pageTitle = `${listName} · Inventory checklist`;
  const ogTitle = listName;
  const description = [
    "Inventory checklist",
    itemCountLabel(itemCount),
    vendorName || null,
  ]
    .filter(Boolean)
    .join(" · ");

  const images = hero
    ? [
        {
          url: hero,
          width: 1200,
          height: 630,
          alt: vendorName ? `${vendorName} — ${listName}` : listName,
        },
      ]
    : [
        {
          url: "/Vehndr%20Logo%20Transparent.png",
          width: 1024,
          height: 1024,
          alt: "Vehndr",
        },
      ];

  return {
    title: pageTitle,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: ogTitle,
      description,
      url,
      siteName: "Vehndr",
      type: "website",
      locale: "en_US",
      images,
    },
    twitter: {
      card: "summary_large_image",
      title: `${ogTitle} · Inventory checklist`,
      description,
      images: images.map((img) => img.url),
    },
  };
}

export default async function SharedInventoryListPage({ params }) {
  const { token } = await params;
  return <SharedInventoryClient token={token} />;
}