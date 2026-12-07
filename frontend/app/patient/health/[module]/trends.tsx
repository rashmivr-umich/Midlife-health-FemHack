"use client";

import { useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card } from "@/components/ui/card";
import { type Entry, type ModuleName } from "../config";

type Interval = { start: string; next_start: string; days: number };
const DAY = 86400000;
const timestamp = (date: string) => Date.parse(`${date}T00:00:00Z`);
const calendarDate = (value: number) => new Date(value).toISOString().slice(0, 10);
const dayLabel = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" });

export function PeriodCalendar({ entries, intervals }: { entries: Entry[]; intervals: Interval[] }) {
  const [offset, setOffset] = useState(0);
  const today = new Date();
  const first = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + offset, 1));
  const count = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const records = entries.filter((entry) => entry.kind === "period" && entry.observed_on);
  return <Card className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-display text-2xl">Period calendar</h2>
      <div className="flex items-center gap-2">
        <button type="button" className="min-h-12 min-w-12 rounded-lg border border-line" aria-label="Previous month" onClick={() => setOffset(offset - 1)}>←</button>
        <span>{new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" }).format(first)}</span>
        <button type="button" className="min-h-12 min-w-12 rounded-lg border border-line" aria-label="Next month" onClick={() => setOffset(offset + 1)}>→</button>
      </div>
    </div>
    <div className="grid grid-cols-7 gap-1 text-center text-xs sm:text-sm" role="group" aria-label="Reported period dates">
      {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <span key={day} className="font-semibold">{day}</span>)}
      {Array.from({ length: first.getUTCDay() }, (_, index) => <span key={`pad${index}`} />)}
      {Array.from({ length: count }, (_, index) => {
        const day = calendarDate(first.getTime() + index * DAY);
        const logged = records.filter((entry) => {
          const start = entry.details.start_on;
          const end = entry.details.end_on;
          return typeof start === "string" ? start <= day && day <= (typeof end === "string" ? end : start)
            : entry.observed_on === day;
        });
        return <span key={day} aria-label={`${day}${logged.length ? ", logged entry" : ""}`}
          className={`grid min-h-8 place-items-center rounded-md ${logged.length ? "bg-lavender font-bold text-primary" : ""}`}>
          {index + 1}{logged.some((entry) => entry.details.spotting && entry.observed_on === day) ? <span aria-label="spotting">•</span> : null}
        </span>;
      })}
    </div>
    <p className="text-sm text-muted">Highlighted days are logged dates. A dot marks reported spotting. The calendar displays history only.</p>
    <h3 className="font-semibold">Observed cycle lengths</h3>
    {intervals.length > 1 && <p className="text-sm text-muted">
      Recorded range: {Math.min(...intervals.map((interval) => interval.days))}–{Math.max(...intervals.map((interval) => interval.days))} days
      across {intervals.length} intervals.
    </p>}
    {intervals.length ? <ul className="space-y-1 text-sm">{intervals.map((interval) => (
      <li key={interval.start}>{interval.start} to {interval.next_start}: <strong>{interval.days} days</strong></li>
    ))}</ul> : <p className="text-sm text-muted">Log two period starts to calculate an observed cycle length.</p>}
  </Card>;
}

function measures(entries: Entry[], module: ModuleName) {
  const options = new Map<string, { label: string; rows: { date: string; value: number; id: string }[] }>();
  for (const entry of entries) {
    if (!entry.observed_on) continue;
    for (const [field, value] of Object.entries(entry.details)) {
      if (typeof value !== "number" || ["reference_low", "reference_high"].includes(field)) continue;
      if (entry.kind === "lab" && field !== "value") continue;
      const lab = entry.kind === "lab";
      const label = lab ? `${entry.label} (${entry.details.unit ?? "unit unknown"})`
        : entry.kind === "symptom" ? `${entry.label} · severity (0–10)`
          : field === "hours" ? "Sleep duration (hours)" : field.replaceAll("_", " ");
      const key = `${entry.kind}/${lab || entry.kind === "symptom" ? label.toLowerCase() : field}`;
      if (!options.has(key)) options.set(key, { label, rows: [] });
      options.get(key)?.rows.push({ date: entry.observed_on, value, id: entry.id });
    }
  }
  if (module === "treatments-labs") {
    return [...options].sort(([a], [b]) => Number(!a.startsWith("symptom/")) - Number(!b.startsWith("symptom/")));
  }
  return [...options];
}

