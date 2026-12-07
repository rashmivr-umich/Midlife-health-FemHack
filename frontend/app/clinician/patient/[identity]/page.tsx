import { notFound, redirect } from "next/navigation";
import { viewer } from "@/lib/api";
import { ClinicalPatient } from "@/components/clinical";

export default async function Patient({ params }: { params: Promise<{ identity: string }> }) {
  const { identity } = await params;
  if (!/^[a-f0-9-]{36}$/i.test(identity)) notFound();
  const user = await viewer();
  if (user.state !== "ready" || !user.roles.includes("clinician")) redirect("/");
  return <main className="mx-auto w-full max-w-6xl p-5 sm:p-8"><ClinicalPatient identity={identity} /></main>;
}
