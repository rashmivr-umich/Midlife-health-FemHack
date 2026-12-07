// Stand-in for the real agent API (GET /health/history).
// Maya's mock history (maya.json) plus any live voice check-ins saved on this device
// (lib/liveCheckIns.ts), in date order. When a real history endpoint exists, swap this body.
import maya from '../data/maya.json';
import type { HealthHistory } from '../data/types';
import { getDeletedIds, getLiveCheckIns } from '../lib/liveCheckIns';

export async function getHealthHistory(): Promise<HealthHistory> {
  const base = maya as HealthHistory;
  const live = getLiveCheckIns();
  const deleted = new Set(getDeletedIds());
  if (!live.length && !deleted.size) return base;
  const check_ins = [...base.check_ins.filter((c) => !deleted.has(c.id)), ...live].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  return { ...base, check_ins };
}
