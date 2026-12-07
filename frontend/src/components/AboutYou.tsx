// "About you" on her Profile: what she's told Sol about herself. Every item is editable inline
// (one open at a time); anything she hasn't shared reads "Not shared". Edits are saved on the
// device (lib/profileEdits.ts) and flow into the doctor summary. Nothing is inferred.
import { useState, type ReactNode } from 'react';
import { Button } from '@coinbase/cds-web/buttons/Button';
import { TextInput } from '@coinbase/cds-web/controls/TextInput';
import { Icon } from '@coinbase/cds-web/icons/Icon';
import { HStack, VStack } from '@coinbase/cds-web/layout';
import { Text } from '@coinbase/cds-web/typography/Text';
import { ethnicityNote, ethnicityOptions, ethnicityWords, NOT_SHARED, PREFER_NOT } from '../config/profile';
import type { Profile } from '../data/types';
import { editProfile } from '../lib/profileEdits';

type Med = Profile['medications'][number];

const periodWords: Record<Profile['period_status'], string> = {
  regular: 'Regular',
  irregular: 'Irregular',
  stopped: 'Stopped',
  not_sure: 'Not sure',
};

const monthYear = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

function birthControlWords(b: Profile['birth_control']) {
  if (b.hormonal === null) return NOT_SHARED;
  return b.hormonal ? `Yes${b.method ? `, ${b.method}` : ''}` : 'No';
}

function surgeryWords(s: Profile['surgery']) {
  if (s.hysterectomy === null && s.ovaries_removed === null && !s.other) return NOT_SHARED;
  const parts = [s.hysterectomy && 'Hysterectomy', s.ovaries_removed && 'Ovaries removed', s.other].filter(Boolean);
  return parts.length ? parts.join('; ') : 'None';
}

const medLine = (m: Med) => [m.name, m.dose, m.started ? `since ${monthYear(m.started)}` : null].filter(Boolean).join(' · ');

/** Chips for a single choice. */
function Chips<T extends string>({ label, options, value, onChange }: { label: string; options: { value: T; label: string }[]; value: T | null; onChange: (v: T) => void }) {
  return (
    <HStack gap={0.5} flexWrap="wrap" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} className="day-chip chip-wide" data-on={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </HStack>
  );
}

/** A list she can add to and remove from (health history, goals). */
function ListEditor({ label, items, onChange, placeholder }: { label: string; items: string[]; onChange: (xs: string[]) => void; placeholder: string }) {
  const [draft, setDraft] = useState('');
  const add = () => {
    if (!draft.trim()) return;
    onChange([...items, draft.trim()]);
    setDraft('');
  };
  return (
    <VStack gap={1}>
      {items.map((x) => (
        <HStack key={x} gap={1} alignItems="center" justifyContent="space-between">
          <Text font="body">{x}</Text>
          <button type="button" className="icon-link" aria-label={`Remove ${x}`} onClick={() => onChange(items.filter((y) => y !== x))}>
            <Icon name="close" size="xs" color="fgMuted" />
          </button>
        </HStack>
      ))}
      <HStack gap={1} alignItems="flex-end">
        <div style={{ flex: 1 }}>
          <TextInput label={`Add to ${label.toLowerCase()}`} placeholder={placeholder} value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={80} compact />
        </div>
        <Button variant="secondary" compact onClick={add} disabled={!draft.trim()}>Add</Button>
      </HStack>
    </VStack>
  );
}

function MedsEditor({ meds }: { meds: Med[] }) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState<Med['kind']>('medication');
  const [dose, setDose] = useState('');
  const [started, setStarted] = useState('');
  const add = () => {
    if (!name.trim()) return;
    editProfile({ medications: [...meds, { name: name.trim(), kind, dose: dose.trim() || null, started: started || null }] });
    setName('');
    setDose('');
    setStarted('');
  };
  return (
    <VStack gap={1.5}>
      {meds.map((m) => (
        <HStack key={m.name} gap={1} alignItems="center" justifyContent="space-between">
          <Text font="body">{medLine(m)}</Text>
          <button type="button" className="icon-link" aria-label={`Remove ${m.name}`} onClick={() => editProfile({ medications: meds.filter((x) => x !== m) })}>
            <Icon name="close" size="xs" color="fgMuted" />
          </button>
        </HStack>
      ))}
      <VStack gap={1} paddingTop={0.5}>
        <TextInput label="Name" placeholder="e.g. Vitamin D" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} compact />
        <Chips
          label="Kind"
          options={[
            { value: 'medication', label: 'Medication' },
            { value: 'supplement', label: 'Supplement' },
          ]}
          value={kind}
          onChange={setKind}
        />
        <TextInput label="Dose (optional)" placeholder="e.g. 10 mg daily" value={dose} onChange={(e) => setDose(e.target.value)} maxLength={60} compact />
        <label className="field">
          <Text font="label1">Started (optional)</Text>
          <input type="date" value={started} onChange={(e) => setStarted(e.target.value)} />
        </label>
        <Button variant="secondary" compact onClick={add} disabled={!name.trim()}>Add</Button>
      </VStack>
    </VStack>
  );
}

