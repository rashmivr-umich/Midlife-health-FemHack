// Bottom sheet: every time a topic came up, with the date and her exact words.
import { VStack } from '@coinbase/cds-web/layout';
import { Tray } from '@coinbase/cds-web/overlays/tray/Tray';
import { Text } from '@coinbase/cds-web/typography/Text';
import { useReducedMotion } from 'framer-motion';
import { Serif } from '../brand/Serif';
import { colors } from '../brand/tokens';
import type { CheckIn } from '../data/types';
import { moments, trendLabel, type TrendCode } from '../lib/trends';

const channelWords: Record<CheckIn['channel'], string> = { voice: 'Voice call', text: 'Text', app: 'In the app' };
const longDate = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

export function MomentsTray({ code, checkIns, onClose }: { code: TrendCode; checkIns: CheckIn[]; onClose: () => void }) {
  const reduce = useReducedMotion();
  const list = moments(checkIns, code);
  return (
    <Tray
      title={trendLabel[code]}
      onCloseComplete={onClose}
      reduceMotion={reduce ?? false}
      showHandleBar
      verticalDrawerPercentageOfView="75%"
    >
      <VStack gap={3} paddingBottom={3}>
        <Text font="body" color="fgMuted">
          {list.length === 0
            ? "This hasn't come up yet."
            : `Came up in ${list.length} check-in${list.length === 1 ? '' : 's'}. Here's what you said.`}
        </Text>
        {list.map((m) => (
          <VStack key={m.date} gap={1}>
            <Text font="label2" color="fgMuted">
              {longDate(m.date)} · {channelWords[m.channel]}
            </Text>
            {m.phrases.map((p) => (
              <div key={p} style={{ borderLeft: `3px solid ${colors.accent}`, paddingLeft: 12 }}>
                <Serif font="title3" italic>“{p}”</Serif>
              </div>
            ))}
            {m.note && <Text font="body">{m.note}</Text>}
          </VStack>
        ))}
      </VStack>
    </Tray>
  );
}
