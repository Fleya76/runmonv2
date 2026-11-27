import { useQueryClient } from '@tanstack/react-query';
import { type Href, useRouter } from 'expo-router';
import { type ComponentRef, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, useWindowDimensions, View } from 'react-native';
import { speciesInfo, useCreatures } from '@/features/creatures';
import { PendingDrops, usePendingDrops } from '@/features/drops';
import { MissionList, openRunMissions, useMissions } from '@/features/missions';
import { HudBar, usePlayer } from '@/features/player';
import { SiegesToPlay, useSieges } from '@/features/territory';
import { Badge } from '@/shared/components/badge';
import { GameIcon } from '@/shared/components/game-icon';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { ProgressBar } from '@/shared/components/progress-bar';
import { Text } from '@/shared/components/ui/text';
import { formatNumber } from '@/shared/lib/format';
import type { PixelIconName } from '@/shared/lib/pixel-art';
import { useColors } from '@/shared/lib/theme';
import {
  campMessage,
  type CampTarget,
  claimableCount,
  dayPhase,
  nextRunPanel,
  RUN_XP_EXAMPLE,
  streakLabel,
} from '../camp-text';
import { CampScene } from './camp-scene';
import { NextRunPanel } from './next-run-panel';

/** Sous cette hauteur d'écran, la scène et la créature sont réduites. */
const COMPACT_HEIGHT = 700;

type Section = 'missions' | 'drops' | 'sieges';

/** Module-level : l'heure n'est pas lue pendant le rendu. */
function currentPhase() {
  return dayPhase(new Date().getHours());
}

function QuickAction({
  icon,
  label,
  accessibilityLabel,
  count,
  alert,
  onPress,
}: {
  icon: PixelIconName;
  label: string;
  accessibilityLabel: string;
  count?: number;
  alert?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      className="flex-1 active:translate-y-1"
    >
      <PixelFrame variant="panel" raised contentClassName="items-center gap-1 px-1 py-2">
        <GameIcon name={icon} size={36} />
        <Text variant="small" className="text-paper">
          {label}
        </Text>
      </PixelFrame>
      <Badge count={count} alert={alert} />
    </Pressable>
  );
}

/**
 * Camp : le hub du jeu (docs/design/direction-artistique.md § 4.1). Une scène
 * vivante autour de la créature active, une bulle qui pointe vers l'action la plus
 * utile, les raccourcis, ce que rapporterait la prochaine sortie, puis les rencontres, quêtes et sièges.
 */
export function CampScreen() {
  const router = useRouter();
  const colors = useColors();
  const queryClient = useQueryClient();
  const { height } = useWindowDimensions();
  const [phase] = useState(currentPhase);
  const [refreshing, setRefreshing] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const offsets = useRef<Record<Section, number>>({ missions: 0, drops: 0, sieges: 0 });

  const { data: player } = usePlayer();
  const active = useCreatures().data?.find((creature) => creature.isActive);
  const drops = usePendingDrops().data ?? [];
  const { data: missions } = useMissions();
  const sieges =
    useSieges().data?.filter((siege) => siege.role === 'attacker' && siege.status === 'pending') ??
    [];

  const claimable = claimableCount(missions);
  const activeName = active ? speciesInfo(active.speciesId).name : '';
  const message = campMessage({
    drops: drops.length,
    claimable,
    sieges: sieges.length,
    active,
    activeName,
    run: player,
  });
  const panel = player
    ? nextRunPanel({ run: player, active, activeName, runMissions: openRunMissions(missions) })
    : null;

  const refresh = async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries();
    setRefreshing(false);
  };

  const scrollTo = (section: Section) =>
    scroll.current?.scrollTo({ y: Math.max(0, offsets.current[section] - 8), animated: true });

  const openActive = () => {
    if (!active) return;
    const href: Href = { pathname: '/creature/[creatureId]', params: { creatureId: active.id } };
    router.push(href);
  };

  const startRun = () => router.push('/run');

  const go = (target: CampTarget) => {
    if (target === 'creature') openActive();
    else if (target === 'run') startRun();
    else if (target) scrollTo(target);
  };

  return (
    <View className="bg-background flex-1">
      <HudBar />
      <ScrollView
        ref={scroll}
        contentContainerClassName="gap-4 pb-8"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refresh()}
            tintColor={colors.primary}
          />
        }
      >
        <CampScene
          phase={phase}
          compact={height < COMPACT_HEIGHT}
          activeSpeciesId={active?.speciesId ?? null}
          activeLabel={active ? `${activeName}, niveau ${active.level}, créature active` : ''}
          message={message}
          onBubblePress={() => go(message.target)}
          onCreaturePress={openActive}
          wildSpeciesId={drops[0]?.speciesId ?? null}
          onWildPress={() => scrollTo('drops')}
        />

        <View className="flex-row gap-3 px-4">
          <QuickAction
            icon="scroll"
            label="Quêtes"
            accessibilityLabel={
              claimable > 0 ? `Quêtes, ${claimable} récompenses à réclamer` : 'Quêtes'
            }
            alert={claimable > 0}
            onPress={() => scrollTo('missions')}
          />
          <QuickAction
            icon="paw"
            label="Rencontres"
            accessibilityLabel={
              drops.length > 0 ? `Rencontres, ${drops.length} en attente` : 'Rencontres'
            }
            count={drops.length}
            onPress={() => scrollTo('drops')}
          />
          <QuickAction
            icon="flag"
            label="Série"
            accessibilityLabel={player ? streakLabel(player) : 'Série'}
            count={player?.streakWeeks}
            onPress={() => router.push('/profile')}
          />
        </View>

        {panel ? (
          <View className="px-4">
            <NextRunPanel content={panel} onRun={startRun} />
          </View>
        ) : null}

        {player ? (
          <View className="gap-1 px-4">
            <View className="flex-row items-baseline justify-between">
              <Text variant="micro">XP du jour sans courir</Text>
              <Text variant="small" className="text-sky-light">
                {`${formatNumber(player.homeXp.today)} / ${formatNumber(player.homeXp.cap)}`}
              </Text>
            </View>
            <ProgressBar
              tone="xp"
              value={player.homeXp.cap > 0 ? player.homeXp.today / player.homeXp.cap : 0}
              label="XP du jour gagnée sans courir"
            />
            <Text variant="muted">{RUN_XP_EXAMPLE}</Text>
          </View>
        ) : null}

        <View
          className="px-4"
          onLayout={(event) => {
            offsets.current.drops = event.nativeEvent.layout.y;
          }}
        >
          <PendingDrops />
        </View>
        <View
          className="px-4"
          onLayout={(event) => {
            offsets.current.missions = event.nativeEvent.layout.y;
          }}
        >
          <MissionList />
        </View>
        <View
          className="px-4"
          onLayout={(event) => {
            offsets.current.sieges = event.nativeEvent.layout.y;
          }}
        >
          <SiegesToPlay />
        </View>
      </ScrollView>
    </View>
  );
}
