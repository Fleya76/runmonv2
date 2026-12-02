import { ApiError } from '@runmon/api-client';
import type { StravaStatus } from '@runmon/contracts';
import { describe, expect, it } from 'vitest';
import { formatRelativeDays } from './strava-format';
import { outcomeMessage, statusLine, stravaErrorMessage, syncResultText } from './strava-text';

const connected: StravaStatus = {
  available: true,
  connected: true,
  athleteName: 'Ada L.',
  connectedAt: '2026-11-10T08:00:00.000Z',
  lastSyncAt: '2026-11-15T08:00:00.000Z',
  pendingImports: 0,
};
const now = new Date(2026, 10, 16, 12);

describe('outcomeMessage', () => {
  it('traduit chaque issue de l’autorisation, et ignore le reste', () => {
    expect(outcomeMessage('connected')?.tone).toBe('success');
    expect(outcomeMessage('already-linked')?.text).toContain('autre joueur');
    expect(outcomeMessage('missing-scope')?.tone).toBe('error');
    expect(outcomeMessage('autre chose')).toBeNull();
    expect(outcomeMessage(undefined)).toBeNull();
  });
});

describe('statusLine', () => {
  it('invite à relier Strava', () => {
    expect(statusLine({ ...connected, connected: false, athleteName: null }, now)).toContain(
      'Reliez Strava',
    );
  });

  it('montre les imports en cours, sinon la dernière synchronisation', () => {
    expect(statusLine({ ...connected, pendingImports: 2 }, now)).toBe(
      'Relié à Ada L. · 2 sorties en cours d’import…',
    );
    expect(
      statusLine({ ...connected, lastSyncAt: new Date(2026, 10, 15, 9).toISOString() }, now),
    ).toBe('Relié à Ada L. · dernière synchronisation hier');
  });
});

describe('formatRelativeDays', () => {
  it('compte en jours calendaires', () => {
    expect(formatRelativeDays(new Date(2026, 10, 16, 1), now)).toBe('aujourd’hui');
    expect(formatRelativeDays(new Date(2026, 10, 13, 23), now)).toBe('il y a 3 jours');
  });
});

describe('stravaErrorMessage', () => {
  it('distingue Strava indisponible des autres erreurs serveur', () => {
    expect(stravaErrorMessage(new ApiError(503, 'STRAVA_UNAVAILABLE', 'x'))).toContain('Strava');
    expect(stravaErrorMessage(new ApiError(500, 'INTERNAL', 'x'))).toBe(
      'Le service rencontre un problème. Réessayez plus tard.',
    );
  });
});

describe('syncResultText', () => {
  it('accorde le nombre de sorties en route', () => {
    expect(syncResultText(0)).toBe('Rien de nouveau sur Strava.');
    expect(syncResultText(1)).toBe('1 nouvelle sortie en route.');
    expect(syncResultText(3)).toBe('3 nouvelles sorties en route.');
  });
});
