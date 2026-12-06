import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CircleDashed, LogOut } from "lucide-react";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { viewer } from "@/lib/api";
import { portals, roleSchema, roles } from "@/lib/portals";
import { signOut } from "../login/actions";
import { CheckIn } from "../patient/check-in/check-in";
import { HealthDashboard } from "../patient/health/dashboard-home";

export default async function Portal({ params }: { params: Promise<{ role: string }> }) {
  const parsed = roleSchema.safeParse((await params).role);
  if (!parsed.success) notFound();

  const user = await viewer();
  if (user.state === "signed-out") redirect("/login");
  if (user.state === "unavailable") redirect("/");
  const role = parsed.data;
  const allowed = user.roles.includes(role);
  const portal = portals[role];
  const Icon = portal.icon;

  return (
    <div className="min-h-dvh">
      <header className="border-b border-line bg-panel">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-8">
          <Link href="/" aria-label="HerCircle home"><Brand /></Link>
          <form action={signOut}>
            <Button type="submit" className="bg-transparent text-primary hover:bg-lavender"><LogOut size={18} aria-hidden="true" />Sign out</Button>
          </form>
        </div>
      </header>
      <div className={`mx-auto grid max-w-6xl gap-5 px-5 py-6 sm:px-8 ${role === "patient" ? "" : "md:grid-cols-[13rem_minmax(0,1fr)]"}`}>
        {(role !== "patient" || user.roles.length > 1) && <nav aria-label="Your portals"
          className={`flex flex-wrap content-start gap-2 ${role === "patient" ? "" : "md:flex-col"}`}>
          {roles.filter((candidate) => user.roles.includes(candidate)).map((candidate) => {
            const item = portals[candidate];
            const PortalIcon = item.icon;
            return (
              <Link key={candidate} href={`/${candidate}`} aria-current={candidate === role ? "page" : undefined}
                className="flex min-h-12 items-center gap-2 rounded-xl border border-line bg-panel px-4 py-2 font-medium text-primary hover:bg-lavender aria-[current=page]:border-transparent aria-[current=page]:bg-lavender">
                <PortalIcon size={18} aria-hidden="true" />{item.name}
              </Link>
            );
          })}
        </nav>}
        <main className="grid content-start gap-5" id="portal-content">
          {allowed ? (
            <>
              <section className={role === "patient" ? "flex flex-wrap items-baseline justify-between gap-2"
                : "rounded-[1.75rem] bg-lavender p-6 sm:p-9"}>
                {role === "patient" ? <>
                  <h1 className="font-display text-3xl sm:text-4xl">{user.profile?.preferred_name.trim().split(/\s+/)[0] || "Your health"}</h1>
                </> : <>
                <span className="mb-5 grid size-12 place-items-center rounded-2xl bg-panel text-primary"><Icon size={24} aria-hidden="true" /></span>
                <p className="mb-2 text-sm font-semibold text-primary">Synthetic demo · Phase 1 placeholder</p>
                <h1 className="font-display text-4xl sm:text-5xl">{portal.label}</h1>
                <p className="mt-3 max-w-lg text-muted">{portal.summary}</p>
                </>}
              </section>
              {role === "patient" && <>
                <div id="voice-check-in"><CheckIn initialConsents={user.consents} embedded /></div>
                <HealthDashboard canExplain={user.consents.some((item) => item.purpose === "conversational_ai" && item.granted)} />
              </>}
              {role !== "patient" && <div className="grid gap-3 lg:grid-cols-3">
                {portal.sections.map((section) => (
                  <Card key={section}>
                    <CircleDashed size={23} className="mb-4 text-primary" aria-hidden="true" />
                    <h2 className="font-semibold">{section}</h2>
                    <p className="mt-2 text-sm text-muted">Available in a later phase</p>
                  </Card>
                ))}
              </div>}
            </>
          ) : (
            <Card className="space-y-3">
              <h1 className="font-display text-3xl">Access denied</h1>
              <p className="text-muted">This account does not have permission to open the {portal.name} portal.</p>
              <Link href="/" className="inline-flex min-h-12 items-center font-semibold text-primary underline">Return to your workspace</Link>
            </Card>
          )}
        </main>
      </div>
    </div>
  );
}
