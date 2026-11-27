import { View } from 'react-native';
import { HudBar } from '@/features/player';
import { TerritoryMap } from '@/features/territory';

/** Carte plein écran (docs/design/direction-artistique.md § 4.4) ; zones et historiques dans « Mes zones ». */
export default function MapScreen() {
  return (
    <View className="bg-background flex-1">
      <HudBar />
      <TerritoryMap />
    </View>
  );
}
