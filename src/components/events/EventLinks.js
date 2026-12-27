export default function EventLinks({ links }) {
  const items = Array.isArray(links)
    ? links.filter((link) => /^https?:\/\//i.test(String(link?.url || "")))
    : [];
  if (!items.length) return null;

  return (
    <div className="flex flex-col items-start gap-2">
      {items.map((link) => (
        <a
          key={`${link.url}-${link.title}`}
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex max-w-full items-center gap-2 rounded-full border border-black/10 bg-white/85 px-3 py-1.5 text-[13px] font-semibold text-[var(--gray-800)] hover:bg-white"
        >
          <span aria-hidden="true">{link.icon || "🔗"}</span>
          <span className="truncate">{link.title || "Open link"}</span>
        </a>
      ))}
    </div>
  );
}
