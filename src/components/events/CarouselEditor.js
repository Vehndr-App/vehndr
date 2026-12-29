"use client";

import { useRef, useState } from "react";
import { resizeImage, validateFileSize, validateFileType } from "../../utils/imageResize";

export const MAX_CAROUSEL_IMAGES = 10;

let slideKeyCounter = 0;
export function makeSlideKey() {
  slideKeyCounter += 1;
  return `slide-${Date.now()}-${slideKeyCounter}`;
}

// slide: { key, kind: "existing" | "new" | "link", id?, file?, url }
export default function CarouselEditor({ slides, onChange, variant = "default" }) {
  const polaroid = variant === "polaroid";
  const inputRef = useRef(null);
  const [selected, setSelected] = useState(0);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkValue, setLinkValue] = useState("");

  const current = slides[Math.min(selected, slides.length - 1)] || null;
  const remaining = MAX_CAROUSEL_IMAGES - slides.length;
  const hasLink = slides.some((s) => s.kind === "link");

  const addFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    setError("");

    if (files.length > remaining) {
      setError(`You can add ${remaining} more image${remaining === 1 ? "" : "s"} (max ${MAX_CAROUSEL_IMAGES}).`);
    }

    setProcessing(true);
    const added = [];
    for (const file of files.slice(0, Math.max(remaining, 0))) {
      const typeCheck = validateFileType(file);
      if (!typeCheck.valid) {
        setError(typeCheck.message || "Please upload JPEG, PNG, or WebP images.");
        continue;
      }
      const sizeCheck = validateFileSize(file);
      if (!sizeCheck.valid) {
        setError(sizeCheck.message || "One image is too large.");
        continue;
      }
      try {
        const resized = await resizeImage(file, { maxWidth: 1080, maxHeight: 1350, quality: 0.85 });
        added.push({ key: makeSlideKey(), kind: "new", file: resized, url: URL.createObjectURL(resized) });
      } catch (err) {
        setError(err?.message || "Could not process an image.");
      }
    }
    setProcessing(false);

    if (added.length > 0) {
      onChange([...slides, ...added]);
      setSelected(slides.length);
    }
  };

  const removeAt = (i) => {
    const next = slides.filter((_, idx) => idx !== i);
    onChange(next);
    setSelected(Math.max(0, Math.min(i, next.length - 1)));
  };

  const move = (i, delta) => {
    const target = i + delta;
    if (target < 0 || target >= slides.length) return;
    const next = [...slides];
    [next[i], next[target]] = [next[target], next[i]];
    onChange(next);
    setSelected(target);
  };

  const addLink = () => {
    const url = linkValue.trim();
    if (!url) return;
    if (slides.length >= MAX_CAROUSEL_IMAGES) {
      setError(`You already have ${MAX_CAROUSEL_IMAGES} images.`);
      return;
    }
    onChange([{ key: makeSlideKey(), kind: "link", url }, ...slides.filter((s) => s.kind !== "link")]);
    setSelected(0);
    setLinkValue("");
    setShowLinkInput(false);
  };

  return (
    <div className={`mx-auto w-full sm:mx-0 ${polaroid ? "max-w-none" : "max-w-[300px]"}`}>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          addFiles(e.target.files);
          e.target.value = "";
        }}
        className="hidden"
      />

      <div
        className={`relative w-full overflow-hidden bg-white/80 ${
          polaroid
            ? "event-polaroid-photo aspect-[3/2]"
            : "aspect-[4/5] rounded-[22px] border-2 border-dashed border-black/15 shadow-[0_14px_32px_rgba(20,30,50,0.10)]"
        }`}
      >
        {current ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={current.url}
              alt="Event cover"
              className={`h-full w-full bg-white ${polaroid ? "object-cover" : "object-contain"}`}
            />
            <span className="absolute right-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white">
              {Math.min(selected, slides.length - 1) + 1}/{slides.length}
            </span>
            <div className="absolute inset-x-3 bottom-3 flex items-center justify-center gap-1.5">
              <button
                type="button"
                aria-label="Move left"
                disabled={selected === 0}
                onClick={() => move(selected, -1)}
                className="rounded-full border border-black/10 bg-white/90 px-2.5 py-1.5 text-xs font-semibold text-[var(--gray-800)] hover:bg-white disabled:opacity-40"
              >
                ←
              </button>
              <button
                type="button"
                onClick={() => removeAt(selected)}
                className="rounded-full bg-[var(--gray-900)]/90 px-3 py-1.5 text-xs font-semibold text-white hover:bg-black"
              >
                Remove
              </button>
              <button
                type="button"
                aria-label="Move right"
                disabled={selected >= slides.length - 1}
                onClick={() => move(selected, 1)}
                className="rounded-full border border-black/10 bg-white/90 px-2.5 py-1.5 text-xs font-semibold text-[var(--gray-800)] hover:bg-white disabled:opacity-40"
              >
                →
              </button>
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={processing}
            className="flex h-full w-full flex-col items-center justify-center p-5 text-center transition-colors hover:bg-white"
          >
            <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--gray-100)] text-[var(--gray-800)]">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="3" />
                <circle cx="8.5" cy="8.5" r="1.5" />
                <polyline points="21 15 16 10 5 21" />
              </svg>
            </span>
            <span className="text-sm font-bold text-[var(--gray-900)]">
              {processing ? "Processing…" : "Upload infographics"}
            </span>
            <span className="mt-1 text-xs text-[var(--gray-500)]">
              {polaroid ? "Cover photo (shows on the public event page)" : "Instagram carousel size (4:5 · 1080 × 1350)"}
            </span>
            <span className="mt-1 text-xs text-[var(--gray-500)]">Up to {MAX_CAROUSEL_IMAGES} images</span>
            <span className="mt-3 rounded-full bg-[var(--gray-900)] px-3.5 py-1.5 text-xs font-semibold text-white">
              Choose images
            </span>
          </button>
        )}
      </div>

      {slides.length > 0 ? (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
          {slides.map((slide, i) => (
            <button
              key={slide.key}
              type="button"
              onClick={() => setSelected(i)}
              className={`relative aspect-[4/5] w-11 flex-shrink-0 overflow-hidden rounded-lg border-2 bg-white ${
                i === selected ? "border-[var(--gray-900)]" : "border-transparent opacity-80 hover:opacity-100"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={slide.url} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
          {remaining > 0 ? (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={processing}
              aria-label="Add images"
              className="flex aspect-[4/5] w-11 flex-shrink-0 items-center justify-center rounded-lg border-2 border-dashed border-black/20 bg-white/70 text-lg font-semibold text-[var(--gray-600)] hover:bg-white"
            >
              {processing ? "…" : "+"}
            </button>
          ) : null}
        </div>
      ) : null}

      <p className="mt-1.5 text-center text-[11px] text-[var(--gray-500)]">
        {slides.length}/{MAX_CAROUSEL_IMAGES} images
      </p>

      {error ? <p className="mt-1 text-center text-xs font-medium text-red-600">{error}</p> : null}

      {!hasLink ? (
        <div className="mt-1 text-center">
          <button
            type="button"
            onClick={() => setShowLinkInput((v) => !v)}
            className="text-xs font-semibold text-[var(--gray-500)] hover:text-[var(--gray-900)]"
          >
            {showLinkInput ? "Hide image link" : "Or paste an image link"}
          </button>
        </div>
      ) : null}

      {showLinkInput && !hasLink ? (
        <div className="mt-2 flex gap-2">
          <input
            type="url"
            value={linkValue}
            onChange={(e) => setLinkValue(e.target.value)}
            placeholder="https://..."
            className="min-w-0 flex-1 rounded-xl border border-black/10 bg-white/90 px-3 py-1.5 text-xs text-[var(--gray-900)] outline-none focus:border-[var(--gray-900)]"
          />
          <button
            type="button"
            onClick={addLink}
            className="rounded-xl bg-[var(--gray-900)] px-3 py-1.5 text-xs font-semibold text-white"
          >
            Add
          </button>
        </div>
      ) : null}
    </div>
  );
}
