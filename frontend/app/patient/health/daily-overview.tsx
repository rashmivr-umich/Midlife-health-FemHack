"use client";

import { useState } from "react";
import { Annoyed, Frown, Laugh, Meh, Moon, Smile } from "lucide-react";
import { Card } from "@/components/ui/card";
import { dashboardAPI } from "./config";

const moods = [
  { name: "Very low", score: 1, icon: Frown },
  { name: "Low", score: 3, icon: Annoyed },
  { name: "Okay", score: 5, icon: Meh },
  { name: "Good", score: 7, icon: Smile },
  { name: "Great", score: 9, icon: Laugh },
];

type Daily = { date: string; mood: number | null; sleep_hours: number | null; energy: number | null; symptoms: string[] };
type Weekly = Pick<Daily, "date" | "mood" | "sleep_hours">;
export type Snapshot = { yesterday: Daily; today: Daily; week: Weekly[] };
const weekday = new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" });

function DayCard({ title, day }: { title: string; day: Daily }) {
  const hasEntries = day.mood !== null || day.sleep_hours !== null || day.energy !== null || day.symptoms.length > 0;
  return <Card className="space-y-3">
    <div className="flex items-center justify-between gap-2">
      <h3 className="font-display text-2xl">{title}</h3>
      <span className="text-xs text-muted">{day.date}</span>
    </div>
    {hasEntries ? <>
      <dl className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {day.mood !== null && <div><dt className="text-muted">Latest mood</dt><dd className="font-semibold">{day.mood}/10</dd></div>}
        {day.sleep_hours !== null && <div><dt className="text-muted">Sleep logged</dt><dd className="font-semibold">{day.sleep_hours} h</dd></div>}
        {day.energy !== null && <div><dt className="text-muted">Energy</dt><dd className="font-semibold">{day.energy}/10</dd></div>}
      </dl>
      {day.symptoms.length > 0 && <p className="text-sm text-muted">Reported: {day.symptoms.join(", ")}.</p>}
    </> : <p className="text-sm text-muted">No mood, sleep, energy, or symptom entries for this day.</p>}
  </Card>;
}

function WeekChart({ points, metric }: { points: Weekly[]; metric: "mood" | "sleep_hours" }) {
  const mood = metric === "mood";
  const max = mood ? 10 : Math.max(10, ...points.map((point) => Math.ceil(point[metric] ?? 0)));
  const title = mood ? "Mood over the last 7 days" : "Sleep over the last 7 days";
  const Icon = mood ? Smile : Moon;
  return <Card>
    <h3 className="flex items-center gap-2 font-semibold"><Icon size={18} aria-hidden="true" />{title}</h3>
    <ol aria-label={title} className="mt-4 grid grid-cols-7 gap-2 text-center text-xs sm:gap-3">
      {points.map((point) => {
        const value = point[metric];
        const day = weekday.format(new Date(`${point.date}T00:00:00Z`));
        const label = value === null ? "Not logged" : mood ? `${value}/10` : `${value} hours`;
        return <li key={point.date} className="min-w-0" title={`${point.date}: ${label}`}>
          <span className="sr-only">{point.date}: {label}</span>
          <div aria-hidden="true" className="flex h-24 items-end justify-center rounded-lg bg-background sm:h-28">
            {value === null ? <span className="mb-1 text-muted">–</span>
              : <div className={`w-full max-w-8 rounded-t-md ${mood ? "bg-primary" : "bg-[#8268a9]"}`}
                style={{ height: `${value / max * 100}%`, minHeight: 2 }} />}
          </div>
          <span aria-hidden="true" className="mt-1 block font-medium">{day}</span>
          <span aria-hidden="true" className="text-muted">{value ?? "–"}</span>
        </li>;
      })}
    </ol>
    <p className="mt-3 text-xs text-muted">Daily averages · {mood ? "0–10 rating" : "hours"} · dashes show days without entries.</p>
  </Card>;
}

export function DailyOverview({ snapshot, onSaved }: { snapshot: Snapshot; onSaved: () => void }) {
  const [optimistic, setOptimistic] = useState<{ date: string; previous: Daily; score: number } | null>(null);
  const selected = optimistic?.date === snapshot.today.date && optimistic.previous === snapshot.today
    ? optimistic.score : snapshot.today.mood;
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function logMood(choice: (typeof moods)[number]) {
    if (pending) return;
    setPending(true);
    setNotice("");
    setError("");
    try {
      await dashboardAPI("/entries", { method: "POST", body: JSON.stringify({
        id: crypto.randomUUID(), kind: "mood", observed_on: snapshot.today.date, label: `Mood: ${choice.name}`,
        details: { mood: choice.score },
      }) });
      setOptimistic({ date: snapshot.today.date, previous: snapshot.today, score: choice.score });
      setNotice(`Logged: ${choice.name}.`);
      onSaved();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not save your mood.");
    } finally {
      setPending(false);
    }
  }

  return <section className="grid gap-4" aria-labelledby="daily-overview">
    <h2 id="daily-overview" className="font-display text-3xl">How you’re doing</h2>
    <div className="grid gap-4 sm:grid-cols-2">
      <DayCard title="Yesterday" day={snapshot.yesterday} />
      <DayCard title="Today so far" day={snapshot.today} />
    </div>
    <Card>
      <h3 className="font-display text-2xl" id="quick-mood">How do you feel now?</h3>
      <div role="group" aria-labelledby="quick-mood" className="mt-3 grid grid-cols-5 gap-1.5 sm:gap-3">
        {moods.map((mood) => (
          <button type="button" key={mood.score} disabled={pending} aria-pressed={selected === mood.score}
            onClick={() => void logMood(mood)}
            className="flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 rounded-xl border border-line p-1 text-xs font-semibold hover:bg-lavender aria-pressed:border-primary aria-pressed:bg-lavender sm:text-sm">
            <mood.icon size={25} aria-hidden="true" className="text-primary" />{mood.name}
          </button>
        ))}
      </div>
      {(pending || notice) && <p role="status" className="mt-2 text-sm text-primary">{pending ? "Saving mood…" : notice}</p>}
      {error && <p role="alert" className="mt-2 text-sm text-error">{error}</p>}
    </Card>
    <div className="grid gap-4 sm:grid-cols-2">
      <WeekChart points={snapshot.week} metric="mood" />
      <WeekChart points={snapshot.week} metric="sleep_hours" />
    </div>
  </section>;
}
