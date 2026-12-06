// Stand-in for the real agent API (GET /health/history).
// When the backend is ready, swap the body of getHealthHistory for a fetch call.
import maya from '../data/maya.json';
import type { HealthHistory } from '../data/types';

export async function getHealthHistory(): Promise<HealthHistory> {
  return maya as HealthHistory;
}
