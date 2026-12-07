import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BookOpen, ChartColumn, KeyRound, LayoutDashboard, ListChecks, LogOut, ShieldCheck } from "lucide-react";
import { ClinicalDashboard } from "@/components/clinical";
import { EmployerDashboard } from "@/components/employer-dashboard";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { SupportCircle } from "@/components/support-circle";
import { Card } from "@/components/ui/card";
import { viewer } from "@/lib/api";
import { portals, roleSchema, roles } from "@/lib/portals";
import { signOut } from "../login/actions";
import { CheckIn } from "../patient/check-in/check-in";
import { HealthDashboard } from "../patient/health/dashboard-home";

const workSections = [
  ["overview", "Overview", LayoutDashboard], ["insights", "Workforce insights", ChartColumn],
  ["recommendations", "Recommendations", ListChecks], ["benefits", "Benefits", KeyRound],
  ["resources", "Education", BookOpen], ["privacy", "Privacy", ShieldCheck],
] as const;

export default async function Portal({ params }: { params: Promise<{ role: string }> }) {
  const parsed = roleSchema.safeParse((await params).role);
  if (!parsed.success) notFound();

  const user = await viewer();
  if (user.state === "signed-out") redirect("/login");
  if (user.state === "unavailable") redirect("/");
  const role = parsed.data;
  const allowed = user.roles.includes(role);
  const portal = portals[role];

  return (
    <div className="min-h-dvh">
      <header className="border-b border-line bg-panel">
        <div className={`mx-auto flex flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-8 ${role === "employer" ? "max-w-[90rem]" : "max-w-6xl"}`}>
          <Link href="/" aria-label="HerCircle home"><Brand /></Link>
          <form action={signOut}>
            <Button type="submit" className="bg-transparent text-primary hover:bg-lavender"><LogOut size={18} aria-hidden="true" />Sign out</Button>
          </form>
        </div>
      </header>
      <div className={`mx-auto grid gap-5 px-5 py-6 sm:px-8 ${role === "employer" ? "max-w-[90rem]" : "max-w-6xl"} ${role === "patient" || role === "family" ? "" : "md:grid-cols-[13rem_minmax(0,1fr)]"}`}>
        {((role !== "patient" && role !== "family") || user.roles.length > 1) && <nav aria-label="Your portals"
          className={`flex min-w-0 flex-wrap content-start gap-2 ${role === "patient" || role === "family" ? "" : "md:flex-col"} ${role === "employer" ? "md:sticky md:top-5 md:self-start" : ""}`}>
          {roles.filter((candidate) => user.roles.includes(candidate)).map((candidate) => {
            const item = portals[candidate];
            const PortalIcon = item.icon;
            return (
              <Link key={candidate} href={`/${candidate}`} aria-current={candidate === role ? "page" : undefined}
                className={`${role === "employer" && user.roles.length === 1 ? "hidden md:flex" : "flex"} min-h-12 items-center gap-2 rounded-xl border border-line bg-panel px-4 py-2 font-medium text-primary hover:bg-lavender aria-[current=page]:border-transparent aria-[current=page]:bg-lavender`}>
                <PortalIcon size={18} aria-hidden="true" />{item.name}
              </Link>
            );
          })}
          {allowed && role === "clinician" && <>
            <Link className="px-4 py-2 text-sm text-primary" href="#clinical-roster">Patient roster</Link>
            <Link className="px-4 py-2 text-sm text-primary" href="#clinical-appointments">Upcoming visits</Link>
            <Link className="px-4 py-2 text-sm text-primary" href="#clinical-invite">Invite patient</Link>
          </>}
          {allowed && role === "employer" && <div className="flex w-full gap-1 overflow-x-auto md:flex-col md:overflow-visible">
            {workSections.map(([id, label, SectionIcon]) => <Link key={id} href={`#work-${id}`}
              className="flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-3 text-sm text-primary hover:bg-lavender">
              <SectionIcon size={16} aria-hidden="true" />{label}
            </Link>)}
          </div>}
        </nav>}
        <main className="grid min-w-0 content-start gap-5" id="portal-content">
          {allowed ? (
            <>
              {role === "clinician" && <ClinicalDashboard />}
              {role === "employer" && <EmployerDashboard />}
              {(role === "patient" || role === "family") && <section className="flex flex-wrap items-baseline justify-between gap-2">
                {role === "patient" ? <>
                  <h1 className="font-display text-3xl sm:text-4xl">{user.profile?.preferred_name.trim().split(/\s+/)[0] || "Your health"}</h1>
                </> : <>
                  <h1 className="font-display text-3xl sm:text-4xl">{portal.label}</h1>
                  <p className="text-sm font-medium text-primary">HerCircle Together</p>
                </>}
              </section>}
              {role === "patient" && <>
                <div id="voice-check-in"><CheckIn initialConsents={user.consents} embedded /></div>
                <Link className="w-fit rounded-xl border border-line bg-panel px-4 py-3 font-semibold text-primary" href="/patient/support">
                  My Support Circle
                </Link>
                <Link className="w-fit rounded-xl border border-line bg-panel px-4 py-3 font-semibold text-primary" href="/patient/healthcare">
                  My Healthcare Provider
                </Link>
                <HealthDashboard canExplain={user.consents.some((item) => item.purpose === "conversational_ai" && item.granted)} />
              </>}
              {role === "family" && <SupportCircle firstName={user.profile?.preferred_name.trim().split(/\s+/)[0]} />}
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
