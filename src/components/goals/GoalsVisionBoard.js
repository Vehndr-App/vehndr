"use client";

import { useCallback, useEffect, useState } from "react";
import {
  createVisionBoardTile,
  deleteVisionBoardTile,
  listVisionBoardTiles,
  updateVisionBoardTile,
} from "../../services/goals";

const CLAY_SWATCHES = ["#ffe3f2", "#fff8eb", "#d6ccc2", "#94d2bd", "#fffdf8"];

export default function GoalsVisionBoard({ context }) {
  const [tiles, setTiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [stage2Ready, setStage2Ready] = useState(false);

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

  async function addTile() {
    setError("");
    try {
      const res = await createVisionBoardTile(context, {
        caption: "Something I'm working toward",
        background_color: CLAY_SWATCHES[tiles.length % CLAY_SWATCHES.length],
      });
      setTiles((prev) => [...prev, res.tile]);
    } catch (err) {
      setError(err?.message || "Could not add tile.");
    }
  }

  async function saveCaption(tile, caption) {
    const res = await updateVisionBoardTile(context, tile.id, { caption });
    setTiles((prev) => prev.map((t) => (t.id === tile.id ? res.tile : t)));
  }

  async function removeTile(tile) {
    await deleteVisionBoardTile(context, tile.id);
    setTiles((prev) => prev.filter((t) => t.id !== tile.id));
  }

  if (!loading && !stage2Ready) {
    return (
      <div className="space-y-2">
        <p className="text-sm text-[#28231e]/70">
          Vision board is still finishing on the server. Heroku must finish the Goals database update (Release step)
          — usually a few minutes after the API deploy.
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
        <p className="mt-1 text-sm text-[#28231e]/65">Text tiles only in Stage 2. Photos come later.</p>
      </div>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {loading ? <p className="text-sm text-[#28231e]/60">Loading vision board…</p> : null}
      <div className="grid gap-3 sm:grid-cols-2">
        {tiles.map((tile) => (
          <div
            key={tile.id}
            className="rounded-[20px] border border-black/5 p-4 shadow-sm"
            style={{ backgroundColor: tile.backgroundColor || "#fffdf8" }}
          >
            <textarea
              defaultValue={tile.caption || ""}
              onBlur={(e) => saveCaption(tile, e.target.value)}
              className="min-h-[80px] w-full resize-none bg-transparent text-sm font-semibold text-[#28231e] outline-none"
            />
            <button
              type="button"
              onClick={() => removeTile(tile)}
              className="mt-2 text-xs font-semibold text-[#28231e]/60 underline"
            >
              Remove tile
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={addTile}
        className="w-full rounded-full border border-[#ff4bb1]/40 py-2.5 text-sm font-semibold text-[#ff4bb1]"
      >
        Add text tile
      </button>
    </div>
  );
}