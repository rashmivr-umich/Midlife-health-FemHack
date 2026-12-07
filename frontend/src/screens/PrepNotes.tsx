// Phase 3: doctor summary ("Prep my notes"). A one-page summary she checks on her phone, then
// prints or saves as PDF for her appointment. Written for her doctor: clinical terms allowed,
// never a diagnosis. Built in lib/doctorSummary.ts from real data only; the topics are the
// ones in her doctor notes. Print layout: .doc rules in index.css (US Letter, black on white).
import { useEffect, useMemo, useState } from 'react';
import { Button } from '@coinbase/cds-web/buttons/Button';
import { IconButton } from '@coinbase/cds-web/buttons/IconButton';
import { HStack, VStack } from '@coinbase/cds-web/layout';
import { Text } from '@coinbase/cds-web/typography/Text';
import { Serif } from '../brand/Serif';
import { summaryCopy, worthDiscussing } from '../config/doctorSummary';
import type { CheckIn, HealthHistory } from '../data/types';
import { buildDoctorSummary, NOT_DISCUSSED, type DoctorSummary } from '../lib/doctorSummary';
import { shortDate } from '../lib/trends';
import { useDoctorNotes } from '../lib/useDoctorNotes';
import { getHealthHistory } from '../services/health';

const NO_CHECK_INS: CheckIn[] = [];

export function PrepNotes({ onBack, onEditTopics }: { onBack: () => void; onEditTopics: () => void }) {
  const [data, setData] = useState<HealthHistory | null>(null);
  useEffect(() => {
    getHealthHistory().then(setData);
  }, []);
  const { notes } = useDoctorNotes(data?.check_ins ?? NO_CHECK_INS);
  const summary = useMemo(() => (data ? buildDoctorSummary(data.profile, data.check_ins, notes) : null), [data, notes]);

  if (!summary) return null;
  return (
    <VStack as="main" gap={3} paddingX={2} paddingTop={2} paddingBottom={6}>
      <VStack gap={2} className="no-print">
        <HStack gap={1.5} alignItems="center">
          <IconButton name="backArrow" accessibilityLabel="Back" variant="secondary" onClick={onBack} />
          <Text as="h1" font="headline">Notes for your appointment</Text>
        </HStack>
        <Serif font="title3">{summaryCopy.intro}</Serif>
      </VStack>

      <SummaryDoc s={summary} />

      <VStack gap={1} className="no-print">
        <Button variant="primary" block onClick={() => window.print()}>Print or save as PDF</Button>
        <Button variant="secondary" block onClick={onEditTopics}>Edit topics</Button>
      </VStack>
    </VStack>
  );
}

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="doc-row">
    <dt>{label}</dt>
    <dd className={value === NOT_DISCUSSED ? 'doc-missing' : undefined}>{value}</dd>
  </div>
);

/** The document itself: the same markup on screen and on paper. */
function SummaryDoc({ s }: { s: DoctorSummary }) {
  const h = s.header;
  return (
    <article className="doc" aria-label="Summary for your doctor">
      <header className="doc-head">
        <h2 className="doc-title">{summaryCopy.title}</h2>
        <p className="doc-sub">
          {h.name} · Prepared {h.prepared}
        </p>
        <dl className="doc-grid">
          <Row label="Age" value={h.age} />
          <Row label="Covers" value={`${h.range} (${h.checkInCount} check-ins)`} />
          <Row label="Periods" value={h.periodStatus} />
          <Row label="Hormonal birth control" value={h.birthControl} />
          <Row label="Relevant surgery" value={h.surgery} />
          <Row label="History" value={h.history} />
        </dl>
      </header>

      <section>
        <h3>Period pattern</h3>
        {s.period.lines.map((l) => (
          <p key={l} className={l === NOT_DISCUSSED ? 'doc-missing' : undefined}>{l}</p>
        ))}
        {s.period.note && <p className="doc-note">{s.period.note}</p>}
      </section>

      <section>
        <h3>In her words</h3>
        {s.quotes.length ? (
          <ul className="doc-quotes">
            {s.quotes.map((q) => (
              <li key={q.text}>
                <span className="doc-quote">“{q.text}”</span> <span className="doc-date">{shortDate(q.date)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="doc-missing">{NOT_DISCUSSED}</p>
        )}
      </section>

      <section>
        <h3>Symptoms to discuss</h3>
        {s.groups.length === 0 && <p className="doc-missing">No topics selected.</p>}
        {s.groups.map((g) => (
          <div key={g.title} className="doc-group">
            <h4>{g.title}</h4>
            {g.topics.map((t) => (
              <div key={t.code} className="doc-topic">
                <p className="doc-topic-name">
                  {t.plain} <span className="doc-clinical">({t.clinical})</span>
                </p>
                <p className="doc-topic-facts">
                  Latest: {t.severity} · {t.frequency} · Trend: {t.trend}
                </p>
                {t.specifics.length > 0 && <p className="doc-topic-facts">Mentioned: {t.specifics.join('; ')}</p>}
              </div>
            ))}
          </div>
        ))}
      </section>

      <section>
        <h3>Other factors (context only)</h3>
        <dl className="doc-grid">
          {s.factors.map((f) => (
            <Row key={f.label} label={f.label} value={f.value} />
          ))}
        </dl>
      </section>

      <section>
        <h3>Medications and supplements</h3>
        {s.medications.length ? (
          <ul className="doc-list">
            {s.medications.map((m) => (
              <li key={m.name}>
                <strong>{m.name}</strong> · {m.detail} · started {m.started}
              </li>
            ))}
          </ul>
        ) : (
          <p className="doc-missing">{NOT_DISCUSSED}</p>
        )}
        {s.firstReported.length > 0 && (
          <p className="doc-topic-facts">
            First mentioned in check-ins: {s.firstReported.map((f) => `${f.name}, ${f.date}`).join('; ')}.
          </p>
        )}
      </section>

      {/* [needs clinician check] whole section: config/doctorSummary.ts */}
      <section>
        <h3>{worthDiscussing.title}</h3>
        <p>
          {worthDiscussing.intro} {worthDiscussing.items.join(', ')}.
        </p>
      </section>

      <section>
        <h3>Her goals for this visit</h3>
        {s.goals.length ? (
          <ul className="doc-list">
            {s.goals.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
        ) : (
          <p className="doc-missing">{NOT_DISCUSSED}</p>
        )}
      </section>

      <footer className="doc-foot">{summaryCopy.footer}</footer>
    </article>
  );
}
