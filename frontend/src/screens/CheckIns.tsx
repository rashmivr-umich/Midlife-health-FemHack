// Check-ins list: newest first. Date, how she checked in, a line of her words, up to 3 topics.
// Calm and scannable: no charts, no ratings.
import { useEffect, useState } from 'react';
import { Icon } from '@coinbase/cds-web/icons/Icon';
import { HStack, VStack } from '@coinbase/cds-web/layout';
import { Pressable } from '@coinbase/cds-web/system/Pressable';
import { Text } from '@coinbase/cds-web/typography/Text';
import { Serif } from '../brand/Serif';
import { FadeIn } from '../components/FadeIn';
import { TopicTag } from '../components/TopicTag';
import type { CheckIn } from '../data/types';
import { channelIcon, channelWords, listTags, longDate } from '../lib/checkins';
import { sortByDate } from '../lib/trends';
import { getHealthHistory } from '../services/health';

export function CheckIns({ onOpen }: { onOpen: (id: string) => void }) {
  const [checkIns, setCheckIns] = useState<CheckIn[] | null>(null);
  useEffect(() => {
    getHealthHistory().then((d) => setCheckIns(sortByDate(d.check_ins).reverse()));
  }, []);
  if (!checkIns) return null;

  return (
    <VStack as="main" gap={3} paddingX={2} paddingTop={6} paddingBottom={4}>
      <FadeIn>
        <VStack gap={0.5}>
          <Text as="h1" font="display3">Check-ins</Text>
          <Text font="body" color="fgMuted">Everything you've shared, in your own words.</Text>
        </VStack>
      </FadeIn>

      <FadeIn delay={0.06}>
        <VStack as="ul" aria-label="Your check-ins" background="bg" borderRadius={600} paddingX={2} paddingY={1} style={{ listStyle: 'none', margin: 0 }}>
          {checkIns.map((c, i) => {
            const tags = listTags(c);
            return (
              <li key={c.id}>
                <Pressable
                  onClick={() => onOpen(c.id)}
                  background="bg"
                  borderRadius={400}
                  aria-label={`${longDate(c.date)}, ${channelWords[c.channel]}. ${tags.join(', ')}. Open check-in.`}
                >
                  <VStack gap={1} paddingY={2} paddingX={1} width="100%" alignItems="stretch" borderedTop={i > 0}>
                    <HStack justifyContent="space-between" alignItems="center">
                      <Text font="headline">{longDate(c.date)}</Text>
                      <HStack gap={0.5} alignItems="center">
                        <Icon name={channelIcon[c.channel]} size="xs" color="fgMuted" />
                        <Text font="label2" color="fgMuted">{channelWords[c.channel]}</Text>
                      </HStack>
                    </HStack>
                    <Serif font="body" numberOfLines={1}>“{c.her_words}”</Serif>
                    {tags.length > 0 && (
                      <HStack gap={0.5} flexWrap="wrap">
                        {tags.map((t) => (
                          <TopicTag key={t}>{t}</TopicTag>
                        ))}
                      </HStack>
                    )}
                  </VStack>
                </Pressable>
              </li>
            );
          })}
        </VStack>
      </FadeIn>
    </VStack>
  );
}
