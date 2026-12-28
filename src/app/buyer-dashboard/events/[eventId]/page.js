import { redirect } from "next/navigation";

/** Legacy coordinator event URL → shared clay event page */
export default async function BuyerDashboardEventRedirect({ params, searchParams }) {
  const { eventId } = await params;
  const sp = (await searchParams) || {};
  const returnTo =
    typeof sp.returnTo === "string" && sp.returnTo.startsWith("/") && !sp.returnTo.startsWith("//")
      ? sp.returnTo
      : "/buyer-dashboard/events";
  redirect(`/events/${eventId}?returnTo=${encodeURIComponent(returnTo)}`);
}