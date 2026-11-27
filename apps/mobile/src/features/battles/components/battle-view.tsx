import { ApiError } from '@runmon/api-client';
import type { Battle, BattleActionDto, BattleSide } from '@runmon/contracts';
import { findMove, findSpecies } from '@runmon/game-core';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, View } from 'react-native';
import { CreatureAvatar, speciesInfo } from '@/features/creatures';
import { DropCard, usePendingDrops } from '@/features/drops';
import { Banner } from '@/shared/components/banner';
import { GameIcon } from '@/shared/components/game-icon';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { QueryState } from '@/shared/components/query-state';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { ELEMENT_STYLE } from '@/shared/lib/element-style';
import { describeApiError } from '@/shared/lib/form-errors';
import { useColors } from '@/shared/lib/theme';
import { cn } from '@/shared/lib/utils';
import { useBattle, usePlayTurn } from '../battle-queries';
import { benchOf, fighterName, isVictory, lastTurnLines, resultMessage } from '../battle-text';
import { type BattlePlayback, useBattlePlayback } from '../use-battle-playback';
import { BattleCoach, BattleHelp } from './battle-help';
import { BreathPips, FighterPlate, FighterSprite } from './fighter-panel';

const PLAY_ERRORS: Partial<Record<string, string>> = {
  BATTLE_NOT_ENOUGH_BREATH: 'Pas assez de Souffle pour cette capacité.',
  BATTLE_STEP_MISMATCH: 'Le combat a avancé : il vient d’être rechargé.',
  BATTLE_ENDED: 'Ce combat est terminé.',
};

