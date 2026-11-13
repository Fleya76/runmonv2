import type { ActivityKind } from '@runmon/contracts';
import * as Crypto from 'expo-crypto';
import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';
import { addLocation, isFull, type RunSession, startSession } from './run-session';

export type TrackerStatus =
  | { kind: 'idle' }
  | { kind: 'requesting' }
  | { kind: 'denied'; canAskAgain: boolean }
  | { kind: 'services-off' }
  | { kind: 'running' }
  | { kind: 'stopped' };

/** Un point toutes les 2 s ou tous les 5 m : précis sans saturer la batterie ni le tracé. */
const WATCH_OPTIONS: Location.LocationOptions = {
  accuracy: Location.Accuracy.BestForNavigation,
  timeInterval: 2_000,
  distanceInterval: 5,
};

/**
 * Suivi GPS d'une sortie, au premier plan seulement (l'application doit rester
 * ouverte). Le suivi en arrière-plan viendra avec un dev client EAS (specs, phase 1).
 */
export function useRunTracker() {
  const [status, setStatus] = useState<TrackerStatus>({ kind: 'idle' });
  const [session, setSession] = useState<RunSession | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const subscription = useRef<Location.LocationSubscription | null>(null);
  // Copie synchrone de la session, lue par le callback GPS (hors cycle de rendu).
  const sessionRef = useRef<RunSession | null>(null);

  const stopWatching = useCallback(() => {
    subscription.current?.remove();
    subscription.current = null;
  }, []);

  // Arrêt du GPS si l'écran est quitté.
  useEffect(() => stopWatching, [stopWatching]);

  // Chronomètre affiché : une mise à jour par seconde pendant la sortie.
  useEffect(() => {
    if (status.kind !== 'running') return;
    const timer = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(timer);
  }, [status.kind]);

  const start = useCallback(
    async (kind: ActivityKind) => {
      setStatus({ kind: 'requesting' });
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== Location.PermissionStatus.GRANTED) {
        setStatus({ kind: 'denied', canAskAgain: permission.canAskAgain });
        return;
      }
      if (!(await Location.hasServicesEnabledAsync())) {
        setStatus({ kind: 'services-off' });
        return;
      }
      const startedAt = Date.now();
      const initial = startSession(Crypto.randomUUID(), kind, startedAt);
      sessionRef.current = initial;
      setSession(initial);
      setNow(startedAt);
      stopWatching();
      subscription.current = await Location.watchPositionAsync(WATCH_OPTIONS, (location) => {
        if (!sessionRef.current) return;
        const next = addLocation(sessionRef.current, location);
        sessionRef.current = next;
        setSession(next);
        // Tracé plein (plus de 10 h) : la sortie s'arrête d'elle-même.
        if (isFull(next)) {
          stopWatching();
          setStatus({ kind: 'stopped' });
        }
      });
      setStatus({ kind: 'running' });
    },
    [stopWatching],
  );

  const stop = useCallback(() => {
    stopWatching();
    setNow(Date.now());
    setStatus({ kind: 'stopped' });
  }, [stopWatching]);

  const reset = useCallback(() => {
    stopWatching();
    sessionRef.current = null;
    setSession(null);
    setStatus({ kind: 'idle' });
  }, [stopWatching]);

  return { status, session, now, start, stop, reset };
}
