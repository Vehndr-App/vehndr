import SharedInventoryClient from "./SharedInventoryClient";
import { fetchSharedList, itemCountLabel, SITE_URL } from "./sharedListMeta";

function buildShareTitle(listName, itemCount) {
  return `${listName} · Inventory list · ${itemCountLabel(itemCount)}`;
}

export async function generateMetadata({ params }) {
  const { token } = await params;
  const data = await fetchSharedList(token);

  if (!data?.name) {
    return {
      title: "Inventory list",
      robots: { index: false, follow: false },
    };
  }

  const listName = data.name.trim();
  const vendorName = (data.vendorName || data.vendor_name || "").trim();
  const itemCount = data.itemCount ?? data.item_count ?? data.items?.length ?? 0;
  const url = `${SITE_URL}/shared/inventory/${encodeURIComponent(token)}`;

  const shareTitle = buildShareTitle(listName, itemCount);
  const description = vendorName
    ? `${itemCountLabel(itemCount)} · ${vendorName}`
    : itemCountLabel(itemCount);

  return {
    title: shareTitle,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: shareTitle,
      description,
      url,
      siteName: "Vehndr",
      type: "website",
      locale: "en_US",
    },
    twitter: {
      card: "summary_large_image",
      title: shareTitle,
      description,
    },
  };
}

export default async function SharedInventoryListPage({ params }) {
  const { token } = await params;
  return <SharedInventoryClient token={token} />;
}