"use client";

export const POPULAR_CHAT_EMOJIS = ["😊", "👍", "🙏", "❤️", "🎉", "✨", "😂", "🔥", "👀", "✅", "🙌", "💯"];

/** Tap to insert an emoji at the textarea cursor. */
export default function QuickEmojiBar({ onPick, disabled }) {
  return (
    <div className="flex gap-1 overflow-x-auto scrollbar-none px-1 pb-1.5" role="toolbar" aria-label="Popular emojis">
      {POPULAR_CHAT_EMOJIS.map((emoji) => (
        <button
          key={emoji}
          type="button"
          disabled={disabled}
          onClick={() => onPick(emoji)}
          className="tap-scale flex-shrink-0 w-9 h-9 rounded-full bg-[var(--gray-50)] border border-[var(--gray-100)] text-lg leading-none hover:bg-white hover:border-[var(--gray-200)] transition-colors disabled:opacity-40"
          aria-label={`Insert ${emoji}`}
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}

export function insertAtCursor(textarea, insert) {
  if (!textarea) return "";
  const start = textarea.selectionStart ?? textarea.value.length;
  const end = textarea.selectionEnd ?? start;
  const before = textarea.value.slice(0, start);
  const after = textarea.value.slice(end);
  const next = before + insert + after;
  const caret = start + insert.length;
  textarea.value = next;
  textarea.setSelectionRange(caret, caret);
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
  return next;
}