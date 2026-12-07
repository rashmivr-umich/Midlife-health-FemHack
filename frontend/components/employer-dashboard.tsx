"use client";

import { useEffect, useState } from "react";
import { Activity, ArrowUpRight, BookOpen, Building2, Check, Copy, Download, Heart, KeyRound, ShieldCheck, TrendingUp, Users } from "lucide-react";
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

type Organization = { id: string; name: string; quarters: string[] };
type Month = { month_start: string; eligible: number; enrolled: number | null; engaged: number | null; adoption: number | null; engagement: number | null };
type Survey = { percent: number | null; respondents: number | null; status: "available" | "suppressed" | "unavailable" };
type SurveyItem = Survey & { key: string; label: string };
type Dashboard = {
  synthetic: true; organization: string; quarter_start: string; quarter_end: string; minimum_cohort: number;
  metrics: Month; trend: Month[]; satisfaction: Survey;
  survey: { challenges: SurveyItem[]; accommodations: SurveyItem[]; resources: SurveyItem[] };
  recommendations: { title: string; action: string; evidence: number | null }[];
  benefits: { enrollment_code: string; term_start: string; term_end: string };
};

const endpoint = "/api/checkin/employer";
const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const monthShort = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });
const monthLong = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });
const field = "min-h-11 w-full rounded-xl border border-line bg-panel px-3 text-sm font-medium text-primary";
const outline = "w-fit border border-line bg-panel px-3 text-sm text-primary hover:bg-lavender";
const date = (value: string) => new Date(value + "T00:00:00Z");
const percentage = (value: number) => number.format(value) + "%";
const quarterly = (value: string) => "Q" + (Math.floor(date(value).getUTCMonth() / 3) + 1) + " " + date(value).getUTCFullYear();

const resources = [
  { title: "Menopause awareness for managers", text: "Build confidence discussing menopause and offering practical support.", source: "CIPD",
    href: "https://www.cipd.org/en/knowledge/guides/menopause-people-manager-guidance/" },
  { title: "Supportive conversations", text: "Ask open questions, hold conversations privately and let the employee decide what to share.", source: "Acas",
    href: "https://www.acas.org.uk/menopause-at-work/talking-with-staff-about-the-menopause" },
  { title: "Inclusive workplace policies", text: "Make support options and ways to request them easy to find.", source: "CIPD",
    href: "https://www.cipd.org/uk/knowledge/guides/menopause-people-professionals-guidance/" },
  { title: "Practical accommodations", text: "Review flexibility, rest breaks, water access and workstation comfort.", source: "Acas",
    href: "https://www.acas.org.uk/menopause-at-work/supporting-staff-through-the-menopause" },
  { title: "Employee awareness materials", text: "Share a plain-language introduction and ways to seek support.", source: "NHS England",
    href: "https://www.england.nhs.uk/long-read/supporting-our-nhs-people-through-menopause-guidance-for-line-managers-and-colleagues/" },
];

function useWorkData<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(url, { signal: controller.signal, cache: "no-store" });
        const payload = await response.json().catch(() => null);
        if (!response.ok || !payload) throw new Error(payload?.error?.message ?? "Program data is temporarily unavailable.");
        if (!controller.signal.aborted) setData(payload);
      } catch (failure) {
        if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "Program data is temporarily unavailable.");
      }
    }
    void load();
    return () => controller.abort();
  }, [url, attempt]);
  return { data, error, retry: () => { setError(""); setAttempt((previous) => previous + 1); } };
}

function LoadState({ error, retry }: { error: string; retry: () => void }) {
  if (!error) return <Card role="status" className="text-sm text-muted">Loading program metrics…</Card>;
  return <Card className="grid gap-3"><p role="alert" className="text-sm text-error">{error}</p>
    <Button className={outline} onClick={retry}>Try again</Button></Card>;
}

export function EmployerDashboard() {
  const { data, error, retry } = useWorkData<Organization[]>(endpoint);
  const [selected, setSelected] = useState("");
  const organization = data?.find((item) => item.id === selected) ?? data?.[0];
  return <div className="grid min-w-0 gap-5" id="work-overview">
    <section className="relative isolate overflow-hidden rounded-[1.7rem] bg-[linear-gradient(115deg,#302038,#572d63_65%,#754e8e)] p-6 text-white sm:p-8">
      <div className="pointer-events-none absolute -top-24 -right-16 size-80 rounded-full border border-white/20 ring-[35px] ring-white/5" aria-hidden="true" />
      <div className="relative grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-sm font-semibold"><Building2 size={18} aria-hidden="true" />HerCircle at Work</p>
          <span className="rounded-full border border-white/35 bg-white/10 px-3 py-1 text-xs font-medium">Synthetic data</span>
        </div>
        <h1 className="max-w-2xl font-display text-4xl leading-tight sm:text-5xl">{organization?.name ?? "Your organization workspace"}</h1>
        <p className="text-sm text-lavender">Workplace wellbeing and sponsored access</p>
      </div>
    </section>
    {data ? organization ? <OrganizationView key={organization.id} organization={organization} organizations={data} choose={setSelected} />
      : <Card><p className="text-sm text-muted">No employer program is assigned to this account.</p></Card> : <LoadState error={error} retry={retry} />}
  </div>;
}

