import { ApiError } from '@runmon/api-client';
import type { Battle, BattleActionDto, BattleSide } from '@runmon/contracts';
import { findMove, STATUS_RULES } from '@runmon/game-core';
import { useRouter } from 'expo-router';
import { Alert, View } from 'react-native';
import { CreatureAvatar, speciesInfo } from '@/features/creatures';
import { DropCard, usePendingDrops } from '@/features/drops';
import { Banner } from '@/shared/components/banner';
import { Pill } from '@/shared/components/pill';
import { ProgressBar } from '@/shared/components/progress-bar';
import { QueryState } from '@/shared/components/query-state';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { describeApiError } from '@/shared/lib/form-errors';
import { useBattle, usePlayTurn } from '../battle-queries';
import { fighterName, lastTurnLines, RESULT_MESSAGES } from '../battle-text';

const STAGE_LABELS = { atk: 'ATQ', def: 'DEF', spd: 'VIT' } as const;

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

function FighterPanel({ battle, side }: { battle: Battle; side: BattleSide }) {
  const team = battle.sides[side];
  const fighter = team.fighters[team.active];
  if (!fighter) return null;
  const name = fighterName(battle, side, team.active);
  const stages = (['atk', 'def', 'spd'] as const).filter((stat) => fighter.stages[stat] !== 0);
  return (
    <View
      accessible
      accessibilityLabel={`${name}, niveau ${fighter.level}, ${fighter.hp} PV sur ${fighter.maxHp}, Souffle ${fighter.breath} sur ${fighter.maxBreath}`}
      className="bg-card border-border gap-3 rounded-xl border p-4"
    >
      <View className="flex-row items-center gap-3">
        <CreatureAvatar speciesId={fighter.speciesId} />
        <View className="flex-1">
          <Text className="font-bold">{name}</Text>
          <Text variant="muted">{`Niv. ${fighter.level}`}</Text>
        </View>
      </View>
      <ProgressBar value={fighter.hp / fighter.maxHp} label={`PV de ${name}`} />
      <Text variant="muted">
        {`${fighter.hp} / ${fighter.maxHp} PV · Souffle ${fighter.breath} / ${fighter.maxBreath}`}
      </Text>
      {fighter.status || stages.length > 0 ? (
        <View className="flex-row flex-wrap gap-2">
          {fighter.status ? (
            <Pill tone="primary" label={STATUS_RULES[fighter.status.kind].label} />
          ) : null}
          {stages.map((stat) => (
            <Pill
              key={stat}
              label={`${STAGE_LABELS[stat]} ${fighter.stages[stat] > 0 ? '+' : ''}${fighter.stages[stat]}`}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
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

  const confirmFlee = () =>
    Alert.alert(
      'Prendre la fuite ?',
      'La créature sauvage partira : vous ne pourrez plus la capturer.',
      [
        { text: 'Rester', style: 'cancel' },
        { text: 'Fuir', style: 'destructive', onPress: () => send({ kind: 'flee' }) },
      ],
    );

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
      <Button
        variant="secondary"
        disabled={play.isPending}
        pending={pendingKind?.kind === 'capture'}
        onPress={() => send({ kind: 'capture' })}
      >
        <Text>{`Capturer (${Math.round(battle.captureChance * 100)} %)`}</Text>
      </Button>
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
          <Text>Fuir</Text>
        </Button>
      </View>
    </View>
  );
}

function Result({ battle }: { battle: Battle }) {
  const router = useRouter();
  const drops = usePendingDrops();
  const wild = battle.sides.b.fighters[0];
  const name = wild ? speciesInfo(wild.speciesId).name : 'La créature';
  const drop = drops.data?.find((item) => item.id === battle.dropId);
  return (
    <View className="gap-4">
      {battle.result ? (
        <Banner
          tone={battle.result === 'captured' ? 'success' : 'error'}
          message={RESULT_MESSAGES[battle.result](name)}
        />
      ) : null}
      {battle.result === 'captured' && drop ? <DropCard drop={drop} /> : null}
      <Button variant="outline" onPress={() => router.dismissTo('/')}>
        <Text>Retour à l’accueil</Text>
      </Button>
    </View>
  );
}

function BattleContent({ battle }: { battle: Battle }) {
  const lines = lastTurnLines(battle);
  const active = battle.status === 'active';
  return (
    <View className="gap-4">
      <FighterPanel battle={battle} side="b" />
      <FighterPanel battle={battle} side="a" />
      <View accessibilityLiveRegion="polite" className="bg-muted min-h-20 gap-1 rounded-lg p-3">
        {lines.length > 0 ? (
          lines.map((line, index) => <Text key={`${battle.step}-${index}`}>{line}</Text>)
        ) : (
          <Text variant="muted">
            {`${fighterName(battle, 'b', 0)} vous barre la route. Que faites-vous ?`}
          </Text>
        )}
      </View>
      {active && battle.expecting === 'action' ? <Actions battle={battle} /> : null}
      {active ? null : <Result battle={battle} />}
    </View>
  );
}
