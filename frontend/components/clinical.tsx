"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, CalendarDays, ClipboardList, FileDown, Search, Sparkles, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { HistoricalTrends, PeriodCalendar } from "@/app/patient/health/[module]/trends";
import { type Entry, type ModuleName } from "@/app/patient/health/config";

const categories = {
  profile: "Reported menopause stage", mood: "Mood and cognitive health", period: "Cycle and bleeding",
  sleep: "Sleep and energy", symptom: "Physical symptoms", treatment: "Medication and HRT",
  lab: "Laboratory results", quality_of_life: "Quality of life", reports: "Downloadable reports",
  brief_ai: "AI briefing processing",
} as const;
type Scope = keyof typeof categories;
type Days = 7 | 30 | 90;
type Connection = {
  id: string; state: string; patient: string | null; clinician: string; practice: string; workspace_id: string;
  scopes: Scope[]; appointment_on: string | null; last_checkin?: string; observations?: number;
  brief_available?: boolean;
};
type Index = { practices: { id: string; name: string }[]; connections: Connection[]; roster?: Connection[] };
type Pattern = { id: string; kind: string; title: string; description: string; window_start: string; window_end: string; sample_size: number };
type Brief = { ai: boolean; generated_at: string; facts: Entry[]; trends: Pattern[]; topics: string[]; missing: string[] };
type Snapshot = {
  patient: string; stage: string | null; scopes: Scope[]; appointment_on: string | null;
  window_start: string; window_end: string; last_checkin: string | null; entries: Entry[];
  patterns: Pattern[]; cycle_intervals: { start: string; next_start: string; days: number }[]; brief?: Brief;
};
const field = "min-h-11 w-full min-w-0 rounded-xl border border-line bg-panel px-3 py-2";
const format = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });
const when = (value?: string | null) => value ? format.format(new Date(value.length === 10 ? value + "T00:00:00Z" : value)) : "Not recorded";
const name = (value?: string | null) => value?.replace(/ Demo$/, "") || "Patient invitation";

async function request<T>(path: string, method = "GET", body?: object, signal?: AbortSignal): Promise<T> {
  const response = await fetch("/api/checkin/clinical/" + path, { method, signal, cache: "no-store",
    headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.error?.message ?? "Clinical information is unavailable.");
  return result;
}

function useClinical<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    request<T>(path, "GET", undefined, controller.signal).then((result) => {
      if (!controller.signal.aborted) setData(result);
    }).catch((failure) => { if (!controller.signal.aborted) setError(failure.message); });
    return () => controller.abort();
  }, [path]);
  return { data, setData, error, setError };
}

function Feedback({ error, notice }: { error: string; notice?: string }) {
  return <>{error && <p role="alert" className="rounded-xl border border-line p-3 text-error">{error}</p>}
    {notice && <p role="status" className="text-sm font-medium text-primary">{notice}</p>}</>;
}

