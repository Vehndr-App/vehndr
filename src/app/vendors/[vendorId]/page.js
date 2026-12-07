"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { getVendorProfile, getVendorProducts } from "../../../services/vendors";
import Link from "next/link";
import { getStorefrontPath } from "../../../utils/storefrontLinks";
import ProposalModal from "../../../components/ProposalModal";
import { useAuth } from "../../../contexts/AuthContext";
import { loadBookingDraft } from "../../../utils/bookingDraft";

export default function VendorProfilePage() {
  const { vendorId } = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const [vendor, setVendor] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [bookingDraft, setBookingDraft] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const [v, p] = await Promise.all([
          getVendorProfile(vendorId),
          getVendorProducts(vendorId)
        ]);
        setVendor(v);
        setProducts(p || []);
      } catch (error) {
        console.error('Failed to load vendor:', error);
      } finally {
        setLoading(false);
      }
    })();
  }, [vendorId]);

  useEffect(() => {
    if (searchParams.get("resume_booking") !== "1") return;
    if (!user || !vendor) return;
    const draft = loadBookingDraft();
    if (!draft || String(draft.vendorId) !== String(vendor.id)) return;
    setBookingDraft(draft);
    setInquiryOpen(true);
    router.replace(`/vendors/${vendorId}`, { scroll: false });
  }, [user, vendor, searchParams, vendorId, router]);

  if (loading || !vendor) {
    return (
      <div className="clay-home-experiment min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)] mx-auto max-w-4xl p-6 text-sm text-[var(--gray-500)]">
        Loading vendor…
      </div>
    );
  }

  const services = products.filter(p => p.isService);
  const regularProducts = products.filter(p => !p.isService);
  const storefrontPath = getStorefrontPath(vendor || { id: vendorId });

  return (
    <div className="clay-home-experiment min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)]">
      <div className="mx-auto max-w-6xl p-6 pb-24">
      {/* Vendor Header */}
      <div className="clay-card flex items-start gap-6 mb-8 p-5 !rounded-[28px]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={vendor.heroImage}
          alt={vendor.name || "Vendor"}
          className="relative z-[1] h-24 w-24 rounded-[22px] bg-black/[.04] object-cover"
        />
        <div className="relative z-[1] flex-1">
          <h1 className="text-2xl font-semibold text-[var(--gray-900)]">{vendor.name}</h1>
          <p className="text-sm text-[var(--gray-600)]">{vendor.description}</p>
          <div className="text-xs mt-2 text-[var(--gray-500)]">
            {vendor.location} • {Number(vendor.rating) > 0 ? `${vendor.rating}★` : "New"}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setInquiryOpen(true)}
              className="clay-login-submit px-4 py-2 text-sm font-semibold"
            >
              <span className="relative z-[1]">Message</span>
            </button>
            <Link
              href={getStorefrontPath(vendor)}
              className="clay-btn px-4 py-2 rounded-full text-sm font-semibold"
            >
              <span className="relative z-[1]">View Storefront</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Services Section */}
      {services.length > 0 && (
        <div className="mb-8">
          <h2 className="text-xl font-semibold mb-4 text-[var(--gray-900)]">Services</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {services.map((service) => (
              <Link
                key={service.id}
                href={`${storefrontPath}/products/${service.id}`}
                className="clay-card block p-4 !rounded-[24px]"
              >
                <div className="relative z-[1] flex items-start justify-between mb-2">
                  <h3 className="font-semibold text-lg text-[var(--gray-900)]">{service.name}</h3>
                  <span className="clay-chip text-sm px-2 py-1 rounded-full text-[var(--gray-700)]">
                    <span className="relative z-[1]">{service.duration} min</span>
                  </span>
                </div>
                <p className="relative z-[1] text-sm text-[var(--gray-600)] mb-3 line-clamp-2">
                  {service.description}
                </p>
                <div className="relative z-[1] flex items-center justify-between">
                  <span className="text-lg font-bold text-[var(--gray-900)]">
                    ${(service.price / 100).toFixed(2)}
                  </span>
                  {service.availableTimeSlots && service.availableTimeSlots.length > 0 ? (
                    <span className="text-xs text-green-600 font-medium">
                      {service.availableTimeSlots.length} slots available
                    </span>
                  ) : (
                    <span className="text-xs text-[var(--gray-400)]">
                      No slots available
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Products Section */}
      {regularProducts.length > 0 && (
        <div>
          <h2 className="text-xl font-semibold mb-4 text-[var(--gray-900)]">Products</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {regularProducts.map((product) => (
              <Link
                key={product.id}
                href={`${storefrontPath}/products/${product.id}`}
                className="clay-card block p-4 !rounded-[24px]"
              >
                <h3 className="relative z-[1] font-semibold text-lg mb-2 text-[var(--gray-900)]">{product.name}</h3>
                <p className="relative z-[1] text-sm text-[var(--gray-600)] mb-3 line-clamp-2">
                  {product.description}
                </p>
                <span className="relative z-[1] text-lg font-bold text-[var(--gray-900)]">
                  ${(product.price / 100).toFixed(2)}
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Empty State */}
      {products.length === 0 && (
        <div className="text-center py-12 text-[var(--gray-500)]">
          <p>This vendor hasn&apos;t added any products or services yet.</p>
        </div>
      )}

      <ProposalModal
        vendor={vendor}
        isOpen={inquiryOpen}
        onClose={() => {
          setInquiryOpen(false);
          setBookingDraft(null);
        }}
        loginRedirect={`/vendors/${vendorId}`}
        resumeDraft={bookingDraft}
      />
      </div>
    </div>
  );
}
