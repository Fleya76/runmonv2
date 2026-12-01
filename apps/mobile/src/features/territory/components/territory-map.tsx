import type { TerritoryCell } from '@runmon/contracts';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import MapView, { Polygon } from 'react-native-maps';
import { GameIcon } from '@/shared/components/game-icon';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { QueryState } from '@/shared/components/query-state';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { pixelColors } from '@/shared/lib/theme';
import { cn } from '@/shared/lib/utils';
import {
  boxOfRegion,
  farFromPilot,
  initialRegion,
  type MapRegion,
  PILOT_CITY,
  withAlpha,
} from '../map-geometry';
import { GAME_MAP_STYLE } from '../map-style';
import {
  showsZoneMarkers,
  type ZoneMarker as ZoneMarkerData,
  zoneMarkers,
  zoneState,
} from '../map-zones';
import { useTerritoryCells, useZones } from '../territory-queries';
import { mapNotice } from '../territory-text';
import { AssaultCard } from './assault-card';
import { RentButton } from './rent-card';
import { ZoneMarker } from './zone-marker';

/**
 * Remplissage plein : un défenseur à battre. Presque vide (contour seul) : la zone se
 * prend en courant. Le bouclier, lui, ne se lit qu'au contour en tirets.
 */
const FILL_ALPHA = { defended: 0.4, open: 0.06 } as const;

/** Vos zones en bleu, alliées en vert, rivales en rouge (docs/design § 2.1). */
const OWNER_COLORS = {
  mine: pixelColors.sky,
  ally: pixelColors.leaf,
  rival: pixelColors.ruby,
} as const;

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

function LegendSwatch({ className, label }: { className: string; label: string }) {
  return (
    <View className="flex-row items-center gap-2">
      <View className={cn('h-4 w-4 border-2', className)} />
      <Text variant="small" className="text-paper">
        {label}
      </Text>
    </View>
  );
}

/**
 * Légende de la carte, derrière le bouton « ? » : les trois couleurs d'abord, les
 * symboles et les règles ensuite, à la demande.
 */
export function MapLegend() {
  const [more, setMore] = useState(false);
  return (
    <View accessibilityRole="text" className="gap-2">
      <LegendSwatch className="border-night-950 bg-sky" label="Vos zones" />
      <LegendSwatch className="border-night-950 bg-leaf" label="Zones alliées" />
      <LegendSwatch className="border-night-950 bg-ruby" label="Zones rivales" />
      <Text variant="muted">Courez au moins 150 m dans un hexagone pour le prendre.</Text>
      {more ? (
        <>
          <LegendSwatch
            className="border-stone bg-stone"
            label="Pleine : défendue par une créature"
          />
          <LegendSwatch
            className="border-stone"
            label="Creuse : se prend en courant, sans combat"
          />
          <View className="flex-row items-center gap-2">
            <GameIcon name="shield" size={24} />
            <Text variant="small" className="text-paper flex-1">
              Défenseur à battre ; la barre montre la garnison.
            </Text>
          </View>
          <View className="flex-row items-center gap-2">
            <GameIcon name="shoe" size={24} />
            <Text variant="small" className="text-paper flex-1">
              Sans défenseur ou garnison tombée : traversez-la en courant.
            </Text>
          </View>
          <View className="flex-row items-center gap-2">
            <GameIcon name="alert" size={24} />
            <Text variant="small" className="text-paper flex-1">
              Une de vos zones à renforcer : touchez pour changer sa défense.
            </Text>
          </View>
          <Text variant="muted">Contour en tirets : protégée par un bouclier.</Text>
          <Text variant="muted">
            Traversez 30 % d’une zone rivale pour l’assiéger. Touchez une zone rivale pour
            l’attaquer à distance.
          </Text>
        </>
      ) : null}
      <Button
        variant="link"
        accessibilityState={{ expanded: more }}
        onPress={() => setMore((open) => !open)}
      >
        <Text>{more ? 'Moins de détails' : 'Plus de détails'}</Text>
      </Button>
    </View>
  );
}

