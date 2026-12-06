// Numbers for the Trends screen, all calculated in code from her check-ins.
import type { Bother, CheckIn, TopicCode } from '../data/types';
import { botherWords, capitalize, topicLabel } from './labels';

export type TrendCode = TopicCode | 'D1';

export const trendLabel: Record<TrendCode, string> = {
  ...topicLabel,
  D1: 'Getting in the way of daily life',
};

/** The four groups on the Trends screen, in order. */
export const trendGroups: { id: string; title: string; codes: TrendCode[] }[] = [
  { id: 'physical', title: 'Physical', codes: ['F1', 'F2', 'F5'] },
  { id: 'mood', title: 'Mood & energy', codes: ['F3', 'F4'] },
  { id: 'sex', title: 'Sex & bladder', codes: ['F6'] },
  { id: 'impact', title: 'Impact on daily life', codes: ['D1'] },
];

export const sortByDate = (cs: CheckIn[]) => [...cs].sort((a, b) => a.date.localeCompare(b.date));

/** Weekly values on the hidden 0–4 scale. null = not discussed that week (shown as a gap). */
export function series(checkIns: CheckIn[], code: TrendCode): (number | null)[] {
  return sortByDate(checkIns).map((c) => (code === 'D1' ? c.D1.value : c.topics[code].bother));
}

const toWords = (avg: number) => botherWords[Math.round(avg) as Bother];

/** Topics that bothered her most over the last 4 weeks (ignores weeks it wasn't discussed). */
export function topThree(checkIns: CheckIn[]) {
  const sorted = sortByDate(checkIns);
  const last = sorted[sorted.length - 1];
  if (!last) return [];
  const cutoff = new Date(last.date);
  cutoff.setDate(cutoff.getDate() - 27);
  const recent = sorted.filter((c) => new Date(c.date) >= cutoff);

  const codes: TopicCode[] = ['F1', 'F2', 'F3', 'F4', 'F5', 'F6'];
  return codes
    .map((code) => {
      const rated = recent.map((c) => c.topics[code]).filter((t) => t.bother !== null);
      const mentions = recent.filter((c) => c.topics[code].present === true).length;
      const avg = rated.length ? rated.reduce((s, t) => s + (t.bother ?? 0), 0) / rated.length : 0;
      return { code, avg, mentions, words: toWords(avg) };
    })
    .filter((t) => t.mentions > 0 && t.avg > 0)
    .sort((a, b) => b.avg - a.avg || b.mentions - a.mentions)
    .slice(0, 3);
}

/** Latest rating for a topic, in words (or null if never rated). */
export function latestWords(checkIns: CheckIn[], code: TrendCode): string | null {
  const v = series(checkIns, code).filter((x) => x !== null).pop();
  return v === undefined || v === null ? null : botherWords[v as Bother];
}

export const numberWord = (n: number) =>
  ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] ?? String(n);

const rating = (c: CheckIn, code: TrendCode) => (code === 'D1' ? c.D1.value : c.topics[code].bother);
const mentioned = (c: CheckIn, code: TrendCode) => (code === 'D1' ? c.D1.value !== null : c.topics[code].present === true);
const avgOf = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);

/**
 * One plain-language line about a topic, calculated in code [needs clinician check]. Describes the pattern only,
 * never a cause. Checked in order: a run of "a lot" or worse, a clear change since she
 * started checking in, then how often it came up lately.
 */
