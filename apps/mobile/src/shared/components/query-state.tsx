import { ActivityIndicator, View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { commonMessages } from '@/shared/i18n/common';
import { useMessages } from '@/shared/i18n/messages';
import { describeApiError } from '@/shared/lib/form-errors';
import { useColors } from '@/shared/lib/theme';

/** États « chargement » et « erreur avec Réessayer » communs aux écrans de données. */
export function QueryState({
  isPending,
  error,
  onRetry,
  loadingLabel,
}: {
  isPending: boolean;
  error: unknown;
  onRetry: () => void;
  loadingLabel: string;
}) {
  const colors = useColors();
  const t = useMessages(commonMessages);
  if (isPending) {
    return (
      <View className="items-center p-6">
        <ActivityIndicator accessibilityLabel={loadingLabel} color={colors.primary} />
      </View>
    );
  }
  return (
    <View className="gap-4">
      <Banner tone="error" message={describeApiError(error)} />
      <Button variant="secondary" onPress={onRetry}>
        <Text>{t.retry}</Text>
      </Button>
    </View>
  );
}