/** Décor de l'arène selon le mode : sous-bois, arène de ligue, ville assiégée. */
const ARENAS: Record<Battle['mode'], { sky: readonly string[]; horizon: string; ground: string }> =
  {
    wild: {
      sky: ['bg-sky-light', 'bg-sky-light', 'bg-paper'],
      horizon: 'bg-leaf-dark',
      ground: 'bg-leaf border-leaf-light',
    },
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

function Arena({ battle, playback }: { battle: Battle; playback: BattlePlayback }) {
  const decor = ARENAS[battle.mode];
  const fighter = (side: BattleSide) => {
    const team = playback.snapshot[side];
    const current = team.fighters[team.active];
    if (!current) return null;
    const { frame } = playback;
    const effect = frame?.effect?.side === side ? frame.effect : null;
    const callout = frame?.callout?.side === side ? frame.callout : null;
    return {
      name: fighterName(battle, side, team.active),
      current,
      sprite: (
        <FighterSprite
          side={side}
          fighter={current}
          effectKind={effect?.kind ?? null}
          effectKey={effect ? (frame?.eventIndex ?? null) : null}
          callout={callout && frame ? { text: callout.text, key: frame.eventIndex } : null}
        />
      ),
    };
  };
  const foe = fighter('b');
  const me = fighter('a');

  return (
    <PixelFrame variant="tile" raised contentClassName="h-80 overflow-hidden">
      <View className="absolute inset-0">
        {decor.sky.map((band, index) => (
          <View key={index} className={cn('flex-1', band)} />
        ))}
        <View className={cn('h-6', decor.horizon)} />
        <View className={cn('h-28 border-t-4', decor.ground)} />
      </View>

      {foe ? (
        <>
          <Pad className="absolute right-4 top-36" />
          <View className="absolute right-6 top-10">{foe.sprite}</View>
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

/** Boîte de dialogue du combat : la dernière ligne en évidence, les précédentes en retrait. */
function DialogBox({ lines, intro }: { lines: string[]; intro: string }) {
  return (
    <PixelFrame
      variant="paper"
      raised
      accessibilityLiveRegion="polite"
      contentClassName="min-h-20 justify-center gap-1 px-3 py-2"
    >
      {lines.length > 0 ? (
        lines.map((line, index) => (
          <Text
            key={`${index}-${line}`}
            className={cn(
              'text-ink',
              index === lines.length - 1 ? 'font-pixel text-base' : 'text-sm opacity-60',
            )}
          >
            {line}
          </Text>
        ))
      ) : (
        <Text className="font-pixel text-ink text-base">{intro}</Text>
      )}
    </PixelFrame>
  );
}

/** Capacité : bande à la couleur du type, coût en Souffle, puissance. */
function MoveButton({
  moveId,
  fallbackType,
  breath,
  disabled,
  pending,
  onPress,
}: {
  moveId: string;
  fallbackType: keyof typeof ELEMENT_STYLE;
  breath: number;
  disabled: boolean;
  pending: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  const move = findMove(moveId);
  const type = move?.type ?? fallbackType;
  const cost = move?.breathCost ?? 0;
  const affordable = cost <= breath;
  const inactive = disabled || !affordable;
  const detail = [
    cost > 0 ? `Souffle ${cost}` : 'Gratuit',
    move && move.power > 0 ? `Puissance ${move.power}` : 'Soutien',
  ].join(', ');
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
          className={pressed ? 'translate-y-1' : 'translate-y-0'}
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
          </View>
          <View className="flex-row items-center justify-between">
            <Text variant="micro" className="text-[10px]">
              {move && move.power > 0 ? `Puiss ${move.power}` : 'Soutien'}
            </Text>
            {cost > 0 ? (
              <BreathPips breath={Math.min(cost, breath)} max={cost} />
            ) : (
              <Text variant="micro" className="text-[10px]">
                Gratuit
              </Text>
            )}
          </View>
        </PixelFrame>
      )}
    </Pressable>
  );
}

/** Créatures de réserve, pour remplacer celle qui combat (prend le tour) ou une créature K.O. */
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
  const bench = benchOf(battle);
  if (bench.length === 0) return null;
  return (
    <View className="gap-2">
      <Text variant="micro">{title}</Text>
      <View className="flex-row flex-wrap gap-2">
        {bench.map((fighter) => {
          const name = speciesInfo(fighter.speciesId).name;
          return (
            <Pressable
              key={fighter.index}
              accessibilityRole="button"
              accessibilityLabel={`Envoyer ${name}, ${fighter.hp} PV`}
              accessibilityState={{ disabled, busy: pendingTo === fighter.index }}
              disabled={disabled}
              onPress={() => onPick(fighter.index)}
              className={cn('active:opacity-80', disabled && 'opacity-50')}
            >
              <PixelFrame variant="panel" raised contentClassName="items-center px-2 pb-1">
                <CreatureAvatar speciesId={fighter.speciesId} size={64} />
                <Text variant="small" className="text-paper">
                  {name}
                </Text>
                <Text variant="micro" className="text-[10px]">{`${fighter.hp} PV`}</Text>
              </PixelFrame>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Commandes du tour (docs/design/direction-artistique.md § 4.3) : capacités 2 × 2, puis actions. */
function Actions({ battle }: { battle: Battle }) {
  const play = usePlayTurn(battle.id);
  const [benchOpen, setBenchOpen] = useState(false);
  const me = battle.sides.a.fighters[battle.sides.a.active];
  if (!me) return null;

  const send = (action: BattleActionDto) => play.mutate({ step: battle.step, action });
  const pendingKind = play.isPending ? play.variables.action : null;
  const errorMessage =
    play.error instanceof ApiError
      ? (PLAY_ERRORS[play.error.code] ?? describeApiError(play.error))
      : play.error
        ? describeApiError(play.error)
        : null;
  const ownType = findSpecies(me.speciesId)?.type ?? 'normal';
  const hasBench = benchOf(battle).length > 0;

  const flee = FLEE_TEXTS[battle.mode];
  const confirmFlee = () =>
    Alert.alert(flee.title, flee.message, [
      { text: 'Rester', style: 'cancel' },
      { text: flee.action, style: 'destructive', onPress: () => send({ kind: 'flee' }) },
    ]);

  return (
    <View className="gap-3">
      {errorMessage ? <Banner tone="error" message={errorMessage} /> : null}
      <View accessibilityRole="menu" className="-m-1 flex-row flex-wrap">
        {me.moves.map((moveId) => (
          <MoveButton
            key={moveId}
            moveId={moveId}
            fallbackType={ownType}
            breath={me.breath}
            disabled={play.isPending}
            pending={pendingKind?.kind === 'move' && pendingKind.move === moveId}
            onPress={() => send({ kind: 'move', move: moveId })}
          />
        ))}
      </View>
      {battle.mode === 'wild' ? (
        <Button
          variant="reward"
          size="lg"
          disabled={play.isPending}
          pending={pendingKind?.kind === 'capture'}
          onPress={() => send({ kind: 'capture' })}
        >
          <GameIcon name="paw" size={24} />
          <Text>{`Capturer (${Math.round(battle.captureChance * 100)} %)`}</Text>
        </Button>
      ) : null}
      {benchOpen ? (
        <Bench
          battle={battle}
          title="Changer de créature (prend le tour)"
          disabled={play.isPending}
          pendingTo={pendingKind?.kind === 'switch' ? pendingKind.to : null}
          onPick={(to) => send({ kind: 'switch', to })}
        />
      ) : null}
      <View className="flex-row gap-2">
        {hasBench ? (
          <Button
            variant="secondary"
            className="flex-1"
            accessibilityState={{ expanded: benchOpen }}
            disabled={play.isPending}
            onPress={() => setBenchOpen((open) => !open)}
          >
            <Text>Équipe</Text>
          </Button>
        ) : null}
        <Button
          variant="secondary"
          className="flex-1"
          disabled={play.isPending}
          pending={pendingKind?.kind === 'auto'}
          onPress={() => send({ kind: 'auto' })}
        >
          <Text>Auto</Text>
        </Button>
        <Button
          variant="secondary"
          className="flex-1"
          disabled={play.isPending}
          onPress={confirmFlee}
        >
          <Text>{flee.action}</Text>
        </Button>
      </View>
    </View>
  );
}

/** La créature du joueur est K.O. : il choisit qui la remplace. */
function Replacement({ battle }: { battle: Battle }) {
  const play = usePlayTurn(battle.id);
  return (
    <View className="gap-3">
      {play.error ? <Banner tone="error" message={describeApiError(play.error)} /> : null}
      <Bench
        battle={battle}
        title="Votre créature est K.O. : qui envoyez-vous ?"
        disabled={play.isPending}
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

/** Fin de combat : bandeau de victoire ou de défaite, puis la suite. */
function Result({ battle }: { battle: Battle }) {
  const router = useRouter();
  const drops = usePendingDrops();
  const opponent = battle.sides.b.fighters[0];
  const name = opponent ? speciesInfo(opponent.speciesId).name : 'La créature';
  const drop = drops.data?.find((item) => item.id === battle.dropId);
  const message = resultMessage(battle, name);
  const won = isVictory(battle);
  return (
    <View className="gap-4">
      <PixelFrame
        variant="panel"
        ring={won ? 'gold' : 'stone'}
        raised
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        contentClassName="items-center gap-2 px-4 py-4"
      >
        {won ? <GameIcon name="crown" size={48} /> : null}
        <Text variant="display" role="heading" className={won ? 'text-gold' : 'text-night-200'}>
          {resultTitle(battle)}
        </Text>
        {message ? <Text className="text-center">{message}</Text> : null}
      </PixelFrame>
      {battle.result === 'captured' && drop ? <DropCard drop={drop} /> : null}
      {battle.mode === 'siege' || battle.mode === 'assault' ? (
        <Button size="lg" onPress={() => router.navigate('/map')}>
          <Text>Voir la carte</Text>
        </Button>
      ) : null}
      {battle.mode === 'duel' ? (
        <Button size="lg" onPress={() => router.navigate('/league')}>
          <Text>Retour à l’Arène</Text>
        </Button>
      ) : null}
      <Button variant="secondary" onPress={() => router.dismissTo('/')}>
        <Text>Retour au Camp</Text>
      </Button>
    </View>
  );
}

/** Lignes affichées pendant un long rejeu (« Auto ») : les dernières seulement. */
const MAX_PLAYBACK_LINES = 4;

function BattleContent({ battle }: { battle: Battle }) {
  const playback = useBattlePlayback(battle);
  const lines = playback.lines?.slice(-MAX_PLAYBACK_LINES) ?? lastTurnLines(battle);
  const active = battle.status === 'active';
  return (
    <View className="gap-3">
      <Arena battle={battle} playback={playback} />
      <DialogBox
        lines={lines}
        intro={`${fighterName(battle, 'b', 0)} vous barre la route. Que faites-vous ?`}
      />
      {playback.playing ? (
        <Button variant="ghost" onPress={playback.skip}>
          <Text>Passer</Text>
        </Button>
      ) : (
        <>
          {active && battle.perspective === 'owner' ? <BattleCoach battle={battle} /> : null}
          {active && battle.expecting === 'action' ? <Actions battle={battle} /> : null}
          {active && battle.expecting === 'replace' ? <Replacement battle={battle} /> : null}
          {active ? <BattleHelp /> : null}
          {active ? null : <Result battle={battle} />}
        </>
      )}
    </View>
  );
}
