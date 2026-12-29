import Link from "next/link";
import { eventCoverImageUrls, formatEventScheduleLine } from "../../utils/eventDisplay";

export default function EventPolaroidCard({ event, index = 0 }) {
  const cover = eventCoverImageUrls(event)[0];
  const whenLine = formatEventScheduleLine(event);

  return (
    <Link
      href={`/events/${event.id}`}
      className="group block cursor-pointer"
      style={{ animationDelay: `${index * 50}ms` }}
    >
      <div className="event-polaroid h-full transition-transform duration-200 group-hover:-translate-y-0.5">
        <div className="event-polaroid-photo relative aspect-[3/2] overflow-hidden bg-[var(--gray-100)]">
          {cover ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={cover}
              alt={event.name}
              className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#e0f2fe] to-[#ffe3f2] text-4xl opacity-80">
              🎪
            </div>
          )}
          {event.category ? (
            <span className="absolute left-2 top-2 rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-semibold text-[var(--gray-800)] shadow-sm">
              {event.category}
            </span>
          ) : null}
          {event.status ? (
            <span className="absolute right-2 top-2 rounded-full bg-black/70 px-2 py-0.5 text-[9px] font-semibold capitalize text-white">
              {event.status === "upcoming" ? "Upcoming" : event.status}
            </span>
          ) : null}
        </div>
        <div className="event-polaroid-caption space-y-1">
          <h3 className="text-[14px] font-bold text-[var(--gray-900)] line-clamp-2 group-hover:text-[var(--violet-700)] transition-colors">
            {event.name}
          </h3>
          {whenLine ? (
            <p className="text-[11px] font-semibold text-[var(--gray-700)] leading-snug">{whenLine}</p>
          ) : null}
          {event.location ? (
            <p className="text-[11px] text-[var(--gray-500)] line-clamp-1">{event.location}</p>
          ) : null}
        </div>
      </div>
    </Link>
  );
}