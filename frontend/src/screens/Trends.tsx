// Trends: how things have changed over her last 10 check-ins. Calm, not a dashboard.
// Ratings are shown in words ("a lot"), never numbers. Tap any topic to see what she said.
import { useEffect, useState } from 'react';
import { Icon } from '@coinbase/cds-web/icons/Icon';
import { HStack, VStack } from '@coinbase/cds-web/layout';
import { InvertedThemeProvider } from '@coinbase/cds-web/system/ThemeProvider';
import { Pressable } from '@coinbase/cds-web/system/Pressable';
import { Text } from '@coinbase/cds-web/typography/Text';
import { Label } from '../brand/Label';
import { Serif } from '../brand/Serif';
import { colors, gradients } from '../brand/tokens';
import { FadeIn } from '../components/FadeIn';
import { MomentsTray } from '../components/MomentsTray';
import { INSET, WeekAxis, WeekChart, weekX, Y_LABEL_WIDTH } from '../components/WeekChart';
import type { HealthHistory } from '../data/types';
import { capitalize } from '../lib/labels';
import {
  latestWords,
  periodWeeks,
  series,
  shortDate,
  sortByDate,
  topThree,
  trendGroups,
  trendLabel,
  type TrendCode,
} from '../lib/trends';
import { getHealthHistory } from '../services/health';


