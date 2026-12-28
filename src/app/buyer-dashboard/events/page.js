import { redirect } from "next/navigation";

/** Same events hub as the bottom navigation Events tab */
export default function BuyerDashboardEventsRedirect() {
  redirect("/events");
}