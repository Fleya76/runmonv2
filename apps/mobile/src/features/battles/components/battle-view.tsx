import { ApiError } from '@runmon/api-client';
import type { Battle, BattleActionDto, BattleSide } from '@runmon/contracts';
import { findMove } from '@runmon/game-core';
import { useRouter } from 'expo-router';
import { Alert, View } from 'react-native';
import { speciesInfo } from '@/features/creatures';
import { DropCard, usePendingDrops } from '@/features/drops';
import { Banner } from '@/shared/components/banner';
import { QueryState } from '@/shared/components/query-state';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { describeApiError } from '@/shared/lib/form-errors';
import { useBattle, usePlayTurn } from '../battle-queries';
import { benchOf, fighterName, isVictory, lastTurnLines, resultMessage } from '../battle-text';
import { type BattlePlayback, useBattlePlayback } from '../use-battle-playback';
import { BattleCoach, BattleHelp } from './battle-help';
import { FighterPanel } from './fighter-panel';

const PLAY_ERRORS: Partial<Record<string, string>> = {
  BATTLE_NOT_ENOUGH_BREATH: 'Pas assez de Souffle pour cette capacité.',
  BATTLE_STEP_MISMATCH: 'Le combat a avancé : il vient d’être rechargé.',
  BATTLE_ENDED: 'Ce combat est terminé.',
};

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

function Actions({ battle }: { battle: Battle }) {
  const play = usePlayTurn(battle.id);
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

  const flee = FLEE_TEXTS[battle.mode];
  const confirmFlee = () =>
    Alert.alert(flee.title, flee.message, [
      { text: 'Rester', style: 'cancel' },
      { text: flee.action, style: 'destructive', onPress: () => send({ kind: 'flee' }) },
    ]);

  return (
    <View className="gap-3">
      {errorMessage ? <Banner tone="error" message={errorMessage} /> : null}
      <View accessibilityRole="menu" className="gap-2">
        {me.moves.map((moveId) => {
          const move = findMove(moveId);
          const cost = move?.breathCost ?? 0;
          const details = [
            cost > 0 ? `Souffle ${cost}` : 'Gratuit',
            move && move.power > 0 ? `Puissance ${move.power}` : 'Soutien',
          ].join(' · ');
          return (
            <Button
              key={moveId}
              variant="outline"
              className="h-auto min-h-11 py-2"
              accessibilityHint={move?.description}
              disabled={play.isPending || cost > me.breath}
              pending={pendingKind?.kind === 'move' && pendingKind.move === moveId}
              onPress={() => send({ kind: 'move', move: moveId })}
            >
              <View className="flex-1">
                <Text className="font-medium">{move?.name ?? moveId}</Text>
                <Text variant="muted">{details}</Text>
              </View>
            </Button>
          );
        })}
      </View>
      <Bench
        battle={battle}
        title="Changer de créature (prend le tour)"
        disabled={play.isPending}
        pendingTo={pendingKind?.kind === 'switch' ? pendingKind.to : null}
        onPick={(to) => send({ kind: 'switch', to })}
      />
      {battle.mode === 'wild' ? (
        <Button
          variant="secondary"
          disabled={play.isPending}
          pending={pendingKind?.kind === 'capture'}
          onPress={() => send({ kind: 'capture' })}
        >
          <Text>{`Capturer (${Math.round(battle.captureChance * 100)} %)`}</Text>
        </Button>
      ) : null}
      <View className="flex-row gap-2">
        <Button
          variant="ghost"
          className="flex-1"
          disabled={play.isPending}
          pending={pendingKind?.kind === 'auto'}
          onPress={() => send({ kind: 'auto' })}
        >
          <Text>Auto</Text>
        </Button>
        <Button variant="ghost" className="flex-1" disabled={play.isPending} onPress={confirmFlee}>
          <Text>{flee.action}</Text>
        </Button>
      </View>
    </View>
  );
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

/** Boutons pour envoyer une autre créature de l'équipe ; rien si elle se bat seule. */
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
      <Text variant="muted">{title}</Text>
      <View className="flex-row flex-wrap gap-2">
        {bench.map((fighter) => (
          <Button
            key={fighter.index}
            variant="outline"
            disabled={disabled}
            pending={pendingTo === fighter.index}
            onPress={() => onPick(fighter.index)}
          >
            <Text>{`${speciesInfo(fighter.speciesId).name} · ${fighter.hp} PV`}</Text>
          </Button>
        ))}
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

function Result({ battle }: { battle: Battle }) {
  const router = useRouter();
  const drops = usePendingDrops();
  const opponent = battle.sides.b.fighters[0];
  const name = opponent ? speciesInfo(opponent.speciesId).name : 'La créature';
  const drop = drops.data?.find((item) => item.id === battle.dropId);
  const message = resultMessage(battle, name);
  return (
    <View className="gap-4">
      {message ? <Banner tone={isVictory(battle) ? 'success' : 'error'} message={message} /> : null}
      {battle.result === 'captured' && drop ? <DropCard drop={drop} /> : null}
      {battle.mode === 'siege' || battle.mode === 'assault' ? (
        <Button onPress={() => router.navigate('/map')}>
          <Text>Voir la carte</Text>
        </Button>
      ) : null}
      {battle.mode === 'duel' ? (
        <Button onPress={() => router.navigate('/league')}>
          <Text>Retour à la ligue</Text>
        </Button>
      ) : null}
      <Button variant="outline" onPress={() => router.dismissTo('/')}>
        <Text>Retour à l’accueil</Text>
      </Button>
    </View>
  );
}

/** Lignes affichées pendant un long rejeu (« Auto ») : les dernières seulement. */
const MAX_PLAYBACK_LINES = 5;

function AnimatedFighter({
  battle,
  playback,
  side,
}: {
  battle: Battle;
  playback: BattlePlayback;
  side: BattleSide;
}) {
  const team = playback.snapshot[side];
  const fighter = team.fighters[team.active];
  if (!fighter) return null;
  const { frame } = playback;
  const effect = frame?.effect?.side === side ? frame.effect : null;
  const callout = frame?.callout?.side === side ? frame.callout : null;
  return (
    <FighterPanel
      side={side}
      name={fighterName(battle, side, team.active)}
      fighter={fighter}
      effectKind={effect?.kind ?? null}
      effectKey={effect ? (frame?.eventIndex ?? null) : null}
      callout={callout && frame ? { text: callout.text, key: frame.eventIndex } : null}
    />
  );
}

function BattleContent({ battle }: { battle: Battle }) {
  const playback = useBattlePlayback(battle);
  const lines = playback.lines?.slice(-MAX_PLAYBACK_LINES) ?? lastTurnLines(battle);
  const active = battle.status === 'active';
  return (
    <View className="gap-4">
      <AnimatedFighter battle={battle} playback={playback} side="b" />
      <AnimatedFighter battle={battle} playback={playback} side="a" />
      <View accessibilityLiveRegion="polite" className="bg-muted min-h-20 gap-1 rounded-lg p-3">
        {lines.length > 0 ? (
          lines.map((line, index) => (
            <Text
              key={`${battle.step}-${index}`}
              className={index === lines.length - 1 ? 'font-medium' : 'text-muted-foreground'}
            >
              {line}
            </Text>
          ))
        ) : (
          <Text variant="muted">
            {`${fighterName(battle, 'b', 0)} vous barre la route. Que faites-vous ?`}
          </Text>
        )}
      </View>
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
