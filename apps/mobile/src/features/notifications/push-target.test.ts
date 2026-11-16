import { describe, expect, it } from 'vitest';
import { pushTarget } from './push-target';

describe('pushTarget', () => {
  it('ouvre les écrans prévus', () => {
    const battle = '/battle/0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b';
    expect(pushTarget({ url: battle, kind: 'duel-defense' })).toBe(battle);
    expect(pushTarget({ url: '/zones' })).toBe('/zones');
    const activity = '/activity/0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b';
    expect(pushTarget({ url: activity, kind: 'strava-import' })).toBe(activity);
  });

  it('ignore les données absentes, invalides ou hors liste', () => {
    expect(pushTarget(undefined)).toBeNull();
    expect(pushTarget({})).toBeNull();
    expect(pushTarget({ url: 42 })).toBeNull();
    expect(pushTarget({ url: 'https://example.com' })).toBeNull();
    expect(pushTarget({ url: '/battle/../settings' })).toBeNull();
    expect(pushTarget({ url: '/sign-in' })).toBeNull();
  });
});
