// Placeholder for the Phase 3 doctor summary. Lists the topics in her notes so the
// hand-off is visible; the real one-page summary comes later.
import { useEffect, useState } from 'react';
import type { CheckIn } from '../data/types';
import { trendLabel } from '../lib/trends';
import { byPhrase, useDoctorNotes } from '../lib/useDoctorNotes';
import { getHealthHistory } from '../services/health';
import { Placeholder } from './Placeholder';

const NO_CHECK_INS: CheckIn[] = [];

export function PrepNotes({ onBack }: { onBack: () => void }) {
  const [checkIns, setCheckIns] = useState<CheckIn[] | null>(null);
  useEffect(() => {
    getHealthHistory().then((d) => setCheckIns(d.check_ins));
  }, []);
  const { notes } = useDoctorNotes(checkIns ?? NO_CHECK_INS);
  const list = notes.map((n) => `${trendLabel[n.code]} (${byPhrase[n.by]})`).join(', ');
  return (
    <Placeholder
      title="Notes for your appointment"
      body={`A one-page summary to bring to your doctor. Coming soon.${checkIns && notes.length ? ` In your notes: ${list}.` : ''}`}
      onBack={onBack}
    />
  );
}