export function summaryLine(checkIns: CheckIn[], code: TrendCode): string {
  const sorted = sortByDate(checkIns);

  // 1) A run of "a lot"+ in her most recent check-ins (a week it didn't come up breaks the run)
  let run = 0;
  for (const c of [...sorted].reverse()) {
    const v = rating(c, code);
    if (v === null || v < 3) break;
    run++;
  }
  if (run >= 2) return `It's bothered you a lot ${numberWord(run)} check-ins in a row.`;

  // 2) Clear change: last 4 weeks vs. everything before
  const last = sorted[sorted.length - 1];
  if (last) {
    const cutoff = new Date(last.date);
    cutoff.setDate(cutoff.getDate() - 27);
    const values = (cs: CheckIn[]) => cs.map((c) => rating(c, code)).filter((v): v is Bother => v !== null);
    const recent = values(sorted.filter((c) => new Date(c.date) >= cutoff));
    const before = values(sorted.filter((c) => new Date(c.date) < cutoff));
    const a = avgOf(recent);
    const b = avgOf(before);
    if (a !== null && b !== null && recent.length >= 2 && before.length >= 2) {
      if (a - b >= 0.75) return "It's bothering you more than when you started checking in.";
      if (b - a >= 0.75) return "It's eased off since you started checking in.";
    }
  }

  // 3) How often it came up lately
  const lastFew = sorted.slice(-4);
  const count = lastFew.filter((c) => mentioned(c, code)).length;
  if (count === 0) return "It hasn't come up lately.";
  return `Came up in ${numberWord(count)} of your last ${numberWord(lastFew.length)} check-ins.`;
}

export type Moment = {
  date: string;
  channel: CheckIn['channel'];
  /** Her exact words about this topic. */
  phrases: string[];
  /** Set only when she tapped the rating herself, e.g. "a lot". */
  tapped: string | null;
};

/**
 * Every check-in where a topic came up, with her exact words. Only real content:
 * her phrases, or the rating she tapped. Never filler text.
 */
export function moments(checkIns: CheckIn[], code: TrendCode): Moment[] {
  return sortByDate(checkIns)
    .reverse()
    .flatMap((c): Moment[] => {
      if (code === 'D1') {
        // Daily-life impact has no quotes of its own; show it only when she tapped it.
        if (c.D1.value === null || c.D1.source !== 'tapped') return [];
        return [{ date: c.date, channel: c.channel, phrases: [], tapped: botherWords[c.D1.value] }];
      }
      const t = c.topics[code];
      if (t.present !== true) return [];
      const tapped = t.bother_source === 'tapped' && t.bother !== null ? botherWords[t.bother] : null;
      if (t.evidence.length === 0 && !tapped) return [];
      return [{ date: c.date, channel: c.channel, phrases: t.evidence, tapped }];
    });
}

type Flow = NonNullable<CheckIn['period']['flow']>;
const flowOrder: Flow[] = ['spotting', 'light', 'normal', 'heavy'];

/** One entry per check-in: did a period start since the last one? null = didn't come up. */
export function periodWeeks(checkIns: CheckIn[]) {
  return sortByDate(checkIns).map((c) => ({
    date: c.date,
    started: c.period.started_since_last,
    startDate: c.period.start_date,
    flow: c.period.flow,
  }));
}

const daysBetween = (a: string, b: string) =>
  Math.round((new Date(`${b}T12:00:00`).getTime() - new Date(`${a}T12:00:00`).getTime()) / 86_400_000);

/** Period starts (newest first), days between the last two, and her usual gap if we can tell. */
export function periodSummary(checkIns: CheckIn[]) {
  const starts = periodWeeks(checkIns)
    .filter((p) => p.started && p.startDate)
    .map((p) => ({ date: p.startDate as string, flow: p.flow }));
  const gaps = starts.slice(1).map((s, i) => daysBetween(starts[i].date, s.date));
  const lastGap = gaps.length ? gaps[gaps.length - 1] : null;
  // "Usual" needs at least two earlier gaps; otherwise we don't know and say nothing.
  const earlier = gaps.slice(0, -1).sort((a, b) => a - b);
  const usualGap = earlier.length >= 2 ? earlier[Math.floor(earlier.length / 2)] : null;

  const list = starts
    .map((s, i) => {
      const prev = starts[i - 1]?.flow;
      let flowNote: string | null = s.flow ? `${capitalize(s.flow)} flow` : null;
      if (s.flow && prev && s.flow !== prev) {
        flowNote = flowOrder.indexOf(s.flow) > flowOrder.indexOf(prev) ? 'Heavier than last time' : 'Lighter than last time';
      }
      return { date: s.date, flowNote };
    })
    .reverse();

  return { lastGap, usualGap, list };
}

export const shortDate = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
