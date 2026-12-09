import type { Assault, Siege } from '@runmon/contracts';
import { describe, expect, it } from 'vitest';
import {
  assaultBlocker,
  assaultsLeftText,
  assaultSummary,
  garrisonText,
  mapNotice,
  rentText,
  siegeSummary,
} from './territory-text';

const cell = { zoneId: 'z', shielded: false, defended: true, garrison: 70 };

describe('assaultBlocker', () => {
  it('autorise l’assaut d’une zone défendue, debout et sans bouclier', () => {
    expect(assaultBlocker(cell, 3)).toBeNull();
    expect(assaultBlocker(cell, null)).toBeNull();
  });

  it('explique chaque refus', () => {
    expect(assaultBlocker({ ...cell, shielded: true }, 3)).toContain('bouclier');
    expect(assaultBlocker({ ...cell, defended: false }, 3)).toContain('sans défenseur');
    expect(assaultBlocker({ ...cell, garrison: 0 }, 3)).toContain('Garnison tombée');
    expect(assaultBlocker(cell, 0)).toContain('3 assauts');
  });
});

describe('assaultsLeftText', () => {
  it('compte les assauts restants du jour', () => {
    expect(assaultsLeftText(3)).toBe('Encore 3 assauts à distance aujourd’hui.');
    expect(assaultsLeftText(1)).toBe('Dernier assaut à distance du jour.');
  });

  it('se tait si le quota est inconnu ou épuisé (le refus l’explique déjà)', () => {
    expect(assaultsLeftText(null)).toBeNull();
    expect(assaultsLeftText(0)).toBeNull();
  });
});

describe('garrisonText', () => {
  it('signale une zone vulnérable', () => {
    expect(garrisonText({ garrison: { current: 70, max: 100 }, vulnerable: false })).toBe(
      'Garnison 70 / 100',
    );
    expect(garrisonText({ garrison: { current: 50, max: 50 }, vulnerable: true })).toContain(
      'vulnérable',
    );
  });
});

describe('rentText', () => {
  it('annonce la rente, ou qu’elle est déjà collectée', () => {
    expect(rentText({ cells: 0, amount: 0, claimedToday: false })).toContain('Aucun hexagone');
    expect(rentText({ cells: 16, amount: 40, claimedToday: false })).toBe(
      'Rente du jour : 40 Foulées pour 16 hexagones.',
    );
    expect(rentText({ cells: 1, amount: 10, claimedToday: true })).toBe(
      'Rente du jour collectée (1 hexagone).',
    );
  });
});

describe('assaultSummary', () => {
  const assault: Assault = {
    id: '0190f6c2-0000-7000-8000-000000000001',
    role: 'attacker',
    zoneId: null,
    result: 'won',
    damage: 30,
    battleId: null,
    createdAt: '2026-11-14T10:00:00.000Z',
  };

  it('raconte l’assaut des deux côtés', () => {
    expect(assaultSummary(assault)).toBe('Assaut réussi : garnison −30.');
    expect(assaultSummary({ ...assault, result: 'lost', damage: 0 })).toContain('repoussé');
    expect(assaultSummary({ ...assault, role: 'defender', result: 'lost' })).toBe(
      'Votre zone a perdu 30 points de garnison.',
    );
    expect(assaultSummary({ ...assault, role: 'defender', result: 'won', damage: 0 })).toBe(
      'Assaut repoussé par votre défenseur.',
    );
  });
});

describe('mapNotice', () => {
  const calm = {
    zoomedOut: false,
    error: false,
    loading: false,
    outsidePilot: false,
    truncated: false,
    empty: false,
  };

  it('ne dit rien quand des zones sont affichées', () => {
    expect(mapNotice(calm)).toBeNull();
  });

  it('dit où se jouent les territoires hors de la zone pilote, avant la carte vide', () => {
    expect(mapNotice({ ...calm, outsidePilot: true, empty: true })).toBe(
      'Pendant la bêta, les territoires se jouent à Rouen. Vos sorties d’ici comptent pour le reste.',
    );
    expect(mapNotice({ ...calm, outsidePilot: true, error: true })).toBe(
      'Territoires indisponibles pour le moment.',
    );
  });

  it('explique comment prendre une zone sur une carte vide', () => {
    expect(mapNotice({ ...calm, empty: true })).toContain('courez au moins 150 m');
  });

  it('fait passer le zoom et les erreurs avant la carte vide', () => {
    expect(mapNotice({ ...calm, zoomedOut: true, empty: true })).toBe(
      'Zoomez pour voir les territoires.',
    );
    expect(mapNotice({ ...calm, error: true, empty: true })).toBe(
      'Territoires indisponibles pour le moment.',
    );
  });

  it('signale le premier chargement, après le zoom et les erreurs', () => {
    expect(mapNotice({ ...calm, loading: true })).toBe('Chargement des territoires…');
    expect(mapNotice({ ...calm, loading: true, zoomedOut: true })).toBe(
      'Zoomez pour voir les territoires.',
    );
  });
});

describe('siegeSummary', () => {
  const siege: Siege = {
    id: '00000000-0000-4000-8000-000000000001',
    role: 'attacker',
    status: 'won',
    zoneId: null,
    cellCount: 3,
    center: { lat: 48.85, lon: 2.35 },
    battleId: null,
    expiresAt: '2026-12-01T12:00:00.000Z',
    createdAt: '2026-11-30T12:00:00.000Z',
    resolvedAt: '2026-11-30T13:00:00.000Z',
  };

  it('accorde l’issue avec « hexagone », au masculin', () => {
    expect(siegeSummary(siege)).toBe('Siège gagné : 3 hexagones conquis.');
    expect(siegeSummary({ ...siege, role: 'defender' })).toBe(
      'Zone attaquée : 3 hexagones perdus.',
    );
    expect(siegeSummary({ ...siege, role: 'defender', cellCount: 1 })).toBe(
      'Zone attaquée : 1 hexagone perdu.',
    );
  });
});
