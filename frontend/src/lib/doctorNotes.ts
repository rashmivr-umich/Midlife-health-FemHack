// Topics she's chosen to bring to her doctor. Saved on this device (localStorage) so the
// Phase 3 doctor summary can read them with getDoctorNoteTopics().
// Stored shape: { topics: TrendCode[], updated_at: ISO string } under STORAGE_KEY.
import { useSyncExternalStore } from 'react';
import { trendLabel, type TrendCode } from './trends';

export const STORAGE_KEY = 'sol.doctorNotes.v1';

const validCodes = Object.keys(trendLabel) as TrendCode[];
const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cachedTopics: TrendCode[] = [];

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null; // storage blocked (private mode): fall back to nothing saved
  }
}

/** Topics she's added, in the order she added them. */
export function getDoctorNoteTopics(): TrendCode[] {
  const raw = readRaw();
  if (raw === cachedRaw) return cachedTopics;
  cachedRaw = raw;
  try {
    const parsed = raw ? (JSON.parse(raw) as { topics?: unknown }) : null;
    const topics = Array.isArray(parsed?.topics) ? parsed.topics : [];
    cachedTopics = topics.filter((t): t is TrendCode => validCodes.includes(t as TrendCode));
  } catch {
    cachedTopics = [];
  }
  return cachedTopics;
}

function save(topics: TrendCode[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ topics, updated_at: new Date().toISOString() }));
  } catch {
    // ignore: the choice just won't survive a reload
  }
  listeners.forEach((l) => l());
}

export function toggleDoctorNote(code: TrendCode) {
  const now = getDoctorNoteTopics();
  save(now.includes(code) ? now.filter((c) => c !== code) : [...now, code]);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => e.key === STORAGE_KEY && listener();
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** React hook: the saved topics, updating everywhere when one is toggled. */
export function useDoctorNotes(): TrendCode[] {
  return useSyncExternalStore(subscribe, getDoctorNoteTopics, () => []);
}
