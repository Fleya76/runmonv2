import { describe, expect, it } from 'vitest';
import { EMPTY_RUN_METRICS } from './activity/run-context.js';
import {
  applyRunToTeam,
  checkEvolution,
  creatureLevel,
  creatureStats,
  type CreatureState,
  evolutionProgress,
} from './creature.js';
import { trainingPointsFor } from './training.js';
import { runContext } from './test-fixtures.js';
import { totalXpForLevel } from './xp.js';

function creature(overrides: Partial<CreatureState> = {}): CreatureState {
  return {
    speciesId: 'gouttard',
    xp: 0,
    trainingPoints: { hp: 0, atk: 0, spd: 0, def: 0 },
    metrics: EMPTY_RUN_METRICS,
    ...overrides,
  };
}

describe('applyRunToTeam (specs 3.5)', () => {
  it('donne toute l’XP à l’active et partage 25 % entre les autres', () => {
    const result = applyRunToTeam({
      active: creature(),
      others: [creature({ speciesId: 'piaflet' }), creature({ speciesId: 'taupiot' })],
      creditedXp: 8_000,
      context: runContext(),
      runsLast7Days: 1,
    });
    expect(result.active.xp).toBe(8_000);
    expect(result.activeGain.levelBefore).toBe(1);
    expect(result.activeGain.levelAfter).toBe(creatureLevel({ xp: 8_000 }));
    expect(result.others.map((o) => o.creature.xp)).toEqual([1_000, 1_000]);
    expect(result.active.metrics.runs).toBe(1);
    expect(result.others[0]?.creature.metrics.runs).toBe(0);
  });

  it('plafonne les PE gagnés au niveau atteint', () => {
    const result = applyRunToTeam({
      active: creature(),
      others: [],
      creditedXp: 3_000,
      context: runContext({ distanceM: 3_000, durationS: 900 }),
      runsLast7Days: 6,
    });
    const level = result.activeGain.levelAfter;
    for (const value of Object.values(result.active.trainingPoints)) {
      expect(value).toBeLessThanOrEqual(level);
    }
  });

  it('ne change rien quand aucune XP n’est créditée (plafond quotidien atteint)', () => {
    const active = creature({ xp: 5_000 });
    const result = applyRunToTeam({
      active,
      others: [],
      creditedXp: 0,
      context: runContext(),
      runsLast7Days: 1,
    });
    expect(result.active).toEqual(active);
  });
});

describe('trainingPointsFor', () => {
  it('oriente une sortie vallonnée vers ATQ et un fractionné vers VIT', () => {
    const hilly = trainingPointsFor(
      runContext({ distanceM: 10_000, durationS: 4_200, elevationGainM: 300 }),
      1,
    );
    const fast = trainingPointsFor(
      runContext({ distanceM: 10_000, durationS: 2_700, elevationGainM: 0 }),
      1,
    );
    expect(hilly.atk).toBeGreaterThan(fast.atk);
    expect(fast.spd).toBeGreaterThan(hilly.spd);
    expect(hilly.hp + hilly.atk + hilly.spd + hilly.def).toBe(10);
  });

  it('ne donne rien sous 1 km', () => {
    expect(trainingPointsFor(runContext({ distanceM: 900 }), 1)).toEqual({
      hp: 0,
      atk: 0,
      spd: 0,
      def: 0,
    });
  });
});

describe('checkEvolution (specs 3.4)', () => {
  const ready = creature({
    xp: totalXpForLevel(16),
    metrics: { ...EMPTY_RUN_METRICS, rainDistanceM: 10_000 },
  });

  it('autorise l’évolution au niveau requis avec la condition de course', () => {
    const check = checkEvolution(ready);
    expect(check).toMatchObject({ ok: true, to: { id: 'rainefoulee' }, essenceCost: 0 });
  });

  it('remplace la condition de course par des Essences du type (ADR 0013)', () => {
    const dry = { ...ready, metrics: EMPTY_RUN_METRICS };
    expect(checkEvolution(dry, { essences: 39 })).toEqual({
      ok: false,
      reason: 'NOT_ENOUGH_ESSENCES',
    });
    expect(checkEvolution(dry, { essences: 40 })).toMatchObject({
      ok: true,
      to: { id: 'rainefoulee' },
      essenceCost: 40,
    });
    // Condition remplie : rien à payer, même si le joueur propose des Essences.
    expect(checkEvolution(ready, { essences: 500 })).toMatchObject({ ok: true, essenceCost: 0 });
    // Les Essences ne remplacent jamais le niveau.
    expect(checkEvolution({ ...dry, xp: totalXpForLevel(15) }, { essences: 500 })).toEqual({
      ok: false,
      reason: 'LEVEL_TOO_LOW',
    });
  });

  it('double le coût en Essences pour la deuxième évolution', () => {
    const second = creature({ speciesId: 'rainefoulee', xp: totalXpForLevel(36) });
    expect(checkEvolution(second, { essences: 79 })).toMatchObject({
      reason: 'NOT_ENOUGH_ESSENCES',
    });
    expect(checkEvolution(second, { essences: 80 })).toMatchObject({ ok: true, essenceCost: 80 });
  });

  it('refuse sous le niveau requis', () => {
    expect(checkEvolution({ ...ready, xp: totalXpForLevel(15) })).toEqual({
      ok: false,
      reason: 'LEVEL_TOO_LOW',
    });
  });

  it('refuse sans la condition de course du type', () => {
    expect(checkEvolution({ ...ready, metrics: EMPTY_RUN_METRICS })).toEqual({
      ok: false,
      reason: 'CONDITION_NOT_MET',
    });
    expect(
      evolutionProgress({ ...ready, metrics: { ...EMPTY_RUN_METRICS, rainDistanceM: 2_500 } }),
    ).toBe(0.25);
  });

  it('double la condition pour la deuxième évolution et s’arrête au stade final', () => {
    const second = creature({
      speciesId: 'rainefoulee',
      xp: totalXpForLevel(36),
      metrics: { ...EMPTY_RUN_METRICS, rainDistanceM: 15_000 },
    });
    expect(checkEvolution(second)).toMatchObject({ ok: false, reason: 'CONDITION_NOT_MET' });
    expect(
      checkEvolution({ ...second, metrics: { ...EMPTY_RUN_METRICS, rainDistanceM: 20_000 } }),
    ).toMatchObject({ ok: true, to: { id: 'crapaulan' } });
    expect(checkEvolution(creature({ speciesId: 'crapaulan', xp: totalXpForLevel(50) }))).toEqual({
      ok: false,
      reason: 'FINAL_STAGE',
    });
  });

  it('conserve PE et niveau : les stats montent avec la base de l’espèce évoluée', () => {
    const before = creatureStats(ready);
    const after = creatureStats({ ...ready, speciesId: 'rainefoulee' });
    expect(after.hp).toBeGreaterThan(before.hp);
  });
});
