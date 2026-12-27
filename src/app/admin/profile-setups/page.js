import { redirect } from "next/navigation";

export default function AdminProfileSetupsRedirect() {
  redirect("/admin/vendors?setup=requests");
}
