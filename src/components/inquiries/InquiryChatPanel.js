"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useVendorProfileImage } from "../../hooks/useVendorProfileImage";
import { listMessages, sendMessage } from "../../services/inquiries";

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

/**
 * Slide-up chat sheet on the vendor inquiry page.
 * Opens over the inquiry — close to return without leaving the page.
 */
export default function InquiryChatPanel({
  open,
  onClose,
  inquiryId,
  customerName,
  customerAvatar,
  vendorId,
  vendorAvatar: vendorAvatarProp,
  initialMessage,
  submittedAt,
}) {
  const vendorAvatar = useVendorProfileImage(vendorId, vendorAvatarProp);
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);

  const bottomRef = useRef(null);
  const textareaRef = useRef(null);
  const pollRef = useRef(null);
  const listRef = useRef(null);

  const otherPartyName = customerName ?? "Customer";
  const otherPartyInitial = otherPartyName.charAt(0).toUpperCase();

  const scrollToBottom = useCallback((smooth = true) => {
    setTimeout(() => {
      bottomRef.current?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "end" });
    }, 50);
  }, []);

  const fetchMessages = useCallback(async (scroll = false) => {
    if (!inquiryId) return;
    try {
      const res = await listMessages(inquiryId);
      setMessages(res.messages ?? []);
      if (scroll) scrollToBottom(true);
    } catch (err) {
      console.error("Failed to fetch messages", err);
    }
  }, [inquiryId, scrollToBottom]);

  // Load + poll only while open
  useEffect(() => {
    if (!open || !inquiryId || !user) return;
    setLoading(true);
    fetchMessages(true).finally(() => setLoading(false));
    pollRef.current = setInterval(() => fetchMessages(false), 4000);
    return () => clearInterval(pollRef.current);
  }, [open, inquiryId, user, fetchMessages]);

  // Focus composer when sheet opens
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      textareaRef.current?.focus();
      scrollToBottom(false);
    }, 220);
    return () => clearTimeout(t);
  }, [open, scrollToBottom]);

  // Escape to close + lock scroll
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(e) {
      if (e.key === "Escape") onClose?.();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  function handleBodyChange(e) {
    setBody(e.target.value);
    const ta = e.target;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 120) + "px";
  }

  async function handleSend(e) {
    e.preventDefault();
    const text = body.trim();
    if (!text || sending) return;

    setSending(true);
    setError(null);
    setBody("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";

    const optimistic = {
      id: `optimistic-${Date.now()}`,
      body: text,
      senderType: "vendor",
      senderId: user?.id,
      senderName: user?.name,
      createdAt: new Date().toISOString(),
      optimistic: true,
    };
    setMessages((prev) => [...prev, optimistic]);
    scrollToBottom(true);

    try {
      await sendMessage(inquiryId, text);
      await fetchMessages(false);
    } catch {
      setError("Failed to send. Please try again.");
      setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
      setBody(text);
    } finally {
      setSending(false);
    }
  }

  if (!open) return null;

  const showInitial =
    !!initialMessage && !messages.some((m) => m.body === initialMessage);

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center" role="dialog" aria-modal="true" aria-label="Chat">
      <div className="overlay absolute inset-0" onClick={onClose} />

      <div
        className="relative w-full sm:max-w-lg bottom-sheet sm:rounded-[28px] shadow-2xl flex flex-col animate-slide-up overflow-hidden"
        style={{
          height: "min(92dvh, 720px)",
          maxHeight: "92dvh",
          background: "linear-gradient(180deg, #f8fafc 0%, #f6f3ff 45%, #fffdf8 100%)",
        }}
      >
        {/* Handle (mobile) */}
        <div className="sm:hidden pt-2.5 pb-0 flex justify-center flex-shrink-0">
          <div className="bottom-sheet-handle !m-0" />
        </div>

        {/* Header */}
        <div className="flex-shrink-0 px-4 sm:px-5 pt-2 sm:pt-4 pb-3 flex items-center gap-3 border-b border-white/70">
          <div className="w-10 h-10 rounded-full overflow-hidden flex items-center justify-center bg-[var(--gray-900)] text-white text-sm font-bold flex-shrink-0 shadow-xs">
            {customerAvatar ? (
              <img src={customerAvatar} alt={otherPartyName} className="w-full h-full object-cover" />
            ) : (
              otherPartyInitial
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold text-[var(--gray-400)] uppercase tracking-widest">Chat</p>
            <p className="text-[15px] font-semibold text-[var(--gray-900)] truncate leading-tight">
              {otherPartyName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="clay-btn !h-9 !w-9 !p-0 !rounded-full flex items-center justify-center flex-shrink-0"
            aria-label="Close chat"
          >
            <span className="relative z-[1]">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </span>
          </button>
        </div>

        {/* Messages */}
        <div ref={listRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-0.5 min-h-0">
          {loading ? (
            <div className="flex justify-center py-16">
              <div className="w-7 h-7 border-2 border-[var(--violet-400)] border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <>
              {showInitial && (
                <div>
                  <div className="flex justify-center my-3">
                    <span className="text-[10px] text-[var(--gray-400)] font-medium px-3 py-1 bg-white/80 rounded-full tracking-wide">
                      {submittedAt ? formatTime(submittedAt) : "Proposal"}
                    </span>
                  </div>
                  <div className="flex items-end gap-2 mb-1">
                    <div className="w-7 h-7 rounded-full overflow-hidden flex items-center justify-center bg-[var(--gray-900)] text-white text-[10px] font-bold flex-shrink-0">
                      {customerAvatar ? (
                        <img src={customerAvatar} alt={otherPartyName} className="w-full h-full object-cover" />
                      ) : (
                        otherPartyInitial
                      )}
                    </div>
                    <div className="max-w-[78%] space-y-1">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--gray-400)]">
                        Proposal
                      </p>
                      <div
                        className="px-4 py-3 text-[14px] leading-relaxed bg-white text-[var(--gray-800)] border border-[var(--gray-100)] rounded-[18px] rounded-bl-[4px] whitespace-pre-wrap"
                        style={{ boxShadow: "0 1px 4px rgba(0,0,0,0.06)" }}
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
                  <p className="text-xs text-[var(--gray-400)] mt-1">Say hello below to start the conversation.</p>
                </div>
              )}

              {messages.length === 0 && showInitial && (
                <div className="text-center py-6 px-4">
                  <p className="text-xs text-[var(--gray-400)]">Reply below to start the conversation.</p>
                </div>
              )}

              {messages.map((msg, i) => {
                const isOwn = msg.senderType === "vendor";
                const showTime = shouldShowTimestamp(messages, i);

                return (
                  <div key={msg.id}>
                    {showTime && (
                      <div className="flex justify-center my-3">
                        <span className="text-[10px] text-[var(--gray-400)] font-medium px-3 py-1 bg-white/80 rounded-full tracking-wide">
                          {formatTime(msg.createdAt)}
                        </span>
                      </div>
                    )}
                    <div className={`flex items-end gap-2 mb-0.5 ${isOwn ? "flex-row-reverse" : "flex-row"}`}>
                      {!isOwn ? (
                        <div className="w-7 h-7 rounded-full overflow-hidden flex items-center justify-center bg-[var(--gray-900)] text-white text-[10px] font-bold flex-shrink-0">
                          {customerAvatar ? (
                            <img src={customerAvatar} alt={otherPartyName} className="w-full h-full object-cover" />
                          ) : (
                            otherPartyInitial
                          )}
                        </div>
                      ) : vendorAvatar ? (
                        <div className="w-7 h-7 rounded-full overflow-hidden flex items-center justify-center bg-[var(--gray-100)] flex-shrink-0 border border-[var(--gray-200)]">
                          <img src={vendorAvatar} alt="Your profile" className="w-full h-full object-cover" />
                        </div>
                      ) : null}
                      <div
                        className={`max-w-[78%] text-[14px] leading-relaxed whitespace-pre-wrap ${
                          msg.images?.length > 0 && !msg.body ? "p-1.5" : "px-4 py-3"
                        } ${
                          isOwn
                            ? "text-white rounded-[18px] rounded-br-[4px]"
                            : "bg-white text-[var(--gray-800)] border border-[var(--gray-100)] rounded-[18px] rounded-bl-[4px]"
                        } ${msg.optimistic ? "opacity-50" : ""}`}
                        style={
                          isOwn
                            ? { background: "var(--gray-900)", boxShadow: "0 1px 4px rgba(0,0,0,0.12)" }
                            : { boxShadow: "0 1px 4px rgba(0,0,0,0.06)" }
                        }
                      >
                        {msg.images?.length > 0 && (
                          <div className={`flex flex-col gap-1.5 ${msg.body ? "mb-2" : ""}`}>
                            {msg.images.map((img) => (
                              <a key={img.id} href={img.url} target="_blank" rel="noopener noreferrer" className="block">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={img.url}
                                  alt="Photo sent in chat"
                                  className="rounded-xl max-h-64 max-w-full w-auto object-cover"
                                />
                              </a>
                            ))}
                          </div>
                        )}
                        {msg.body}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </>
          )}
        </div>

        {error && (
          <p className="flex-shrink-0 text-xs text-[var(--error)] text-center py-1.5 font-medium px-4">
            {error}
          </p>
        )}

        {/* Composer */}
        <form
          onSubmit={handleSend}
          className="flex-shrink-0 border-t border-white/70 bg-white/70 backdrop-blur-xl px-3 py-2.5 flex items-end gap-2 footer-safe"
        >
          <textarea
            ref={textareaRef}
            rows={1}
            value={body}
            onChange={handleBodyChange}
            placeholder="Message…"
            name="inquiry-chat-message"
            autoComplete="off"
            autoCorrect="off"
            data-1p-ignore="true"
            data-lpignore="true"
            className="flex-1 resize-none rounded-2xl border border-[var(--gray-200)] bg-white px-4 py-3 text-[16px] sm:text-[14px] text-[var(--gray-800)] placeholder:text-[var(--gray-400)] outline-none focus:border-[var(--violet-300)] focus:ring-2 focus:ring-[var(--violet-100)] transition-all leading-relaxed overflow-hidden"
            style={{ minHeight: 44, maxHeight: 120 }}
          />
          <button
            type="submit"
            disabled={!body.trim() || sending}
            className="tap-scale flex-shrink-0 w-11 h-11 rounded-full flex items-center justify-center text-white transition-all disabled:opacity-30"
            style={{
              background: body.trim() ? "var(--gray-900)" : "var(--gray-300)",
              boxShadow: body.trim() ? "0 2px 8px rgba(0,0,0,0.16)" : "none",
            }}
            aria-label="Send message"
          >
            {sending ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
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
