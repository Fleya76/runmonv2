import type { Battle, BattleFighterDto, BattleResultDto } from '@runmon/contracts';
import {
  type BattleEvent,
  captureChance,
  type FighterState,
  otherSide,
  type SideState,
  WILD_CREATURE_ID,
} from '@runmon/game-core';
import type { BattleView } from '../application/battles.service.js';

function toFighterDto(fighter: FighterState): BattleFighterDto {
  return {
    creatureId: fighter.id === WILD_CREATURE_ID ? null : fighter.id,
    speciesId: fighter.speciesId,
    level: fighter.level,
    hp: fighter.hp,
    maxHp: fighter.maxHp,
    breath: fighter.breath,
    maxBreath: fighter.maxBreath,
    status: fighter.status ? { ...fighter.status } : null,
    stages: { ...fighter.stages },
    moves: [...fighter.moves],
  };
}

function toTeamDto(side: SideState) {
  return { active: side.active, fighters: side.fighters.map(toFighterDto) };
}

/** Le même évènement, vu de l'autre camp. */
function flipEvent(event: BattleEvent): BattleEvent {
  if (event.kind === 'end') {
    return { ...event, winner: event.winner ? otherSide(event.winner) : null };
  }
  return { ...event, side: otherSide(event.side) };
}

function flipResult(result: BattleResultDto | null): BattleResultDto | null {
  if (result === 'won') return 'lost';
  if (result === 'lost') return 'won';
  return result;
}

export function toBattleDto(battleView: BattleView): Battle {
  const dto = ownerBattleDto(battleView);
  if (battleView.viewerSide !== 'b') return dto;
  // Défenseur : son camp devient `a`, et l'issue est la sienne.
  return {
    ...dto,
    perspective: 'defender',
    expecting: null,
    captureChance: 0,
    sides: { a: dto.sides.b, b: dto.sides.a },
    result: flipResult(dto.result),
    events: battleView.run.events.map(flipEvent),
  };
}

function ownerBattleDto({ record, run, rewards, arena }: BattleView): Battle {
  const { state } = run;
  const active = record.status === 'active';
  return {
    id: record.id,
    mode: record.mode,
    perspective: 'owner',
    dropId: record.dropId,
    siegeId: record.siegeId,
    duelId: record.duelId,
    assaultId: record.assaultId,
    status: record.status,
    step: record.step,
    turn: state.turn,
    expecting: state.expecting.a,
    sides: { a: toTeamDto(state.sides.a), b: toTeamDto(state.sides.b) },
    captureChance: active ? captureChance(state) : 0,
    result: record.result,
    events: run.events,
    expiresAt: record.expiresAt?.toISOString() ?? null,
    createdAt: record.createdAt.toISOString(),
    finishedAt: record.finishedAt?.toISOString() ?? null,
    rewards: rewards ?? null,
    arena: arena ?? null,
  };
}
