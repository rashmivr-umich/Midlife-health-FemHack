import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { viewer } from "@/lib/api";
import { modules, type ModuleName } from "../config";
import { ModuleDetail } from "./module-detail";

export default async function PatientHealthModule({ params }: { params: Promise<{ module: string }> }) {
  const name = (await params).module;
  if (!Object.hasOwn(modules, name)) notFound();
  const user = await viewer();
  if (user.state === "signed-out") redirect("/login");
  if (user.state !== "ready" || !user.roles.includes("patient")) redirect("/");
  const moduleName = name as ModuleName;
  return (
    <main className="mx-auto max-w-5xl space-y-5 px-5 py-6 sm:px-8">
      <Link href="/patient" className="inline-flex min-h-12 items-center font-semibold text-primary">← Patient home</Link>
      <header className="rounded-2xl bg-lavender p-6 sm:p-8">
        <h1 className="font-display text-4xl">{modules[moduleName].title}</h1>
        <p className="mt-2 text-muted">{modules[moduleName].description}</p>
      </header>
      <ModuleDetail module={moduleName} />
    </main>
  );
}