function OrganizationView({ organization, organizations, choose }: { organization: Organization; organizations: Organization[]; choose: (id: string) => void }) {
  const [quarter, setQuarter] = useState(organization.quarters[0] ?? "");
  const from = quarter ? date(quarter) : null;
  const until = from ? new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + 3, 0)) : null;
  const path = endpoint + "/" + organization.id;
  const query = "?quarter=" + quarter;
  return <>
    <div className="flex flex-wrap items-end justify-between gap-3">
      {organizations.length > 1 && <label className="grid min-w-0 gap-1 text-xs font-semibold text-muted">Organization
        <select className={field} value={organization.id} onChange={(event) => choose(event.target.value)}>
          {organizations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>}
      {!!organization.quarters.length && <label className="grid min-w-40 gap-1 text-xs font-semibold text-muted">Reporting period
        <select className={field} value={quarter} onChange={(event) => setQuarter(event.target.value)}>
          {organization.quarters.map((item) => <option key={item} value={item}>{quarterly(item)}</option>)}
        </select>
      </label>}
      {from && until && <p className="order-last w-full text-xs text-muted sm:order-none sm:mr-auto sm:w-auto sm:pb-2">{dateFormat.format(from)} – {dateFormat.format(until)}</p>}
      {quarter && <a href={path + "/report" + query} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover">
        <Download size={16} aria-hidden="true" /> Quarterly report PDF
      </a>}
    </div>
    {quarter ? <QuarterView key={quarter} url={path + query} />
      : <Card><p className="text-sm text-muted">No reporting quarters are available.</p></Card>}
  </>;
}

function QuarterView({ url }: { url: string }) {
  const { data, error, retry } = useWorkData<Dashboard>(url);
  if (!data) return <LoadState error={error} retry={retry} />;

  const snapshot = monthLong.format(date(data.metrics.month_start));
  return <>
    <Metrics data={data} snapshot={snapshot} />
    <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <EnrollmentChart trend={data.trend} />
      <Card className="grid min-w-0 content-start gap-4">
        <div><h2 className="font-display text-2xl">Monthly engagement</h2><p className="text-xs text-muted">Share of enrollees with a program interaction</p></div>
        {data.trend.map((row) => <BarRow key={row.month_start} label={monthLong.format(date(row.month_start))} value={row.engagement} />)}
      </Card>
    </div>
    <section id="work-insights" className="grid min-w-0 scroll-mt-4 gap-3">
      <div><h2 className="font-display text-3xl text-primary">Workforce insights</h2>
        <p className="text-sm text-muted">Quarterly fictional survey. Respondents could select multiple options.</p></div>
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <SurveyBars title="Workplace challenges" rows={data.survey.challenges} />
        <SurveyBars title="Requested accommodations" rows={data.survey.accommodations} />
        <SurveyBars title="Preferred resources" rows={data.survey.resources} />
      </div>
    </section>
    <section id="work-recommendations" className="grid scroll-mt-4 gap-3">
      <div><h2 className="font-display text-3xl text-primary">Ideas to try</h2><p className="text-sm text-muted">Example recommendations based on the fictional survey where available.</p></div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {data.recommendations.map((item) => <Card className="grid content-start gap-2" key={item.title}>
          <h3 className="font-semibold">{item.title}</h3>
          {item.evidence !== null && <p className="w-fit rounded-full bg-lavender px-2.5 py-1 text-xs font-semibold text-primary">{percentage(item.evidence)} selected related support</p>}
          <p className="text-sm text-muted">{item.action}</p>
        </Card>)}
      </div>
    </section>
    <Benefits data={data.benefits} />
    <section id="work-resources" className="grid scroll-mt-4 gap-3">
      <h2 className="flex items-center gap-2 font-display text-3xl text-primary"><BookOpen size={23} aria-hidden="true" /> Education hub</h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {resources.map((item) => <a className="group grid gap-1 rounded-2xl border border-line bg-panel p-4 hover:bg-lavender/40" href={item.href} key={item.title}>
          <span className="flex items-start justify-between gap-2 font-semibold text-primary">{item.title}<ArrowUpRight size={17} className="shrink-0" aria-hidden="true" /></span>
          <span className="text-sm text-muted">{item.text}</span><span className="mt-1 text-xs font-medium text-muted">{item.source}</span>
        </a>)}
      </div>
    </section>
    <Card id="work-privacy" className="scroll-mt-4">
      <h2 className="flex items-center gap-2 font-display text-2xl text-primary"><ShieldCheck size={21} aria-hidden="true" /> Privacy and reporting</h2>
      <p className="mt-2 max-w-3xl text-sm text-muted">Employers see fictional organization-wide totals. Individual participation and health records stay private.</p>
      <details className="mt-3 text-sm text-muted">
        <summary className="cursor-pointer font-semibold text-primary">How numbers are withheld</summary>
        <p className="mt-2 max-w-3xl">Any breakdown with fewer than {data.minimum_cohort} people on either side is withheld. Reports use fixed calendar quarters and whole-organization views. A minimum count alone cannot guarantee anonymity.</p>
      </details>
    </Card>
  </>;
}

