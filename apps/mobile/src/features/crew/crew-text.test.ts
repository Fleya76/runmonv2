import type { CrewRaid } from '@runmon/contracts';
import { describe, expect, it } from 'vitest';
import { crewSizeText, raidRewardText, raidText } from './crew-text';

const raid: CrewRaid = {
  weekStart: '2026-11-09',
  bossType: 'water',
  hp: 250,
  damage: 120,
  done: false,
  claimed: false,
  reward: { foulees: 150, essences: 20 },
};

describe('raidText', () => {
  it('suit le boss : en cours, vaincu, récompensé', () => {
    expect(raidText(raid)).toContain('Boss Eau : 120 / 250 PV entamés');
    expect(raidText({ ...raid, damage: 250, done: true })).toBe(
      'Boss Eau vaincu ! Prenez votre récompense.',
    );
    expect(raidText({ ...raid, done: true, claimed: true })).toContain('récompense reçue');
  });
});

describe('raidRewardText', () => {
  it('annonce Foulées et Essences du type du boss', () => {
    expect(raidRewardText(raid)).toBe('150 Foulées et 20 Essences Eau');
  });
});

describe('crewSizeText', () => {
  it('accorde et signale une équipe complète', () => {
    expect(crewSizeText({ memberCount: 1, maxMembers: 30 })).toBe('1 membre');
    expect(crewSizeText({ memberCount: 12, maxMembers: 30 })).toBe('12 membres');
    expect(crewSizeText({ memberCount: 30, maxMembers: 30 })).toBe('30 membres · complète');
  });
});
