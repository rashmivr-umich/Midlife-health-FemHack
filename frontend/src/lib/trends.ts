// Numbers for the Trends screen, all calculated in code from her check-ins.
import type { Bother, CheckIn, TopicCode } from '../data/types';
import { botherWords, topicLabel } from './labels';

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

export type Moment = { date: string; channel: CheckIn['channel']; phrases: string[]; note: string | null };

/** Every check-in where a topic came up, with the exact phrases from her words. */
export function moments(checkIns: CheckIn[], code: TrendCode): Moment[] {
  return sortByDate(checkIns)
    .reverse()
    .flatMap((c): Moment[] => {
      if (code === 'D1') {
        if (c.D1.value === null) return [];
        const how = c.D1.source === 'tapped' ? 'you tapped' : 'from what you said';
        return [{ date: c.date, channel: c.channel, phrases: [], note: `Got in the way ${botherWords[c.D1.value]} (${how})` }];
      }
      const t = c.topics[code];
      if (t.present !== true) return [];
      return [{ date: c.date, channel: c.channel, phrases: t.evidence, note: null }];
    });
}

/** Weeks where a period started since the last check-in. */
export function periodWeeks(checkIns: CheckIn[]) {
  return sortByDate(checkIns).map((c) => ({
    date: c.date,
    started: c.period.started_since_last,
    startDate: c.period.start_date,
    flow: c.period.flow,
  }));
}

export const shortDate = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
