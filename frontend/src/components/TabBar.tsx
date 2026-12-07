import { Icon } from '@coinbase/cds-web/icons/Icon';
import { HStack, VStack } from '@coinbase/cds-web/layout';
import { Pressable } from '@coinbase/cds-web/system/Pressable';
import { Text } from '@coinbase/cds-web/typography/Text';
import type { IconName } from '@coinbase/cds-common/types/IconName';

/** Space screens leave at the bottom so the floating tab bar never covers content. */
export const TAB_BAR_SPACE = 112;

export type Tab = 'home' | 'trends' | 'checkins' | 'profile';

const tabs: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'trends', label: 'Trends', icon: 'chartLine' },
  { id: 'checkins', label: 'Check-ins', icon: 'chatBubble' },
  { id: 'profile', label: 'Profile', icon: 'profile' },
];

export function TabBar({ active, onChange }: { active: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav
      aria-label="Main"
      style={{
        position: 'fixed',
        bottom: 0,
        left: '50%',
        transform: 'translateX(-50%)',
        width: '100%',
        maxWidth: 390,
        padding: '0 16px 16px',
        zIndex: 10,
      }}
    >
      <HStack
        background="bg"
        borderRadius={1000}
        padding={0.5}
        justifyContent="space-between"
        elevation={1}
      >
        {tabs.map((t) => {
          const isActive = t.id === active;
          return (
            <Pressable
              key={t.id}
              aria-current={isActive ? 'page' : undefined}
              background={isActive ? 'bgAlternate' : 'bg'}
              borderRadius={1000}
              onClick={() => onChange(t.id)}
              style={{ flex: 1 }}
            >
              <VStack alignItems="center" gap={0.5} paddingY={1} width="100%">
                <Icon name={t.icon} size="s" active={isActive} color={isActive ? 'fg' : 'fgMuted'} />
                <Text font="label1" color={isActive ? 'fg' : 'fgMuted'}>
                  {t.label}
                </Text>
              </VStack>
            </Pressable>
          );
        })}
      </HStack>
    </nav>
  );
}