export function Trends() {
  const [data, setData] = useState<HealthHistory | null>(null);
  const [open, setOpen] = useState<TrendCode | null>(null);

  useEffect(() => {
    getHealthHistory().then(setData);
  }, []);
  if (!data) return null;

  const checkIns = sortByDate(data.check_ins);
  const weeks = checkIns.map((c) => shortDate(c.date));
  const periods = periodWeeks(checkIns);
  const periodIdx = periods.flatMap((p, i) => (p.started ? [i] : []));
  const top = topThree(checkIns);

  return (
    <VStack as="main" gap={3} paddingX={2} paddingTop={6} paddingBottom={4}>
      <FadeIn>
        <VStack gap={0.5}>
          <Text font="label2" color="fgMuted">
            Your last {checkIns.length} check-ins · {weeks[0]} – {weeks[weeks.length - 1]}
          </Text>
          <Text as="h1" font="display3">Trends</Text>
          <Text font="body" color="fgMuted">Tap anything to see what you said.</Text>
        </VStack>
      </FadeIn>

      {/* Top 3 */}
      <FadeIn delay={0.06}>
        <InvertedThemeProvider>
          <VStack
            as="section"
            aria-label="Your top 3"
            borderRadius={600}
            padding={3}
            gap={2}
            style={{ background: gradients.cardDark }}
          >
            <VStack gap={0.5}>
              <Label dot>Last 4 weeks</Label>
              <Serif as="h2" font="title1">What's bothered you most</Serif>
            </VStack>
            <VStack gap={0}>
              {top.map((t, i) => (
                <Pressable
                  key={t.code}
                  onClick={() => setOpen(t.code)}
                  borderRadius={400}
                  background="transparent"
                  aria-label={`${trendLabel[t.code]}: bothering you ${t.words}. See what you said.`}
                >
                  <HStack gap={2} alignItems="center" paddingY={1.5} width="100%" borderedTop={i > 0}>
                    <Serif font="title1" color="fgPrimary">{String(i + 1)}</Serif>
                    <VStack gap={0} flexGrow={1} alignItems="flex-start">
                      <Text font="headline">{trendLabel[t.code]}</Text>
                      <Text font="label2" color="fgMuted">Bothering you {t.words}</Text>
                    </VStack>
                    <Icon name="caretRight" size="s" color="fgMuted" />
                  </HStack>
                </Pressable>
              ))}
            </VStack>
          </VStack>
        </InvertedThemeProvider>
      </FadeIn>

      {/* Four groups: one slim line per topic, so lines never hide each other */}
      {trendGroups.map((g, gi) => (
        <FadeIn key={g.id} delay={0.1 + gi * 0.05}>
          <VStack as="section" aria-label={g.title} background="bg" borderRadius={600} padding={3} gap={2}>
            <Text as="h2" font="title3">{g.title}</Text>
            <VStack gap={2}>
              {g.codes.map((code) => {
                const words = latestWords(checkIns, code);
                return (
                  <VStack key={code} gap={0.5}>
                    <Pressable
                      onClick={() => setOpen(code)}
                      borderRadius={300}
                      background="bg"
                      aria-label={`${trendLabel[code]}. ${words ? `Latest: ${words}.` : ''} See what you said.`}
                    >
                      <HStack gap={1} alignItems="center" width="100%">
                        <VStack gap={0} flexGrow={1} alignItems="flex-start">
                          <Text font="headline">{trendLabel[code]}</Text>
                          <Text font="label2" color="fgMuted">
                            {words ? `Latest: ${words}` : 'Not mentioned yet'}
                          </Text>
                        </VStack>
                        <Icon name="caretRight" size="s" color="fgMuted" />
                      </HStack>
                    </Pressable>
                    <WeekChart
                      title={`${trendLabel[code]}: how much it bothered you, week by week`}
                      lines={[{ id: code, label: trendLabel[code], data: series(checkIns, code), color: colors.accentDeep }]}
                      weeks={weeks}
                      periodWeeks={periodIdx}
                      height={88}
                    />
                  </VStack>
                );
              })}
            </VStack>
            <WeekAxis weeks={weeks} />
          </VStack>
        </FadeIn>
      ))}

      {/* Period strip on the same week axis */}
      <FadeIn delay={0.3}>
        <VStack as="section" aria-label="Periods" background="bg" borderRadius={600} padding={3} gap={2}>
          <VStack gap={0.5}>
            <Text as="h2" font="title3">Periods</Text>
            <Text font="label2" color="fgMuted">The faint orange lines on each chart mark these weeks.</Text>
          </VStack>
          <div style={{ display: 'grid', gridTemplateColumns: `${Y_LABEL_WIDTH}px 1fr` }} aria-hidden="true">
            <div />
            <div style={{ position: 'relative', height: 28 }}>
              <span style={{ position: 'absolute', left: INSET, right: INSET, top: 14, borderTop: '1px solid rgba(17,17,17,0.12)' }} />
              {periods.map((p, i) => (
                <span
                  key={p.date}
                  style={{
                    position: 'absolute',
                    top: 14,
                    left: weekX(i, periods.length),
                    transform: 'translate(-50%, -50%)',
                    width: p.started ? 16 : 6,
                    height: p.started ? 16 : 6,
                    borderRadius: 16,
                    background: p.started ? colors.accent : p.started === null ? colors.paper : 'rgba(17,17,17,0.25)',
                    border: p.started === null ? '1.5px solid rgba(17,17,17,0.3)' : 'none',
                  }}
                />
              ))}
            </div>
            <div />
            <div style={{ position: 'relative', height: 18 }}>
              {periods.map((p, i) =>
                p.started ? (
                  <span
                    key={p.date}
                    style={{
                      position: 'absolute',
                      left: weekX(i, periods.length),
                      transform: i === 0 ? 'none' : 'translateX(-50%)',
                      fontSize: 12,
                      color: colors.muted,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {weeks[i]}
                  </span>
                ) : null,
              )}
            </div>
          </div>
          <VStack gap={0.5}>
            {periods
              .filter((p) => p.started)
              .map((p) => (
                <Text key={p.date} font="body">
                  Started {p.startDate ? shortDate(p.startDate) : `before ${shortDate(p.date)}`}
                  {p.flow ? ` · ${capitalize(p.flow)} flow` : ''}
                </Text>
              ))}
            <Text font="label2" color="fgMuted">Big dot: a period started. Small dot: no new period. Hollow: it didn't come up.</Text>
          </VStack>
        </VStack>
      </FadeIn>

      {open && <MomentsTray code={open} checkIns={checkIns} onClose={() => setOpen(null)} />}
    </VStack>
  );
}
