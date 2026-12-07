// Profile: Notifications and Privacy & data. Design only for now: toggles are saved on the device
// but nothing is sent; "Connect calendar", "Download my data" and "Delete my data" show a short
// "coming soon" note and never pretend to work.
import { useState } from 'react';
import { Switch } from '@coinbase/cds-web/controls/Switch';
import { Icon } from '@coinbase/cds-web/icons/Icon';
import { HStack, VStack } from '@coinbase/cds-web/layout';
import { Pressable } from '@coinbase/cds-web/system/Pressable';
import { Text } from '@coinbase/cds-web/typography/Text';
import type { IconName } from '@coinbase/cds-common/types/IconName';
import { notifyItems, setNotify, useNotify } from '../lib/notifications';
import { StatusPill } from './StatusPill';

/** A row that only explains it isn't ready yet. */
function SoonRow({ icon, title, note, first = false }: { icon: IconName; title: string; note: string; first?: boolean }) {
  const [shown, setShown] = useState(false);
  return (
    <VStack gap={0.5} borderedTop={!first}>
      <Pressable onClick={() => setShown((x) => !x)} background="bg" style={{ width: '100%' }} aria-expanded={shown} aria-label={`${title}. Coming soon.`}>
        <HStack gap={1.5} alignItems="center" paddingY={2} width="100%">
          <Icon name={icon} size="s" color="fg" />
          <Text font="headline" style={{ flex: 1, textAlign: 'left' }}>{title}</Text>
          <StatusPill word="Coming soon" />
        </HStack>
      </Pressable>
      {shown && (
        <Text font="label2" color="fgMuted" role="status" style={{ paddingBottom: 16 }}>
          {note}
        </Text>
      )}
    </VStack>
  );
}

export function Notifications() {
  const on = useNotify();
  return (
    <VStack as="section" aria-labelledby="notify-title" background="bg" borderRadius={600} paddingX={3} paddingY={2}>
      <Text as="h2" font="title3" id="notify-title">Notifications</Text>
      {notifyItems.map((n) => (
        <VStack key={n.key} borderedTop paddingY={1.5} gap={0.25}>
          <HStack justifyContent="space-between" alignItems="center" gap={2}>
            <VStack gap={0}>
              <Text font="headline">{n.label}</Text>
              <Text font="label2" color="fgMuted">{n.description}</Text>
            </VStack>
            <Switch checked={on[n.key]} onChange={() => setNotify(n.key, !on[n.key])} accessibilityLabel={n.label} />
          </HStack>
          {n.key === 'appointments' && (
            <SoonRow first icon="calendar" title="Connect calendar" note="Coming soon. I'll be able to see your appointments and remind you to prep your notes. Nothing is connected yet." />
          )}
        </VStack>
      ))}
    </VStack>
  );
}

export function PrivacyData() {
  return (
    <VStack as="section" aria-labelledby="privacy-title" background="bg" borderRadius={600} paddingX={3} paddingY={2}>
      <Text as="h2" font="title3" id="privacy-title" style={{ paddingBottom: 8 }}>Privacy & data</Text>
      <Text font="label2" color="fgMuted" style={{ paddingBottom: 8 }}>Your data is yours. Soon you'll be able to take it with you or erase it here.</Text>
      <SoonRow icon="download" title="Download my data" note="Coming soon. Nothing has been downloaded." />
      <SoonRow icon="trashCan" title="Delete my data" note="Coming soon. Nothing has been deleted." />
    </VStack>
  );
}
