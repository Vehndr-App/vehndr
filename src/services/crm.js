import { api } from "./api";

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