import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Marker } from 'react-native-maps';
import { GameIcon } from '@/shared/components/game-icon';
import { cn } from '@/shared/lib/utils';
import { LOW_GARRISON, type ZoneMarker as ZoneMarkerData, zoneMarkerLabel } from '../map-zones';

/**
 * Le rendu d'une vue personnalisée de marqueur est figé en image après coup : on le suit
 * le temps que le SVG se dessine, puis on arrête (sinon la carte rame avec beaucoup de zones).
 */
const TRACKING_MS = 500;

function useTracksViewChanges(signature: string): boolean {
  // Dernier rendu figé : tant qu'il diffère de l'affichage actuel, on suit les changements.
  const [settled, setSettled] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(signature), TRACKING_MS);
    return () => clearTimeout(timer);
  }, [signature]);
  return settled !== signature;
}

const RING = {
  mine: 'border-sky',
  ally: 'border-leaf',
  rival: 'border-ruby',
} as const;

function GarrisonBar({ garrison }: { garrison: number }) {
  return (
    <View className="bg-night-950 h-1.5 w-8 border border-night-950">
      <View
        className={cn('h-full', garrison <= LOW_GARRISON ? 'bg-ruby' : 'bg-leaf')}
        // Largeur proportionnelle à la garnison : aucune classe ne l'exprime.
        style={{ width: `${Math.min(100, Math.max(0, garrison))}%` }}
      />
    </View>
  );
}

/**
 * Pictogramme d'une zone : bouclier si elle a un défenseur à battre, chaussure si elle se
 * prend en courant, alerte sur vos zones à renforcer. Jamais l'espèce du défenseur.
 */
export function ZoneMarker({
  marker,
  onPress,
}: {
  marker: ZoneMarkerData;
  onPress?: (marker: ZoneMarkerData) => void;
}) {
  const icon = marker.alert ? 'alert' : marker.state === 'defended' ? 'shield' : 'shoe';
  const tracks = useTracksViewChanges(`${icon}:${marker.garrison}:${marker.side}`);

  return (
    <Marker
      coordinate={marker.coordinate}
      anchor={{ x: 0.5, y: 0.5 }}
      tracksViewChanges={tracks}
      onPress={onPress ? () => onPress(marker) : undefined}
      tappable={Boolean(onPress)}
      accessibilityLabel={zoneMarkerLabel(marker)}
    >
      {/* Marge transparente : la zone de toucher atteint 44 dp autour du pictogramme de 32 dp. */}
      <View className="items-center gap-0.5 p-1.5">
        <View className={cn('bg-night-900 border-2 p-0.5', RING[marker.side])}>
          <GameIcon name={icon} size={24} />
        </View>
        {marker.state === 'defended' ? <GarrisonBar garrison={marker.garrison} /> : null}
      </View>
    </Marker>
  );
}
