import type { Mission } from '@runmon/contracts';
import { describe, expect, it } from 'vitest';
import {
  splitDailyMissions,
  chestText,
  missionProgressText,
  missionRewardText,
  openRunMissions,
  runFirst,
  splitWeeklyMissions,
  weeklyProgressText,
} from './mission-text';

const mission: Mission = {
  day: '2026-11-14',
  slot: 0,
  missionId: 'move-3k',
  kind: 'run',
  title: 'Parcourez 3 km',
  target: 3_000,
  progress: 1_200,
  completed: false,
  claimed: false,
  reward: { foulees: 60, xp: 500 },
};

describe('missionProgressText', () => {
  it('affiche une distance pour une mission de course', () => {
    expect(missionProgressText(mission)).toMatch(/1,2.*km \/ 3.*km/);
  });

  it('affiche un compteur pour une mission jouable partout', () => {
    expect(missionProgressText({ ...mission, kind: 'home', target: 3, progress: 1 })).toBe('1 / 3');
  });
});

describe('missionRewardText', () => {
  it('annonce les Foulées et l’XP', () => {
    expect(missionRewardText(mission)).toBe('+60 Foulées · +500 XP');
  });
});

describe('missions de la semaine', () => {
  const weekly = {
    slot: 0,
    missionId: 'week-move-10k',
    kind: 'run' as const,
    title: 'Parcourez 10 km dans la semaine',
    target: 10_000,
    progress: 4_000,
    completed: false,
    claimed: false,
    foulees: 80,
  };

  it('affiche une distance ou un compteur selon la mission', () => {
    expect(weeklyProgressText(weekly)).toMatch(/4.*km \/ 10.*km/);
    expect(
      weeklyProgressText({ ...weekly, missionId: 'week-duels-5', target: 5, progress: 2 }),
    ).toBe('2 / 5');
  });

  it('dit ce qu’il reste avant le coffre', () => {
    const chest = { needed: 3, completed: 1, ready: false, claimed: false, foulees: 150 };
    expect(chestText(chest)).toBe('Encore 2 missions de la semaine à terminer pour l’ouvrir.');
    expect(chestText({ ...chest, completed: 2 })).toContain('Encore 1 mission');
    expect(chestText({ ...chest, completed: 3, ready: true })).toBe('Coffre prêt à ouvrir !');
    expect(chestText({ ...chest, ready: true, claimed: true })).toContain('Coffre ouvert');
  });

  it('garde visibles les quêtes à réclamer et replie les autres, course en tête', () => {
    const ready = { ...weekly, slot: 1, kind: 'home' as const, completed: true };
    const done = { ...weekly, slot: 2, completed: true, claimed: true };
    const open = { ...weekly, slot: 3, kind: 'home' as const };
    const { shown, folded } = splitWeeklyMissions([open, ready, done, weekly]);
    expect(shown.map((item) => item.slot)).toEqual([1]);
    expect(folded.map((item) => item.slot)).toEqual([2, 0, 3]);
  });
});

describe('splitDailyMissions', () => {
  const quest = (id: string, completed: boolean, claimed = false) => ({ id, completed, claimed });

  it('montre les récompenses à prendre et la première quête à faire, replie le reste', () => {
    const { shown, folded } = splitDailyMissions([
      quest('a', false),
      quest('b', true),
      quest('c', false),
      quest('d', true, true),
    ]);
    expect(shown.map((mission) => mission.id)).toEqual(['a', 'b']);
    expect(folded.map((mission) => mission.id)).toEqual(['c', 'd']);
  });
});

describe('runFirst', () => {
  it('place les quêtes de course en tête sans changer l’ordre du reste', () => {
    const items = [
      { id: 'a', kind: 'home' as const },
      { id: 'b', kind: 'run' as const },
      { id: 'c', kind: 'home' as const },
      { id: 'd', kind: 'run' as const },
    ];
    expect(runFirst(items).map((item) => item.id)).toEqual(['b', 'd', 'a', 'c']);
  });
});

describe('openRunMissions', () => {
  it('compte les quêtes de course non terminées, du jour et de la semaine', () => {
    const item = (kind: 'run' | 'home', completed: boolean) => ({ kind, completed });
    expect(
      openRunMissions({
        items: [item('run', false), item('run', true), item('home', false)],
        weekly: { items: [item('run', false), item('home', false)] },
      }),
    ).toBe(2);
    expect(openRunMissions(undefined)).toBe(0);
  });
});
