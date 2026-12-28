import { redirect } from "next/navigation";

/** Legacy list URL — main proposals home lives at /buyer-dashboard */
export default function ProposalsListRedirect() {
  redirect("/buyer-dashboard");
}