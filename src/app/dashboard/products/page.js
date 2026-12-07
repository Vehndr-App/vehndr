"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  useSortable
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import AuthGate from "../../../components/AuthGate";
import ImageEditorModal from "../../../components/ImageEditorModal";
import { getCurrentUser } from "../../../services/auth";
import { api } from "../../../services/api";
import { resizeImages, formatFileSize } from "../../../utils/imageResize";
import { getListingType } from "../../../utils/listingType";
import AutoGrowTextarea from "../../../components/AutoGrowTextarea";

export default function ProductsPage() {
  return (
    <AuthGate>
      <ProductsInner />
    </AuthGate>
  );
}

function ProductsInner() {
  const [user, setUser] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const [saving, setSaving] = useState(false);
  const [processingImages, setProcessingImages] = useState(false);
  const [togglingId, setTogglingId] = useState(null);
  const [productForm, setProductForm] = useState({
    name: '',
    description: '',
    price: '',
    listingType: 'product', // product | service | package
    duration: '',
    active: true,
    imageItems: []
  });
  const [imageEditor, setImageEditor] = useState({
    isOpen: false,
    imageSrc: null,
    fileName: "product-photo.jpg",
    targetId: null
  });
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } })
  );

  const fetchProducts = useCallback(async (vendorId) => {
    try {
      // include_hidden: the vendor's own dashboard needs to see hidden items so they can unhide them
      const response = await api(`/api/vendors/${vendorId}/products?include_hidden=true`);
      if (Array.isArray(response)) {
        setProducts(response);
      } else if (response && Array.isArray(response.products)) {
        setProducts(response.products);
      } else {
        setProducts([]);
      }
    } catch (err) {
      console.error("Failed to fetch products", err);
      setProducts([]);
    }
  }, []);

  useEffect(() => {
    (async () => {
      const u = await getCurrentUser();
      setUser(u);

      if (u?.vendorId) {
        await fetchProducts(u.vendorId);
      }
      setLoading(false);
    })();
  }, [fetchProducts]);

  const openModal = (product = null) => {
    if (product) {
      setEditingProduct(product);
      const imagesData = product.images_data || product.imagesData || [];
      const existingItems = (imagesData.length > 0
        ? imagesData
        : (product.images || []).map((url, i) => ({ id: `legacy_${i}`, url }))
      ).map((img) => ({
        id: img.id,
        url: img.url,
        signedId: img.signed_id || img.signedId || null,
        isExisting: true,
        file: null
      }));
      setProductForm({
        name: product.name || '',
        description: product.description || '',
        price: product.price ? (product.price / 100).toString() : '',
        listingType: getListingType(product),
        duration: product.duration?.toString() || '',
        active: product.active !== false,
        imageItems: existingItems
      });
    } else {
      setEditingProduct(null);
      setProductForm({
        name: '',
        description: '',
        price: '',
        listingType: 'product',
        duration: '',
        active: true,
        imageItems: []
      });
    }
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingProduct(null);
  };

  const createImageItem = (file) => ({
    id: `new_${Date.now()}_${Math.random().toString(16).slice(2)}`,
    url: URL.createObjectURL(file),
    file,
    isExisting: false
  });

  const openImageEditor = (item) => {
    setImageEditor({
      isOpen: true,
      imageSrc: item.url,
      fileName: item.file?.name || "product-photo.jpg",
      targetId: item.id
    });
  };

  const handleImageDragEnd = (event) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const current = productForm.imageItems;
    const oldIndex = current.findIndex((img) => img.id === active.id);
    const newIndex = current.findIndex((img) => img.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;

    setProductForm((prev) => ({
      ...prev,
      imageItems: arrayMove(current, oldIndex, newIndex)
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);

    try {
      const formData = new FormData();
      formData.append('product[name]', productForm.name);
      formData.append('product[description]', productForm.description);
      formData.append('product[price]', Math.round(parseFloat(productForm.price) * 100));
      formData.append('product[listing_type]', productForm.listingType);
      formData.append('product[is_service]', productForm.listingType === 'service');
      formData.append('product[active]', productForm.active ? 'true' : 'false');
      if (productForm.listingType === 'service' && productForm.duration) {
        formData.append('product[duration]', productForm.duration);
      }

      // Add new images
      const existingItems = productForm.imageItems.filter((item) => item.isExisting);
      const newItems = productForm.imageItems.filter((item) => !item.isExisting);
      if (newItems.length > 0) {
        newItems.forEach((item) => {
          if (item.file) {
            formData.append('images[]', item.file);
          }
        });
      }

      // When editing, send the list of existing images to keep and their order
      if (editingProduct) {
        existingItems.forEach((item) => {
          const keepValue = item.signedId || item.url;
          formData.append('keep_images[]', keepValue);
        });
        existingItems.forEach((item) => {
          if (item.id && !item.id.startsWith("legacy_")) {
            formData.append("image_order[]", item.id);
          }
        });
      }

      const url = editingProduct ? `/api/products/${editingProduct.id}` : '/api/products';
      const method = editingProduct ? 'PATCH' : 'POST';

      await api(url, { method, body: formData });

      setSuccessMessage(editingProduct ? 'Product updated!' : 'Product created!');
      setTimeout(() => setSuccessMessage(null), 3000);

      if (user?.vendorId) {
        await fetchProducts(user.vendorId);
      }

      closeModal();
    } catch (err) {
      console.error('Failed to save product', err);
      alert(`Failed to save product: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (productId) => {
    if (!confirm('Delete this product?')) return;

    try {
      await api(`/api/products/${productId}`, { method: 'DELETE' });
      setSuccessMessage('Product deleted!');
      setTimeout(() => setSuccessMessage(null), 3000);

      if (user?.vendorId) {
        await fetchProducts(user.vendorId);
      }
    } catch (err) {
      console.error('Failed to delete product', err);
      alert('Failed to delete product');
    }
  };

  const handleToggleActive = async (product) => {
    if (!product?.id) return;
    const nextActive = !product.active;
    setTogglingId(product.id);
    try {
      await api(`/api/products/${product.id}`, {
        method: 'PATCH',
        body: { product: { active: nextActive } }
      });
      setSuccessMessage(nextActive ? 'Product visible!' : 'Product hidden!');
      setTimeout(() => setSuccessMessage(null), 3000);
      if (user?.vendorId) {
        await fetchProducts(user.vendorId);
      }
    } catch (err) {
      console.error('Failed to update visibility', err);
      alert('Failed to update visibility');
    } finally {
      setTogglingId(null);
    }
  };

  if (loading) {
    return (
      <div className="clay-home-experiment min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)] flex items-center justify-center pb-20">
        <div className="animate-pulse-soft">
          <div className="clay-chip w-12 h-12 !rounded-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="clay-home-experiment min-h-screen bg-[linear-gradient(180deg,#f0f9ff_0%,#f6f3ff_30%,#fff5fa_65%,#fffdf8_100%)] pb-24">
      {/* Success Toast */}
      {successMessage && (
        <div className="fixed top-4 right-4 z-50 animate-slide-up">
          <div className="clay-chip !rounded-[16px] bg-[var(--mint-50)] text-[var(--mint-800)] px-5 py-3 flex items-center gap-3">
            <span className="relative z-[1] flex items-center gap-3 font-medium">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              {successMessage}
            </span>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="sticky top-0 z-10 border-b border-white/50 bg-white/70 backdrop-blur-xl px-4 pt-12 pb-4 safe-area-top">
        <div className="max-w-lg mx-auto">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Link
                href="/dashboard"
                className="clay-btn !h-10 !w-10 !rounded-full !p-0 inline-flex items-center justify-center flex-shrink-0"
              >
                <span className="relative z-[1]">
                  <svg className="w-5 h-5 text-[var(--gray-700)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </span>
              </Link>
              <h1 className="text-[20px] font-bold text-[var(--gray-900)] truncate">Items & Services</h1>
            </div>
            <button
              onClick={() => openModal()}
              className="clay-login-submit !h-10 !min-h-0 !rounded-full px-4 text-sm font-bold inline-flex items-center gap-1.5 flex-shrink-0"
            >
              <span className="relative z-[1] flex items-center gap-1.5">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Add New
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Products Grid */}
      <div className="px-4 py-5">
        <div className="max-w-lg mx-auto">
          {products.length === 0 ? (
            <div className="clay-card !rounded-[28px] p-8 text-center">
              <div className="relative z-[1]">
                <div className="clay-chip w-16 h-16 mx-auto !rounded-full flex items-center justify-center mb-4">
                  <span className="relative z-[1]">
                    <svg className="w-8 h-8 text-[var(--gray-500)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                    </svg>
                  </span>
                </div>
                <h3 className="text-[17px] font-bold text-[var(--gray-800)] mb-2">No products yet</h3>
                <p className="text-sm text-[var(--gray-500)] mb-5">Add your first product or service to start selling</p>
                <button
                  onClick={() => openModal()}
                  className="clay-login-submit !h-11 !min-h-0 !rounded-[14px] px-5 text-sm font-bold inline-flex items-center"
                >
                  <span className="relative z-[1]">Add Product</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3.5">
              {products.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onEdit={() => openModal(product)}
                  onDelete={() => handleDelete(product.id)}
                  onToggleActive={() => handleToggleActive(product)}
                  toggling={togglingId === product.id}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Product Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={closeModal} />
          <div className="relative clay-card !rounded-t-[28px] sm:!rounded-[28px] w-full sm:max-w-md max-h-[90vh] overflow-y-auto safe-area-bottom !shadow-[0_-8px_40px_rgba(40,35,30,0.18)]">
            <div className="relative z-[1] p-6">
              <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-[var(--gray-200)] sm:hidden" />

              <div className="flex items-center justify-between mb-6">
                <h2 className="text-[18px] font-bold text-[var(--gray-900)]">
                  {editingProduct ? "Edit Product" : "Add Product"}
                </h2>
                <button
                  onClick={closeModal}
                  className="clay-btn !h-8 !w-8 !rounded-full !p-0 inline-flex items-center justify-center"
                >
                  <span className="relative z-[1]">
                    <svg className="w-4 h-4 text-[var(--gray-600)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </span>
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Type Toggle */}
                <div className="flex gap-2">
                  {[
                    { value: "product", label: "Product" },
                    { value: "service", label: "Service" },
                    { value: "package", label: "Package" },
                  ].map((type) => (
                    <button
                      key={type.value}
                      type="button"
                      onClick={() =>
                        setProductForm({
                          ...productForm,
                          listingType: type.value,
                          duration: type.value === "service" ? productForm.duration : "",
                        })
                      }
                      className={`clay-btn flex-1 !h-10 !rounded-[14px] text-[13px] font-semibold ${
                        productForm.listingType === type.value ? "clay-btn-active" : ""
                      }`}
                    >
                      <span className="relative z-[1]">{type.label}</span>
                    </button>
                  ))}
                </div>
                <p className="text-xs text-[var(--gray-500)] -mt-2">
                  {productForm.listingType === "package"
                    ? "Packages show under Book for your event (request to book)."
                    : "Products and services show under Shop in person."}
                </p>

                <div>
                  <label className="block text-sm font-medium text-[var(--gray-700)] mb-2">Name</label>
                  <input
                    type="text"
                    required
                    value={productForm.name}
                    onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                    className="input"
                    placeholder="Product name"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[var(--gray-700)] mb-2">Description</label>
                  <AutoGrowTextarea
                    required
                    value={productForm.description}
                    onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                    rows={3}
                    className="input h-auto py-3"
                    placeholder="Describe your product"
                  />
                  <p className="text-xs text-[var(--gray-400)] mt-1.5">
                    Press Enter for a new line. Start a line with &quot;- &quot; for a bullet. Wrap text in **double stars** to make it bold.
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-[var(--gray-700)] mb-2">Price (USD)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={productForm.price}
                    onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                    className="input"
                    placeholder="0.00"
                  />
                </div>

                {productForm.listingType === "service" && (
                  <div>
                    <label className="block text-sm font-medium text-[var(--gray-700)] mb-2">Duration (minutes)</label>
                    <input
                      type="number"
                      min="0"
                      value={productForm.duration}
                      onChange={(e) => setProductForm({ ...productForm, duration: e.target.value })}
                      className="input"
                      placeholder="60"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-[var(--gray-700)] mb-2">Visible</label>
                  <label className="clay-chip mt-1 inline-flex items-center gap-2.5 px-3.5 py-2.5 !rounded-[14px] cursor-pointer">
                    <span className="relative z-[1] flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={productForm.active}
                        onChange={(e) => setProductForm({ ...productForm, active: e.target.checked })}
                        className="h-4 w-4 rounded border-[var(--gray-300)] text-[var(--gray-900)]"
                      />
                      <span className="text-sm text-[var(--gray-700)]">Show on marketplace</span>
                    </span>
                  </label>
                </div>

                <div>
                  <label className="block text-sm font-medium text-[var(--gray-700)] mb-2">Images</label>
                  {productForm.imageItems.length > 0 && (
                    <div className="mb-3">
                      <p className="text-xs text-[var(--gray-500)] mb-2">Drag to reorder</p>
                      <DndContext
                        sensors={sensors}
                        collisionDetection={closestCenter}
                        onDragEnd={handleImageDragEnd}
                      >
                        <SortableContext items={productForm.imageItems.map((item) => item.id)} strategy={rectSortingStrategy}>
                          <div className="flex gap-2 mb-2 overflow-x-auto scrollbar-hide">
                            {productForm.imageItems.map((item) => (
                              <SortableProductImage
                                key={item.id}
                                id={item.id}
                                item={item}
                                onEdit={() => openImageEditor(item)}
                                onRemove={() =>
                                  setProductForm((prev) => ({
                                    ...prev,
                                    imageItems: prev.imageItems.filter((img) => img.id !== item.id)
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
                      const files = Array.from(e.target.files);
                      if (files.length > 0) {
                        setProcessingImages(true);
                        try {
                          const totalOriginal = files.reduce((sum, f) => sum + f.size, 0);
                          const resizedFiles = await resizeImages(files);
                          const totalResized = resizedFiles.reduce((sum, f) => sum + f.size, 0);
                          if (totalResized < totalOriginal) {
                            console.log(`Product images resized: ${formatFileSize(totalOriginal)} → ${formatFileSize(totalResized)}`);
                          }
                          setProductForm((prev) => ({
                            ...prev,
                            imageItems: [...prev.imageItems, ...resizedFiles.map(createImageItem)]
                          }));
                        } catch (err) {
                          console.error("Failed to resize images:", err);
                          setProductForm((prev) => ({
                            ...prev,
                            imageItems: [...prev.imageItems, ...files.map(createImageItem)]
                          }));
                        } finally {
                          setProcessingImages(false);
                        }
                      }
                    }}
                    className="w-full text-sm text-[var(--gray-500)] file:mr-3 file:py-2.5 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-[var(--gray-900)] file:text-white"
                  />
                </div>

                {processingImages && (
                  <div className="flex items-center gap-2 text-sm text-[var(--gray-600)]">
                    <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span>Optimizing images...</span>
                  </div>
                )}

                <div className="flex gap-3 pt-4">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="clay-btn flex-1 !h-11 !rounded-[14px] text-[13px] font-semibold"
                  >
                    <span className="relative z-[1]">Cancel</span>
                  </button>
                  <button
                    type="submit"
                    disabled={saving || processingImages}
                    className="clay-login-submit flex-1 !h-11 !min-h-0 !rounded-[14px] text-[13px] font-bold disabled:opacity-50"
                  >
                    <span className="relative z-[1]">
                      {saving ? "Saving..." : editingProduct ? "Update" : "Create"}
                    </span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
      <ImageEditorModal
        isOpen={imageEditor.isOpen}
        imageSrc={imageEditor.imageSrc}
        fileName={imageEditor.fileName}
        initialAspect={null}
        onClose={() => setImageEditor({ isOpen: false, imageSrc: null, fileName: "product-photo.jpg", targetId: null })}
        onSave={(editedFile) => {
          setProductForm((prev) => ({
            ...prev,
            imageItems: prev.imageItems.map((item) => {
              if (item.id !== imageEditor.targetId) return item;
              return {
                ...item,
                url: URL.createObjectURL(editedFile),
                file: editedFile,
                isExisting: false
              };
            })
          }));
        }}
      />
    </div>
  );
}

function ProductCard({ product, onEdit, onDelete, onToggleActive, toggling }) {
  const images = product.images || [];
  const price = (product.price || 0) / 100;
  const listingType = getListingType(product);
  const typeLabel =
    listingType === "package" ? "Package" : listingType === "service" ? "Service" : null;

  return (
    <div className={`clay-card !rounded-[24px] overflow-hidden ${product.active === false ? "opacity-70" : ""}`}>
      <div className="relative z-[1]">
        {images.length > 0 ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={images[0]}
            alt={product.name}
            className="w-full aspect-square object-cover"
          />
        ) : (
          <div className="w-full aspect-square bg-[linear-gradient(165deg,#e0f2fe_0%,#ffe3f2_55%,#fff8eb_100%)] flex items-center justify-center">
            <svg className="w-12 h-12 text-[var(--gray-400)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
        )}
        <div className="p-3">
          <div className="flex items-start justify-between gap-1.5 mb-1">
            <h3 className="font-semibold text-sm text-[var(--gray-900)] line-clamp-1">{product.name}</h3>
            <div className="flex items-center gap-1 flex-shrink-0">
              {typeLabel && (
                <span className="clay-chip text-[10px] font-bold px-2 py-0.5 !rounded-full text-[var(--gray-700)]">
                  <span className="relative z-[1]">{typeLabel}</span>
                </span>
              )}
              {product.active === false && (
                <span className="clay-chip text-[10px] font-bold px-2 py-0.5 !rounded-full text-[var(--gray-500)]">
                  <span className="relative z-[1]">Hidden</span>
                </span>
              )}
            </div>
          </div>
          <p className="text-lg font-bold text-[var(--gray-900)]">${price.toFixed(2)}</p>
          {listingType === "service" && product.duration && (
            <p className="text-xs text-[var(--gray-500)] mt-0.5">{product.duration} min</p>
          )}
          <div className="flex gap-1.5 mt-3">
            <button
              onClick={onEdit}
              className="clay-btn flex-1 !h-8 !rounded-[12px] text-[11px] font-semibold"
            >
              <span className="relative z-[1]">Edit</span>
            </button>
            <button
              onClick={onToggleActive}
              disabled={toggling}
              className="clay-btn flex-1 !h-8 !rounded-[12px] text-[11px] font-semibold disabled:opacity-50"
            >
              <span className="relative z-[1]">
                {toggling ? "…" : product.active === false ? "Show" : "Hide"}
              </span>
            </button>
            <button
              onClick={onDelete}
              className="clay-btn !h-8 !w-8 !rounded-[12px] !p-0 inline-flex items-center justify-center text-[var(--error)]"
              aria-label="Delete"
            >
              <span className="relative z-[1]">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SortableProductImage({ id, item, onEdit, onRemove }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition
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
      <img src={item.url} alt="" className="w-16 h-16 rounded-[14px] object-cover border border-white shadow-[0_4px_10px_rgba(40,35,30,0.12)]" />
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
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536M9 11l6-6m2.828 2.828l-6 6M7 17l-2 2 2-2z" />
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
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}
