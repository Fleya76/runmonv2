import { NOTIFICATION_CATEGORIES, type NotificationCategory } from '@runmon/contracts';
import { Linking, View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { QueryState } from '@/shared/components/query-state';
import { Choice } from '@/shared/components/choice';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { describeApiError } from '@/shared/lib/form-errors';
import {
  useNotificationSettings,
  useUpdateNotificationSettings,
} from '../notification-settings-queries';
import { usePushBlocked } from '../use-push-blocked';

/** Ce que chaque catégorie notifie (notices de l'API, `notifications/domain/notices.ts`). */
const CATEGORIES: Record<NotificationCategory, { label: string; detail: string }> = {
  battles: {
    label: 'Duels et défis',
    detail: 'Votre défense affrontée en duel, un défi d’un membre de l’équipe.',
  },
  territory: {
    label: 'Territoire',
    detail: 'Zone perdue, siège repoussé, garnison entamée.',
  },
  crew: { label: 'Équipe', detail: 'Boss de la semaine vaincu, exclusion de l’équipe.' },
  imports: { label: 'Imports Strava', detail: 'Une sortie Strava vient d’être importée.' },
  reminders: { label: 'Rappels', detail: 'Série en danger, créature reposée.' },
};

/** Catégories de notifications reçues (ADR 0033), une par interrupteur. */
export function NotificationSettingsPanel() {
  const { data: settings, error, isPending, refetch } = useNotificationSettings();
  const update = useUpdateNotificationSettings();
  const blocked = usePushBlocked();

  if (!settings) {
    return (
      <QueryState
        isPending={isPending}
        error={error}
        onRetry={() => void refetch()}
        loadingLabel="Chargement des notifications"
      />
    );
  }
  return (
    <View className="gap-2">
      <Text variant="h4" role="heading">
        Notifications
      </Text>
      {blocked ? (
        <View className="gap-3">
          <Banner
            tone="warning"
            message="Les notifications de RunMon sont coupées sur ce téléphone : rien n’arrivera tant qu’elles le restent."
          />
          <Button variant="secondary" onPress={() => void Linking.openSettings()}>
            <Text>Ouvrir les réglages</Text>
          </Button>
        </View>
      ) : null}
      {update.isError ? <Banner tone="error" message={describeApiError(update.error)} /> : null}
      {NOTIFICATION_CATEGORIES.map((category) => (
        <Choice
          key={category}
          role="switch"
          label={CATEGORIES[category].label}
          detail={CATEGORIES[category].detail}
          selected={settings[category]}
          disabled={update.isPending}
          onPress={() => update.mutate({ ...settings, [category]: !settings[category] })}
        />
      ))}
    </View>
  );
}
