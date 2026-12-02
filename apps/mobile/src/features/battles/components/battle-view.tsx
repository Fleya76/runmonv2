import { ApiError } from '@runmon/api-client';
import type {
  Battle,
  BattleActionDto,
  BattleArena,
  BattleRewards,
  BattleSide,
} from '@runmon/contracts';
import { ELEMENT_LABELS, findMove, findSpecies } from '@runmon/game-core';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { CreatureAvatar, speciesInfo } from '@/features/creatures';
import { DropCard, usePendingDrops } from '@/features/drops';
import { useDuels, useStartDuel } from '@/features/league';
import { Banner } from '@/shared/components/banner';
import { GameIcon } from '@/shared/components/game-icon';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { ResourceChip } from '@/shared/components/resource-chip';
import { QueryState } from '@/shared/components/query-state';
import { Button } from '@/shared/components/ui/button';
import { PIXEL_MAX_FONT_SCALE, Text } from '@/shared/components/ui/text';
import { ELEMENT_STYLE } from '@/shared/lib/element-style';
import { formatNumber } from '@/shared/lib/format';
import { describeApiError } from '@/shared/lib/form-errors';
import { useColors } from '@/shared/lib/theme';
import { cn } from '@/shared/lib/utils';
import { defeatTip } from '../battle-coach';
import { useBattle, usePlayTurn } from '../battle-queries';
import {
  benchOf,
  fighterName,
  isVictory,
  lastTurnLines,
  type Matchup,
  moveMatchup,
  resultMessage,
} from '../battle-text';
import { type BattlePlayback, useBattlePlayback } from '../use-battle-playback';
import { CoachBubble } from './battle-help';
import { BreathPips, FighterPlate, FighterSprite } from './fighter-panel';

const PLAY_ERRORS: Partial<Record<string, string>> = {
  BATTLE_NOT_ENOUGH_BREATH: 'Pas assez de Souffle pour cette capacité.',
  BATTLE_STEP_MISMATCH: 'Le combat a avancé : il vient d’être rechargé.',
  BATTLE_ENDED: 'Ce combat est terminé.',
};

/** Message d'une action refusée : propre au combat si le code est connu. */
function playErrorMessage(error: unknown): string | null {
  if (!error) return null;
  if (error instanceof ApiError) return PLAY_ERRORS[error.code] ?? describeApiError(error);
  return describeApiError(error);
}

interface Decor {
  sky: readonly string[];
  horizon: string;
  ground: string;
}

/** Décor des combats de ligue et de territoire : arène de nuit, ville assiégée. */
const MODE_DECORS: Record<Exclude<Battle['mode'], 'wild'>, Decor> = {
  duel: {
    sky: ['bg-night-900', 'bg-night-800', 'bg-violet-dark'],
    horizon: 'bg-night-700',
    ground: 'bg-night-600 border-night-400',
  },
  siege: {
    sky: ['bg-night-900', 'bg-ruby-dark', 'bg-ember-dark'],
    horizon: 'bg-night-800',
    ground: 'bg-bark border-gold-dark',
  },
  assault: {
    sky: ['bg-night-900', 'bg-ruby-dark', 'bg-ember-dark'],
    horizon: 'bg-night-800',
    ground: 'bg-bark border-gold-dark',
  },
};

/** Décors des rencontres sauvages (DA § 4.3), selon le milieu de la sortie. */
const WILD_DECORS: Record<BattleArena, Decor> = {
  route: {
    sky: ['bg-sky-light', 'bg-sky-light', 'bg-paper'],
    horizon: 'bg-leaf-dark',
    ground: 'bg-stone border-paper-shade',
  },
  city: {
    sky: ['bg-sky-light', 'bg-night-200', 'bg-stone'],
    horizon: 'bg-night-600',
    ground: 'bg-night-400 border-stone',
  },
  forest: {
    sky: ['bg-sky-light', 'bg-leaf', 'bg-leaf-dark'],
    horizon: 'bg-bark',
    ground: 'bg-leaf-dark border-leaf',
  },
  mountain: {
    sky: ['bg-sky', 'bg-sky-light', 'bg-night-200'],
    horizon: 'bg-night-400',
    ground: 'bg-stone border-paper',
  },
  shore: {
    sky: ['bg-sky-light', 'bg-sky-light', 'bg-paper'],
    horizon: 'bg-sky',
    ground: 'bg-paper-shade border-paper',
  },
};