function Metrics({ data, snapshot }: { data: Dashboard; snapshot: string }) {
  const { metrics, satisfaction } = data;
  const cards = [
    { label: "Eligible employees", value: metrics.eligible, suffix: "", hint: snapshot + " headcount", icon: Building2 },
    { label: "Voluntary enrollment", value: metrics.enrolled, suffix: "", hint: snapshot + " enrollees", icon: Users },
    { label: "Adoption", value: metrics.adoption, suffix: "%", hint: "Enrolled / eligible", icon: TrendingUp },
    { label: "Engagement", value: metrics.engagement, suffix: "%", hint: "Engaged / enrolled", icon: Activity },
    { label: "Satisfaction", value: satisfaction.percent, suffix: "%", hint: satisfaction.respondents === null ? "Quarterly survey" : "Quarterly survey · n=" + satisfaction.respondents, icon: Heart },
  ];
  return <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5">
    {cards.map(({ label, value, suffix, hint, icon: Icon }) => <Card className="grid content-start gap-1 p-3 sm:p-4" key={label}>
      <Icon className="mb-1 text-primary" aria-hidden="true" size={18} />
      <p className="text-xs font-semibold leading-tight text-muted">{label}</p>
      <strong className="text-xl font-semibold tracking-tight text-primary sm:text-2xl">{value === null ? "Withheld" : number.format(value) + suffix}</strong>
      <span className="text-[11px] leading-tight text-muted">{hint}</span>
    </Card>)}
  </div>;
}

function EnrollmentChart({ trend }: { trend: Month[] }) {
  return <Card className="grid min-w-0 gap-3">
    <div><h2 className="font-display text-2xl">Enrollment and adoption</h2>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium text-muted">
        <span className="flex items-center gap-2"><span className="size-3 rounded-sm bg-[#a68cc3]" aria-hidden="true" />Enrolled employees</span>
        <span className="flex items-center gap-2"><span className="h-0.5 w-4 bg-primary" aria-hidden="true" />Adoption rate</span>
      </div>
    </div>
    {trend.some((row) => row.enrolled !== null) ? <div className="h-56 min-w-0" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <ComposedChart data={trend} margin={{ top: 10, right: 6, left: 4, bottom: 3 }}>
          <CartesianGrid stroke="#dbcadd" strokeDasharray="3 5" vertical={false} />
          <XAxis dataKey="month_start" tickFormatter={(value: string) => monthShort.format(date(value))} tickLine={false} />
          <YAxis yAxisId="enrolled" allowDecimals={false} width={32} tickLine={false} />
          <YAxis yAxisId="adoption" orientation="right" domain={[0, 100]} tickFormatter={(value: number) => value + "%"} width={44} tickLine={false} />
          <Tooltip labelFormatter={(value) => monthLong.format(date(String(value)))} />
          <Bar yAxisId="enrolled" dataKey="enrolled" fill="#a68cc3" radius={[7, 7, 0, 0]} maxBarSize={45} name="Enrolled employees" isAnimationActive={false} />
          <Line yAxisId="adoption" dataKey="adoption" stroke="#572d63" strokeWidth={3} name="Adoption rate (%)" isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div> : <p className="text-sm text-muted">Enrollment is withheld for this period.</p>}
    <details className="text-sm">
      <summary className="cursor-pointer font-semibold text-primary">Enrollment chart values</summary>
      <table className="mt-2 w-full text-left">
        <thead><tr><th scope="col">Month</th><th scope="col">Eligible</th><th scope="col">Enrolled</th><th scope="col">Adoption</th></tr></thead>
        <tbody>{trend.map((row) => <tr key={row.month_start} className="border-t border-line">
          <th scope="row" className="py-1 font-medium">{monthShort.format(date(row.month_start))}</th><td>{row.eligible}</td>
          <td>{row.enrolled ?? "Withheld"}</td><td>{row.adoption === null ? "Withheld" : percentage(row.adoption)}</td>
        </tr>)}</tbody>
      </table>
    </details>
  </Card>;
}