export function ClinicalDashboard() {
  const { data, setData, error, setError } = useClinical<Index>("practice");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [selected, setSelected] = useState("");
  const practice = data?.practices.find((item) => item.id === selected) ?? data?.practices[0];
  const scoped = data?.connections.filter((item) => item.workspace_id === practice?.id) ?? [];
  const roster = (data?.roster ?? []).filter((item) => item.workspace_id === practice?.id);
  const filtered = roster.filter((item) => name(item.patient).toLowerCase().includes(search.trim().toLowerCase()));
  const maxObservations = Math.max(1, ...roster.map((row) => row.observations ?? 0));
  const upcoming = scoped.filter((item) => item.appointment_on && new Date(item.appointment_on + "T23:59:59") >= new Date())
    .sort((a, b) => (a.appointment_on ?? "").localeCompare(b.appointment_on ?? ""));
  async function submit(event: FormEvent<HTMLFormElement>, route: "invite" | "practices") {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setBusy(true); setError(""); setNotice("");
    try {
      await request(route, "POST", route === "invite" ? { email: values.get("email"), workspace_id: practice?.id }
        : { name: values.get("name") });
      setData(await request<Index>("practice"));
      form.reset();
      setNotice(route === "invite" ? "Invitation sent to the patient’s HerCircle inbox." : "Practice created.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The request could not be completed.");
    } finally { setBusy(false); }
  }

  return <div className="grid min-w-0 gap-5">
    <section className="rounded-[1.75rem] border border-line bg-lavender p-6 sm:p-8">
      <p className="mb-2 text-sm font-semibold text-primary">HerCircle Clinical · Synthetic demo</p>
      <h1 className="font-display text-4xl text-primary sm:text-5xl">{practice?.name ?? "Your clinic workspace"}</h1>
      {(data?.practices.length ?? 0) > 1 && <label className="mt-4 block max-w-xs">Practice
        <select className={field} value={practice?.id} onChange={(event) => setSelected(event.target.value)}>
          {data?.practices.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>}
    </section>
    <Feedback error={error} notice={notice} />
    {!data && !error && <p role="status">Loading practice…</p>}
    {data && !practice && <Card><form className="grid max-w-sm gap-3" onSubmit={(event) => void submit(event, "practices")}>
      <label>Practice or practitioner name<input className={field} name="name" maxLength={120} required /></label>
      <Button disabled={busy}>Create independent practice</Button>
    </form></Card>}
    {practice && <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          [Users, "Enrolled", scoped.filter((item) => item.state === "accepted" && item.scopes.length).length],
          [ClipboardList, "Shared entries · 30 days", roster.reduce((n, row) => n + (row.observations ?? 0), 0)],
          [CalendarDays, "Upcoming visits", upcoming.length],
          [FileDown, "Briefs available", roster.filter((row) => row.brief_available).length],
        ].map(([Icon, label, value]) => {
          const MetricIcon = Icon as typeof Users;
          return <Card className="grid gap-2" key={String(label)}>
            <MetricIcon size={19} className="text-primary" aria-hidden /><strong className="text-2xl">{String(value)}</strong>
            <span className="text-xs text-muted">{String(label)}</span>
          </Card>;
        })}
      </div>
      <Card className="grid min-w-0 gap-3" id="clinical-roster">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="font-display text-2xl">Patient roster</h2><p className="text-xs text-muted">Shared observations · Last 30 days</p></div>
          <label className="flex w-full max-w-xs items-center gap-2 text-primary"><Search size={17} aria-hidden />
            <input className={field} aria-label="Search patients" value={search} placeholder="Search patients"
              onChange={(event) => setSearch(event.target.value)} /></label>
        </div>
        {filtered.length === 0 && <p className="text-sm text-muted">{search ? "No matching patients." : "Accepted patients appear here once sharing is enabled."}</p>}
        {filtered.map((item) => <Link key={item.id} href={`/clinician/patient/${item.id}`}
          className="grid grid-cols-[1fr_auto] items-center gap-3 rounded-xl border border-line bg-panel p-4 hover:bg-lavender sm:grid-cols-[1fr_1fr_auto]">
          <div><p className="font-semibold text-primary">{name(item.patient)}</p>
            <p className="text-xs text-muted">Last shared check-in · {when(item.last_checkin)}</p></div>
          <div className="col-span-2 row-start-2 flex min-w-0 items-center gap-2 sm:col-span-1 sm:row-start-1">
            <span className="h-2 flex-1 overflow-hidden rounded-full bg-lavender" aria-hidden="true">
              <span className="block h-full rounded-full bg-primary" style={{ width: `${(item.observations ?? 0) * 100 / maxObservations}%` }} />
            </span>
            <span className="min-w-6 text-right text-sm font-semibold tabular-nums text-primary">{item.observations ?? 0}<span className="sr-only"> shared observations</span></span>
          </div>
          <ArrowRight className="col-start-2 row-start-1 text-primary sm:col-start-3" size={18} aria-hidden />
        </Link>)}
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="grid content-start gap-3" id="clinical-appointments">
          <h2 className="font-display text-2xl">Upcoming visits</h2>
          {upcoming.length ? upcoming.map((item) => <p key={item.id}>{name(item.patient)} · {when(item.appointment_on)}</p>)
            : <p className="text-sm text-muted">No upcoming appointments recorded.</p>}
        </Card>
        <Card className="grid content-start gap-3" id="clinical-invite">
          <h2 className="font-display text-2xl">Invite a patient</h2>
          <form className="grid gap-2" onSubmit={(event) => void submit(event, "invite")}>
            <label>Patient’s HerCircle email<input className={field} name="email" type="email" required /></label>
            <Button className="w-fit" disabled={busy}>Send invitation</Button>
          </form>
          {scoped.filter((item) => item.state === "pending").length > 0 &&
            <p className="text-sm text-muted">{scoped.filter((item) => item.state === "pending").length} awaiting a response</p>}
        </Card>
      </div>
    </>}
  </div>;
}

