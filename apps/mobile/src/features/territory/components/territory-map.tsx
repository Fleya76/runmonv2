import type { TerritoryCell } from '@runmon/contracts';
import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import MapView, { Polygon } from 'react-native-maps';
import { QueryState } from '@/shared/components/query-state';
import { Text } from '@/shared/components/ui/text';
import { useColors } from '@/shared/lib/theme';
import { boxOfRegion, initialRegion, type MapRegion, withAlpha } from '../map-geometry';
import { useTerritoryCells, useZones } from '../territory-queries';
import { AssaultCard } from './assault-card';

/** Opacité du remplissage : plus pâle pour une zone protégée par un bouclier. */
const FILL_ALPHA = { open: 0.45, shielded: 0.2 } as const;

/** Affiche le point bleu seulement si la position est déjà autorisée : pas de demande ici. */
function useLocationAllowed(): boolean {
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    let mounted = true;
    void Location.getForegroundPermissionsAsync().then((permission) => {
      if (mounted) setAllowed(permission.granted);
    });
    return () => {
      mounted = false;
    };
  }, []);
  return allowed;
}

function TerritoryMapView({ start }: { start: MapRegion }) {
  const colors = useColors();
  const [region, setRegion] = useState(start);
  const box = boxOfRegion(region);
  const cells = useTerritoryCells(box);
  const showsUserLocation = useLocationAllowed();
  const [selectedH3, setSelectedH3] = useState<string | null>(null);
  // La cellule choisie, dans son état le plus récent (garnison, bouclier).
  const selected: TerritoryCell | null =
    cells.data?.items.find(
      (cell) => cell.h3 === selectedH3 && cell.owner === 'rival' && !cell.ally,
    ) ?? null;

  const notice = !box
    ? 'Zoomez pour voir les territoires.'
    : cells.error
      ? 'Territoires indisponibles pour le moment.'
      : cells.data?.truncated
        ? 'Trop de cellules ici : zoomez pour tout voir.'
        : null;

  return (
    <View className="gap-3">
      <View className="border-border h-96 overflow-hidden rounded-xl border">
        <MapView
          // MapView n'accepte pas de classe NativeWind : la taille passe par `style`.
          style={{ flex: 1 }}
          initialRegion={start}
          onRegionChangeComplete={setRegion}
          showsUserLocation={showsUserLocation}
          accessibilityLabel="Carte des territoires"
        >
          {cells.data?.items.map((cell) => {
            const color =
              cell.owner === 'mine'
                ? colors.primary
                : cell.ally
                  ? colors.success
                  : colors.destructive;
            return (
              <Polygon
                key={cell.h3}
                coordinates={cell.boundary.map((point) => ({
                  latitude: point.lat,
                  longitude: point.lon,
                }))}
                fillColor={withAlpha(color, cell.shielded ? FILL_ALPHA.shielded : FILL_ALPHA.open)}
                strokeColor={color}
                strokeWidth={cell.h3 === selectedH3 ? 3 : 1}
                tappable={cell.owner === 'rival' && !cell.ally}
                onPress={() => setSelectedH3(cell.h3)}
              />
            );
          })}
        </MapView>
        {notice ? (
          <View
            accessibilityLiveRegion="polite"
            className="bg-card absolute left-3 right-3 top-3 rounded-lg p-2"
          >
            <Text className="text-center text-sm">{notice}</Text>
          </View>
        ) : null}
      </View>
      {selected ? <AssaultCard cell={selected} onClose={() => setSelectedH3(null)} /> : null}
    </View>
  );
}

/** Carte des cellules : les vôtres et celles des rivaux, sans révéler qui ils sont. */
export function TerritoryMap() {
  const zones = useZones();
  if (zones.isPending) {
    return (
      <QueryState
        isPending
        error={null}
        onRetry={() => void zones.refetch()}
        loadingLabel="Chargement de la carte"
      />
    );
  }
  // Une erreur sur les zones n'empêche pas d'afficher la carte : on part de Paris.
  return <TerritoryMapView start={initialRegion(zones.data?.[0]?.center ?? null)} />;
}

export function MapLegend() {
  return (
    <View accessibilityRole="text" className="flex-row flex-wrap gap-4">
      <View className="flex-row items-center gap-2">
        <View className="bg-primary h-3 w-3 rounded-sm" />
        <Text variant="muted">Vos zones</Text>
      </View>
      <View className="flex-row items-center gap-2">
        <View className="bg-destructive h-3 w-3 rounded-sm" />
        <Text variant="muted">Zones rivales</Text>
      </View>
      <View className="flex-row items-center gap-2">
        <View className="bg-success h-3 w-3 rounded-sm" />
        <Text variant="muted">Zones alliées</Text>
      </View>
      <Text variant="muted">Teinte pâle : protégée par un bouclier</Text>
      <Text variant="muted">Touchez une zone rivale pour l’attaquer à distance</Text>
    </View>
  );
}
