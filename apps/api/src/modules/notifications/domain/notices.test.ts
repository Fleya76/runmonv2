import { describe, expect, it } from 'vitest';
import { notices } from './notices.js';

describe('notices', () => {
  it('annonce l’issue d’un duel de défense, points signés, avec le combat à revoir', () => {
    const held = notices.duelDefense({
      duelId: 'd1',
      battleId: 'b1',
      attackerName: 'Eve',
      held: true,
      ratingDelta: 12,
      revengeHours: 24,
    });
    expect(held).toMatchObject({
      kind: 'duel-defense',
      dedupeKey: 'duel:d1:defense',
      title: 'Votre défense a tenu',
      url: '/battle/b1',
    });
    expect(held.body).toContain('(+12 points)');
    expect(held.cooldownMs).toBeGreaterThan(0);

    const lost = notices.duelDefense({
      duelId: 'd1',
      battleId: 'b1',
      attackerName: 'Eve',
      held: false,
      ratingDelta: -9,
      revengeHours: 24,
    });
    expect(lost.body).toContain('Eve a battu votre équipe (−9 points)');
    expect(lost.body).toContain('Revanche possible pendant 24 h');
    expect(lost.url).toBe('/league');
  });

  it('ne retient jamais un défi amical : il vient d’un proche, il est rare', () => {
    const notice = notices.friendlyChallenge({
      duelId: 'd2',
      battleId: 'b2',
      challengerName: 'Zoé',
      held: false,
    });
    expect(notice).toMatchObject({ title: 'Zoé vous a défié', cooldownMs: 0 });
    expect(notice.body).toContain('revanche');
  });

  it('accorde le nombre de cellules perdues', () => {
    expect(notices.territoryLost({ eventKey: 'run:a', cells: 1 }).body).toContain('une cellule');
    expect(notices.territoryLost({ eventKey: 'run:a', cells: 4 }).body).toContain('4 cellules');
    expect(notices.territoryLost({ eventKey: 'run:a', cells: 4 }).dedupeKey).toBe(
      'run:a:territory-lost',
    );
  });

  it('prévient l’exclu, une notification par exclusion', () => {
    const first = notices.crewExcluded({
      crewId: 'c',
      crewName: 'Les Foulées',
      at: new Date('2026-11-16T10:00:00Z'),
    });
    const again = notices.crewExcluded({
      crewId: 'c',
      crewName: 'Les Foulées',
      at: new Date('2026-11-24T10:00:00Z'),
    });
    expect(first.body).toContain('Les Foulées');
    expect(first.dedupeKey).not.toBe(again.dedupeKey);
  });

  it('annonce le boss vaincu une fois par équipe et par semaine', () => {
    const notice = notices.crewRaidDone({
      playerId: 'p',
      crewId: 'c',
      crewName: 'Les Foulées',
      week: 2913,
      bossType: 'water',
    });
    expect(notice).toMatchObject({ kind: 'crew-raid-done', url: '/crew', cooldownMs: 0 });
    expect(notice.body).toBe(
      'Les Foulées a battu le boss de type Eau. Votre récompense vous attend.',
    );
    // Clé unique dans toute la table : une par membre.
    expect(notice.dedupeKey).toBe('crew:c:raid:2913:p');
  });

  it('pousse à courir quand la garnison tombe', () => {
    expect(notices.garrisonHit({ assaultId: 'a', garrison: 40, max: 100 }).body).toContain(
      'Garnison à 40/100',
    );
    expect(notices.garrisonHit({ assaultId: 'a', garrison: 0, max: 100 }).body).toContain(
      'La garnison est tombée',
    );
  });
});
