import { EMPTY_RUN_METRICS, type TrackSummary } from '@runmon/game-core';
import { describe, expect, it } from 'vitest';
import {
  type ActivityHistory,
  approximateUtcOffsetSeconds,
  CLOCK_SKEW_MS,
  decideActivity,
  isWithinAcceptedWindow,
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
const DAY_MS = 24 * 3600 * 1000;
// Une sortie la veille : pas de bonus de repos, sauf dans les tests qui le visent.
const history: ActivityHistory = {
  creditedSameDayM: 0,
  overlapping: [],
  recentStarts: [start - DAY_MS],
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
      dropSpeciesIds: [],
      essences: {},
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
      dropSpeciesIds: [],
      essences: {},
    });
  });

  it('plafonne plus bas les traces importées d’un fichier (règles v6)', () => {
    const long = { ...summary, validDistanceM: 40_000, rawDistanceM: 40_000 };
    expect(decideActivity({ ...base, summary: long, fileImport: true }).creditedXp).toBe(30_000);
    const later = decideActivity({
      ...base,
      summary: long,
      fileImport: true,
      history: { ...history, creditedSameDayM: 25_000, importedSameDayM: 25_000 },
    });
    expect(later.creditedXp).toBe(5_000);
    // Enregistrée par l'app : plafond général seulement.
    expect(decideActivity({ ...base, summary: long }).creditedXp).toBe(40_000);
  });

  it('ajoute 15 % d’XP par jour de repos, 2 au plus, sans toucher au plafond', () => {
    const rested = decideActivity({
      ...base,
      history: { ...history, recentStarts: [start - 3 * DAY_MS] },
    });
    expect(rested.creditedXp).toBe(5_000);
    expect(rested.restBonus).toEqual({ days: 2, xp: 1_500 });
    expect(rested.gains[0]).toMatchObject({ creatureId: 'a', xp: 6_500 });

    const oneDay = decideActivity({
      ...base,
      history: { ...history, recentStarts: [start - 3 * DAY_MS, start - 2 * DAY_MS] },
    });
    expect(oneDay.restBonus).toEqual({ days: 1, xp: 750 });
    expect(decideActivity(base).restBonus).toEqual({ days: 0, xp: 0 });
  });

  it('active Plante en forêt et Sociable en groupe (ADR 0016)', () => {
    const forest = decideActivity({ ...base, terrain: ['forest'] });
    expect(forest.categories).toEqual(['plant']);
    expect(forest.essences).toMatchObject({ plant: 25 });
    expect(forest.updatedCreatures[0]?.metrics.trailDistanceM).toBe(5_000);

    const group = decideActivity({ ...base, groupSize: 2 });
    expect(group.categories).toEqual(['social']);
    expect(group.updatedCreatures[0]?.metrics.groupRuns).toBe(1);
  });

  it('donne 5 Essences par km crédité pour chaque type activé, plus l’affinité de l’active', () => {
    // Créature active de type Feu : 1 Essence Feu par km (règles v6).
    expect(decideActivity(base).essences).toEqual({ normal: 25, fire: 5 });
    const night = decideActivity({ ...base, localHour: 22 });
    expect(night.essences).toEqual({ dark: 25, fire: 5 });
  });

  it('tire les mêmes rencontres pour la même graine, jusqu’à 2 pour 5 km', () => {
    const drops = Array.from(
      { length: 40 },
      (_, seed) => decideActivity({ ...base, seed }).dropSpeciesIds,
    );
    expect(drops).toEqual(
      Array.from({ length: 40 }, (_, seed) => decideActivity({ ...base, seed }).dropSpeciesIds),
    );
    expect(drops.some((ids) => ids.includes('piaflet'))).toBe(true);
    expect(drops.some((ids) => ids.length === 0)).toBe(true);
    expect(drops.some((ids) => ids.length === 2)).toBe(true);
    expect(drops.every((ids) => ids.length <= 2)).toBe(true);
  });

  it('garantit une rencontre à la première sortie acceptée (règles v6)', () => {
    const first = { ...history, recentStarts: [], firstAcceptedRun: true };
    for (let seed = 0; seed < 40; seed += 1) {
      expect(
        decideActivity({ ...base, history: first, seed }).dropSpeciesIds.length,
      ).toBeGreaterThan(0);
    }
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

describe('fenêtre de dates acceptée', () => {
  const now = Date.UTC(2026, 10, 17, 12);
  const span = (startedAt: number, durationMs = 30 * 60_000) => ({
    startedAt,
    endedAt: startedAt + durationMs,
  });

  it('accepte une sortie récente, jusqu’à 30 jours', () => {
    expect(isWithinAcceptedWindow(span(now - 60 * 60_000), now)).toBe(true);
    expect(isWithinAcceptedWindow(span(now - 30 * DAY_MS), now)).toBe(true);
  });

  it('refuse une sortie de plus de 30 jours (plafond quotidien contourné)', () => {
    expect(isWithinAcceptedWindow(span(now - 30 * DAY_MS - 1), now)).toBe(false);
    expect(isWithinAcceptedWindow(span(Date.UTC(2020, 0, 1)), now)).toBe(false);
  });

  it('tolère une horloge un peu en avance, pas une sortie datée dans le futur', () => {
    expect(isWithinAcceptedWindow(span(now - 30 * 60_000 + CLOCK_SKEW_MS), now)).toBe(true);
    expect(isWithinAcceptedWindow(span(now - 30 * 60_000 + CLOCK_SKEW_MS + 1), now)).toBe(false);
    expect(isWithinAcceptedWindow(span(now + DAY_MS), now)).toBe(false);
  });
});
