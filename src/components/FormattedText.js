"use client";

// Shows text with simple formatting that vendors can type:
// - Enter = new line
// - blank line = new paragraph
// - line starting with "- " = bullet point
// - **text** = bold
function renderInlineBold(text, keyPrefix) {
  const parts = String(text).split(/\*\*(.+?)\*\*/g);
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={`${keyPrefix}-b-${i}`} className="font-semibold text-[var(--gray-900)]">
        {part}
      </strong>
    ) : (
      <span key={`${keyPrefix}-t-${i}`}>{part}</span>
    )
  );
}

export default function FormattedText({ text, className = "" }) {
  const blocks = String(text || "")
    .split(/\n\s*\n/)
    .map((block) =>
      block
        .split("\n")
        .map((line) => line.trimEnd())
        .filter((line) => line.trim() !== "")
    )
    .filter((lines) => lines.length > 0);

  return (
    <div className={`space-y-2 ${className}`}>
      {blocks.map((lines, blockIndex) => {
        const isList = lines.every((line) => /^\s*[-•*]\s+/.test(line));
        if (isList) {
          return (
            <ul key={`block-${blockIndex}`} className="list-disc pl-5 space-y-1">
              {lines.map((line, i) => (
                <li key={`item-${blockIndex}-${i}`}>
                  {renderInlineBold(line.replace(/^\s*[-•*]\s+/, ""), `li-${blockIndex}-${i}`)}
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={`block-${blockIndex}`}>
            {lines.map((line, i) => (
              <span key={`line-${blockIndex}-${i}`}>
                {renderInlineBold(line, `ln-${blockIndex}-${i}`)}
                {i < lines.length - 1 && <br />}
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
}
