import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { AssaultHistory, RentCard, SiegeHistory, ZoneList } from '@/features/territory';
import { Screen } from '@/shared/components/screen';
import { Text } from '@/shared/components/ui/text';

export default function ZonesScreen() {
  // Zone touchée sur la carte (pictogramme d'alerte) : sa défense s'ouvre en tête de liste.
  const { zone } = useLocalSearchParams<{ zone?: string }>();
  return (
    <Screen>
      <RentCard />
      <ZoneList focusZoneId={zone} />
      <View className="gap-3">
        <Text variant="h4" role="heading">
          Sièges
        </Text>
        <SiegeHistory />
      </View>
      <AssaultHistory />
    </Screen>
  );
}
