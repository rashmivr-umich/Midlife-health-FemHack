// Simple stand-in for screens coming in later phases.
import { IconButton } from '@coinbase/cds-web/buttons/IconButton';
import { VStack } from '@coinbase/cds-web/layout';
import { Text } from '@coinbase/cds-web/typography/Text';
import { FadeIn } from '../components/FadeIn';

export function Placeholder({ title, body, onBack }: { title: string; body: string; onBack?: () => void }) {
  return (
    <VStack as="main" gap={3} paddingX={2} paddingTop={onBack ? 2 : 6} paddingBottom={4}>
      {onBack && (
        <IconButton name="backArrow" accessibilityLabel="Back" variant="secondary" onClick={onBack} />
      )}
      <FadeIn>
        <VStack gap={1}>
          <Text as="h1" font="title1">{title}</Text>
          <Text font="body" color="fgMuted">{body}</Text>
        </VStack>
      </FadeIn>
    </VStack>
  );
}
