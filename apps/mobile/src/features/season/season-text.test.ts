import type { Season } from '@runmon/contracts';
import { seasonLegendary } from '@runmon/game-core';
import { describe, expect, it } from 'vitest';
import { lastSeasonText, legendaryText, seasonResetText, seasonTimeLeft } from './season-text';

const legendary = seasonLegendary(370);
const season: Season = {
  index: 370,
  startsAt: '2026-09-28T00:00:00.000Z',
  endsAt: '2026-11-23T00:00:00.000Z',
  legendary: { speciesId: legendary.id, points: 60, target: 150, done: false, claimed: false },
  lastSeason: null,
};

describe('seasonTimeLeft', () => {
  it('compte les jours restants', () => {
    expect(seasonTimeLeft(season, Date.UTC(2026, 10, 15, 12))).toBe('encore 8 jours');
    expect(seasonTimeLeft(season, Date.UTC(2026, 10, 22, 12))).toBe('dernier jour');
  });
});

describe('legendaryText', () => {
  it('suit la quête : en cours, terminée, récompensée', () => {
    expect(legendaryText(season)).toContain(`${legendary.name} : 60 / 150 points`);
    expect(legendaryText({ legendary: { ...season.legendary, points: 150, done: true } })).toBe(
      `Quête terminée : ${legendary.name} vous attend.`,
    );
    expect(legendaryText({ legendary: { ...season.legendary, done: true, claimed: true } })).toBe(
      `${legendary.name} a rejoint vos créatures.`,
    );
  });
});

describe('lastSeasonText', () => {
  const last = { index: 369, rating: 1_600, division: 'master' as const, foulees: 1_200 };

  it('annonce la récompense, puis qu’elle est prise', () => {
    expect(lastSeasonText({ ...last, claimed: false })).toBe(
      'Saison précédente terminée en division Maître : 1200 Foulées à prendre.',
    );
    expect(lastSeasonText({ ...last, claimed: true })).toContain('récompense reçue');
  });
});

describe('seasonResetText', () => {
  it('montre la remise à niveau sur un exemple chiffré', () => {
    expect(seasonResetText()).toMatch(/1.?400 pts deviennent 1.?200 pts/);
  });
});
