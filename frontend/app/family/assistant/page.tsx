import Link from "next/link";
import { redirect } from "next/navigation";
import { viewer } from "@/lib/api";
import { SupporterChat } from "@/components/support-circle";

export default async function Assistant() {
  const user = await viewer();
  if (user.state !== "ready" || !user.roles.includes("family")) redirect("/");
  return <main className="mx-auto grid max-w-3xl gap-5 p-5 sm:p-8">
    <Link href="/family" className="w-fit text-primary underline">Back to HerCircle Together</Link>
    <h1 className="font-display text-4xl">Ask HerCircle</h1>
    <SupporterChat />
  </main>;
}