function YearEditor({ year, onDone }: { year: number; onDone: () => void }) {
  const [v, setV] = useState(String(year));
  const n = Number(v);
  const now = new Date().getFullYear();
  const ok = Number.isInteger(n) && n >= now - 100 && n <= now - 18;
  return (
    <HStack gap={1} alignItems="flex-end">
      <div style={{ flex: 1 }}>
        <TextInput label="Birth year" inputMode="numeric" value={v} onChange={(e) => setV(e.target.value.replace(/\D/g, '').slice(0, 4))} compact />
      </div>
      <Button
        variant="primary"
        compact
        disabled={!ok}
        onClick={() => {
          editProfile({ birth_year: n });
          onDone();
        }}
      >
        Save
      </Button>
    </HStack>
  );
}

function SurgeryEditor({ s }: { s: Profile['surgery'] }) {
  const [other, setOther] = useState(s.other ?? '');
  const set = (patch: Partial<Profile['surgery']>) => editProfile({ surgery: { ...s, ...patch } });
  return (
    <VStack gap={1}>
      <HStack gap={0.5} flexWrap="wrap">
        <button type="button" className="day-chip chip-wide" aria-pressed={!!s.hysterectomy} data-on={!!s.hysterectomy} onClick={() => set({ hysterectomy: !s.hysterectomy, ovaries_removed: s.ovaries_removed ?? false })}>
          Hysterectomy
        </button>
        <button type="button" className="day-chip chip-wide" aria-pressed={!!s.ovaries_removed} data-on={!!s.ovaries_removed} onClick={() => set({ ovaries_removed: !s.ovaries_removed, hysterectomy: s.hysterectomy ?? false })}>
          Ovaries removed
        </button>
        <button
          type="button"
          className="day-chip chip-wide"
          aria-pressed={s.hysterectomy === false && s.ovaries_removed === false && !s.other}
          data-on={s.hysterectomy === false && s.ovaries_removed === false && !s.other}
          onClick={() => {
            setOther('');
            set({ hysterectomy: false, ovaries_removed: false, other: null });
          }}
        >
          None
        </button>
      </HStack>
      <HStack gap={1} alignItems="flex-end">
        <div style={{ flex: 1 }}>
          <TextInput label="Other surgery (optional)" value={other} onChange={(e) => setOther(e.target.value)} maxLength={80} compact />
        </div>
        <Button variant="secondary" compact onClick={() => set({ other: other.trim() || null, hysterectomy: s.hysterectomy ?? false, ovaries_removed: s.ovaries_removed ?? false })}>
          Save
        </Button>
      </HStack>
    </VStack>
  );
}

function BirthControlEditor({ b }: { b: Profile['birth_control'] }) {
  const [method, setMethod] = useState(b.method ?? '');
  const choice = b.hormonal === null ? null : b.hormonal ? 'yes' : 'no';
  return (
    <VStack gap={1}>
      <Chips
        label="Hormonal birth control"
        options={[
          { value: 'yes', label: 'Yes' },
          { value: 'no', label: 'No' },
        ]}
        value={choice}
        onChange={(v) => editProfile({ birth_control: { hormonal: v === 'yes', method: v === 'yes' ? b.method : null } })}
      />
      {b.hormonal && (
        <HStack gap={1} alignItems="flex-end">
          <div style={{ flex: 1 }}>
            <TextInput label="Which one (optional)" placeholder="e.g. IUD, the pill" value={method} onChange={(e) => setMethod(e.target.value)} maxLength={60} compact />
          </div>
          <Button variant="secondary" compact onClick={() => editProfile({ birth_control: { hormonal: true, method: method.trim() || null } })}>Save</Button>
        </HStack>
      )}
    </VStack>
  );
}

