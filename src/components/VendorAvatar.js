"use client";

import { useVendorProfileImage } from "../hooks/useVendorProfileImage";

export default function VendorAvatar({ vendor, className = "w-10 h-10 text-sm", rounded = "rounded-full" }) {
  const image = useVendorProfileImage(vendor?.id, vendor?.profileImage);
  const initial = vendor?.name?.charAt(0)?.toUpperCase() ?? "V";

  return (
    <div
      className={`${className} ${rounded} flex items-center justify-center overflow-hidden flex-shrink-0 bg-[var(--gray-900)] text-white font-bold`}
    >
      {image ? (
        <img src={image} alt={vendor?.name || "Vendor"} className="w-full h-full object-cover" />
      ) : (
        initial
      )}
    </div>
  );
}
