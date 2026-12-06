// "Add to my doctor notes" on/off button. Same saved list everywhere (lib/doctorNotes).
import { Button } from '@coinbase/cds-web/buttons/Button';
import { toggleDoctorNote, useDoctorNotes } from '../lib/doctorNotes';
import { trendLabel, type TrendCode } from '../lib/trends';

export function NotesToggle({ code, block = false }: { code: TrendCode; block?: boolean }) {
  const added = useDoctorNotes().includes(code);
  return (
    <Button
      variant={added ? 'primary' : 'secondary'}
      compact
      block={block}
      startIcon={added ? 'checkmark' : 'add'}
      onClick={() => toggleDoctorNote(code)}
      aria-pressed={added}
      accessibilityLabel={`${added ? 'Added to' : 'Add to'} my doctor notes: ${trendLabel[code]}`}
    >
      {added ? 'Added to my doctor notes' : 'Add to my doctor notes'}
    </Button>
  );
}
