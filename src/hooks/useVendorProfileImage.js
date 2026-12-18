"use client";

import { useEffect, useState } from "react";
import { api } from "../services/api";

const cache = new Map();

export function useVendorProfileImage(vendorId, knownImage) {
  const [image, setImage] = useState(knownImage || (vendorId ? cache.get(vendorId) : null) || null);

  useEffect(() => {
    if (knownImage) {
      setImage(knownImage);
      return;
    }
    if (!vendorId) return;
    if (cache.has(vendorId)) {
      setImage(cache.get(vendorId));
      return;
    }
    let cancelled = false;
    api(`/api/vendors/${vendorId}`)
      .then((data) => {
        const v = data?.vendor || data;
        const url = v?.profileImage || null;
        cache.set(vendorId, url);
        if (!cancelled) setImage(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [vendorId, knownImage]);

  return image;
}