export function HistoricalTrends({ entries, overlay, module, title = "Historical trends", compact = false, scoreScale = false }: {
  entries: Entry[]; overlay: Entry[]; module: ModuleName; title?: string; compact?: boolean; scoreScale?: boolean;
}) {
  const options = measures([...entries, ...overlay], module);
  const [selected, setSelected] = useState("");
  const active = options.find(([key]) => key === selected) ?? options[0];
  const points = active ? [...active[1].rows].sort((a, b) => a.date.localeCompare(b.date)).map((row) => ({
    ...row, timestamp: timestamp(row.date),
  })) : [];
  const latest = points.at(-1)?.timestamp;
  const earliest = points[0]?.timestamp;
  const treatments = module === "treatments-labs" ? entries.filter((row) => row.kind === "treatment" && !row.private) : [];
  const treatmentAreas = treatments.flatMap((row) => {
    const start = row.details.start_on, end = row.details.end_on;
    if (typeof start !== "string" || typeof end !== "string" || earliest === undefined || latest === undefined
        || timestamp(end) < earliest || timestamp(start) > latest) return [];
    return [{ id: row.id, label: row.label, start: Math.max(earliest, timestamp(start)),
              end: Math.min(latest, timestamp(end)) }];
  });
  return <Card className="space-y-4">
    <h2 className="font-display text-2xl">{title}</h2>
    {active ? <>
      {(!compact || options.length > 1) && <label className="grid gap-1 text-sm font-semibold">Measure
        <select className="min-h-11 rounded-xl border border-line bg-panel px-3" value={active[0]} onChange={(event) => setSelected(event.target.value)}>
          {options.map(([key, option]) => <option key={key} value={key}>{option.label}</option>)}
        </select>
      </label>}
      <div className={`${compact ? "h-40" : "h-56"} w-full min-w-0`} aria-hidden="true">
        <ResponsiveContainer>
          <LineChart data={points} margin={{ left: 0, right: 15, top: 10 }}>
            <CartesianGrid stroke="#dbcadd" strokeDasharray="3 5" />
            <XAxis dataKey="timestamp" type="number" scale="time" domain={["dataMin", "dataMax"]}
              tickFormatter={(value) => dayLabel.format(value)} tickMargin={8} />
            <YAxis domain={scoreScale ? [0, 10] : ["auto", "auto"]} width={46} />
            <Tooltip labelFormatter={(value) => dayLabel.format(Number(value))} />
            {active[0].startsWith("symptom/") && treatmentAreas.map((area) => (
              <ReferenceArea key={area.id} x1={area.start} x2={area.end} fill="#875cbb" fillOpacity={0.15} />
            ))}
            <Line dataKey="value" name={active[1].label} stroke="#572d63" strokeWidth={2.5} isAnimationActive={false} dot={{ r: 3.5 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      {active[0].startsWith("symptom/") && treatmentAreas.length > 0 &&
        <p className="text-sm text-muted">Shaded spans show recorded treatment dates: {treatmentAreas.map((area) => area.label).join(", ")}.</p>}
      <details>
        <summary className="cursor-pointer text-sm font-semibold">View chart values as a table</summary>
        <table className="mt-2 w-full text-left text-sm">
          <thead><tr><th scope="col">Date</th><th scope="col">{active[1].label}</th></tr></thead>
          <tbody>{points.map((point) => <tr key={point.id} className="border-t border-line"><td>{point.date}</td><td>{point.value}</td></tr>)}</tbody>
        </table>
      </details>
    </> : <p className="text-sm text-muted">{compact ? "No dated measurements in this window." : "Enter a dated numerical observation to show a trend. Undated voice reports are listed below."}</p>}
    {treatments.length > 0 && <div>
      <h3 className="font-semibold">Recorded treatment timeline</h3>
      <ul className="mt-2 space-y-1 text-sm">{treatments.map((row) => (
        <li key={row.id}>{row.label} · {row.details.start_on ?? "start unknown"} to {row.details.end_on ?? "end unknown"}</li>
      ))}</ul>
    </div>}
  </Card>;
}
