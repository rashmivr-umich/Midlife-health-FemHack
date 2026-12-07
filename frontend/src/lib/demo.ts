// Demo only: put every phone back to a fresh load (Maya's mock data, the starting circle with
// Sam's one pending note). Clears what this browser saved: live check-ins, deleted check-ins,
// doctor-notes choices and circle changes. The live/replay voice switch is kept.
import { STORAGE_KEY as NOTES_KEY } from './doctorNotes';
import { clearLiveCheckIns } from './liveCheckIns';
import { resetCircle } from '../services/partner';

export function resetDemo() {
  clearLiveCheckIns();
  resetCircle();
  try {
    window.localStorage.removeItem(NOTES_KEY);
  } catch {
    // ignore
  }
  window.location.replace('#/home');
  window.location.reload();
}
