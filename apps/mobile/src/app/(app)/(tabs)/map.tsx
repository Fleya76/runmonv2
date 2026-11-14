import { useRouter } from 'expo-router';
import { View } from 'react-native';
import {
  AssaultHistory,
  MapLegend,
  RentCard,
  SiegeHistory,
  TerritoryMap,
} from '@/features/territory';
import { Screen } from '@/shared/components/screen';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';

export default function MapScreen() {
  const router = useRouter();
  return (
    <Screen>
      <Text variant="muted">
        Courez au moins 150 m dans un hexagone pour le prendre. Traversez 30 % d’une zone rivale
        pour l’assiéger.
      </Text>
      <TerritoryMap />
      <MapLegend />
      <RentCard />
      <Button variant="outline" onPress={() => router.push('/zones')}>
        <Text>Mes zones et leurs défenseurs</Text>
      </Button>
      <View className="gap-3">
        <Text variant="large" role="heading">
          Sièges
        </Text>
        <SiegeHistory />
      </View>
      <AssaultHistory />
    </Screen>
  );
}
