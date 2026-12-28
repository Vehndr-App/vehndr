import { api } from "./api";
import {
  areLiveInquirySendsAllowed,
  isLocalPreviewTalkingToLiveApi,
  LiveInquiryBlockedError,
} from "../utils/liveInquiryGuard";

export async function listInquiries() {
  const res = await api("/api/inquiries");
  return res?.inquiries ?? [];
}

export async function getInquiry(id) {
  const res = await api(`/api/inquiries/${id}`);
  return res?.inquiry ?? res;
}

export async function createInquiry(data) {
  if (isLocalPreviewTalkingToLiveApi() && !areLiveInquirySendsAllowed()) {
    throw new LiveInquiryBlockedError();
  }
  return await api("/api/inquiries", {
    method: "POST",
    body: data,
  });
}

export async function listMessages(inquiryId) {
  return await api(`/api/inquiries/${inquiryId}/messages`);
}

export async function updateMessage(inquiryId, messageId, body) {
  return await api(`/api/inquiries/${inquiryId}/messages/${messageId}`, {
    method: "PATCH",
    body: { body },
  });
}

export async function sendMessage(inquiryId, body, images = []) {
  if (images.length > 0) {
    // Photos need a multipart form upload; text-only messages stay as JSON.
    const formData = new FormData();
    formData.append("body", body || "");
    images.forEach((file) => formData.append("images[]", file));
    return await api(`/api/inquiries/${inquiryId}/messages`, {
      method: "POST",
      body: formData,
    });
  }
  return await api(`/api/inquiries/${inquiryId}/messages`, {
    method: "POST",
    body: { body },
  });
}

export async function listVendorInquiries() {
  const res = await api("/api/inquiries/vendor_inbox");
  return res?.inquiries ?? [];
}

export async function updateInquiry(id, data) {
  return api(`/api/inquiries/${id}`, { method: "PATCH", body: data });
}

export async function deleteInquiry(id) {
  return api(`/api/inquiries/${id}`, { method: "DELETE" });
}

export async function declineInquiry(id) {
  return api(`/api/inquiries/${id}/decline`, { method: "PATCH" });
}

// Cancel an unpaid proposal (no booking / no refund). For a paid booking use
// cancelMarketplaceBooking() in services/checkout.js instead.
export async function cancelInquiry(id, { reason } = {}) {
  return api(`/api/inquiries/${id}/cancel`, {
    method: "PATCH",
    body: reason ? { reason } : {},
  });
}

export async function updateInquiryTip(id, tipCents) {
  return api(`/api/inquiries/${id}/tip`, {
    method: "PATCH",
    body: { tip_cents: tipCents },
  });
}

export async function requestFinalPayment(id) {
  return api(`/api/inquiries/${id}/request_final_payment`, { method: "POST" });
}
