"use client";

import { useCallback, useEffect, useState } from "react";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import AuthGate from "../../../components/AuthGate";
import AutoGrowTextarea from "../../../components/AutoGrowTextarea";
import ImageEditorModal from "../../../components/ImageEditorModal";
import VendorAccountShell from "../../../components/VendorAccountShell";
import { api } from "../../../services/api";
import { getCurrentUser } from "../../../services/auth";
import { getListingType } from "../../../utils/listingType";
import { formatFileSize, resizeImages } from "../../../utils/imageResize";

const PACKAGE_TYPES = [
  { value: "package", label: "📦 Package" },
  { value: "flat_fee", label: "🎪 Flat / Booth fee" },
  { value: "trade", label: "🤝 Trade / Exposure" },
  { value: "free_with_sales", label: "🛍️ Free w/ onsite sales" },
];

export default function OfferingsPage() {
  return (
    <AuthGate>
      <OfferingsInner />
    </AuthGate>
  );
}

function OfferingsInner() {
  const [user, setUser] = useState(null);
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingPackage, setEditingPackage] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const [saving, setSaving] = useState(false);
  const [processingImages, setProcessingImages] = useState(false);
  const [togglingId, setTogglingId] = useState(null);
  const [packageForm, setPackageForm] = useState({
    offeringType: "package",
    name: "",
    description: "",
    price: "",
    active: true,
    imageItems: [],
  });
  const [imageEditor, setImageEditor] = useState({
    isOpen: false,
    imageSrc: null,
    fileName: "package-photo.jpg",
    targetId: null,
  });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } })
  );

  const fetchPackages = useCallback(async (vendorId) => {
    try {
      const response = await api(`/api/vendors/${vendorId}/products?include_hidden=true`);
      const all = Array.isArray(response)
        ? response
        : Array.isArray(response?.products)
          ? response.products
          : [];
      setPackages(all.filter((item) => getListingType(item) === "package"));
    } catch (err) {
      console.error("Failed to fetch packages", err);
      setPackages([]);
    }
  }, []);

  useEffect(() => {
    (async () => {
      const u = await getCurrentUser();
      setUser(u);
      if (u?.vendorId) {
        await fetchPackages(u.vendorId);
      }
      setLoading(false);
    })();
  }, [fetchPackages]);

  const resetForm = () => {
    setPackageForm({
      name: "",
      description: "",
      price: "",
      active: true,
      imageItems: [],
    });
    setEditingPackage(null);
  };

  const openCreate = () => {
    resetForm();
    setShowForm(true);
  };

  const openEdit = (pkg) => {
    setEditingPackage(pkg);
    const imagesData = pkg.images_data || pkg.imagesData || [];
    const existingItems = (
      imagesData.length > 0
        ? imagesData
        : (pkg.images || []).map((url, i) => ({ id: `legacy_${i}`, url }))
    ).map((img) => ({
      id: img.id,
      url: img.url,
      signedId: img.signed_id || img.signedId || null,
      isExisting: true,
      file: null,
    }));

    setPackageForm({
      name: pkg.name || "",
      description: pkg.description || "",
      price: pkg.price ? (pkg.price / 100).toString() : "",
      active: pkg.active !== false,
      imageItems: existingItems,
    });
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    resetForm();
  };

  const createImageItem = (file) => ({
    id: `new_${Date.now()}_${Math.random().toString(16).slice(2)}`,
    url: URL.createObjectURL(file),
    file,
    isExisting: false,
  });

  const openImageEditor = (item) => {
    setImageEditor({
      isOpen: true,
      imageSrc: item.url,
      fileName: item.file?.name || "package-photo.jpg",
      targetId: item.id,
    });
  };

  const handleImageDragEnd = (event) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const current = packageForm.imageItems;
    const oldIndex = current.findIndex((img) => img.id === active.id);
    const newIndex = current.findIndex((img) => img.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;

    setPackageForm((prev) => ({
      ...prev,
      imageItems: arrayMove(current, oldIndex, newIndex),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);

    try {
      const isFreeType =
        packageForm.offeringType === "trade" ||
        packageForm.offeringType === "free_with_sales";
      const formData = new FormData();
      formData.append("product[name]", packageForm.name);
      formData.append("product[description]", packageForm.description);
      formData.append("product[price]", isFreeType ? "0" : Math.round(parseFloat(packageForm.price || "0") * 100));
      formData.append("product[listing_type]", "package");
      formData.append("product[offering_type]", packageForm.offeringType || "package");
      formData.append("product[is_service]", "false");
      formData.append("product[active]", packageForm.active ? "true" : "false");

      const existingItems = packageForm.imageItems.filter((item) => item.isExisting);
      const newItems = packageForm.imageItems.filter((item) => !item.isExisting);
      newItems.forEach((item) => {
        if (item.file) formData.append("images[]", item.file);
      });

      if (editingPackage) {
        existingItems.forEach((item) => {
          formData.append("keep_images[]", item.signedId || item.url);
        });
        existingItems.forEach((item) => {
          if (item.id && !String(item.id).startsWith("legacy_")) {
            formData.append("image_order[]", item.id);
          }
        });
      }

      const url = editingPackage ? `/api/products/${editingPackage.id}` : "/api/products";
      const method = editingPackage ? "PATCH" : "POST";
      await api(url, { method, body: formData });

      setSuccessMessage(editingPackage ? "Package updated! Check your storefront." : "Package created! Check your storefront.");
      setTimeout(() => setSuccessMessage(null), 7000);

      if (user?.vendorId) await fetchPackages(user.vendorId);
      closeForm();
    } catch (err) {
      console.error("Failed to save package", err);
      alert(`Failed to save package: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (productId) => {
    if (!confirm("Delete this package?")) return;

    try {
      await api(`/api/products/${productId}`, { method: "DELETE" });
      setSuccessMessage("Package deleted!");
      setTimeout(() => setSuccessMessage(null), 4000);
      if (user?.vendorId) await fetchPackages(user.vendorId);
    } catch (err) {
      console.error("Failed to delete package", err);
      alert("Failed to delete package");
    }
  };

  const handleToggleActive = async (pkg) => {
    if (!pkg?.id) return;
    const nextActive = !pkg.active;
    setTogglingId(pkg.id);
    try {
      await api(`/api/products/${pkg.id}`, {
        method: "PATCH",
        body: { product: { active: nextActive } },
      });
      setSuccessMessage(nextActive ? "Package visible on your storefront." : "Package hidden from your storefront.");
      setTimeout(() => setSuccessMessage(null), 7000);
      if (user?.vendorId) await fetchPackages(user.vendorId);
    } catch (err) {
      console.error("Failed to update visibility", err);
      alert("Failed to update visibility");
    } finally {
      setTogglingId(null);
    }
  };

  if (loading) {
    return (
      <div className="clay-home-experiment min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)] flex items-center justify-center pb-20">
        <div className="animate-pulse-soft">
          <div className="clay-card !w-16 !h-16 !rounded-[22px] bg-[var(--violet-200)]" />
        </div>
      </div>
    );
  }

  return (
    <VendorAccountShell successMessage={successMessage}>
      <div className="clay-card !rounded-[28px] p-5 bg-white/90">
        <div className="relative z-[1] flex items-start justify-between gap-3">
          <div>
            <h2 className="text-h4 text-[var(--foreground)]">Offerings</h2>
            <p className="text-sm text-[var(--gray-500)] mt-1">
              Add <span className="font-semibold text-[var(--gray-700)]">Packages</span> for online
              booking.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="clay-login-submit !h-10 !px-4 !rounded-full text-sm font-semibold flex-shrink-0"
          >
            <span className="relative z-[1]">Add package</span>
          </button>
        </div>
      </div>

      {packages.length === 0 ? (
        <div className="clay-card !rounded-[28px] p-6 bg-white/90 text-center">
          <p className="relative z-[1] text-sm text-[var(--gray-500)]">
            No packages yet. Add one to show booking options on your storefront.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {packages.map((pkg) => {
            const images = pkg.images || [];
            const price = (pkg.price || 0) / 100;
            return (
              <div
                key={pkg.id}
                className={`clay-card !rounded-[24px] overflow-hidden ${
                  pkg.active === false ? "opacity-70" : ""
                }`}
              >
                <div className="relative z-[1]">
                  {images.length > 0 ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={images[0]}
                      alt={pkg.name}
                      className="w-full aspect-square object-cover"
                    />
                  ) : (
                    <div className="w-full aspect-square bg-[linear-gradient(165deg,#e0f2fe_0%,#ffe3f2_55%,#fff8eb_100%)] flex items-center justify-center">
                      <svg
                        className="w-10 h-10 text-[var(--gray-400)]"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={1}
                          d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                        />
                      </svg>
                    </div>
                  )}
                  <div className="p-3">
                    <div className="flex items-start justify-between gap-1.5 mb-1">
                      <h3 className="font-semibold text-sm text-[var(--gray-900)] line-clamp-1">
                        {pkg.name}
                      </h3>
                      {pkg.active === false && (
                        <span className="clay-chip text-[10px] font-bold px-2 py-0.5 !rounded-full text-[var(--gray-500)]">
                          <span className="relative z-[1]">Hidden</span>
                        </span>
                      )}
                    </div>
                    <p className="text-lg font-bold text-[var(--gray-900)]">
                      ${price.toFixed(2)}
                    </p>
                    <div className="flex gap-1.5 mt-3">
                      <button
                        type="button"
                        onClick={() => openEdit(pkg)}
                        className="clay-btn flex-1 !h-8 !rounded-[12px] text-[11px] font-semibold"
                      >
                        <span className="relative z-[1]">Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(pkg)}
                        disabled={togglingId === pkg.id}
                        className="clay-btn flex-1 !h-8 !rounded-[12px] text-[11px] font-semibold disabled:opacity-50"
                      >
                        <span className="relative z-[1]">
                          {togglingId === pkg.id
                            ? "…"
                            : pkg.active === false
                              ? "Show"
                              : "Hide"}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(pkg.id)}
                        className="clay-btn !h-8 !w-8 !rounded-[12px] !p-0 inline-flex items-center justify-center text-[var(--error)]"
                        aria-label="Delete"
                      >
                        <span className="relative z-[1]">
                          <svg
                            className="w-3.5 h-3.5"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                            />
                          </svg>
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="relative clay-card !rounded-t-[28px] sm:!rounded-[28px] bg-white/95 w-full sm:max-w-lg max-h-[92vh] overflow-y-auto safe-area-bottom">
            <div className="relative z-[1] sticky top-0 bg-white/90 backdrop-blur-xl border-b border-white/60 px-5 py-4 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold text-[var(--gray-900)]">
                  {editingPackage ? "Edit Package" : "Add Package"}
                </h3>
                <p className="text-xs text-[var(--gray-500)] mt-0.5">
                  Name, description, price, photos, and visibility
                </p>
              </div>
              <button
                type="button"
                onClick={closeForm}
                className="clay-btn clay-icon-btn !w-9 !h-9 !rounded-full flex items-center justify-center"
                aria-label="Close"
              >
                <svg
                  className="relative z-[1] w-4 h-4 text-[var(--gray-600)]"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="relative z-[1] p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-[var(--gray-700)] mb-2">
                  Package type
                </label>
                <select
                  value={packageForm.offeringType || "package"}
                  onChange={(e) => {
                    const nextType = e.target.value;
                    setPackageForm({
                      ...packageForm,
                      offeringType: nextType,
                      price:
                        nextType === "trade" || nextType === "free_with_sales"
                          ? "0"
                          : packageForm.price,
                    });
                  }}
                  className="input !rounded-2xl"
                >
                  {PACKAGE_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--gray-700)] mb-2">
                  Name
                </label>
                <input
                  type="text"
                  required
                  value={packageForm.name}
                  onChange={(e) =>
                    setPackageForm({ ...packageForm, name: e.target.value })
                  }
                  className="input !rounded-2xl"
                  placeholder="Package name"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--gray-700)] mb-2">
                  Description
                </label>
                <AutoGrowTextarea
                  required
                  value={packageForm.description}
                  onChange={(e) =>
                    setPackageForm({ ...packageForm, description: e.target.value })
                  }
                  rows={3}
                  className="input h-auto py-3 !rounded-2xl"
                  placeholder="What’s included in this package"
                />
              </div>

              {packageForm.offeringType !== "trade" &&
                packageForm.offeringType !== "free_with_sales" && (
                  <div>
                    <label className="block text-sm font-medium text-[var(--gray-700)] mb-2">
                      Price (USD)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={packageForm.price}
                      onChange={(e) =>
                        setPackageForm({ ...packageForm, price: e.target.value })
                      }
                      className="input !rounded-2xl"
                      placeholder="0.00"
                    />
                  </div>
                )}

              <div>
                <label className="block text-sm font-medium text-[var(--gray-700)] mb-2">
                  Visible
                </label>
                <label className="clay-chip mt-1 inline-flex items-center gap-2.5 px-3.5 py-2.5 !rounded-[14px] cursor-pointer">
                  <span className="relative z-[1] flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={packageForm.active}
                      onChange={(e) =>
                        setPackageForm({ ...packageForm, active: e.target.checked })
                      }
                      className="h-4 w-4 rounded border-[var(--gray-300)] text-[var(--gray-900)]"
                    />
                    <span className="text-sm text-[var(--gray-700)]">
                      Show on storefront
                    </span>
                  </span>
                </label>
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--gray-700)] mb-2">
                  Images
                </label>
                {packageForm.imageItems.length > 0 && (
                  <div className="mb-3">
                    <p className="text-xs text-[var(--gray-500)] mb-2">Drag to reorder</p>
                    <DndContext
                      sensors={sensors}
                      collisionDetection={closestCenter}
                      onDragEnd={handleImageDragEnd}
                    >
                      <SortableContext
                        items={packageForm.imageItems.map((item) => item.id)}
                        strategy={rectSortingStrategy}
                      >
                        <div className="flex gap-2 mb-2 overflow-x-auto scrollbar-hide">
                          {packageForm.imageItems.map((item) => (
                            <SortablePackageImage
                              key={item.id}
                              id={item.id}
                              item={item}
                              onEdit={() => openImageEditor(item)}
                              onRemove={() =>
                                setPackageForm((prev) => ({
                                  ...prev,
                                  imageItems: prev.imageItems.filter(
                                    (img) => img.id !== item.id
                                  ),
                                }))
                              }
                            />
                          ))}
                        </div>
                      </SortableContext>
                    </DndContext>
                  </div>
                )}

                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={async (e) => {
                    const files = Array.from(e.target.files || []);
                    if (files.length === 0) return;
                    setProcessingImages(true);
                    try {
                      const totalOriginal = files.reduce((sum, f) => sum + f.size, 0);
                      const resizedFiles = await resizeImages(files);
                      const totalResized = resizedFiles.reduce((sum, f) => sum + f.size, 0);
                      if (totalResized < totalOriginal) {
                        console.log(
                          `Package images resized: ${formatFileSize(totalOriginal)} → ${formatFileSize(totalResized)}`
                        );
                      }
                      setPackageForm((prev) => ({
                        ...prev,
                        imageItems: [
                          ...prev.imageItems,
                          ...resizedFiles.map(createImageItem),
                        ],
                      }));
                    } catch (err) {
                      console.error("Failed to resize images:", err);
                      setPackageForm((prev) => ({
                        ...prev,
                        imageItems: [...prev.imageItems, ...files.map(createImageItem)],
                      }));
                    } finally {
                      setProcessingImages(false);
                      e.target.value = "";
                    }
                  }}
                  className="w-full text-sm text-[var(--gray-500)] file:mr-3 file:py-2.5 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-[var(--gray-900)] file:text-white"
                />
              </div>

              {processingImages && (
                <div className="flex items-center gap-2 text-sm text-[var(--gray-600)]">
                  <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                  <span>Optimizing images...</span>
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeForm}
                  className="clay-btn flex-1 !h-11 !rounded-full text-sm font-semibold"
                >
                  <span className="relative z-[1]">Cancel</span>
                </button>
                <button
                  type="submit"
                  disabled={saving || processingImages}
                  className="clay-login-submit flex-1 !h-11 !rounded-full text-sm font-semibold disabled:opacity-50"
                >
                  <span className="relative z-[1]">
                    {saving ? "Saving..." : editingPackage ? "Update" : "Create"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ImageEditorModal
        isOpen={imageEditor.isOpen}
        imageSrc={imageEditor.imageSrc}
        fileName={imageEditor.fileName}
        initialAspect={null}
        onClose={() =>
          setImageEditor({
            isOpen: false,
            imageSrc: null,
            fileName: "package-photo.jpg",
            targetId: null,
          })
        }
        onSave={(editedFile) => {
          setPackageForm((prev) => ({
            ...prev,
            imageItems: prev.imageItems.map((item) => {
              if (item.id !== imageEditor.targetId) return item;
              return {
                ...item,
                url: URL.createObjectURL(editedFile),
                file: editedFile,
                isExisting: false,
              };
            }),
          }));
        }}
      />
    </VendorAccountShell>
  );
}

function SortablePackageImage({ id, item, onEdit, onRemove }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="relative flex-shrink-0 cursor-grab active:cursor-grabbing"
      {...attributes}
      {...listeners}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={item.url}
        alt=""
        className="w-16 h-16 rounded-[14px] object-cover border border-white shadow-[0_4px_10px_rgba(40,35,30,0.12)]"
      />
      {!item.isExisting && (
        <span className="absolute top-1 left-1 clay-chip text-[10px] font-bold px-1.5 py-0.5 !rounded-full text-[var(--gray-800)]">
          <span className="relative z-[1]">New</span>
        </span>
      )}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onEdit?.();
        }}
        className="absolute bottom-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center shadow-md hover:bg-black/85 transition-colors"
      >
        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M15.232 5.232l3.536 3.536M9 11l6-6m2.828 2.828l-6 6M7 17l-2 2 2-2z"
          />
        </svg>
      </button>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onRemove?.();
        }}
        className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[var(--error)] text-white flex items-center justify-center shadow-md"
      >
        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M6 18L18 6M6 6l12 12"
          />
        </svg>
      </button>
    </div>
  );
}
