import { View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { Choice } from '@/shared/components/choice';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { useMessages } from '@/shared/i18n/messages';
import { describeApiError } from '@/shared/lib/form-errors';
import { playerMessages } from '../i18n';
import { useAnalyticsConsent, usePlayer } from '../player-queries';

/** Question posée une fois sur le Camp, tant que le joueur n'a pas répondu. */
export function AnalyticsConsentCard() {
  const { data: player } = usePlayer();
  const consent = useAnalyticsConsent();
  const t = useMessages(playerMessages).analytics;
  if (!player || player.analyticsConsent !== null) return null;
  return (
    <View className="px-4">
      <PixelFrame variant="panel" raised contentClassName="gap-3 p-4">
        <Text variant="label" className="text-paper">
          {t.question}
        </Text>
        <Text variant="muted">{t.explanation}</Text>
        {consent.isError ? <Banner tone="error" message={describeApiError(consent.error)} /> : null}
        <View className="flex-row gap-3">
          <Button
            className="flex-1"
            pending={consent.isPending && consent.variables}
            disabled={consent.isPending}
            onPress={() => consent.mutate(true)}
          >
            <Text>{t.yes}</Text>
          </Button>
          <Button
            className="flex-1"
            variant="secondary"
            pending={consent.isPending && !consent.variables}
            disabled={consent.isPending}
            onPress={() => consent.mutate(false)}
          >
            <Text>{t.no}</Text>
          </Button>
        </View>
      </PixelFrame>
    </View>
  );
}

/** Interrupteur du profil : l'accord se retire comme il se donne. */
export function AnalyticsConsentToggle({ enabled }: { enabled: boolean }) {
  const consent = useAnalyticsConsent();
  const t = useMessages(playerMessages).analytics;
  return (
    <View className="gap-2">
      <Choice
        role="switch"
        label={t.toggle}
        selected={enabled}
        disabled={consent.isPending}
        onPress={() => consent.mutate(!enabled)}
      />
      {consent.isError ? <Banner tone="error" message={describeApiError(consent.error)} /> : null}
      <Text variant="muted">{t.explanation}</Text>
    </View>
  );
}
