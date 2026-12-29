import { api } from "./api";

export async function fetchEventApplicationForm(eventId, { manage = false } = {}) {
  const q = manage ? "?manage=true" : "";
  return api(`/api/events/${eventId}/application_form${q}`);
}

export async function saveEventApplicationQuestions(eventId, questions) {
  return api(`/api/events/${eventId}/application_form`, {
    method: "PUT",
    body: { questions },
  });
}

export async function applyQuestionnaireTemplate(eventId, templateId) {
  return api(`/api/events/${eventId}/application_form/apply_template`, {
    method: "POST",
    body: templateId ? { template_id: templateId } : {},
  });
}

export async function listQuestionnaireTemplates() {
  return api("/api/vendor_questionnaire_templates");
}

export async function saveQuestionnaireTemplate({ name, eventId, questions }) {
  return api("/api/vendor_questionnaire_templates", {
    method: "POST",
    body: { name, event_id: eventId, questions },
  });
}

function buildApplyFormData({ openingAmountCents, openingDescription, message, answers, photoFilesByQuestion, draft }) {
  const fd = new FormData();
  if (openingAmountCents != null && openingAmountCents !== "") {
    fd.append("opening_amount_cents", String(openingAmountCents));
  }
  if (openingDescription) fd.append("opening_description", openingDescription);
  if (message) fd.append("message", message);

  const normalized = answers.map((a) => ({
    question_id: a.questionId,
    body: a.body ?? "",
    photo_urls: a.photoUrls ?? [],
  }));
  fd.append("answers_json", JSON.stringify(normalized));
  if (draft) fd.append("draft", "true");

  Object.entries(photoFilesByQuestion || {}).forEach(([questionId, files]) => {
    files.forEach((file) => fd.append(`photos_${questionId}`, file));
  });

  return fd;
}

export async function submitEventVendorApplication(eventId, payload) {
  const fd = buildApplyFormData(payload);
  return api(`/api/events/${eventId}/vendor_applications`, {
    method: "POST",
    body: fd,
  });
}

export async function saveEventVendorApplicationDraft(eventId, payload) {
  return submitEventVendorApplication(eventId, { ...payload, draft: true });
}

export async function updateVendorApplicationStatus(applicationId, status) {
  return api(`/api/vendor_applications/${applicationId}`, {
    method: "PATCH",
    body: { status },
  });
}