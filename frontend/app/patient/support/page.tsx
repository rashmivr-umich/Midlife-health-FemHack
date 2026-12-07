import Link from "next/link";
import { redirect } from "next/navigation";
import { viewer } from "@/lib/api";
import { SupportCircle } from "@/components/support-circle";

export default async function SupportPage() {
  const user = await viewer();
  if (user.state !== "ready" || !user.roles.includes("patient")) redirect("/");
  return <main className="mx-auto grid max-w-5xl gap-5 p-5 sm:p-8">
    <Link className="w-fit text-primary underline" href="/patient">Back to patient home</Link>
    <h1 className="font-display text-4xl">My Support Circle</h1>
    <SupportCircle patient />
  </main>;
}
