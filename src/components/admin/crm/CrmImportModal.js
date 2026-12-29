"use client";

import { useMemo, useState } from "react";
import { parseCrmCsv, downloadCrmImportTemplate } from "../../../utils/crmCsv";
import { previewCrmImport, importCrmContacts } from "../../../services/crm";

export default function CrmImportModal({ open, pipeline, onClose, onImported }) {
  const [rows, setRows] = useState([]);
  const [preview, setPreview] = useState(null);
  const [skipIndices, setSkipIndices] = useState(() => new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fileName, setFileName] = useState("");

  const summary = preview?.summary;

  const reset = () => {
    setRows([]);
    setPreview(null);
    setSkipIndices(new Set());
    setError("");
    setFileName("");
  };

  const handleClose = () => {
    reset();
    onClose?.();
  };

  const onFile = async (file) => {
    if (!file) return;
    setError("");
    setBusy(true);
    try {
      const text = await file.text();
      const parsed = parseCrmCsv(text);
      if (!parsed.length) {
        setError("No data rows found. Check your file matches the template.");
        return;
      }
      setRows(parsed);
      setFileName(file.name);
      const result = await previewCrmImport({ pipeline, rows: parsed });
      setPreview(result);
      const dup = new Set();
      (result.results || []).forEach((r) => {
        if (r.duplicates?.length) dup.add(r.index);
      });
      setSkipIndices(dup);
    } catch (err) {
      setError(err?.message || "Could not read file.");
    } finally {
      setBusy(false);
    }
  };

  const readyCount = useMemo(() => {
    if (!preview?.results) return 0;
    return preview.results.filter((r) => {
      if (r.errors?.length) return false;
      if (skipIndices.has(r.index) && r.duplicates?.length) return false;
      return true;
    }).length;
  }, [preview, skipIndices]);

  const importNow = async () => {
    setBusy(true);
    setError("");
    try {
      const result = await importCrmContacts({
        pipeline,
        rows,
        skipIndices: [...skipIndices],
      });
      onImported?.(result);
      handleClose();
    } catch (err) {
      setError(err?.message || "Import failed.");
    } finally {
      setBusy(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        className="max-h-[90vh] w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-black/10 px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--gray-900)]">Import leads</h2>
            <p className="text-xs text-[var(--gray-500)]">CSV · duplicates flagged before import</p>
          </div>
          <button type="button" onClick={handleClose} className="rounded-full px-3 py-1 text-sm font-semibold">
            Close
          </button>
        </div>

        <div className="max-h-[calc(90vh-8rem)] overflow-y-auto px-5 py-4">
          {error ? (
            <div className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          ) : null}

          <div className="mb-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={downloadCrmImportTemplate}
              className="rounded-full border border-black/15 px-4 py-2 text-xs font-semibold"
            >
              Download template
            </button>
            <label className="cursor-pointer rounded-full bg-[var(--gray-900)] px-4 py-2 text-xs font-semibold text-white">
              {busy && !preview ? "Reading…" : "Choose CSV"}
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                disabled={busy}
                onChange={(e) => onFile(e.target.files?.[0])}
              />
            </label>
            {fileName ? <span className="self-center text-xs text-[var(--gray-500)]">{fileName}</span> : null}
          </div>

          {summary ? (
            <p className="mb-3 text-sm text-[var(--gray-700)]">
              {summary.total} row{summary.total === 1 ? "" : "s"} · {summary.ready ?? readyCount} ready ·{" "}
              {summary.duplicates ?? 0} with possible duplicates
            </p>
          ) : null}

          {preview?.results?.length ? (
            <ul className="space-y-2">
              {preview.results.map((r) => {
                const name = r.attrs?.business_name || r.attrs?.businessName || "Row";
                const hasDup = r.duplicates?.length > 0;
                const hasErr = r.errors?.length > 0;
                return (
                  <li
                    key={r.index}
                    className={`rounded-xl border px-3 py-2 text-sm ${
                      hasErr ? "border-red-200 bg-red-50/50" : hasDup ? "border-amber-200 bg-amber-50/60" : "border-black/10"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[var(--gray-900)]">
                          {r.index + 1}. {name}
                        </p>
                        {hasErr ? (
                          <p className="text-xs text-red-700">{r.errors.join("; ")}</p>
                        ) : hasDup ? (
                          <p className="text-xs text-amber-900">
                            Possible match: {r.duplicates.map((d) => d.businessName || d.business_name).join(", ")}
                          </p>
                        ) : (
                          <p className="text-xs text-[var(--gray-500)]">Ready to import</p>
                        )}
                      </div>
                      {hasDup && !hasErr ? (
                        <label className="flex items-center gap-2 text-xs font-semibold">
                          <input
                            type="checkbox"
                            checked={skipIndices.has(r.index)}
                            onChange={(e) => {
                              setSkipIndices((prev) => {
                                const next = new Set(prev);
                                if (e.target.checked) next.add(r.index);
                                else next.delete(r.index);
                                return next;
                              });
                            }}
                          />
                          Skip duplicate
                        </label>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-[var(--gray-500)]">
              Upload a CSV file. Use the template so column names match.
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-black/10 px-5 py-4">
          <button type="button" onClick={handleClose} className="rounded-full px-4 py-2 text-sm font-semibold">
            Cancel
          </button>
          <button
            type="button"
            disabled={!preview || busy || readyCount === 0}
            onClick={importNow}
            className="rounded-full bg-[var(--gray-900)] px-5 py-2 text-sm font-semibold text-white disabled:opacity-40"
          >
            {busy ? "Importing…" : `Import ${readyCount} lead${readyCount === 1 ? "" : "s"}`}
          </button>
        </div>
      </div>
    </div>
  );
}