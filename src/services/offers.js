import { api } from "./api";

export async function listOffers(inquiryId) {
  const res = await api(`/api/inquiries/${inquiryId}/offers`);
  return res?.offers ?? [];
}

// Offers are sent as plain JSON, unless a PDF contract is attached, in which case the
// same fields go as a form upload. Empty values are sent as "" in that case.
export function buildOfferBody(data, { pdfFile } = {}) {
  if (!pdfFile) return data;
  const form = new FormData();
  Object.entries(data).forEach(([key, value]) => {
    if (value === undefined) return;
    form.append(key, value === null ? "" : String(value));
  });
  form.append("terms_pdf", pdfFile);
  return form;
}

export async function createOffer(inquiryId, data) {
  return api(`/api/inquiries/${inquiryId}/offers`, {
    method: "POST",
    body: data,
  });
}

export async function updateOffer(inquiryId, offerId, data) {
  return api(`/api/inquiries/${inquiryId}/offers/${offerId}`, {
    method: "PATCH",
    body: data,
  });
}

// Accepting an offer that has an agreement means signing it: pass the typed name.
export async function acceptOffer(inquiryId, offerId, { signedName } = {}) {
  return api(`/api/inquiries/${inquiryId}/offers/${offerId}/accept`, {
    method: "PATCH",
    body: signedName ? { signed_name: signedName, agree: true } : undefined,
  });
}

export async function declineOffer(inquiryId, offerId) {
  return api(`/api/inquiries/${inquiryId}/offers/${offerId}/decline`, {
    method: "PATCH",
  });
}

export async function withdrawOffer(inquiryId, offerId) {
  return api(`/api/inquiries/${inquiryId}/offers/${offerId}/withdraw`, {
    method: "PATCH",
  });
}

export async function getOfferAgreement(inquiryId, offerId) {
  const res = await api(`/api/inquiries/${inquiryId}/offers/${offerId}/agreement`);
  return res?.agreement ?? null;
}
