import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { AssaultHistory, RentCard, SiegeHistory, ZoneList } from '@/features/territory';
import { Screen } from '@/shared/components/screen';
import { Text } from '@/shared/components/ui/text';
import { useMessages } from '@/shared/i18n/messages';
import { navigationMessages } from '@/shared/i18n/navigation';

export default function ZonesScreen() {
  // Zone touchée sur la carte (pictogramme d'alerte) : sa défense s'ouvre en tête de liste.
  const { zone } = useLocalSearchParams<{ zone?: string }>();
  const t = useMessages(navigationMessages);
  return (
    <Screen>
      <RentCard />
      <ZoneList focusZoneId={zone} />
      <View className="gap-3">
        <Text variant="h4" role="heading">
          {t.sieges}
        </Text>
        <SiegeHistory />
      </View>
      <AssaultHistory />
    </Screen>
  );
}