function TerritoryMapView({ start, hasZone }: { start: MapRegion; hasZone: boolean }) {
  const router = useRouter();
  const map = useRef<MapView>(null);
  const [region, setRegion] = useState(start);
  const [helpOpen, setHelpOpen] = useState(false);
  const box = boxOfRegion(region);
  const cells = useTerritoryCells(box);
  const showsUserLocation = useLocationAllowed();
  const [selectedH3, setSelectedH3] = useState<string | null>(null);
  const markers = useMemo(() => zoneMarkers(cells.data?.items ?? []), [cells.data]);
  const showMarkers = showsZoneMarkers(region);

  const onMarkerPress = (marker: ZoneMarkerData) => {
    if (marker.side === 'mine') {
      router.push({ pathname: '/zones', params: { zone: marker.zoneId } });
    } else if (marker.side === 'rival') {
      setSelectedH3(marker.h3);
    }
  };
  // La cellule choisie, dans son état le plus récent (garnison, bouclier).
  const selected: TerritoryCell | null =
    cells.data?.items.find(
      (cell) => cell.h3 === selectedH3 && cell.owner === 'rival' && !cell.ally,
    ) ?? null;

  // Sans zone, la carte part de la ville pilote ; si la position est déjà permise,
  // elle rejoint le joueur (aucune demande d'autorisation ici).
  useEffect(() => {
    if (hasZone || !showsUserLocation) return;
    void Location.getLastKnownPositionAsync().then((position) => {
      if (!position) return;
      map.current?.animateToRegion(
        initialRegion({ lat: position.coords.latitude, lon: position.coords.longitude }),
      );
    });
  }, [hasZone, showsUserLocation]);

  const empty = cells.data !== undefined && cells.data.items.length === 0;
  const notice = mapNotice({
    zoomedOut: !box,
    error: Boolean(cells.error),
    truncated: Boolean(cells.data?.truncated),
    empty,
  });
  const showPilot = empty && farFromPilot(region);

  return (
    <View className="flex-1">
      <MapView
        ref={map}
        // MapView n'accepte pas de classe NativeWind : la taille passe par `style`.
        style={{ flex: 1 }}
        initialRegion={start}
        onRegionChangeComplete={setRegion}
        showsUserLocation={showsUserLocation}
        customMapStyle={GAME_MAP_STYLE}
        userInterfaceStyle="dark"
        showsPointsOfInterests={false}
        toolbarEnabled={false}
        accessibilityLabel="Carte des territoires"
      >
        {cells.data?.items.map((cell) => {
          const color =
            cell.owner === 'mine'
              ? OWNER_COLORS.mine
              : cell.ally
                ? OWNER_COLORS.ally
                : OWNER_COLORS.rival;
          const isSelected = cell.h3 === selectedH3;
          return (
            <Polygon
              key={cell.h3}
              coordinates={cell.boundary.map((point) => ({
                latitude: point.lat,
                longitude: point.lon,
              }))}
              fillColor={withAlpha(color, FILL_ALPHA[zoneState(cell)])}
              strokeColor={isSelected ? pixelColors.gold : color}
              strokeWidth={isSelected ? 4 : 2}
              lineDashPattern={cell.shielded ? [6, 4] : undefined}
              tappable={cell.owner === 'rival' && !cell.ally}
              onPress={() => setSelectedH3(cell.h3)}
            />
          );
        })}
        {showMarkers
          ? markers.map((marker) => (
              <ZoneMarker
                key={marker.zoneId}
                marker={marker}
                onPress={marker.side === 'ally' ? undefined : onMarkerPress}
              />
            ))
          : null}
      </MapView>

      <View className="absolute left-3 right-3 top-3 gap-2" pointerEvents="box-none">
        <View className="flex-row items-start gap-2" pointerEvents="box-none">
          <RentButton />
          <View className="flex-1" pointerEvents="none" />
          <Button
            variant="secondary"
            size="icon"
            accessibilityLabel={helpOpen ? 'Masquer la légende' : 'Légende et règles de la carte'}
            accessibilityState={{ expanded: helpOpen }}
            onPress={() => setHelpOpen((open) => !open)}
          >
            <Text className="font-pixel-bold text-lg">?</Text>
          </Button>
          <Button variant="secondary" onPress={() => router.push('/zones')}>
            <Text>Mes zones</Text>
          </Button>
        </View>
        {notice ? (
          <PixelFrame
            variant="paper"
            accessibilityLiveRegion="polite"
            contentClassName="items-center gap-2 px-3 py-2"
          >
            <Text className="text-ink text-center text-sm">{notice}</Text>
            {showPilot ? (
              <Button
                variant="secondary"
                size="sm"
                onPress={() => map.current?.animateToRegion(initialRegion(null))}
              >
                <Text>{`Voir ${PILOT_CITY.name}, ville pilote`}</Text>
              </Button>
            ) : null}
          </PixelFrame>
        ) : null}
        {helpOpen ? (
          <PixelFrame variant="panel" raised contentClassName="p-3">
            <MapLegend />
          </PixelFrame>
        ) : null}
      </View>

      {selected ? (
        <View className="absolute bottom-3 left-3 right-3">
          <AssaultCard cell={selected} onClose={() => setSelectedH3(null)} />
        </View>
      ) : null}
    </View>
  );
}

/** Carte des cellules en plein écran : les vôtres et celles des rivaux, sans révéler qui ils sont. */
export function TerritoryMap() {
  const zones = useZones();
  if (zones.isPending) {
    return (
      <View className="flex-1 justify-center p-4">
        <QueryState
          isPending
          error={null}
          onRetry={() => void zones.refetch()}
          loadingLabel="Chargement de la carte"
        />
      </View>
    );
  }
  // Une erreur sur les zones n'empêche pas d'afficher la carte : on part de la ville pilote.
  const center = zones.data?.[0]?.center ?? null;
  return <TerritoryMapView start={initialRegion(center)} hasZone={center !== null} />;
}
