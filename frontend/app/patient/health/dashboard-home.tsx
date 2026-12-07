"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { dashboardAPI, modules, type Entry, type ModuleName } from "./config";
import { DailyOverview, type Snapshot } from "./daily-overview";

type Pattern = {
  id: string; title: string; kind: string; unit: string; window_start: string; window_end: string;
  sample_size: number; source_ids: string[]; values: Record<string, number>;
  sources: { id: string; label: string; observed_on: string; source: string }[];
};
type Dashboard = { counts: Record<ModuleName, number>; patterns: Pattern[]; visit_entries: Entry[];
  window_start: string; window_end: string; truncated: boolean; snapshot?: Snapshot;
  recent_checkins?: RecentCheckin[];
  cycle_intervals?: { start: string; next_start: string; days: number }[] };

type RecentCheckin = { id: string; confirmed_at: string; private_count: number;
  observations: { label: string; kind: Entry["kind"]; severity: number | null; presence: string | null }[] };

export function HealthDashboard({ canExplain }: { canExplain: boolean }) {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState("");
  const [wording, setWording] = useState<Record<string, string>>({});
  const [showVisit, setShowVisit] = useState(false);
  const [showAllPatterns, setShowAllPatterns] = useState(false);

  useEffect(() => {
    let active = true;
    let sequence = 0;
    const refresh = async () => {
      const current = ++sequence;
      try {
        const next = await dashboardAPI<Dashboard>();
        if (active && current === sequence) { setData(next); setError(""); }
      } catch (failure) {
        if (active && current === sequence) setError(failure instanceof Error ? failure.message : "Could not load insights.");
      } finally {
        if (active && current === sequence) setLoading(false);
      }
    };
    void refresh();
    window.addEventListener("hercircle:health-changed", refresh);
    return () => { active = false; window.removeEventListener("hercircle:health-changed", refresh); };
  }, []);

  async function explain(id: string) {
    setPending(id);
    try {
      const reply = await dashboardAPI<{ text: string | null }>("/explain", {
        method: "POST", body: JSON.stringify({ pattern_id: id }),
      });
      setWording((previous) => ({ ...previous, [id]: reply.text ?? "The verified comparison is available above." }));
    } catch (failure) {
      setWording((previous) => ({ ...previous, [id]: failure instanceof Error ? failure.message : "Explanation unavailable." }));
    } finally { setPending(""); }
  }

  return (
    <div className="grid gap-5">
      {data && <RecentCheckins checkins={data.recent_checkins ?? []} />}
      {data?.snapshot && <DailyOverview snapshot={data.snapshot}
        onSaved={() => window.dispatchEvent(new Event("hercircle:health-changed"))} />}
      <HealthModules />
      {data && <CyclePreview intervals={data.cycle_intervals ?? []} />}
      <section className="space-y-3" aria-labelledby="weekly-insights">
        <h2 id="weekly-insights" className="font-display text-3xl">Weekly insights</h2>
        {loading && <p role="status">Loading insights…</p>}
        {error && <p role="alert" className="text-error">{error}</p>}
        {data?.truncated && <p className="text-sm text-muted">This view uses the most recent records in its history limit.</p>}
        {data && data.patterns.length === 0 && <Card><p>Keep logging to compare patterns. Missing observations stay blank.</p></Card>}
        <div className="grid gap-3 sm:grid-cols-2">
          {data?.patterns.slice(0, showAllPatterns ? undefined : 3).map((pattern) => (
            <Card key={pattern.id}>
              <h3 className="font-semibold">{pattern.title}</h3>
              <InsightBars pattern={pattern} />
              <details className="mt-3 border-t border-line pt-3 text-sm">
                <summary className="cursor-pointer font-medium text-primary">View evidence · {pattern.sample_size} observed days</summary>
                <p className="my-2 text-muted">{pattern.window_start} to {pattern.window_end}</p>
                <ul className="mb-3 max-h-40 list-disc overflow-y-auto pl-5">
                  {pattern.sources.map((source) => (
                    <li key={source.id}>{source.observed_on} · {source.label} · {source.source}</li>
                  ))}
                </ul>
                {canExplain && <Button disabled={Boolean(pending)} onClick={() => explain(pattern.id)}>
                  {pending === pattern.id ? "Explaining…" : "Explain this pattern"}
                </Button>}
                {wording[pattern.id] && <p className="mt-2 text-sm" role="status">{wording[pattern.id]}</p>}
              </details>
            </Card>
          ))}
        </div>
        {data && data.patterns.length > 3 && (
          <Button onClick={() => setShowAllPatterns(!showAllPatterns)} aria-expanded={showAllPatterns}
            className="border border-line bg-panel text-primary hover:bg-lavender">
            {showAllPatterns ? "Show fewer insights" : `Show ${data.patterns.length - 3} more insights`}
          </Button>
        )}
      </section>
      <Card>
        <h2 className="font-display text-2xl">Prepare for a doctor visit</h2>
        <p className="mb-3 text-sm text-muted">Review recent observations and decide which ones you want to bring up.</p>
        <Button onClick={() => setShowVisit(!showVisit)} aria-expanded={showVisit}>{showVisit ? "Hide visit notes" : "Review visit notes"}</Button>
        {showVisit && <div className="mt-3 space-y-2">
          {data?.visit_entries.length ? <ul className="list-disc pl-5">{data.visit_entries.map((row) => (
            <li key={row.id}>{row.label} · {row.observed_on ?? `confirmed ${row.created_at.slice(0, 10)}`}</li>
          ))}</ul> : <p>No recent observations to prepare yet.</p>}
          <p className="text-sm text-muted">Questions to consider: What has changed, when did it start, and how does it affect daily life?</p>
        </div>}
      </Card>
    </div>
  );
}