function BarRow({ label, value, detail, unavailable = false }: { label: string; value: number | null; detail?: string; unavailable?: boolean }) {
  return <div className="grid gap-1">
    <div className="flex items-start justify-between gap-2 text-sm"><span>{label}</span>
      <span className="shrink-0 font-medium tabular-nums text-primary">{value === null ? unavailable ? "Unavailable" : "Withheld" : percentage(value)}</span>
    </div>
    {value !== null && <div className="h-2 overflow-hidden rounded-full bg-lavender" aria-hidden="true">
      <div className="h-full rounded-full bg-[#795794]" style={{ width: value + "%" }} />
    </div>}
    {detail && <span className="text-right text-xs text-muted">{detail}</span>}
  </div>;
}

function SurveyBars({ title, rows }: { title: string; rows: SurveyItem[] }) {
  const visible = rows.filter((row) => row.percent !== null).sort((a, b) => (b.percent ?? 0) - (a.percent ?? 0));
  const commonDenominator = visible.every((row) => row.respondents === visible[0].respondents) ? visible[0]?.respondents : null;
  const withheldCount = rows.filter((item) => item.status === "suppressed").length;
  return <Card className="grid min-w-0 content-start gap-4" aria-label={title} role="region">
    <div><h3 className="font-display text-2xl">{title}</h3>
      {commonDenominator && <p className="mt-1 text-xs text-muted">{commonDenominator} responses per measure</p>}
    </div>
    {visible.map((row) => <BarRow key={row.key} label={row.label} value={row.percent} detail={commonDenominator || row.respondents === null ? undefined : "n=" + row.respondents} />)}
    {withheldCount > 0 && <details className="text-sm text-muted">
      <summary className="cursor-pointer font-medium text-primary">{visible.length ? withheldCount + " measures withheld" : "Survey results withheld"}</summary>
      <ul className="mt-2 grid gap-2">{rows.filter((row) => row.status === "suppressed").map((row) => <li key={row.key}>
        <BarRow label={row.label} value={null} />
      </li>)}</ul>
    </details>}
    {rows.some((row) => row.status === "unavailable") && <p className="text-sm text-muted">Some survey measures had no data.</p>}
  </Card>;
}

function Benefits({ data }: { data: Dashboard["benefits"] }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(data.enrollment_code);
      setCopied(true);
    } catch { setCopied(false); }
  }
  return <section id="work-benefits" className="grid scroll-mt-4 gap-3">
    <h2 className="flex items-center gap-2 font-display text-3xl text-primary"><KeyRound size={23} aria-hidden="true" /> Benefits administration</h2>
    <div className="grid gap-3 lg:grid-cols-2">
      <Card className="grid content-start gap-3">
        <h3 className="font-display text-2xl">Sponsored access</h3>
        <div className="flex flex-wrap items-center gap-2"><code className="rounded-lg bg-lavender px-3 py-2 font-semibold text-primary">{data.enrollment_code}</code>
          <Button className={outline} onClick={() => void copy()}>{copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}{copied ? "Copied" : "Copy example code"}</Button>
        </div>
        <p className="text-sm text-muted">Illustrative enrollment code. Employees keep their independent HerCircle account if employment changes.</p>
        <details className="text-sm text-muted"><summary className="cursor-pointer font-semibold text-primary">Employee onboarding example</summary>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>Open the benefit information from your employer.</li><li>Sign in to your own HerCircle account or register independently.</li>
            <li>Use the organization code at the sponsored access step in a live program.</li>
          </ol>
        </details>
      </Card>
      <Card className="grid content-start gap-2">
        <h3 className="font-display text-2xl">Program agreement</h3>
        <p className="w-fit rounded-full bg-lavender px-3 py-1 text-xs font-semibold text-primary">Illustrative annual sponsorship</p>
        <p className="text-sm text-muted">{dateFormat.format(date(data.term_start))} – {dateFormat.format(date(data.term_end))}</p>
        <p className="text-sm text-muted">Sponsored access is voluntary and carries no patient or clinical permissions.</p>
        <a className="w-fit text-sm font-semibold text-primary underline" href="#work-resources">Browse program resources</a>
      </Card>
    </div>
  </section>;
}
