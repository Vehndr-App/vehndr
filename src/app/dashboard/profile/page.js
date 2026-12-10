"use client";

import AuthGate from "../../../components/AuthGate";
import { getCurrentUser } from "../../../services/auth";
import { useEffect, useState } from "react";
import VendorProfile from "../../../components/VendorProfile";
import VendorAccountShell from "../../../components/VendorAccountShell";
import { getStorefrontPath } from "../../../utils/storefrontLinks";

export default function StoreProfilePage() {
  return (
    <AuthGate>
      <StoreProfileInner />
    </AuthGate>
  );
}

function StoreProfileInner() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [successMessage, setSuccessMessage] = useState(null);
  const [viewStoreHref, setViewStoreHref] = useState(null);

  useEffect(() => {
    (async () => {
      const u = await getCurrentUser();
      setUser(u);
      setLoading(false);
    })();
  }, []);

  const handleProfileSuccess = (savedVendor) => {
    if (savedVendor) {
      setViewStoreHref(getStorefrontPath(savedVendor));
    }
    setSuccessMessage("Saved! See how customers will see it.");
    setTimeout(() => setSuccessMessage(null), 7000);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--background)] flex items-center justify-center pb-20">
        <div className="animate-pulse-soft">
          <div className="w-12 h-12 rounded-full bg-[var(--violet-200)]"></div>
        </div>
      </div>
    );
  }

  return (
    <VendorAccountShell successMessage={successMessage} viewStoreHref={viewStoreHref}>
      <VendorProfile user={user} onSuccess={handleProfileSuccess} />
    </VendorAccountShell>
  );
}