function Observation({ entry }: { entry: Entry }) {
  return <li className="grid gap-1 rounded-xl border border-line p-3 text-sm">
    <strong>{entry.label}</strong>
    <span className="text-xs text-muted">{entry.observed_on ? when(entry.observed_on) : `Confirmed ${when(entry.created_at)} · occurrence date not recorded`} · {entry.source === "voice" ? "Confirmed voice check-in" : entry.source === "manual" ? "Manual patient entry" : `Imported ${entry.source.toUpperCase()}`}</span>
    {Object.keys(entry.details).length > 0 && <dl className="flex flex-wrap gap-x-3 gap-y-1">
      {Object.entries(entry.details).map(([key, value]) => value == null ? null : <div key={key} className="flex gap-1">
        <dt className="capitalize text-muted">{key.replaceAll("_", " ")}</dt>
        <dd className="break-words">{typeof value === "boolean" ? (value ? "Yes" : "No") : key.endsWith("_on") ? when(String(value)) : String(value)}</dd>
      </div>)}
    </dl>}
  </li>;
}

function Timeline({ records }: { records: Entry[] }) {
  return records.length ? <ul className="grid gap-2">{records.map((entry) => <Observation key={entry.id} entry={entry} />)}</ul>
    : <p className="text-sm text-muted">No shared observations in this window.</p>;
}

const clinicalTabs = {
  overview: { label: "Overview", kinds: [] as string[] },
  timeline: { label: "Timeline", kinds: [] as string[] },
  mind: { label: "Mood & focus", kinds: ["mood"], chart: "mind-mood" },
  periods: { label: "Cycle & bleeding", kinds: ["period"], chart: "cycle-hormones" },
  sleep: { label: "Sleep & energy", kinds: ["sleep"], chart: "sleep-energy" },
  symptoms: { label: "Physical symptoms", kinds: ["symptom"], chart: "physical-health" },
  care: { label: "Treatments & labs", kinds: ["treatment", "lab"], chart: "treatments-labs" },
  quality: { label: "Quality of life", kinds: ["quality_of_life"], chart: "support-quality" },
} as const;
type Tab = keyof typeof clinicalTabs;

function PatientTrends({ entries, scopes }: { entries: Entry[]; scopes: Scope[] }) {
  const charts = [
    { kind: "sleep", field: "hours", title: "Sleep duration · hours", module: "sleep-energy" },
    { kind: "mood", field: "mood", title: "Mood · out of 10", module: "mind-mood" },
    { kind: "symptom", field: "severity", title: "Symptom severity", module: "physical-health" },
  ] as const;
  const shared = charts.filter(({ kind }) => scopes.includes(kind));
  return <section aria-label="Patient trends" className="grid min-w-0 content-start gap-3 md:grid-cols-2">
    {shared.map(({ kind, field, title, module }) => {
      const records = entries.flatMap((entry) => {
        const value = entry.details[field];
        return entry.kind === kind && typeof value === "number" && entry.observed_on
          ? [{ ...entry, details: { [field]: value } }] : [];
      });
      const labels = new Set(records.map((row) => row.label.toLowerCase()));
      return <div key={kind} className={shared.length === 1 || shared.length === 3 && kind === "symptom" ? "md:col-span-2" : "min-w-0"}>
        <HistoricalTrends entries={records} overlay={[]} module={module} compact scoreScale={kind !== "sleep"}
          title={kind === "symptom" && labels.size === 1 ? `${records[0].label} · severity` : title} />
      </div>;
    })}
  </section>;
}

