import Link from "next/link";
import { redirect } from "next/navigation";
import { viewer } from "@/lib/api";
import { HealthcareProviders } from "@/components/clinical";

export default async function Healthcare() {
  const user = await viewer();
  if (user.state !== "ready" || !user.roles.includes("patient")) redirect("/");
  return <main className="mx-auto grid max-w-5xl gap-5 p-5 sm:p-8">
    <Link href="/patient" className="w-fit text-sm font-semibold text-primary underline">Back to patient home</Link>
    <h1 className="font-display text-4xl">My Healthcare Provider</h1>
    <HealthcareProviders />
  </main>;
}
