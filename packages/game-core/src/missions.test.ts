import { describe, expect, it } from 'vitest';
import {
  dailyMissions,
  fittingRunMissions,
  EMPTY_DAY_STATS,
  findMission,
  missionProgress,
  MISSIONS,
  rerollMission,
  utcDayIndex,
  WEEKLY_MISSIONS,
  weeklyMissions,
  weeklyProgress,
} from './missions.js';

const player = '0190f6c2-0000-7000-8000-000000000001';

describe('dailyMissions', () => {
  it('donne 3 missions distinctes : une de course, deux jouables partout', () => {
    for (let day = 20_000; day < 20_060; day += 1) {
      const missions = dailyMissions(player, day);
      expect(missions.map((mission) => mission.kind)).toEqual(['run', 'home', 'home']);
      expect(new Set(missions.map((mission) => mission.id)).size).toBe(3);
    }
  });

  it('est stable pour un joueur et un jour, et varie d’un jour à l’autre', () => {
    const ids = (day: number) => dailyMissions(player, day).map((mission) => mission.id);
    expect(ids(20_000)).toEqual(ids(20_000));
    const distinct = new Set(Array.from({ length: 30 }, (_, i) => ids(20_000 + i).join()));
    expect(distinct.size).toBeGreaterThan(5);
  });
});

describe('rerollMission', () => {
  it('remplace par une mission jouable partout, absente du jour', () => {
    const current = dailyMissions(player, 20_000).map((mission) => mission.id);
    const next = rerollMission(player, 20_000, 0, current);
    expect(next?.kind).toBe('home');
    expect(current).not.toContain(next?.id);
  });

  it('renvoie null quand toutes les missions sont déjà là', () => {
    const all = MISSIONS.map((mission) => mission.id);
    expect(rerollMission(player, 20_000, 0, all)).toBeNull();
  });
});

describe('missions de pas (ADR 0028)', () => {
  const days = Array.from({ length: 120 }, (_, i) => 20_000 + i);
  const stepIds = MISSIONS.filter((mission) => mission.requiresSteps).map((mission) => mission.id);

  it('ne sont jamais tirées ni proposées en remplacement sans les pas activés', () => {
    for (const day of days) {
      const ids = dailyMissions(player, day).map((mission) => mission.id);
      expect(ids.filter((id) => stepIds.includes(id))).toEqual([]);
      const next = rerollMission(player, day, 1, ids);
      expect(stepIds).not.toContain(next?.id);
    }
  });

  it('entrent dans le tirage une fois les pas activés, comme missions jouables partout', () => {
    const drawn = days.flatMap((day) =>
      dailyMissions(player, day, { stepsEnabled: true }).filter((mission) =>
        stepIds.includes(mission.id),
      ),
    );
    expect(drawn.length).toBeGreaterThan(0);
    expect(drawn.every((mission) => mission.kind === 'home')).toBe(true);
  });

  it('avancent avec les pas éligibles du jour', () => {
    const mission = findMission('steps-5k');
    if (!mission) throw new Error('mission absente');
    expect(missionProgress(mission, { ...EMPTY_DAY_STATS, steps: 3_200 })).toBe(3_200);
    expect(missionProgress(mission, { ...EMPTY_DAY_STATS, steps: 8_000 })).toBe(5_000);
  });
});

describe('missionProgress', () => {
  it('suit la statistique du jour, bornée à la cible', () => {
    const mission = findMission('move-3k');
    if (!mission) throw new Error('mission absente');
    expect(missionProgress(mission, EMPTY_DAY_STATS)).toBe(0);
    expect(missionProgress(mission, { ...EMPTY_DAY_STATS, distanceM: 1_200 })).toBe(1_200);
    expect(missionProgress(mission, { ...EMPTY_DAY_STATS, distanceM: 9_000 })).toBe(3_000);
  });
});

describe('utcDayIndex', () => {
  it('change à minuit UTC', () => {
    expect(utcDayIndex(Date.UTC(2026, 10, 14, 23, 59))).toBe(utcDayIndex(Date.UTC(2026, 10, 14)));
    expect(utcDayIndex(Date.UTC(2026, 10, 15))).toBe(utcDayIndex(Date.UTC(2026, 10, 14)) + 1);
  });
});

describe('missions de la semaine (ADR 0021)', () => {
  it('donne 4 missions distinctes : une de course, trois jouables partout', () => {
    for (let week = 2_960; week < 3_000; week += 1) {
      const missions = weeklyMissions(player, week);
      expect(missions.map((mission) => mission.kind)).toEqual(['run', 'home', 'home', 'home']);
      expect(new Set(missions.map((mission) => mission.id)).size).toBe(4);
    }
    expect(weeklyMissions(player, 2_960)).toEqual(weeklyMissions(player, 2_960));
  });

  it('suit la statistique de la semaine, bornée à la cible', () => {
    const mission = WEEKLY_MISSIONS.find((item) => item.id === 'week-duels-5');
    if (!mission) throw new Error('mission absente');
    const stats = { distanceM: 0, runs: 0, duelsWon: 7, battlesWon: 9 };
    expect(weeklyProgress(mission, stats)).toBe(5);
    expect(weeklyProgress(mission, { ...stats, duelsWon: 2 })).toBe(2);
  });
});

describe('missions de course à la mesure du joueur (règles v6)', () => {
  const runIds = (typicalRunM: number | null) =>
    new Set(
      Array.from(
        { length: 60 },
        (_, day) =>
          dailyMissions('joueur', 20_000 + day, { typicalRunM }).find((m) => m.kind === 'run')?.id,
      ),
    );

  it('donne 1 km à un joueur sans historique', () => {
    expect(runIds(null)).toEqual(new Set(['move-1k']));
  });

  it('ne demande pas 5 km à un débutant à 2 km par sortie', () => {
    expect(runIds(2_000)).toEqual(new Set(['move-1k']));
  });

  it('varie entre 3 et 5 km pour une sortie habituelle de 5 km', () => {
    expect(runIds(5_000)).toEqual(new Set(['move-3k', 'move-5k']));
  });

  it('propose la plus proche à un marathonien, jamais 1 km', () => {
    expect(runIds(15_000)).toEqual(new Set(['move-5k']));
  });

  it('borne les missions de distance de la semaine à la moyenne habituelle', () => {
    const weeklyRunIds = (typicalWeekM: number | null) =>
      new Set(
        Array.from(
          { length: 80 },
          (_, week) =>
            weeklyMissions('joueur', 2_900 + week, { typicalWeekM }).find((m) => m.kind === 'run')
              ?.id,
        ),
      );
    expect(weeklyRunIds(5_000)).toEqual(new Set(['week-runs-3']));
    expect(weeklyRunIds(null)).toEqual(new Set(['week-move-10k', 'week-runs-3']));
    expect(weeklyRunIds(40_000)).toEqual(
      new Set(['week-move-10k', 'week-move-20k', 'week-runs-3']),
    );
  });
});

describe('fittingRunMissions', () => {
  it('retient la plus proche quand aucune ne convient', () => {
    const missions = [{ target: 1_000 }, { target: 3_000 }];
    expect(fittingRunMissions(missions, 30_000)).toEqual([{ target: 3_000 }]);
  });
});
