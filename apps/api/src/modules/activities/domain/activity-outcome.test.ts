import { EMPTY_RUN_METRICS, type TrackSummary } from '@runmon/game-core';
import { describe, expect, it } from 'vitest';
import {
  type ActivityHistory,
  approximateUtcOffsetSeconds,
  decideActivity,
  localHourAt,
  type TeamMember,
} from './activity-outcome.js';

const start = Date.UTC(2026, 10, 13, 8);
const summary: TrackSummary = {
  startedAt: start,
  endedAt: start + 30 * 60_000,
  durationS: 1800,
  rawDistanceM: 5_000,
  validDistanceM: 5_000,
  elevationGainM: 20,
  startEndDistanceM: 100,
  tooFastSegments: 0,
  gpsJumps: 0,
  inaccuratePoints: 0,
  rejection: null,
};
const history: ActivityHistory = {
  creditedSameDayM: 0,
  overlapping: [],
  recentStarts: [],
  usualPaceSPerKm: null,
};
const member = (id: string, speciesId = 'flamorce'): TeamMember => ({
  id,
  speciesId,
  xp: 0,
  trainingPoints: { hp: 0, atk: 0, spd: 0, def: 0 },
  metrics: EMPTY_RUN_METRICS,
});
const base = {
  kind: 'run' as const,
  summary,
  weather: null,
  localHour: 9,
  history,
  team: { active: member('a'), others: [member('b', 'piaflet')] },
  seed: 1,
};

describe('decideActivity', () => {
  it('crédite l’XP à l’équipe et classe la sortie', () => {
    const outcome = decideActivity(base);
    expect(outcome).toMatchObject({
      status: 'accepted',
      creditedXp: 5_000,
      categories: ['normal'],
    });
    expect(outcome.gains).toEqual([
      expect.objectContaining({ creatureId: 'a', xp: 5_000 }),
      expect.objectContaining({ creatureId: 'b', xp: 1_250 }),
    ]);
    expect(outcome.updatedCreatures.map((c) => c.xp)).toEqual([5_000, 1_250]);
  });

  it('refuse un tracé suspect sans rien créditer', () => {
    const outcome = decideActivity({
      ...base,
      summary: { ...summary, rejection: 'MOSTLY_TOO_FAST' },
    });
    expect(outcome).toMatchObject({
      status: 'rejected',
      statusReason: 'MOSTLY_TOO_FAST',
      creditedXp: 0,
      gains: [],
      dropSpeciesId: null,
    });
  });

  it('ne compte pas deux fois la même sortie venue de deux sources', () => {
    const outcome = decideActivity({
      ...base,
      history: {
        ...history,
        overlapping: [{ startedAt: start + 60_000, endedAt: start + 31 * 60_000 }],
      },
    });
    expect(outcome).toMatchObject({ status: 'duplicate', creditedXp: 0 });
  });

  it('accepte une sortie qui chevauche peu une autre', () => {
    const outcome = decideActivity({
      ...base,
      history: {
        ...history,
        overlapping: [{ startedAt: start + 25 * 60_000, endedAt: start + 60 * 60_000 }],
      },
    });
    expect(outcome.status).toBe('accepted');
  });

  it('applique le plafond quotidien, sans rencontre une fois le plafond atteint', () => {
    expect(
      decideActivity({ ...base, history: { ...history, creditedSameDayM: 57_000 } }).creditedXp,
    ).toBe(3_000);
    const capped = decideActivity({ ...base, history: { ...history, creditedSameDayM: 60_000 } });
    expect(capped).toMatchObject({
      status: 'accepted',
      creditedXp: 0,
      gains: [],
      dropSpeciesId: null,
    });
  });

  it('tire la même rencontre pour la même graine', () => {
    const drops = Array.from(
      { length: 30 },
      (_, seed) => decideActivity({ ...base, seed }).dropSpeciesId,
    );
    expect(drops).toEqual(
      Array.from({ length: 30 }, (_, seed) => decideActivity({ ...base, seed }).dropSpeciesId),
    );
    expect(drops.some((id) => id === 'piaflet')).toBe(true);
    expect(drops.some((id) => id === null)).toBe(true);
  });
});

describe('heure locale', () => {
  it('approche le fuseau par la longitude', () => {
    expect(approximateUtcOffsetSeconds(2.35)).toBe(0);
    expect(approximateUtcOffsetSeconds(-73.9)).toBe(-5 * 3600);
    expect(localHourAt(Date.UTC(2026, 10, 13, 21, 30), 3600)).toBe(22);
    expect(localHourAt(Date.UTC(2026, 10, 13, 2), -5 * 3600)).toBe(21);
  });
});
