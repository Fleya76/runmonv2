import { ACTIVITY_MAX_POINTS } from '@runmon/contracts';
import { describe, expect, it, vi } from 'vitest';
import { type LocationSample, startSession } from './run-session';
import { createRunTrackingStore } from './run-tracking-store';

const t0 = Date.UTC(2026, 10, 17, 7);

function sample(meters: number, seconds: number): LocationSample {
  return {
    timestamp: t0 + seconds * 1000,
    coords: { latitude: 48.85 + meters / 111_195, longitude: 2.35, altitude: 35, accuracy: 5 },
  };
}

describe('session suivie en arrière-plan', () => {
  it('accumule les lots de positions livrés par la tâche GPS', () => {
    const store = createRunTrackingStore();
    store.begin(startSession('id', 'run', t0));
    store.addLocations([sample(0, 0), sample(14, 5)]);
    // Écran verrouillé : le système livre plusieurs positions d'un coup.
    store.addLocations([sample(28, 10), sample(42, 15), sample(56, 20)]);
    expect(store.getSession()?.points).toHaveLength(5);
  });

  it('remet un lot désordonné dans l’ordre chronologique', () => {
    const store = createRunTrackingStore();
    store.begin(startSession('id', 'run', t0));
    store.addLocations([sample(28, 10), sample(0, 0), sample(14, 5)]);
    expect(store.getSession()?.points.map((point) => point.t)).toEqual([
      t0,
      t0 + 5_000,
      t0 + 10_000,
    ]);
  });

  it('garde la sortie terminée mais ignore les positions arrivées ensuite', () => {
    const store = createRunTrackingStore();
    store.begin(startSession('id', 'run', t0));
    store.addLocations([sample(0, 0)]);
    store.finish();
    // Dernier lot livré par le système après l'appui sur « Terminer ».
    store.addLocations([sample(14, 5)]);
    expect(store.getSession()?.points).toHaveLength(1);
  });

  it('ignore les positions arrivées après l’abandon de la sortie', () => {
    const store = createRunTrackingStore();
    store.begin(startSession('id', 'run', t0));
    store.clear();
    expect(store.addLocations([sample(0, 0)])).toBe(false);
    expect(store.getSession()).toBeNull();
  });

  it('prévient les abonnés à chaque changement, et seulement alors', () => {
    const store = createRunTrackingStore();
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    store.begin(startSession('id', 'run', t0));
    store.addLocations([sample(0, 0)]);
    // Position déjà connue : la session ne change pas.
    store.addLocations([sample(0, 0)]);
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
    store.addLocations([sample(14, 5)]);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('signale un tracé plein pour arrêter la sortie', () => {
    const store = createRunTrackingStore();
    store.begin(startSession('id', 'run', t0));
    const samples = Array.from({ length: ACTIVITY_MAX_POINTS }, (_, i) => sample(i * 3, i));
    expect(store.addLocations(samples)).toBe(true);
    expect(store.getSession()?.points).toHaveLength(ACTIVITY_MAX_POINTS);
  });
});
