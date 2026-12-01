import type { CrewRaid } from '@runmon/contracts';
import { describe, expect, it } from 'vitest';
import { getSpecies } from '@runmon/game-core';
import {
  crewSizeText,
  damageText,
  inviteMessage,
  memberLine,
  raidBossSpeciesId,
  raidRewardText,
  raidText,
} from './crew-text';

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
    expect(raidText(raid)).toContain('Boss de type Eau : 120 / 250 PV entamés');
    expect(raidText({ ...raid, damage: 250, done: true })).toBe(
      'Boss de type Eau vaincu ! Prenez votre récompense.',
    );
    expect(raidText({ ...raid, done: true, claimed: true })).toContain('récompense reçue');
  });
});

describe('raidRewardText', () => {
  it('annonce Foulées et Essences du type du boss', () => {
    expect(raidRewardText(raid)).toBe('150 Foulées et 20 Essences de type Eau');
  });
});

describe('crewSizeText', () => {
  it('accorde et signale une équipe complète', () => {
    expect(crewSizeText({ memberCount: 1, maxMembers: 30 })).toBe('1 membre');
    expect(crewSizeText({ memberCount: 12, maxMembers: 30 })).toBe('12 membres');
    expect(crewSizeText({ memberCount: 30, maxMembers: 30 })).toBe('30 membres · complète');
  });
});

describe('memberLine', () => {
  it('montre la créature active et la part du boss', () => {
    expect(memberLine({ creatureName: 'Cerfsylve', level: 18, raidPoints: 120 })).toBe(
      'Cerfsylve niv. 18 · 120 dégâts au boss',
    );
  });

  it('accorde « dégât » et gère un membre sans compagnon', () => {
    expect(memberLine({ creatureName: null, level: null, raidPoints: 0 })).toBe(
      'Pas encore de compagnon · 0 dégât au boss',
    );
    expect(damageText(1)).toBe('1 dégât');
  });
});

describe('raidBossSpeciesId', () => {
  it('choisit une espèce du type du boss, jamais légendaire', () => {
    const id = raidBossSpeciesId('water');
    expect(id).not.toBeNull();
    const species = getSpecies(id ?? '');
    expect(species.type).toBe('water');
    expect(species.rarity).not.toBe('legendary');
  });

  it('ne retient que les espèces acceptées, et renvoie null sinon', () => {
    const only = raidBossSpeciesId('water', (id) => id === 'aquajet');
    expect(only).toBe('aquajet');
    expect(raidBossSpeciesId('water', () => false)).toBeNull();
  });
});

describe('inviteMessage', () => {
  it('donne le code lisible et le lien qui ouvre l’équipe', () => {
    const message = inviteMessage({ name: 'Les Foulées', inviteCode: 'KX7M2P' });
    expect(message).toContain('« Les Foulées »');
    expect(message).toContain('Code d’équipe : KX7M2P');
    expect(message).toContain('runmon://join-crew?code=KX7M2P');
  });
});