function RecentCheckins({ checkins }: { checkins: RecentCheckin[] }) {
  return <Card id="recent-checkins" className="scroll-mt-4 space-y-3">
    <h2 className="font-display text-2xl">Recent check-ins</h2>
    {checkins.length ? <ul className="divide-y divide-line">
      {checkins.map((checkin) => <li key={checkin.id} className="space-y-2 py-3">
        <p className="text-sm text-muted">Saved <time dateTime={checkin.confirmed_at}>
          {new Date(checkin.confirmed_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
        </time></p>
        <ul className="flex flex-wrap gap-2">
          {checkin.observations.map((item, index) => {
            const matchingModule = Object.entries(modules).find(([, value]) =>
              (value.kinds as readonly Entry["kind"][]).includes(item.kind));
            return <li key={index}>
              <Link href={`/patient/health/${matchingModule?.[0] ?? "physical-health"}`}
                className="inline-flex min-h-9 items-center gap-1 rounded-full bg-lavender px-3 text-sm font-medium text-primary hover:underline">
                {item.label}{item.presence === "absent" ? " · reported absent" : ""}
                {item.severity !== null ? ` · ${item.severity}/10` : ""}
              </Link>
            </li>;
          })}
          {checkin.private_count > 0 && <li className="self-center text-sm text-muted">
            {checkin.private_count} private {checkin.private_count === 1 ? "observation" : "observations"}
          </li>}
        </ul>
      </li>)}
    </ul> : <p className="text-sm text-muted">Your confirmed voice observations will appear here.</p>}
  </Card>;
}

function HealthModules() {
  return (
      <section aria-labelledby="health-modules" className="space-y-3">
        <h2 id="health-modules" className="font-display text-3xl">Health modules</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {Object.entries(modules).map(([name, module]) => (
            <Link key={name} href={`/patient/health/${name}`}
              className="group flex min-h-24 flex-col justify-between rounded-2xl border border-line bg-panel p-3 hover:border-primary hover:bg-lavender">
              <div className="flex items-center justify-between text-primary">
                <module.icon size={23} aria-hidden="true" /><ArrowUpRight size={17} aria-hidden="true" />
              </div>
              <h3 className="mt-2 text-sm font-semibold leading-tight">{module.title}</h3>
            </Link>
          ))}
        </div>
      </section>
  );
}

function CyclePreview({ intervals }: { intervals: NonNullable<Dashboard["cycle_intervals"]> }) {
  const recent = intervals.slice(-3);
  const max = Math.max(1, ...recent.map((item) => item.days));
  const monthDay = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" });
  return <Card className="space-y-3">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="font-display text-2xl">Cycle history</h2>
      <Link className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary" href="/patient/health/cycle-hormones">
        Full calendar <ArrowUpRight size={16} aria-hidden="true" />
      </Link>
    </div>
    {recent.length ? <ul className="space-y-2" aria-label="Observed cycle intervals">
      {recent.map((item) => <li key={item.start} className="grid grid-cols-[6.75rem_minmax(0,1fr)_3.5rem] items-center gap-2 text-xs sm:text-sm">
        <span>{monthDay.format(new Date(item.start + "T00:00:00Z"))}–{monthDay.format(new Date(item.next_start + "T00:00:00Z"))}</span>
        <div className="h-2.5 rounded-full bg-background" aria-hidden="true">
          <div className="h-full rounded-full bg-[#8268a9]" style={{ width: `${item.days / max * 100}%` }} />
        </div>
        <span className="text-right font-semibold tabular-nums">{item.days} days</span>
      </li>)}
    </ul> : <p className="text-sm text-muted">Log two period starts to see your first cycle interval.</p>}
  </Card>;
}

function InsightBars({ pattern }: { pattern: Pattern }) {
  let comparison: [string, string][];
  if (pattern.kind === "weekly_change") comparison = [["Last week", "previous_week"], ["This week", "this_week"]];
  else if (pattern.id === "sleep-mood") comparison = [["Shorter sleep", "mood_on_shorter_sleep_days"], ["Other days", "mood_on_other_days"]];
  else if (pattern.id === "night-sweats-sleep") comparison = [["With night sweats", "quality_with_reported_sweats"], ["Without", "quality_without_reported_sweats"]];
  else comparison = [["Before start", "before_start"], ["On / after start", "on_or_after_start"]];
  const maximum = pattern.unit === "points" ? 10 : Math.max(10, ...comparison.map(([, key]) => pattern.values[key] ?? 0));
  return <dl className="mt-3 space-y-2">
    {comparison.map(([label, key], index) => (
      <div key={key} className="grid grid-cols-[7rem_minmax(0,1fr)] gap-2 text-xs sm:text-sm">
        <dt>{label}</dt>
        <dd className="flex items-center justify-end gap-2">
          <span className="h-2.5 flex-1 rounded-full bg-background" aria-hidden="true">
            <span className={`block h-full rounded-full ${index ? "bg-primary" : "bg-[#a087be]"}`}
              style={{ width: `${(pattern.values[key] ?? 0) / maximum * 100}%` }} />
          </span>
          <span className="shrink-0 font-semibold tabular-nums">{pattern.values[key] ?? "–"}{pattern.unit === "h" ? " h" : "/10"}</span>
        </dd>
      </div>
    ))}
  </dl>;
}
