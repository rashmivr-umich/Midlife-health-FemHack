// Check-ins from live voice, saved on this device until there's a real history endpoint.
// getHealthHistory() merges them with maya.json, so Home, Trends and Check-ins pick them up.
// Stored under STORAGE_KEY as CheckIn[] (already converted by services/voiceAdapter.ts).
import { useSyncExternalStore } from 'react';
import type { CheckIn } from '../data/types';

export const STORAGE_KEY = 'sol.checkins.live.v1';
/** Ids of Maya's mock check-ins she deleted on this device (the mock file itself never changes). */
export const DELETED_KEY = 'sol.checkins.deleted.v1';

const listeners = new Set<() => void>();
const NONE: CheckIn[] = [];
let cachedRaw: string | null | undefined;
let cached: CheckIn[] = NONE;

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

const looksLikeCheckIn = (c: unknown): c is CheckIn =>
  !!c && typeof c === 'object' && typeof (c as CheckIn).id === 'string' && typeof (c as CheckIn).date === 'string' && !!(c as CheckIn).topics;

export function getLiveCheckIns(): CheckIn[] {
  const raw = readRaw();
  if (raw === cachedRaw) return cached;
  cachedRaw = raw;
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    cached = Array.isArray(parsed) ? parsed.filter(looksLikeCheckIn) : NONE;
  } catch {
    cached = NONE;
  }
  return cached;
}

function save(list: CheckIn[]) {
  try {
    if (list.length) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // storage blocked: the check-in just won't survive a reload
  }
  listeners.forEach((l) => l());
}

/** Add (or replace, by id) a finished live check-in. */
export function addLiveCheckIn(c: CheckIn) {
  save([...getLiveCheckIns().filter((x) => x.id !== c.id), c]);
}

/** Undo an auto-save: take a live check-in back out. */
export function removeLiveCheckIn(id: string) {
  save(getLiveCheckIns().filter((x) => x.id !== id));
}

export function getDeletedIds(): string[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(DELETED_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** "Delete check-in": live ones are removed; mock ones are hidden on this device. */
export function deleteCheckIn(id: string) {
  if (getLiveCheckIns().some((x) => x.id === id)) return removeLiveCheckIn(id);
  try {
    window.localStorage.setItem(DELETED_KEY, JSON.stringify([...new Set([...getDeletedIds(), id])]));
  } catch {
    // storage blocked: nothing to hide it with
  }
  listeners.forEach((l) => l());
}

/** Demo reset: back to Maya's mock history only, nothing deleted. */
export function clearLiveCheckIns() {
  try {
    window.localStorage.removeItem(DELETED_KEY);
  } catch {
    // ignore
  }
  save([]);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => (e.key === STORAGE_KEY || e.key === null) && listener();
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function useLiveCheckIns(): CheckIn[] {
  return useSyncExternalStore(subscribe, getLiveCheckIns, () => NONE);
}
