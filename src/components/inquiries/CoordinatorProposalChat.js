"use client";

import { useState, useEffect, useLayoutEffect, useRef, useCallback } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useVendorProfileImage } from "../../hooks/useVendorProfileImage";
import { listMessages, sendMessage, updateMessage } from "../../services/inquiries";
import { prepareImageForUpload, validateFileSize } from "../../utils/imageResize";
import QuickEmojiBar from "./QuickEmojiBar";
import EditableInquiryMessage from "./EditableInquiryMessage";
import ProposalNumberLabel from "./ProposalNumberLabel";

const MAX_PHOTOS_PER_MESSAGE = 5;
const MAX_PHOTO_SIZE_MB = 10;

function formatTime(dateStr) {
  const date = new Date(dateStr);
  const now = new Date();
  const diffDays = Math.floor((now - date) / 86400000);
  if (diffDays === 0) return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return date.toLocaleDateString("en-US", { weekday: "short" });
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function shouldShowTimestamp(messages, index) {
  if (index === 0) return true;
  const prev = new Date(messages[index - 1].createdAt);
  const curr = new Date(messages[index].createdAt);
  return curr - prev > 5 * 60 * 1000;
}

/** Inline chat on the coordinator proposal page (messages with the vendor). */
export default function CoordinatorProposalChat({
  inquiryId,
  proposalNumber,
  vendorName,
  vendorId,
  vendorAvatar: vendorAvatarProp,
  initialMessage,
  submittedAt,
  active = true,
  /** coordinator = event organizer sent messages; vendor = vendor sent messages */
  perspective = "coordinator",
  otherPartyName: otherPartyNameProp,
  otherPartyInitial: otherPartyInitialProp,
}) {
  const ownSenderType = perspective === "vendor" ? "vendor" : "customer";
  const vendorAvatar = useVendorProfileImage(vendorId, vendorAvatarProp);
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [preparingPhotos, setPreparingPhotos] = useState(false);
  const [panelHeight, setPanelHeight] = useState(null);
  /** Hide message list until we've snapped to the bottom (avoids flash at top). */
  const [listAnchored, setListAnchored] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  /** When set, the bottom composer saves an edit instead of sending a new message. */
  const [editingMessage, setEditingMessage] = useState(null);

  const rootRef = useRef(null);
  const listRef = useRef(null);
  const bottomRef = useRef(null);
  const textareaRef = useRef(null);
  const photoInputRef = useRef(null);
  const pollRef = useRef(null);

  const otherPartyName = otherPartyNameProp ?? vendorName ?? (perspective === "vendor" ? "Coordinator" : "Vendor");
  const otherPartyInitial =
    otherPartyInitialProp ?? otherPartyName.charAt(0).toUpperCase();
  const hasDraft = editingMessage ? body.trim() !== "" : body.trim() !== "" || photos.length > 0;
  const composerBusy = sending || preparingPhotos || savingEdit;

  const snapListToBottom = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, []);

  const measurePanelHeight = useCallback(() => {
    const el = rootRef.current;
    if (!el) return;
    const navEl = document.querySelector("[data-bottom-nav]");
    const navVisible = navEl && getComputedStyle(navEl).display !== "none";
    const navHeight = navVisible ? navEl.getBoundingClientRect().height : 0;
    const top = el.getBoundingClientRect().top;
    const next = Math.max(300, Math.floor(window.innerHeight - top - navHeight - 12));
    setPanelHeight(next);
  }, []);

  const fetchMessages = useCallback(async () => {
    if (!inquiryId) return;
    try {
      const res = await listMessages(inquiryId);
      setMessages(res.messages ?? []);
    } catch (err) {
      console.error("Failed to fetch messages", err);
    }
  }, [inquiryId]);

  useEffect(() => {
    cancelEditing();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset edit when switching threads
  }, [inquiryId, active]);

  useEffect(() => {
    if (!inquiryId || !user) return;
    setLoading(true);
    fetchMessages().finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load thread when inquiry changes
  }, [inquiryId, user, fetchMessages]);

  useEffect(() => {
    if (!inquiryId || !user || !active) return;
    pollRef.current = setInterval(() => fetchMessages(), 4000);
    return () => clearInterval(pollRef.current);
  }, [active, inquiryId, user, fetchMessages]);

  useEffect(() => {
    if (!active) setListAnchored(false);
  }, [active]);

  // Measure height + snap to bottom before showing the list (no visible scroll jump).
  useLayoutEffect(() => {
    if (!active || loading) return;

    setListAnchored(false);
    let cancelled = false;

    const anchor = () => {
      if (cancelled) return;
      measurePanelHeight();
      snapListToBottom();
    };

    anchor();
    const raf = requestAnimationFrame(() => {
      anchor();
      if (!cancelled) setListAnchored(true);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [active, loading, inquiryId, measurePanelHeight, snapListToBottom]);

  useEffect(() => {
    if (!active) return;
    measurePanelHeight();
    window.addEventListener("resize", measurePanelHeight);
    return () => window.removeEventListener("resize", measurePanelHeight);
  }, [active, measurePanelHeight]);

  function handleBodyChange(e) {
    setBody(e.target.value);
    const ta = e.target;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 120) + "px";
  }

  function handleEmojiPick(emoji) {
    const ta = textareaRef.current;
    const start = ta?.selectionStart ?? body.length;
    const end = ta?.selectionEnd ?? start;
    const next = body.slice(0, start) + emoji + body.slice(end);
    setBody(next);
    requestAnimationFrame(() => {
      if (!ta) return;
      const caret = start + emoji.length;
      ta.setSelectionRange(caret, caret);
      ta.focus({ preventScroll: true });
    });
  }

  function cancelEditing() {
    setEditingMessage(null);
    setBody("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
  }

  function beginEditingMessage(msg) {
    if (!msg.body?.trim() || String(msg.id).startsWith("optimistic-")) return;
    const ownsMessage =
      msg.senderType === ownSenderType ||
      (msg.senderId != null && user?.id != null && String(msg.senderId) === String(user.id));
    if (!ownsMessage) return;
    setEditingMessage({ id: msg.id, originalBody: msg.body });
    setBody(msg.body);
    setPhotos([]);
    setError(null);
    requestAnimationFrame(() => {
      const ta = textareaRef.current;
      if (!ta) return;
      ta.style.height = "auto";
      ta.style.height = Math.min(ta.scrollHeight, 120) + "px";
      const len = msg.body.length;
      ta.setSelectionRange(len, len);
      ta.focus({ preventScroll: true });
    });
  }

  async function handleSaveEdit(messageId, newBody) {
    setSavingEdit(true);
    setError(null);
    try {
      const res = await updateMessage(inquiryId, messageId, newBody);
      const updated = res?.message;
      if (updated) {
        setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, ...updated } : m)));
      } else {
        await fetchMessages();
      }
      cancelEditing();
    } catch {
      setError("Couldn't save your edit. Try again.");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handlePhotosPicked(e) {
    const picked = Array.from(e.target.files || []);
    e.target.value = "";
    if (picked.length === 0) return;

    const room = MAX_PHOTOS_PER_MESSAGE - photos.length;
    if (room <= 0) {
      setError(`You can attach up to ${MAX_PHOTOS_PER_MESSAGE} photos per message.`);
      return;
    }

    setError(null);
    setPreparingPhotos(true);
    try {
      const toAdd = picked.slice(0, room);
      const shrunk = await Promise.all(
        toAdd.map((file) => prepareImageForUpload(file, { maxWidth: 2000, maxHeight: 2000, quality: 0.8 }))
      );
      const check = shrunk.map((file) => validateFileSize(file, MAX_PHOTO_SIZE_MB));
      const bad = check.find((c) => !c.valid);
      if (bad) setError(bad.message);

      const good = shrunk.filter((_, i) => check[i].valid);
      setPhotos((prev) => [
        ...prev,
        ...good.map((file) => ({
          id: `${Date.now()}-${Math.random()}`,
          file,
          previewUrl: URL.createObjectURL(file),
        })),
      ]);
      if (picked.length > room) {
        setError(`Only ${room} more photo${room === 1 ? "" : "s"} fit. The rest were skipped.`);
      }
    } catch {
      setError("Couldn't read that photo. Try a JPG or PNG.");
    } finally {
      setPreparingPhotos(false);
    }
  }

  function removePhoto(id) {
    const target = photos.find((p) => p.id === id);
    if (target) URL.revokeObjectURL(target.previewUrl);
    setPhotos((prev) => prev.filter((p) => p.id !== id));
  }

  async function handleSend(e) {
    e.preventDefault();
    const text = body.trim();

    if (editingMessage) {
      if (!text || savingEdit) return;
      if (text === editingMessage.originalBody) {
        cancelEditing();
        return;
      }
      await handleSaveEdit(editingMessage.id, text);
      return;
    }

    const attached = photos;
    if ((!text && attached.length === 0) || sending || preparingPhotos) return;

    setSending(true);
    setError(null);
    setBody("");
    setPhotos([]);
    if (textareaRef.current) textareaRef.current.style.height = "auto";

    const optimistic = {
      id: `optimistic-${Date.now()}`,
      body: text,
      images: attached.map((p) => ({ id: p.id, url: p.previewUrl })),
      senderType: ownSenderType,
      senderId: user?.id,
      senderName: user?.name,
      createdAt: new Date().toISOString(),
      optimistic: true,
    };
    setMessages((prev) => [...prev, optimistic]);
    snapListToBottom();

    try {
      await sendMessage(inquiryId, text, attached.map((p) => p.file));
      await fetchMessages();
      attached.forEach((p) => URL.revokeObjectURL(p.previewUrl));
      snapListToBottom();
    } catch {
      setError("Failed to send. Please try again.");
      setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
      setBody(text);
      setPhotos(attached);
    } finally {
      setSending(false);
    }
  }

  const showInitial =
    !!initialMessage && !messages.some((m) => m.body === initialMessage);

  return (
    <div
      ref={rootRef}
      className="clay-card bg-white overflow-hidden flex flex-col"
      style={{ height: panelHeight ? `${panelHeight}px` : "min(62dvh, 520px)" }}
    >
      <div className="flex-shrink-0 px-4 sm:px-5 py-3 border-b border-[var(--gray-100)] flex items-center gap-3">
        <div className="w-9 h-9 rounded-full overflow-hidden flex items-center justify-center bg-[var(--gray-900)] text-white text-sm font-bold flex-shrink-0">
          {vendorAvatar ? (
            <img src={vendorAvatar} alt="" className="w-full h-full object-cover" />
          ) : (
            otherPartyInitial
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold text-[var(--gray-400)] uppercase tracking-widest">
            {perspective === "vendor" ? "Chat with coordinator" : "Chat with vendor"}
          </p>
          <p className="text-sm font-semibold text-[var(--gray-900)] truncate">{otherPartyName}</p>
          <ProposalNumberLabel number={proposalNumber} className="mt-0.5" />
        </div>
      </div>

      <div
        ref={listRef}
        className="relative flex-1 overflow-y-auto overflow-x-hidden min-h-0 bg-[var(--gray-50)]/60 overscroll-contain"
        aria-busy={active && (!loading && !listAnchored)}
      >
        {active && !loading && !listAnchored && (
          <div className="absolute inset-0 z-[1] flex items-center justify-center bg-[var(--gray-50)]/80 pointer-events-none">
            <div className="w-7 h-7 border-2 border-[var(--gray-400)] border-t-transparent rounded-full animate-spin" />
          </div>
        )}
        <div
          className={`px-4 py-4 space-y-0.5 ${active && !loading && !listAnchored ? "invisible" : ""}`}
        >
        {loading ? (
          <div className="flex justify-center py-16">
            <div className="w-7 h-7 border-2 border-[var(--gray-400)] border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <>
            {showInitial && (
              <div>
                <div className="flex justify-center my-3">
                  <span className="text-[10px] text-[var(--gray-400)] font-medium px-3 py-1 bg-white rounded-full tracking-wide">
                    {submittedAt ? formatTime(submittedAt) : "Proposal"}
                  </span>
                </div>
                <div className="flex items-end gap-2 mb-1 flex-row-reverse">
                  <div className="max-w-[78%] space-y-1">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-right text-[var(--gray-400)]">
                      Your proposal message
                    </p>
                    <div
                      className="px-4 py-3 text-[14px] leading-relaxed text-white rounded-[18px] rounded-br-[4px] whitespace-pre-wrap"
                      style={{ background: "var(--gray-900)", boxShadow: "0 1px 4px rgba(0,0,0,0.12)" }}
                    >
                      {initialMessage}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {messages.length === 0 && !showInitial && (
              <div className="text-center py-16 px-4">
                <p className="text-sm font-semibold text-[var(--gray-700)]">No messages yet</p>
                <p className="text-xs text-[var(--gray-400)] mt-1">Type below to message {otherPartyName}.</p>
              </div>
            )}

            {messages.map((msg, i) => {
              const isOwn = msg.senderType === ownSenderType;
              const showTime = shouldShowTimestamp(messages, i);

              return (
                <div key={msg.id}>
                  {showTime && (
                    <div className="flex justify-center my-3">
                      <span className="text-[10px] text-[var(--gray-400)] font-medium px-3 py-1 bg-white rounded-full tracking-wide">
                        {formatTime(msg.createdAt)}
                      </span>
                    </div>
                  )}
                  <EditableInquiryMessage
                    msg={msg}
                    isOwn={isOwn}
                    canEdit={
                      isOwn &&
                      (msg.senderType === ownSenderType ||
                        (msg.senderId != null && user?.id != null && String(msg.senderId) === String(user.id)))
                    }
                    isEditing={editingMessage != null && String(editingMessage.id) === String(msg.id)}
                    onRequestEdit={isOwn ? () => beginEditingMessage(msg) : undefined}
                    vendorAvatar={vendorAvatar}
                    otherPartyInitial={otherPartyInitial}
                  />
                </div>
              );
            })}
            <div ref={bottomRef} aria-hidden className="h-px shrink-0" />
          </>
        )}
        </div>
      </div>

      {error && (
        <p className="flex-shrink-0 text-xs text-[var(--error)] text-center py-1.5 font-medium px-4">{error}</p>
      )}

      <div className="flex-shrink-0 border-t border-[var(--gray-100)] bg-white shadow-[0_-4px_16px_rgba(0,0,0,0.04)]">
        {editingMessage && (
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-[var(--gray-100)] border-b border-[var(--gray-200)]">
            <p className="text-xs font-semibold text-[var(--gray-700)]">Edit message</p>
            <button
              type="button"
              onClick={cancelEditing}
              className="text-xs font-semibold text-[var(--gray-600)] hover:text-[var(--gray-900)] px-2 py-1 rounded-lg hover:bg-white/80"
            >
              Cancel
            </button>
          </div>
        )}
        {photos.length > 0 && !editingMessage && (
          <div className="px-3 pt-2.5 flex gap-2 overflow-x-auto scrollbar-none">
            {photos.map((p) => (
              <div key={p.id} className="relative flex-shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.previewUrl} alt="Photo to send" className="w-16 h-16 rounded-xl object-cover border border-[var(--gray-200)]" />
                <button
                  type="button"
                  onClick={() => removePhoto(p.id)}
                  aria-label="Remove photo"
                  className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[var(--gray-800)] text-white text-xs leading-none flex items-center justify-center"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
        <QuickEmojiBar onPick={handleEmojiPick} disabled={composerBusy} />
        <form onSubmit={handleSend} className="px-3 py-2.5 pt-0 flex items-end gap-2">
          {perspective !== "vendor" && (
            <>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={handlePhotosPicked}
              />
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                disabled={composerBusy || editingMessage || photos.length >= MAX_PHOTOS_PER_MESSAGE}
                aria-label="Attach photos"
                className="tap-scale flex-shrink-0 w-11 h-11 rounded-full flex items-center justify-center text-[var(--gray-500)] hover:bg-[var(--gray-50)] border border-[var(--gray-100)] transition-all disabled:opacity-30"
              >
                {preparingPhotos ? (
                  <div className="w-4 h-4 border-2 border-[var(--gray-400)] border-t-transparent rounded-full animate-spin" />
                ) : (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                    <circle cx="8.5" cy="8.5" r="1.5" />
                    <polyline points="21 15 16 10 5 21" />
                  </svg>
                )}
              </button>
            </>
          )}
          <textarea
            ref={textareaRef}
            rows={1}
            value={body}
            onChange={handleBodyChange}
            onKeyDown={(e) => {
              if (e.key === "Escape" && editingMessage) {
                e.preventDefault();
                cancelEditing();
              }
            }}
            placeholder={editingMessage ? "Edit your message…" : `Message ${otherPartyName}…`}
            name="proposal-chat-message"
            autoComplete="off"
            className={`flex-1 resize-none rounded-2xl border px-4 py-3 text-[16px] sm:text-[14px] text-[var(--gray-800)] placeholder:text-[var(--gray-400)] outline-none transition-all leading-relaxed overflow-hidden ${
              editingMessage
                ? "border-[var(--gray-400)] bg-white focus:border-[var(--gray-900)] focus:ring-2 focus:ring-[var(--gray-100)]"
                : "border-[var(--gray-200)] bg-[var(--gray-50)] focus:border-[var(--gray-400)] focus:ring-2 focus:ring-[var(--gray-100)]"
            }`}
            style={{ minHeight: 44, maxHeight: 120 }}
          />
          <button
            type="submit"
            disabled={!hasDraft || composerBusy}
            className="tap-scale flex-shrink-0 w-11 h-11 rounded-full flex items-center justify-center text-white transition-all disabled:opacity-30 bg-[var(--gray-900)]"
            aria-label={editingMessage ? "Save edit" : "Send message"}
          >
            {sending || savingEdit ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : editingMessage ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <polyline points="20 6 9 17 4 12" />
              </svg>
            ) : (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}