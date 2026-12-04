import { useQueryClient } from '@tanstack/react-query';
import { type Href, useFocusEffect, useRouter } from 'expo-router';
import { type ComponentRef, useCallback, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, useWindowDimensions, View } from 'react-native';
import { speciesInfo, useCreatures } from '@/features/creatures';
import { PendingDrops, usePendingDrops } from '@/features/drops';
import { MissionList, openRunMissions, useMissions } from '@/features/missions';
import { AnalyticsConsentCard, HudBar, usePlayer } from '@/features/player';
import { hasSavedRun } from '@/features/run';
import { SiegesToPlay, useSieges } from '@/features/territory';
import { Badge } from '@/shared/components/badge';
import { Button } from '@/shared/components/ui/button';
import { GameIcon } from '@/shared/components/game-icon';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { QueryState } from '@/shared/components/query-state';
import { Text } from '@/shared/components/ui/text';
import { useMessages } from '@/shared/i18n/messages';
import type { PixelIconName } from '@/shared/lib/pixel-art';
import { useColors } from '@/shared/lib/theme';
import {
  CALM_DROPS,
  campMessage,
  type CampTarget,
  claimableCount,
  dayPhase,
  homeXpText,
  importInvite,
  isFirstVisit,
  nextRunPanel,
  questsLabel,
  runXpExample,
  showImportInvite,
  streakLabel,
} from '../camp-text';
import { campMessages } from '../i18n';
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
  calm,
  onPress,
}: {
  icon: PixelIconName;
  label: string;
  accessibilityLabel: string;
  count?: number;
  alert?: boolean;
  /** Compte sans urgence (arriéré) : pastille sombre. */
  calm?: boolean;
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
        <Text
          variant="small"
          className="text-paper"
          numberOfLines={1}
          // Quatre tuiles sur un petit écran : le libellé rétrécit plutôt que de passer à la ligne.
          adjustsFontSizeToFit
          minimumFontScale={0.8}
        >
          {label}
        </Text>
      </PixelFrame>
      <Badge count={count} alert={alert} calm={calm} />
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
  const t = useMessages(campMessages);
  const colors = useColors();
  const queryClient = useQueryClient();
  const { height } = useWindowDimensions();
  const [phase] = useState(currentPhase);
  const [refreshing, setRefreshing] = useState(false);
  // Sortie interrompue (application tuée pendant l'enregistrement) : relue à chaque retour au Camp.
  const [savedRun, setSavedRun] = useState(false);
  useFocusEffect(useCallback(() => setSavedRun(hasSavedRun()), []));
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const offsets = useRef<Record<Section, number>>({ missions: 0, drops: 0, sieges: 0 });

  const playerQuery = usePlayer();
  const creaturesQuery = useCreatures();
  const dropsQuery = usePendingDrops();
  const player = playerQuery.data;
  const active = creaturesQuery.data?.find((creature) => creature.isActive);
  const drops = dropsQuery.data ?? [];
  // Le cœur du Camp (joueur, créatures, rencontres) : son échec se dit, avec un moyen de réessayer.
  const loadError = playerQuery.error ?? creaturesQuery.error ?? dropsQuery.error;
  const { data: missions } = useMissions();
  const sieges =
    useSieges().data?.filter((siege) => siege.role === 'attacker' && siege.status === 'pending') ??
    [];

  const firstVisit = isFirstVisit(player);
  const claimable = claimableCount(missions);
  const activeName = active ? speciesInfo(active.speciesId).name : '';
  const message = campMessage({
    drops: drops.length,
    claimable,
    sieges: sieges.length,
    active,
    activeName,
    run: player,
    loading: creaturesQuery.isPending,
  });
  const panel = player
    ? nextRunPanel({ run: player, active, activeName, runMissions: openRunMissions(missions) })
    : null;

  const refresh = async () => {
    setRefreshing(true);
    try {
      await queryClient.invalidateQueries();
    } finally {
      setRefreshing(false);
    }
  };

  const scrollTo = (section: Section) =>
    scroll.current?.scrollTo({ y: Math.max(0, offsets.current[section] - 8), animated: true });

  const openActive = () => {
    if (!active) return;
    const href: Href = { pathname: '/creature/[creatureId]', params: { creatureId: active.id } };
    router.push(href);
  };

  const startRun = () => router.push('/run');

  // Une rencontre, un siège ou une récompense attend le joueur : à traiter avant de repartir
  // courir. Jamais à la première visite, où ces sections sont masquées.
  const waiting = !firstVisit && (drops.length > 0 || sieges.length > 0 || claimable > 0);
  const nextRun = panel ? (
    <View className="px-4">
      <NextRunPanel content={panel} onRun={startRun} />
    </View>
  ) : null;

  const go = (target: CampTarget) => {
    if (target === 'creature') openActive();
    else if (target === 'run') startRun();
    else if (target === 'creatures') router.navigate('/creatures');
    else if (target) scrollTo(target);
  };

  return (
    <View className="bg-background flex-1">
      <HudBar />
      <ScrollView
        ref={scroll}
        contentContainerClassName="w-full max-w-2xl self-center gap-4 pb-8"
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
          activeLabel={active ? t.scene.active(activeName, active.level) : ''}
          message={message}
          onBubblePress={() => go(message.target)}
          onCreaturePress={openActive}
          wildSpeciesId={drops[0]?.speciesId ?? null}
          onWildPress={() => scrollTo('drops')}
        />

        {loadError ? (
          <View className="px-4">
            <QueryState
              isPending={false}
              error={loadError}
              onRetry={() => void refresh()}
              loadingLabel={t.loading}
            />
          </View>
        ) : null}

        {/* Joueur pas encore chargé : on ne sait pas si c'est sa première visite, rien ne clignote. */}
        {!player || firstVisit ? null : (
          <View className="flex-row gap-2 px-4">
            <QuickAction
              icon="scroll"
              label={t.quick.quests}
              accessibilityLabel={questsLabel(claimable)}
              alert={claimable > 0}
              onPress={() => scrollTo('missions')}
            />
            <QuickAction
              icon="paw"
              label={t.quick.drops}
              accessibilityLabel={t.quick.dropsLabel(drops.length)}
              count={drops.length}
              calm={drops.length > CALM_DROPS}
              onPress={() => scrollTo('drops')}
            />
            <QuickAction
              icon="flag"
              label={t.quick.streak}
              accessibilityLabel={streakLabel(player)}
              count={player.streakWeeks}
              // Un compte de semaines n'est pas une alerte : pastille sombre, pas rouge.
              calm
              onPress={() => router.push('/profile')}
            />
            <QuickAction
              icon="social"
              label={t.quick.crew}
              accessibilityLabel={t.quick.crewLabel}
              onPress={() => router.push('/crew')}
            />
          </View>
        )}

        {savedRun ? (
          <View className="px-4">
            <PixelFrame variant="panel" raised contentClassName="gap-3 p-4">
              <Text variant="label" className="text-paper">
                {t.interrupted}
              </Text>
              <Button onPress={startRun}>
                <Text>{t.resumeOrSave}</Text>
              </Button>
            </PixelFrame>
          </View>
        ) : null}

        {/* Rien n'attend : la prochaine sortie est la meilleure action, en tête. */}
        {panel && !waiting ? nextRun : null}

        {/* Sous la carte de première sortie : l'alternative pour qui court déjà avec une montre. */}
        {showImportInvite(player) ? (
          <View className="px-4">
            <PixelFrame variant="panel" raised contentClassName="gap-3 p-4">
              <Text variant="label" className="text-paper">
                {importInvite().title}
              </Text>
              <Text variant="muted">{importInvite().body}</Text>
              <Button variant="secondary" onPress={() => router.push('/activities')}>
                <Text>{importInvite().action}</Text>
              </Button>
            </PixelFrame>
          </View>
        ) : null}

        {/* Pas de barre à remplir (ADR 0035) : un fait, une fois des XP gagnés sans courir. */}
        {player && !firstVisit && player.homeXp.today > 0 ? (
          <View className="gap-1 px-4">
            <Text className="text-sky-light">{homeXpText(player.homeXp.today)}</Text>
            <Text variant="muted">{runXpExample()}</Text>
          </View>
        ) : null}

        {firstVisit ? null : (
          <>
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
                offsets.current.sieges = event.nativeEvent.layout.y;
              }}
            >
              <SiegesToPlay />
            </View>
            <View
              className="px-4"
              onLayout={(event) => {
                offsets.current.missions = event.nativeEvent.layout.y;
              }}
            >
              <MissionList />
            </View>
            {/* Rencontres, sièges ou récompenses en attente passent avant : la sortie vient après. */}
            {panel && waiting ? nextRun : null}
          </>
        )}

        {/* Question ponctuelle, hors du jeu : après ce qui se joue, jamais devant. */}
        <AnalyticsConsentCard />
      </ScrollView>
    </View>
  );
}
