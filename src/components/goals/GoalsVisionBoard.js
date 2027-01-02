"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import GoalsActionToast from "./GoalsActionToast";
import {
  createVisionBoardTile,
  createVisionPhotoTile,
  deleteVisionBoardTile,
  listVisionBoardTiles,
  reorderVisionBoardTiles,
  updateVisionBoardTile,
  updateVisionPhotoTile,
} from "../../services/goals";

const CLAY_SWATCHES = ["#ffe3f2", "#fff8eb", "#d6ccc2", "#94d2bd", "#fffdf8"];
const MAX_PHOTO_MB = 5;
const ALLOWED_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

export default function GoalsVisionBoard({ context }) {
  const [tiles, setTiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [stage2Ready, setStage2Ready] = useState(false);
  const [photoCaption, setPhotoCaption] = useState("");
  const [photoAlt, setPhotoAlt] = useState("");
  const [pendingPhoto, setPendingPhoto] = useState(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const fileRef = useRef(null);

  const load = useCallback(() => {
    setLoading(true);
    listVisionBoardTiles(context)
      .then((res) => {
        setTiles(res.tiles || []);
        setStage2Ready(res.stage2Ready === true);
      })
      .catch((err) => setError(err?.message || "Could not load vision board."))
      .finally(() => setLoading(false));
  }, [context]);

  useEffect(() => {
    load();
  }, [load]);

  async function addTextTile() {
    setError("");
    try {
      const res = await createVisionBoardTile(context, {
        caption: "Something I'm working toward",
        background_color: CLAY_SWATCHES[tiles.length % CLAY_SWATCHES.length],
        sort_order: tiles.length,
      });
      setTiles((prev) => [...prev, res.tile]);
    } catch (err) {
      setError(err?.message || "Could not add tile.");
    }
  }

  async function submitPhotoUpload() {
    const file = pendingPhoto;
    if (!file) {
      setError("Choose a photo first, then tap Upload photo.");
      return;
    }
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError("Use a JPEG, PNG, or WebP photo.");
      return;
    }
    if (file.size > MAX_PHOTO_MB * 1024 * 1024) {
      setError(`Photo must be ${MAX_PHOTO_MB} MB or smaller.`);
      return;
    }
    const alt = photoAlt.trim() || photoCaption.trim();
    if (!alt) {
      setError("Add alt text so the image is accessible.");
      return;
    }
    setError("");
    setPhotoBusy(true);
    try {
      const res = await createVisionPhotoTile(context, {
        file,
        caption: photoCaption.trim() || "Vision photo",
        imageAltText: alt,
        sortOrder: tiles.length,
      });
      setTiles((prev) => [...prev, res.tile]);
      setPhotoCaption("");
      setPhotoAlt("");
      setPendingPhoto(null);
      if (fileRef.current) fileRef.current.value = "";
      setToast("Photo uploaded.");
    } catch (err) {
      setError(err?.message || "Could not upload photo.");
    } finally {
      setPhotoBusy(false);
    }
  }

  async function saveCaption(tile, caption) {
    const res = await updateVisionBoardTile(context, tile.id, { caption });
    setTiles((prev) => prev.map((t) => (t.id === tile.id ? res.tile : t)));
  }

  async function saveAlt(tile, imageAltText) {
    const res = await updateVisionPhotoTile(context, tile.id, { imageAltText });
    setTiles((prev) => prev.map((t) => (t.id === tile.id ? res.tile : t)));
  }

  async function removeTile(tile) {
    await deleteVisionBoardTile(context, tile.id);
    setTiles((prev) => prev.filter((t) => t.id !== tile.id));
    setToast("Tile removed.");
  }

  async function moveTile(index, dir) {
    const next = index + dir;
    if (next < 0 || next >= tiles.length) return;
    const ids = tiles.map((t) => t.id);
    const tmp = ids[index];
    ids[index] = ids[next];
    ids[next] = tmp;
    const res = await reorderVisionBoardTiles(context, ids);
    setTiles(res.tiles || []);
  }

  if (!loading && !stage2Ready) {
    return (
      <div className="space-y-2">
        <p className="text-sm text-[#28231e]/70">
          Vision board is still finishing on the server. Refresh in a few minutes.
        </p>
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-24">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-widest text-[#ff4bb1]">Vision board</p>
        <h1 className="font-display text-2xl font-bold">What you want this year</h1>
        <p className="mt-1 text-sm text-[#28231e]/65">Text tiles and photos — reorder anytime.</p>
      </div>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {loading ? <p className="text-sm text-[#28231e]/60">Loading vision board…</p> : null}

      <div className="grid gap-3 sm:grid-cols-2">
        {tiles.map((tile, index) => (
          <div
            key={tile.id}
            className="overflow-hidden rounded-[20px] border border-black/5 shadow-sm"
            style={{ backgroundColor: tile.tileType === "photo" ? "#fffdf8" : tile.backgroundColor || "#fffdf8" }}
          >
            {tile.tileType === "photo" && tile.imageUrl ? (
              <div className="relative aspect-[4/3] w-full bg-black/5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={tile.imageUrl}
                  alt={tile.imageAltText || tile.caption || "Vision board"}
                  className="h-full w-full object-cover"
                />
              </div>
            ) : null}
            <div className="p-4">
              <textarea
                defaultValue={tile.caption || ""}
                onBlur={(e) => saveCaption(tile, e.target.value)}
                placeholder="Caption"
                className="min-h-[60px] w-full resize-none bg-transparent text-sm font-semibold text-[#28231e] outline-none"
              />
              {tile.tileType === "photo" ? (
                <input
                  defaultValue={tile.imageAltText || ""}
                  onBlur={(e) => saveAlt(tile, e.target.value)}
                  placeholder="Alt text (for accessibility)"
                  className="mt-2 w-full rounded-lg border border-black/10 px-2 py-1 text-xs"
                />
              ) : null}
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" onClick={() => moveTile(index, -1)} className="text-xs font-semibold underline">
                  Up
                </button>
                <button type="button" onClick={() => moveTile(index, 1)} className="text-xs font-semibold underline">
                  Down
                </button>
                <button type="button" onClick={() => removeTile(tile)} className="text-xs font-semibold text-[#28231e]/60 underline">
                  Remove
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={addTextTile}
        className="w-full rounded-full border border-[#ff4bb1]/40 py-2.5 text-sm font-semibold text-[#ff4bb1]"
      >
        Add text tile
      </button>

      <div className="space-y-2 rounded-[20px] bg-white p-4 shadow-sm">
        <p className="text-sm font-semibold">Add photo tile</p>
        <input
          value={photoCaption}
          onChange={(e) => setPhotoCaption(e.target.value)}
          placeholder="Caption (optional)"
          className="w-full rounded-xl border border-black/10 px-3 py-2 text-sm"
        />
        <input
          value={photoAlt}
          onChange={(e) => setPhotoAlt(e.target.value)}
          placeholder="Alt text (describes the image)"
          className="w-full rounded-xl border border-black/10 px-3 py-2 text-sm"
        />
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            setError("");
            setPendingPhoto(e.target.files?.[0] || null);
          }}
          className="w-full text-sm"
        />
        {pendingPhoto ? (
          <p className="text-xs text-[#28231e]/60">Selected: {pendingPhoto.name}</p>
        ) : null}
        <p className="text-[11px] text-[#28231e]/55">JPEG, PNG, or WebP · up to {MAX_PHOTO_MB} MB · alt text required</p>
        <button
          type="button"
          disabled={photoBusy || !pendingPhoto}
          onClick={submitPhotoUpload}
          className="w-full rounded-full bg-[#ff4bb1] py-2.5 text-sm font-semibold text-white disabled:opacity-40"
        >
          Upload photo
        </button>
      </div>

      <GoalsActionToast message={toast} onDismiss={() => setToast("")} />
    </div>
  );
}