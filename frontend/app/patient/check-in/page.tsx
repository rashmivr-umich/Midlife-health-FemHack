import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Brand } from "@/components/brand";
import { viewer } from "@/lib/api";
import { CheckIn } from "./check-in";

export default async function CheckInPage() {
  const user = await viewer();
  if (user.state === "signed-out") redirect("/login");
  if (user.state !== "ready" || !user.roles.includes("patient")) redirect("/");
  return (
    <>
      <header className="border-b border-line bg-panel">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-5 py-4">
          <Brand />
          <Link href="/patient" className="inline-flex min-h-12 items-center gap-2 text-sm font-semibold text-primary">
            <ArrowLeft size={17} aria-hidden="true" /> Patient home
          </Link>
        </div>
      </header>
      <CheckIn initialConsents={user.consents} />
    </>
  );
}
