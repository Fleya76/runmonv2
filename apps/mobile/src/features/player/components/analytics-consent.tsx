import { View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { Choice } from '@/shared/components/choice';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { describeApiError } from '@/shared/lib/form-errors';
import { useAnalyticsConsent, usePlayer } from '../player-queries';

export const ANALYTICS_EXPLANATION =
  'RunMon note seulement les jours où vous ouvrez l’app, pour savoir si le jeu donne envie de revenir. Ni position, ni sortie, ni revente. Modifiable à tout moment dans le profil.';

/** Question posée une fois sur le Camp, tant que le joueur n'a pas répondu. */
export function AnalyticsConsentCard() {
  const { data: player } = usePlayer();
  const consent = useAnalyticsConsent();
  if (!player || player.analyticsConsent !== null) return null;
  return (
    <View className="px-4">
      <PixelFrame variant="panel" raised contentClassName="gap-3 p-4">
        <Text variant="label" className="text-paper">
          Aider RunMon à s’améliorer ?
        </Text>
        <Text variant="muted">{ANALYTICS_EXPLANATION}</Text>
        {consent.isError ? <Banner tone="error" message={describeApiError(consent.error)} /> : null}
        <View className="flex-row gap-3">
          <Button
            className="flex-1"
            pending={consent.isPending && consent.variables}
            disabled={consent.isPending}
            onPress={() => consent.mutate(true)}
          >
            <Text>Oui</Text>
          </Button>
          <Button
            className="flex-1"
            variant="secondary"
            pending={consent.isPending && !consent.variables}
            disabled={consent.isPending}
            onPress={() => consent.mutate(false)}
          >
            <Text>Non merci</Text>
          </Button>
        </View>
      </PixelFrame>
    </View>
  );
}

/** Interrupteur du profil : l'accord se retire comme il se donne. */
export function AnalyticsConsentToggle({ enabled }: { enabled: boolean }) {
  const consent = useAnalyticsConsent();
  return (
    <View className="gap-2">
      <Choice
        role="switch"
        label="Mesure de rétention"
        selected={enabled}
        disabled={consent.isPending}
        onPress={() => consent.mutate(!enabled)}
      />
      {consent.isError ? <Banner tone="error" message={describeApiError(consent.error)} /> : null}
      <Text variant="muted">{ANALYTICS_EXPLANATION}</Text>
    </View>
  );
}
