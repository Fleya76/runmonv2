import { NOTIFICATION_CATEGORIES, type NotificationCategory } from '@runmon/contracts';
import { View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { QueryState } from '@/shared/components/query-state';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { describeApiError } from '@/shared/lib/form-errors';
import {
  useNotificationSettings,
  useUpdateNotificationSettings,
} from '../notification-settings-queries';

const LABELS: Record<NotificationCategory, string> = {
  battles: 'Duels et défis',
  territory: 'Zones, sièges et garnisons',
  crew: 'Équipe',
  imports: 'Sorties Strava importées',
  reminders: 'Rappels : série en danger, créature reposée',
};

/** Catégories de notifications reçues (ADR 0033), une par interrupteur. */
export function NotificationSettingsPanel() {
  const { data: settings, error, isPending, refetch } = useNotificationSettings();
  const update = useUpdateNotificationSettings();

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
      {update.isError ? <Banner tone="error" message={describeApiError(update.error)} /> : null}
      {NOTIFICATION_CATEGORIES.map((category) => (
        <Button
          key={category}
          variant="secondary"
          accessibilityRole="switch"
          accessibilityState={{ checked: settings[category], disabled: update.isPending }}
          disabled={update.isPending}
          onPress={() => update.mutate({ ...settings, [category]: !settings[category] })}
        >
          <Text>{`${LABELS[category]} : ${settings[category] ? 'oui' : 'non'}`}</Text>
        </Button>
      ))}
    </View>
  );
}
