import type { Mission } from '@runmon/contracts';
import { describe, expect, it } from 'vitest';
import { missionProgressText, missionRewardText } from './mission-text';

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