/** One item: label, value, Edit; the editor opens below it. */
function Item({ label, value, open, onToggle, children, note }: { label: string; value: ReactNode; open: boolean; onToggle: () => void; children: ReactNode; note?: string }) {
  const missing = value === NOT_SHARED;
  return (
    <VStack gap={1} paddingY={1.5} className="about-item">
      <HStack gap={1.5} alignItems="flex-start" justifyContent="space-between">
        <VStack gap={0.25} style={{ flex: 1, minWidth: 0 }}>
          <Text font="label2" color="fgMuted">{label}</Text>
          {typeof value === 'string' ? (
            <Text font="body" color={missing ? 'fgMuted' : 'fg'} style={missing ? { fontStyle: 'italic' } : undefined}>{value}</Text>
          ) : (
            value
          )}
          {note && <Text font="label2" color="fgMuted">{note}</Text>}
        </VStack>
        <button type="button" className="link-button" aria-expanded={open} aria-label={`${open ? 'Done editing' : 'Edit'} ${label.toLowerCase()}`} onClick={onToggle}>
          {open ? 'Done' : 'Edit'}
        </button>
      </HStack>
      {open && (
        <VStack gap={1} paddingTop={0.5}>
          {children}
        </VStack>
      )}
    </VStack>
  );
}

function Lines({ items }: { items: string[] }) {
  if (!items.length) return <Text font="body" color="fgMuted" style={{ fontStyle: 'italic' }}>{NOT_SHARED}</Text>;
  return (
    <VStack gap={0.25}>
      {items.map((x) => (
        <Text key={x} font="body">{x}</Text>
      ))}
    </VStack>
  );
}

export function AboutYou({ profile: p }: { profile: Profile }) {
  const [open, setOpen] = useState<string | null>(null);
  const toggle = (k: string) => () => setOpen((o) => (o === k ? null : k));
  const age = new Date().getFullYear() - p.birth_year;

  return (
    <VStack as="section" aria-labelledby="about-title" background="bg" borderRadius={600} paddingX={3} paddingY={2}>
      <Text as="h2" font="title3" id="about-title">About you</Text>

      <Item label="Age" value={`About ${age} (born ${p.birth_year})`} open={open === 'age'} onToggle={toggle('age')}>
        <YearEditor year={p.birth_year} onDone={() => setOpen(null)} />
      </Item>

      <Item label="Periods" value={periodWords[p.period_status]} open={open === 'periods'} onToggle={toggle('periods')}>
        <Chips
          label="Periods"
          options={(Object.keys(periodWords) as Profile['period_status'][]).map((k) => ({ value: k, label: periodWords[k] }))}
          value={p.period_status}
          onChange={(v) => editProfile({ period_status: v })}
        />
      </Item>

      <Item label="Hormonal birth control" value={birthControlWords(p.birth_control)} open={open === 'bc'} onToggle={toggle('bc')}>
        <BirthControlEditor b={p.birth_control} />
      </Item>

      <Item label="Relevant surgery" value={surgeryWords(p.surgery)} open={open === 'surgery'} onToggle={toggle('surgery')}>
        <SurgeryEditor s={p.surgery} />
      </Item>

      <Item label="Health history" value={<Lines items={p.health_history} />} open={open === 'history'} onToggle={toggle('history')}>
        <ListEditor label="Health history" items={p.health_history} onChange={(xs) => editProfile({ health_history: xs })} placeholder="e.g. Migraines" />
      </Item>

      <Item label="Medications and supplements" value={<Lines items={p.medications.map(medLine)} />} open={open === 'meds'} onToggle={toggle('meds')}>
        <MedsEditor meds={p.medications} />
      </Item>

      <Item label="Goals" value={<Lines items={p.goals} />} open={open === 'goals'} onToggle={toggle('goals')}>
        <ListEditor label="Goals" items={p.goals} onChange={(xs) => editProfile({ goals: xs })} placeholder="e.g. Sleep through the night" />
      </Item>

      <Item label="Ethnicity (optional)" value={ethnicityWords(p.ethnicity)} open={open === 'ethnicity'} onToggle={toggle('ethnicity')} note={ethnicityNote}>
        <Chips
          label="Ethnicity"
          options={[...ethnicityOptions.map((o) => ({ value: o, label: o })), { value: PREFER_NOT, label: 'Prefer not to say' }]}
          value={p.ethnicity ?? null}
          onChange={(v) => editProfile({ ethnicity: v })}
        />
      </Item>
    </VStack>
  );
}