/** Prairie : rencontre dont le décor n'est pas connu (combat engagé avant les décors). */
const MEADOW: Decor = {
  sky: ['bg-sky-light', 'bg-sky-light', 'bg-paper'],
  horizon: 'bg-leaf-dark',
  ground: 'bg-leaf border-leaf-light',
};

function decorOf(battle: Battle): Decor {
  if (battle.mode !== 'wild') return MODE_DECORS[battle.mode];
  return battle.arena ? WILD_DECORS[battle.arena] : MEADOW;
}

const FLEE_TEXTS = {
  wild: {
    title: 'Prendre la fuite ?',
    message: 'La créature sauvage partira : vous ne pourrez plus la capturer.',
    action: 'Fuir',
  },
  siege: {
    title: 'Abandonner le siège ?',
    message: 'La zone restera à son défenseur.',
    action: 'Abandonner',
  },
  duel: {
    title: 'Abandonner le duel ?',
    message: 'Il comptera comme une défaite.',
    action: 'Abandonner',
  },
  assault: {
    title: 'Abandonner l’assaut ?',
    message: 'La garnison de la zone restera intacte.',
    action: 'Abandonner',
  },
} as const;

/** « Auto » termine le combat d'un coup : ce que le joueur cède, selon le mode. */
const AUTO_TEXTS = {
  wild: 'L’IA joue jusqu’au bout sans tenter de capture : vaincue, la créature s’échappera.',
  siege: 'L’IA joue le siège jusqu’au bout, sans retour en arrière.',
  duel: 'L’IA joue le duel jusqu’au bout ; le résultat compte pour votre classement.',
  assault: 'L’IA joue l’assaut jusqu’au bout, sans retour en arrière.',
} as const;

/** Phrases visibles dans la boîte de dialogue : les dernières, la plus récente en bas. */
const MAX_DIALOG_LINES = 3;

export function BattleView({ battleId }: { battleId: string }) {
  const { data, error, isPending, refetch } = useBattle(battleId);
  if (!data) {
    return (
      <QueryState
        isPending={isPending}
        error={error}
        onRetry={() => void refetch()}
        loadingLabel="Chargement du combat"
      />
    );
  }
  return <BattleContent battle={data} />;
}

/** Socle en paliers sous un combattant. */
function Pad({ className }: { className: string }) {
  return (
    <View className={cn('items-center', className)}>
      <View className="bg-night-950/30 h-1.5 w-28" />
      <View className="bg-night-950/30 h-2 w-36" />
    </View>
  );
}

/**
 * Arène : elle prend toute la hauteur que les commandes laissent. Les deux
 * combattants sont ancrés en bas (l'adversaire sur l'horizon, le joueur au
 * premier plan) pour rester posés sur le décor quelle que soit la hauteur.
 */
