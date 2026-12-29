import { api, API_BASE_URL } from "./api";

function buildQuery(params = {}) {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== "") q.set(key, String(val));
  });
  const s = q.toString();
  return s ? `?${s}` : "";
}

export async function listCrmContacts(params) {
  return api(`/api/admin/crm/contacts${buildQuery(params)}`);
}

export async function getCrmContact(id) {
  return api(`/api/admin/crm/contacts/${id}`);
}

export async function createCrmContact(body) {
  return api("/api/admin/crm/contacts", { method: "POST", body });
}

export async function updateCrmContact(id, body) {
  return api(`/api/admin/crm/contacts/${id}`, { method: "PATCH", body });
}

export async function deleteCrmContact(id) {
  return api(`/api/admin/crm/contacts/${id}`, { method: "DELETE" });
}

export async function archiveCrmContact(id) {
  return api(`/api/admin/crm/contacts/${id}/archive`, { method: "POST" });
}

export async function unarchiveCrmContact(id) {
  return api(`/api/admin/crm/contacts/${id}/unarchive`, { method: "POST" });
}

export async function createCrmActivity(contactId, body) {
  return api(`/api/admin/crm/contacts/${contactId}/activities`, { method: "POST", body });
}

export async function bulkUpdateCrmContacts(updates, scopeParams = {}) {
  return api(`/api/admin/crm/contacts/bulk_update${buildQuery(scopeParams)}`, {
    method: "POST",
    body: updates,
  });
}

export async function bulkArchiveCrmContacts(ids, scopeParams = {}) {
  return api(`/api/admin/crm/contacts/bulk_archive${buildQuery(scopeParams)}`, {
    method: "POST",
    body: { ids },
  });
}

export async function bulkDeleteCrmContacts(ids, scopeParams = {}) {
  return api(`/api/admin/crm/contacts/bulk_destroy${buildQuery(scopeParams)}`, {
    method: "POST",
    body: { ids },
  });
}

export async function checkCrmDuplicates(body) {
  return api("/api/admin/crm/contacts/duplicate_check", { method: "POST", body });
}

export async function previewCrmImport({ pipeline, rows }) {
  return api("/api/admin/crm/contacts/import_preview", {
    method: "POST",
    body: { pipeline, rows },
  });
}

export async function importCrmContacts({ pipeline, rows, skipIndices }) {
  return api("/api/admin/crm/contacts/import", {
    method: "POST",
    body: { pipeline, rows, skipIndices },
  });
}

export async function exportCrmContactsCsv(params = {}) {
  const token =
    typeof window !== "undefined" ? window.localStorage?.getItem("vehndr_token") : null;
  const url = `${API_BASE_URL}/api/admin/crm/contacts/export${buildQuery(params)}`;
  const response = await fetch(url, {
    method: "GET",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    credentials: "include",
  });
  if (!response.ok) {
    let message = "Export failed";
    try {
      const json = await response.json();
      message = json.error || message;
    } catch (_) {
      // ignore
    }
    throw new Error(message);
  }
  const blob = await response.blob();
  const disposition = response.headers.get("content-disposition") || "";
  const match = disposition.match(/filename="?([^";]+)"?/);
  const filename = match?.[1] || `crm-export-${params.pipeline || "all"}.csv`;
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(objectUrl);
}