"use client";

import { useEffect, useState } from "react";
import { api } from "../services/api";

let cachedOwners = null;
let ownersPromise = null;

async function fetchOwners() {
  if (cachedOwners) return cachedOwners;
  if (!ownersPromise) {
    ownersPromise = api("/api/admin/users?role=admin&per_page=100")
      .then((res) => {
        const list = res.users || res || [];
        cachedOwners = list;
        return list;
      })
      .catch(() => []);
  }
  return ownersPromise;
}

export function useCrmAdminOwners() {
  const [owners, setOwners] = useState(cachedOwners || []);

  useEffect(() => {
    let active = true;
    fetchOwners().then((list) => {
      if (active) setOwners(list);
    });
    return () => {
      active = false;
    };
  }, []);

  return owners;
}