function Arena({
  battle,
  playback,
  rise,
}: {
  battle: Battle;
  playback: BattlePlayback;
  rise: boolean;
}) {
  const decor = decorOf(battle);
  const fighter = (side: BattleSide) => {
    const team = playback.snapshot[side];
    const current = team.fighters[team.active];
    if (!current) return null;
    const { frame } = playback;
    const effect = frame?.effect?.side === side ? frame.effect : null;
    const callout = frame?.callout?.side === side ? frame.callout : null;
    return {
      name: findSpecies(current.speciesId)?.name ?? current.speciesId,
      current,
      sprite: (
        <FighterSprite
          side={side}
          fighter={current}
          effectKind={effect?.kind ?? null}
          effectKey={effect ? (frame?.eventIndex ?? null) : null}
          callout={callout && frame ? { ...callout, key: frame.eventIndex } : null}
          rise={side === 'a' && rise}
        />
      ),
    };
  };
  const foe = fighter('b');
  const me = fighter('a');

  return (
    <PixelFrame
      variant="tile"
      raised
      className="min-h-64 flex-1"
      contentClassName="overflow-hidden"
    >
      <View className="absolute inset-0">
        {decor.sky.map((band, index) => (
          <View key={index} className={cn('flex-1', band)} />
        ))}
        <View className={cn('h-6', decor.horizon)} />
        <View className={cn('h-28 border-t-4', decor.ground)} />
      </View>

      {foe ? (
        <>
          <Pad className="absolute bottom-32 right-4" />
          <View className="absolute bottom-28 right-6">{foe.sprite}</View>
          <View className="absolute left-2 top-2 w-44">
            <FighterPlate side="b" name={foe.name} fighter={foe.current} />
          </View>
        </>
      ) : null}
      {me ? (
        <>
          <Pad className="absolute bottom-3 left-2" />
          <View className="absolute bottom-5 left-4">{me.sprite}</View>
          <View className="absolute bottom-2 right-2 w-44">
            <FighterPlate side="a" name={me.name} fighter={me.current} />
          </View>
        </>
      ) : null}
    </PixelFrame>
  );
}

/**
 * Boîte de dialogue du combat, de hauteur fixe : la dernière ligne en évidence,
 * les précédentes en retrait. Pendant l'animation d'un tour, la toucher la passe.
 * Chaque nouvelle ligne est annoncée seule aux lecteurs d'écran.
 */
function DialogBox({
  lines,
  intro,
  playing,
  onSkip,
}: {
  lines: string[];
  intro: string;
  playing: boolean;
  onSkip: () => void;
}) {
  const latest = lines.at(-1) ?? intro;
  useEffect(() => {
    AccessibilityInfo.announceForAccessibilityWithOptions(latest, { queue: true });
  }, [latest]);

  return (
    <Pressable
      disabled={!playing}
      onPress={onSkip}
      accessibilityRole={playing ? 'button' : 'text'}
      accessibilityLabel={playing ? 'Passer l’animation du tour' : latest}
    >
      <PixelFrame variant="paper" raised contentClassName="h-24 overflow-hidden px-3 py-2">
        {playing ? (
          <Text variant="micro" className="text-ink self-end opacity-70">
            Toucher pour passer
          </Text>
        ) : null}
        <View className="flex-1 justify-end gap-1">
          {lines.length > 0 ? (
            lines.map((line, index) => (
              <Text
                key={`${index}-${line}`}
                numberOfLines={2}
                maxFontSizeMultiplier={PIXEL_MAX_FONT_SCALE}
                className={cn(
                  'text-ink',
                  index === lines.length - 1 ? 'font-pixel text-base' : 'text-sm opacity-75',
                )}
              >
                {line}
              </Text>
            ))
          ) : (
            <Text
              maxFontSizeMultiplier={PIXEL_MAX_FONT_SCALE}
              className="font-pixel text-ink text-base"
            >
              {intro}
            </Text>
          )}
        </View>
      </PixelFrame>
    </Pressable>
  );
}

const MATCHUP_LABELS: Record<Matchup, string | null> = {
  strong: 'efficace',
  weak: 'résistée',
  neutral: null,
};

/**
 * Capacité : bande à la couleur du type, flèche d'efficacité contre l'adversaire,
 * puissance (ou effet d'une capacité de soutien) et coût en Souffle.
 */