export function ClinicalPatient({ identity }: { identity: string }) {
  const [window, setWindow] = useState<Days>(30);
  return <div className="grid min-w-0 gap-4">
    <Link href="/clinician" className="w-fit text-sm font-semibold text-primary underline">Back to patient roster</Link>
    <label className="flex flex-wrap items-center gap-3 text-sm font-semibold">Observation window
      <select className={`${field} max-w-40`} value={window} onChange={(event) => setWindow(Number(event.target.value) as Days)}>
        <option value={7}>7 days</option><option value={30}>30 days</option><option value={90}>90 days</option>
      </select>
    </label>
    <PatientWindow key={window} identity={identity} days={window} />
  </div>;
}

function PatientWindow({ identity, days }: { identity: string; days: Days }) {
  const path = `patients/${identity}`;
  const query = `?days=${days}`;
  const { data, setData, error } = useClinical<Snapshot>(path + query);
  const [tab, setTab] = useState<Tab>("overview");
  const [notice, setNotice] = useState("");
  const [briefError, setBriefError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!data) return error ? <Feedback error={error} /> : <p role="status">Loading authorized observations…</p>;
  const selection = clinicalTabs[tab];
  const records = data.entries.filter((item) => tab === "timeline" || (selection.kinds as readonly string[]).includes(item.kind));
  const brief = data.brief;

  async function regenerate() {
    if (!data) return;
    setBusy(true); setBriefError(""); setNotice("");
    try {
      const brief = await request<Brief>(path + "/brief" + query, "POST");
      setData({ ...data, brief });
      setNotice("AI briefing updated.");
    } catch (failure) {
      setBriefError(failure instanceof Error ? failure.message : "The briefing could not be generated.");
    } finally { setBusy(false); }
  }

  async function publishedReport(copy: boolean) {
    setBriefError(""); setNotice("");
    try {
      if (copy) {
        const fresh = await request<Snapshot>(path + query);
        if (!fresh.brief) throw new Error("The patient no longer shares a report.");
        setData(fresh);
        await navigator.clipboard.writeText([
          `HerCircle Clinical · ${name(fresh.patient)}`, `${fresh.window_start} to ${fresh.window_end}`,
          ...fresh.brief.facts.map((row) => `${row.label} · ${row.observed_on ? `Observed ${when(row.observed_on)}` : `Confirmed ${when(row.created_at)} · occurrence date not recorded`} · ${Object.entries(row.details).map(([key, value]) => `${key.replaceAll("_", " ")} ${value}`).join(", ")}`),
          ...fresh.brief.trends.map((trend) => trend.description),
          ...(fresh.brief.topics.length ? [fresh.brief.ai ? "AI-selected discussion topics" : "Topics from shared records", ...fresh.brief.topics] : []),
        ].join("\n"));
        setNotice("Summary copied.");
      } else {
        const response = await fetch(`/api/checkin/clinical/${path}/report${query}`, { cache: "no-store" });
        if (!response.ok) throw new Error("The report is unavailable. Confirm the current sharing permissions.");
        const url = URL.createObjectURL(await response.blob());
        const anchor = document.createElement("a");
        anchor.href = url; anchor.download = "hercircle-pre-visit.pdf"; anchor.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch (failure) {
      setBriefError(failure instanceof Error ? failure.message : "The report is unavailable.");
    }
  }

  return <>
    <section className="flex flex-wrap items-end justify-between gap-3 rounded-[1.75rem] bg-lavender p-5 sm:p-6">
      <div>
        <p className="text-xs font-semibold text-primary">Patient 360 · Synthetic demo</p>
        <h1 className="font-display text-4xl text-primary">{name(data.patient)}</h1>
        {data.stage && <p className="mt-1 text-sm text-muted"><span className="capitalize">{data.stage}</span> · Patient-reported</p>}
      </div>
      <div className="text-sm text-muted">
        <p>{when(data.window_start)} through {when(data.window_end)}</p>
        {data.last_checkin && <p>Last shared check-in · {when(data.last_checkin)}</p>}
      </div>
    </section>
    <label className="grid gap-1 text-sm font-semibold sm:hidden">Patient section
      <select value={tab} className={field} onChange={(event) => setTab(event.target.value as Tab)}>
        {Object.entries(clinicalTabs).map(([id, item]) => <option value={id} key={id}>{item.label}</option>)}
      </select>
    </label>
    <nav aria-label="Patient detail" className="hidden flex-wrap gap-2 sm:flex">{Object.entries(clinicalTabs).map(([id, item]) =>
      <button type="button" key={id} aria-pressed={id === tab} onClick={() => setTab(id as Tab)}
        className="min-h-11 rounded-lg border border-line px-3 text-sm font-semibold text-primary aria-pressed:bg-lavender">{item.label}</button>)}</nav>
    {tab === "overview" && <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <Card className="grid min-w-0 gap-3 xl:col-start-2 xl:row-start-1" id="pre-visit">
        <div className="flex items-center gap-2 text-primary"><Sparkles size={19} aria-hidden /><h2 className="font-display text-2xl">Pre-visit briefing</h2></div>
        {brief ? <>
          {data.scopes.includes("brief_ai") && <Button type="button" className="w-fit" disabled={busy || !data.entries.length} onClick={() => void regenerate()}>
            {busy ? "Generating briefing…" : brief.ai ? "Regenerate AI briefing" : "Generate AI briefing"}
          </Button>}
          <Feedback error={briefError} notice={busy ? "Reviewing shared observations…" : notice} />
          <p className="text-xs text-muted">{brief.ai ? "AI briefing" : "Shared-record summary"} · {when(brief.generated_at)}</p>
          {brief.topics.length > 0 && <ul className="grid gap-1.5 text-sm" aria-label="Discussion topics">
            {brief.topics.map((topic) => <li className="rounded-lg bg-lavender/60 px-3 py-2" key={topic}>{topic}</li>)}
          </ul>}
          <details className="space-y-3">
            <summary className="cursor-pointer text-sm font-semibold text-primary">View source observations</summary>
            <Timeline records={brief.facts} />
            {brief.missing.length > 0 && <p className="text-sm text-muted">No recorded observations for {brief.missing.join(", ")}.</p>}
          </details>
          <div className="flex flex-wrap gap-2 border-t border-line pt-2">
            <Button type="button" className="border border-line bg-panel px-3 text-sm text-primary hover:bg-lavender" onClick={() => void publishedReport(true)}>Copy summary</Button>
            <Button type="button" className="border border-line bg-panel px-3 text-sm text-primary hover:bg-lavender" onClick={() => void publishedReport(false)}>Download printable PDF</Button>
          </div>
        </> : <p className="text-sm text-muted">Report sharing is off.</p>}
      </Card>
      <div className="min-w-0 xl:col-start-1 xl:row-start-1"><PatientTrends entries={data.entries} scopes={data.scopes} /></div>
    </div>}
    {tab === "periods" && <PeriodCalendar entries={records} intervals={data.cycle_intervals} />}
    {"chart" in selection && <HistoricalTrends module={selection.chart as ModuleName} entries={records}
      overlay={tab === "care" ? data.entries.filter((row) => row.kind === "symptom") : []} />}
    {(tab === "timeline" || tab === "care") && data.patterns.some((row) => tab === "timeline" || row.id.includes("treatment")) &&
      <Card className="grid gap-2"><h2 className="font-display text-2xl">Calculated patterns</h2>
        {data.patterns.filter((row) => tab === "timeline" || row.id.includes("treatment")).map((row) =>
          <div className="border-b border-line py-2 text-sm" key={row.id}>
            <p>{row.description}</p><p className="text-xs text-muted">{when(row.window_start)} to {when(row.window_end)} · {row.sample_size} observed days</p>
          </div>)}
        <p className="text-xs text-muted">These comparisons are observational. They do not establish a treatment effect.</p>
      </Card>}
    {tab !== "overview" && <Card className="grid gap-3"><h2 className="font-display text-2xl">{selection.label}</h2>
      {tab === "timeline" ? <Timeline records={records} /> : <details className="space-y-3">
        <summary className="cursor-pointer text-sm font-semibold text-primary">View observations ({records.length})</summary>
        <Timeline records={records} />
      </details>}
    </Card>}
  </>;
}

export function HealthcareProviders() {
  const { data, setData, error, setError } = useClinical<Index>("patient");
  const [selection, setSelection] = useState<{ id: string; scopes: Scope[]; appointment_on: string | null } | null>(null);
  const [preview, setPreview] = useState<Snapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const current = data?.connections.find((row) => row.id === selection?.id);

  async function action(work: () => Promise<unknown>, refresh = true) {
    setBusy(true); setError(""); setNotice("");
    try {
      await work();
      if (refresh) { setData(await request<Index>("patient")); setSelection(null); setPreview(null); }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not update the provider.");
    } finally { setBusy(false); }
  }

  return <div className="grid gap-4">
    <Feedback error={error} notice={notice} />
    {!data && !error && <p role="status">Loading providers…</p>}
    {data?.connections.length === 0 && <Card>No healthcare providers connected. Invitations appear here.</Card>}
    {data?.connections.map((row) => <Card className="grid gap-3" key={row.id}>
      <div><h2 className="font-display text-2xl">{name(row.clinician)}</h2>
        <p className="text-sm text-muted">{row.practice} · {row.state}</p></div>
      {row.state === "pending" && <div className="flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => void action(() => request(`connections/${row.id}/accept`, "POST"))}>Accept invitation</Button>
        <Button disabled={busy} onClick={() => void action(() => request(`connections/${row.id}/decline`, "POST"))}>Decline</Button>
      </div>}
      {row.state === "accepted" && <div className="flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => { setPreview(null); setSelection({ id: row.id, scopes: row.scopes, appointment_on: row.appointment_on }); }}>Manage sharing</Button>
        <Button disabled={busy} onClick={() => void action(() => request(`connections/${row.id}/revoke`, "POST"))}>Revoke access</Button>
      </div>}
    </Card>)}
    {selection && current && <Card className="grid gap-3">
      <h2 className="font-display text-2xl">Sharing with {name(current.clinician)}</h2>
      <p className="text-sm text-muted">Choose the sections this provider can see, including newly confirmed check-ins. Private entries are excluded.</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Clinical sharing sections">
        {Object.entries(categories).map(([key, label]) => {
          const scope = key as Scope;
          const enabled = selection.scopes.includes(scope);
          return <button type="button" key={key} disabled={busy} aria-pressed={enabled}
            className="min-h-11 rounded-full border border-line px-3 text-sm text-primary aria-pressed:bg-lavender"
            onClick={() => { setPreview(null); setSelection({ ...selection, scopes: enabled ? selection.scopes.filter((item) => item !== scope) : [...selection.scopes, scope] }); }}>
            {enabled && <span aria-hidden>✓ </span>}{label}</button>;
        })}
      </div>
      <label className="max-w-xs">Next appointment date (optional)<input className={field} type="date" value={selection.appointment_on ?? ""}
        onChange={(event) => { setPreview(null); setSelection({ ...selection, appointment_on: event.target.value || null }); }} /></label>
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => void action(async () => {
          setPreview(await request<Snapshot>(`connections/${selection.id}/preview`, "POST",
            { scopes: selection.scopes, appointment_on: selection.appointment_on }));
        }, false)}>Preview shared records</Button>
        {preview && <Button disabled={busy} onClick={() => void action(async () => {
          await request(`connections/${selection.id}/sharing`, "PUT", { scopes: selection.scopes, appointment_on: selection.appointment_on });
          setNotice("Sharing choices saved.");
        })}>Save sharing choices</Button>}
      </div>
      {preview && <section className="grid gap-2" aria-label="Clinical sharing preview">
        <h3 className="font-semibold">What your provider can see · last 30 days</h3>
        {preview.stage && <p className="text-sm">Reported stage · {preview.stage}</p>}
        {selection.appointment_on && <p className="text-sm">Recorded appointment · {when(selection.appointment_on)}</p>}
        <Timeline records={preview.entries} />
      </section>}
    </Card>}
  </div>;
}
