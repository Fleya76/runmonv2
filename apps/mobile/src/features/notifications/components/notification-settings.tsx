import { NOTIFICATION_CATEGORIES } from '@runmon/contracts';
import { Linking, View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { QueryState } from '@/shared/components/query-state';
import { Choice } from '@/shared/components/choice';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { useMessages } from '@/shared/i18n/messages';
import { describeApiError } from '@/shared/lib/form-errors';
import { notificationMessages } from '../i18n';
import {
  useNotificationSettings,
  useUpdateNotificationSettings,
} from '../notification-settings-queries';
import { usePushBlocked } from '../use-push-blocked';

/** Catégories de notifications reçues (ADR 0033), une par interrupteur. */
export function NotificationSettingsPanel() {
  const { data: settings, error, isPending, refetch } = useNotificationSettings();
  const update = useUpdateNotificationSettings();
  const blocked = usePushBlocked();
  const t = useMessages(notificationMessages);

  if (!settings) {
    return (
      <QueryState
        isPending={isPending}
        error={error}
        onRetry={() => void refetch()}
        loadingLabel={t.loading}
      />
    );
  }
  return (
    <View className="gap-2">
      <Text variant="h4" role="heading">
        {t.title}
      </Text>
      {blocked ? (
        <View className="gap-3">
          <Banner tone="warning" message={t.blocked} />
          <Button variant="secondary" onPress={() => void Linking.openSettings()}>
            <Text>{t.openSettings}</Text>
          </Button>
        </View>
      ) : null}
      {update.isError ? <Banner tone="error" message={describeApiError(update.error)} /> : null}
      {NOTIFICATION_CATEGORIES.map((category) => (
        <Choice
          key={category}
          role="switch"
          label={t.categories[category].label}
          detail={t.categories[category].detail}
          selected={settings[category]}
          disabled={update.isPending}
          onPress={() => update.mutate({ ...settings, [category]: !settings[category] })}
        />
      ))}
    </View>
  );
}