function MoveButton({
  moveId,
  fallbackType,
  breath,
  matchup,
  disabled,
  pending,
  onPress,
}: {
  moveId: string;
  fallbackType: keyof typeof ELEMENT_STYLE;
  breath: number;
  matchup: Matchup | null;
  disabled: boolean;
  pending: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  const move = findMove(moveId);
  const type = move?.type ?? fallbackType;
  const cost = move?.breathCost ?? 0;
  const attack = move !== undefined && move.power > 0;
  const affordable = cost <= breath;
  const inactive = disabled || !affordable;
  const matchupLabel = matchup ? MATCHUP_LABELS[matchup] : null;
  const detail = [
    cost > 0 ? `Souffle ${cost}` : 'Gratuit',
    attack ? `Puissance ${move.power}` : 'Soutien',
    `type ${ELEMENT_LABELS[type]}`,
    matchupLabel,
    affordable ? null : 'Souffle insuffisant',
  ]
    .filter((part) => part !== null)
    .join(', ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${move?.name ?? moveId}, ${detail}`}
      accessibilityHint={move?.description}
      accessibilityState={{ disabled: inactive, busy: pending }}
      disabled={inactive}
      onPress={onPress}
      className={cn('w-1/2 p-1', inactive && !pending && 'opacity-50')}
    >
      {({ pressed }) => (
        <PixelFrame
          variant="panel"
          raised={!pressed}
          // Sans ombre, le cadre garde sa marge du bas : la grille ne saute pas à l'appui.
          className={pressed ? 'mb-1 translate-y-1' : 'translate-y-0'}
          contentClassName={cn(
            'min-h-16 justify-center gap-1 border-l-8 px-2 py-1.5',
            ELEMENT_STYLE[type].stripeClass,
          )}
        >
          <View className="flex-row items-center gap-1.5">
            <GameIcon name={ELEMENT_STYLE[type].icon} size={12} />
            <Text numberOfLines={1} variant="label" className="text-paper flex-1">
              {move?.name ?? moveId}
            </Text>
            {pending ? <ActivityIndicator size="small" color={colors.foreground} /> : null}
            {matchup === 'strong' ? <GameIcon name="up" size={12} /> : null}
            {matchup === 'weak' ? <GameIcon name="down" size={12} /> : null}
          </View>
          <View className="flex-row items-center justify-between gap-1">
            {attack ? (
              <View className="flex-row items-center gap-1">
                <GameIcon name="sword" size={12} />
                <Text className="font-pixel text-paper text-sm">{move.power}</Text>
              </View>
            ) : (
              <Text numberOfLines={2} className="text-night-200 flex-1 text-xs leading-tight">
                {move?.description ?? 'Soutien'}
              </Text>
            )}
            {cost > 0 ? (
              <BreathPips breath={Math.min(cost, breath)} max={cost} />
            ) : (
              <Text variant="micro">Gratuit</Text>
            )}
          </View>
        </PixelFrame>
      )}
    </Pressable>
  );
}

/** Créatures de réserve, en rangée qui défile : type et PV pour choisir sans retenir. */
function Bench({
  battle,
  title,
  disabled,
  pendingTo,
  onPick,
}: {
  battle: Battle;
  title: string;
  disabled: boolean;
  pendingTo: number | null;
  onPick: (to: number) => void;
}) {
  const colors = useColors();
  const bench = benchOf(battle);
  if (bench.length === 0) return null;
  return (
    <View className="gap-2">
      <Text variant="label" className="text-paper">
        {title}
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View className="flex-row gap-2 pb-1">
          {bench.map((fighter) => {
            const name = speciesInfo(fighter.speciesId).name;
            const type = findSpecies(fighter.speciesId)?.type ?? null;
            const pending = pendingTo === fighter.index;
            return (
              <Pressable
                key={fighter.index}
                accessibilityRole="button"
                accessibilityLabel={`Envoyer ${name}${type ? `, type ${ELEMENT_LABELS[type]}` : ''}, ${fighter.hp} PV sur ${fighter.maxHp}`}
                accessibilityState={{ disabled, busy: pending }}
                disabled={disabled}
                onPress={() => onPick(fighter.index)}
                className={cn('active:opacity-80', disabled && !pending && 'opacity-50')}
              >
                <PixelFrame variant="panel" raised contentClassName="items-center px-2 pb-1">
                  <CreatureAvatar speciesId={fighter.speciesId} size={64} />
                  <Text variant="small" className="text-paper">
                    {name}
                  </Text>
                  <View className="flex-row items-center gap-1">
                    {pending ? (
                      <ActivityIndicator size="small" color={colors.foreground} />
                    ) : type ? (
                      <GameIcon name={ELEMENT_STYLE[type].icon} size={12} />
                    ) : null}
                    <Text variant="micro">{`${fighter.hp}/${fighter.maxHp} PV`}</Text>
                  </View>
                </PixelFrame>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

/**
 * Commandes du tour (DA § 4.3) : capacités 2 × 2 (ou l'équipe, à la même place),
 * puis la rangée d'actions. Elles restent en place pendant l'animation, verrouillées,
 * pour que le pouce retrouve tout au même endroit.
 */
function Commands({ battle, locked }: { battle: Battle; locked: boolean }) {
  const play = usePlayTurn(battle.id);
  const [showTeam, setShowTeam] = useState(false);
  const me = battle.sides.a.fighters[battle.sides.a.active];
  if (!me) return null;

  const busy = locked || play.isPending;
  const send = (action: BattleActionDto) =>
    play.mutate({ step: battle.step, action }, { onSuccess: () => setShowTeam(false) });
  const pendingKind = play.isPending ? play.variables.action : null;
  const errorMessage = playErrorMessage(play.error);
  const ownType = findSpecies(me.speciesId)?.type ?? 'normal';
  const hasBench = benchOf(battle).length > 0;

  const flee = FLEE_TEXTS[battle.mode];
  const confirmFlee = () =>
    Alert.alert(flee.title, flee.message, [
      { text: 'Rester', style: 'cancel' },
      { text: flee.action, style: 'destructive', onPress: () => send({ kind: 'flee' }) },
    ]);
  const confirmAuto = () =>
    Alert.alert('Laisser l’IA finir ?', AUTO_TEXTS[battle.mode], [
      { text: 'Jouer moi-même', style: 'cancel' },
      { text: 'Lancer Auto', onPress: () => send({ kind: 'auto' }) },
    ]);

  return (
    <View className="gap-2">
      {errorMessage ? <Banner tone="error" message={errorMessage} /> : null}
      {showTeam ? (
        <Bench
          battle={battle}
          title="Qui envoyer ? Changer prend le tour"
          disabled={busy}
          pendingTo={pendingKind?.kind === 'switch' ? pendingKind.to : null}
          onPick={(to) => send({ kind: 'switch', to })}
        />
      ) : (
        <View accessibilityRole="menu" className="-m-1 flex-row flex-wrap">
          {me.moves.map((moveId) => (
            <MoveButton
              key={moveId}
              moveId={moveId}
              fallbackType={ownType}
              breath={me.breath}
              matchup={moveMatchup(battle, moveId)}
              disabled={busy}
              pending={pendingKind?.kind === 'move' && pendingKind.move === moveId}
              onPress={() => send({ kind: 'move', move: moveId })}
            />
          ))}
        </View>
      )}
      {battle.mode === 'wild' ? (
        <Button
          variant="reward"
          disabled={busy}
          pending={pendingKind?.kind === 'capture'}
          onPress={() => send({ kind: 'capture' })}
        >
          <GameIcon name="paw" size={24} />
          <Text>{`Capturer (${Math.round(battle.captureChance * 100)} %)`}</Text>
        </Button>
      ) : null}
      <View className="flex-row gap-2">
        {hasBench ? (
          <Button
            variant="secondary"
            size="sm"
            className="flex-1"
            accessibilityState={{ expanded: showTeam }}
            disabled={busy}
            onPress={() => setShowTeam((open) => !open)}
          >
            <Text>{showTeam ? 'Capacités' : 'Équipe'}</Text>
          </Button>
        ) : null}
        <Button
          variant="secondary"
          size="sm"
          className="flex-1"
          disabled={busy}
          pending={pendingKind?.kind === 'auto'}
          onPress={confirmAuto}
        >
          <Text>Auto</Text>
        </Button>
        <Button
          variant="secondary"
          size="sm"
          className="flex-1"
          disabled={busy}
          onPress={confirmFlee}
        >
          <Text>{flee.action}</Text>
        </Button>
      </View>
    </View>
  );
}

/** La créature du joueur est K.O. : il choisit qui la remplace, à la place des capacités. */
function Replacement({ battle, locked }: { battle: Battle; locked: boolean }) {
  const play = usePlayTurn(battle.id);
  const errorMessage = playErrorMessage(play.error);
  return (
    <View className="gap-3">
      {errorMessage ? <Banner tone="error" message={errorMessage} /> : null}
      <Bench
        battle={battle}
        title="Votre créature est K.O. : qui envoyez-vous ?"
        disabled={locked || play.isPending}
        pendingTo={
          play.isPending && play.variables.action.kind === 'switch'
            ? play.variables.action.to
            : null
        }
        onPick={(to) => play.mutate({ step: battle.step, action: { kind: 'switch', to } })}
      />
    </View>
  );
}

function resultTitle(battle: Battle): string {
  if (battle.result === 'captured') return 'Capturé !';
  if (isVictory(battle)) return 'Victoire !';
  if (battle.result === 'fled') return 'Fuite';
  if (battle.result === 'escaped') return 'Il s’est échappé';
  return 'Défaite';
}

/**
 * Revanche du défenseur battu en duel classé (ligue) : proposée tant que le délai
 * court, depuis le combat revu.
 */
function RevengeButton({ battle }: { battle: Battle }) {
  const router = useRouter();
  const duels = useDuels();
  const revenge = useStartDuel();
  // Heure d'ouverture de l'écran : le délai de revanche se compte en heures.
  const [openedAt] = useState(() => Date.now());
  const duel = duels.data?.find((item) => item.id === battle.duelId);
  if (!duel?.revengeUntil || new Date(duel.revengeUntil).getTime() <= openedAt) return null;
  return (
    <View className="gap-2">
      {revenge.error ? <Banner tone="error" message={describeApiError(revenge.error)} /> : null}
      <Button
        size="lg"
        pending={revenge.isPending}
        onPress={() =>
          revenge.mutate(
            { revengeOf: duel.id },
            {
              onSuccess: (started) => {
                if (started.battleId) {
                  router.replace({
                    pathname: '/battle/[battleId]',
                    params: { battleId: started.battleId },
                  });
                }
              },
            },
          )
        }
      >
        <Text>{`Revanche contre ${duel.opponentName}`}</Text>
      </Button>
    </View>
  );
}

/** Durée du défilement des gains (instantané si animations réduites). */
const COUNT_UP_MS = 700;
const COUNT_UP_STEPS = 14;

/** Valeur qui défile de 0 jusqu'à `target`. */
function useCountUp(target: number): number {
  const reduceMotion = useReducedMotion();
  const [step, setStep] = useState(reduceMotion ? COUNT_UP_STEPS : 0);
  useEffect(() => {
    if (step >= COUNT_UP_STEPS) return;
    const timer = setTimeout(() => setStep((value) => value + 1), COUNT_UP_MS / COUNT_UP_STEPS);
    return () => clearTimeout(timer);
  }, [step]);
  return Math.round((target * step) / COUNT_UP_STEPS);
}

/** Gains réellement crédités : Foulées et XP qui défilent. */
function Rewards({ rewards }: { rewards: BattleRewards }) {
  const foulees = useCountUp(rewards.foulees);
  const xp = useCountUp(rewards.xp);
  return (
    <View className="flex-row flex-wrap justify-center gap-2">
      {rewards.foulees > 0 ? (
        <ResourceChip
          icon="coin"
          value={`+${formatNumber(foulees)}`}
          label={`${formatNumber(rewards.foulees)} Foulées gagnées`}
        />
      ) : null}
      {rewards.xp > 0 ? (
        <ResourceChip
          icon="orb"
          value={`+${formatNumber(xp)} XP`}
          label={`${formatNumber(rewards.xp)} XP gagnée par votre créature active`}
        />
      ) : null}
    </View>
  );
}

/**
 * Fin de combat. Victoire : le bandeau tombe en place, couronne en tête.
 * Défaite : écran calme, la créature se relève dans l'arène, un conseil du coach,
 * la revanche si elle est possible. Pas de punition visuelle.
 */
function Result({ battle }: { battle: Battle }) {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const drops = usePendingDrops();
  const opponent = battle.sides.b.fighters[0];
  const name = opponent ? speciesInfo(opponent.speciesId).name : 'La créature';
  const drop = drops.data?.find((item) => item.id === battle.dropId);
  const message = resultMessage(battle, name);
  const won = isVictory(battle);
  const tip = defeatTip(battle);
  return (
    <View className="gap-3">
      <Animated.View entering={won && !reduceMotion ? FadeInDown.duration(400) : undefined}>
        <PixelFrame
          variant="panel"
          ring={won ? 'gold' : 'stone'}
          raised
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          contentClassName="items-center gap-2 px-4 py-4"
        >
          {won ? <GameIcon name="crown" size={48} /> : null}
          <Text variant="display" className={won ? 'text-gold' : 'text-night-200'}>
            {resultTitle(battle)}
          </Text>
          {message ? <Text className="text-center">{message}</Text> : null}
          {battle.rewards && (battle.rewards.foulees > 0 || battle.rewards.xp > 0) ? (
            <Rewards rewards={battle.rewards} />
          ) : null}
        </PixelFrame>
      </Animated.View>
      {tip ? (
        <PixelFrame variant="paper" contentClassName="flex-row items-center gap-2 px-3 py-2">
          <GameIcon name="orb" size={24} />
          <Text className="text-ink flex-1 text-sm">{tip}</Text>
        </PixelFrame>
      ) : null}
      {battle.result === 'captured' && drop ? <DropCard drop={drop} /> : null}
      {battle.mode === 'duel' && battle.perspective === 'defender' && !won ? (
        <RevengeButton battle={battle} />
      ) : null}
      {battle.mode === 'siege' || battle.mode === 'assault' ? (
        <Button size="lg" onPress={() => router.navigate('/map')}>
          <Text>Voir la carte</Text>
        </Button>
      ) : null}
      {battle.mode === 'duel' ? (
        <Button
          size={battle.perspective === 'defender' && !won ? 'default' : 'lg'}
          variant={battle.perspective === 'defender' && !won ? 'secondary' : 'default'}
          onPress={() => router.navigate('/league')}
        >
          <Text>Retour à l’Arène</Text>
        </Button>
      ) : null}
      <Button variant="secondary" onPress={() => router.dismissTo('/')}>
        <Text>Retour au Camp</Text>
      </Button>
    </View>
  );
}

/**
 * Écran de combat, sans défilement sur un téléphone courant : l'arène prend la
 * hauteur libre, la boîte de dialogue a une hauteur fixe, les commandes restent
 * ancrées en bas, sous le pouce.
 */
function BattleContent({ battle }: { battle: Battle }) {
  const playback = useBattlePlayback(battle);
  const lines = (playback.lines ?? lastTurnLines(battle)).slice(-MAX_DIALOG_LINES);
  const active = battle.status === 'active';
  const finished = !active && !playback.playing;
  const owner = battle.perspective === 'owner';
  return (
    <View className="flex-1 gap-3">
      <Arena battle={battle} playback={playback} rise={finished && !isVictory(battle)} />
      <DialogBox
        lines={lines}
        intro={`${fighterName(battle, 'b', 0)} vous barre la route. Que faites-vous ?`}
        playing={playback.playing}
        onSkip={playback.skip}
      />
      {finished ? (
        <Result battle={battle} />
      ) : (
        <>
          {active && owner && !playback.playing ? <CoachBubble battle={battle} /> : null}
          {battle.expecting === 'replace' ? (
            <Replacement battle={battle} locked={playback.playing} />
          ) : owner ? (
            <Commands battle={battle} locked={playback.playing || !active} />
          ) : null}
        </>
      )}
    </View>
  );
}
