export const MAX_PACK_LABELS_PER_ITEM = 4;

export function packIdsFromItem(item) {
  if (!item) return [];
  const packs = item.packLocations || item.pack_locations;
  const fromPacks =
    Array.isArray(packs) && packs.length
      ? packs
          .map((p) => p?.id)
          .filter((id) => id != null && id !== "")
          .map(String)
      : [];
  const multi = item.packLocationIds || item.pack_location_ids;
  const fromIds =
    Array.isArray(multi) && multi.length ? multi.map((id) => String(id)) : [];
  if (fromPacks.length > fromIds.length) return fromPacks;
  if (fromIds.length) return fromIds;
  if (fromPacks.length) return fromPacks;
  const embedded = item.packLocation || item.pack_location;
  if (embedded?.id != null) return [String(embedded.id)];
  const single = item.packLocationId ?? item.pack_location_id;
  return single != null && single !== "" ? [String(single)] : [];
}

export function packsFromItem(item, packLocations) {
  if (!item) return [];
  const embedded = item.packLocations || item.pack_locations;
  if (Array.isArray(embedded) && embedded.length && embedded.some((p) => p?.name)) {
    return embedded.filter((p) => p?.name);
  }
  return packIdsFromItem(item)
    .map((id) => (packLocations || []).find((p) => String(p.id) === id))
    .filter(Boolean);
}

export function itemHasPackId(item, packId) {
  if (packId == null || packId === "") return false;
  return packIdsFromItem(item).includes(String(packId));
}