import type { ActivityKind } from '@runmon/contracts';
import * as Crypto from 'expo-crypto';
import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  GPS_FORCE_START_AFTER_MS,
  type GpsFix,
  type GpsReadiness,
  gpsReadiness,
} from './gps-readiness';
import {
  isRunLocationActive,
  RUN_LOCATION_OPTIONS,
  RUN_LOCATION_TASK,
  stopRunLocationUpdates,
} from './run-location-task';
import { isFull, startSession } from './run-session';
import { runTrackingStore } from './run-store';

export type TrackerStatus =
  | { kind: 'idle' }
  | { kind: 'requesting' }
  | { kind: 'denied'; canAskAgain: boolean }
  | { kind: 'services-off' }
  /** `background` : le suivi continue écran verrouillé ; sinon, l'application doit rester ouverte. */
  | { kind: 'running'; background: boolean }
  /** En pause : le GPS reste allumé, mais ni le temps ni le chemin ne comptent. */
  | { kind: 'paused'; background: boolean }
  | { kind: 'stopped' }
  /** Sortie retrouvée sur l'appareil après la fermeture de l'application : à reprendre ou envoyer. */
  | { kind: 'recovered' };

/**
 * Suivi GPS d'une sortie, y compris écran verrouillé et application en fond :
 * les positions passent par une tâche d'arrière-plan (`run-location-task`) et
 * s'accumulent dans `runTrackingStore`, que l'écran relit.
 *
 * Seule l'autorisation « pendant l'utilisation » est demandée : la sortie est
 * lancée par le joueur, application ouverte, ce qui suffit sur iOS (mode
 * « location » en arrière-plan) comme sur Android (service de premier plan avec
 * notification).
 *
 * Repli : là où la tâche d'arrière-plan n'est pas disponible (Expo Go sur iOS),
 * le suivi se fait au premier plan et l'écran le signale.
 */
export function useRunTracker() {
  const [status, setStatus] = useState<TrackerStatus>({ kind: 'idle' });
  const session = useSyncExternalStore(runTrackingStore.subscribe, runTrackingStore.getSession);
  const [now, setNow] = useState(() => Date.now());
  // Abonnement du repli au premier plan.
  const foreground = useRef<Location.LocationSubscription | null>(null);
  // Préchauffage avant le départ : écoute de la position, rien n'est enregistré.
  const warmup = useRef<Location.LocationSubscription | null>(null);
  const [warm, setWarm] = useState<{ since: number; fix: GpsFix | null } | null>(null);
  const mounted = useRef(true);
  // Change à chaque arrêt : une écoute qui arrive après le départ est aussitôt coupée.
  const warmupRound = useRef(0);

  const stopWarmup = useCallback(() => {
    warmupRound.current += 1;
    warmup.current?.remove();
    warmup.current = null;
    setWarm(null);
  }, []);

  const stopTracking = useCallback(async () => {
    runTrackingStore.finish();
    foreground.current?.remove();
    foreground.current = null;
    await stopRunLocationUpdates();
  }, []);

  // Écran quitté (sortie envoyée ou abandonnée) : arrêt du GPS et oubli de la session.
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      warmupRound.current += 1;
      warmup.current?.remove();
      warmup.current = null;
      void stopTracking();
      runTrackingStore.clear();
    };
  }, [stopTracking]);

  /** Autorisation et services de localisation ; `false` (et l'état affiché) s'ils manquent. */
  const ensureLocation = useCallback(async () => {
    setStatus({ kind: 'requesting' });
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== Location.PermissionStatus.GRANTED) {
      setStatus({ kind: 'denied', canAskAgain: permission.canAskAgain });
      return false;
    }
    if (!(await Location.hasServicesEnabledAsync())) {
      setStatus({ kind: 'services-off' });
      return false;
    }
    return true;
  }, []);

  /**
   * Autorisation, puis écoute de la position pour que « Démarrer » parte sur un
   * GPS déjà précis. Relancé par « Réessayer » après un refus ou une localisation coupée.
   */
  const warmUp = useCallback(async () => {
    if (!(await ensureLocation())) return;
    setStatus({ kind: 'idle' });
    if (warmup.current || !mounted.current) return;
    const round = warmupRound.current;
    const since = Date.now();
    setNow(since);
    setWarm({ since, fix: null });
    try {
      const subscription = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1_000, distanceInterval: 0 },
        (location) => {
          setWarm(
            (previous) => previous && { ...previous, fix: { accuracyM: location.coords.accuracy } },
          );
        },
      );
      // Écran quitté ou sortie lancée pendant l'attente : pas d'écoute orpheline.
      if (mounted.current && round === warmupRound.current && warmup.current === null) {
        warmup.current = subscription;
      } else subscription.remove();
    } catch {
      // Écoute impossible : « Démarrer » reste disponible, comme avant le préchauffage.
      setWarm(null);
    }
  }, [ensureLocation]);

  // Écran rouvert : une sortie sauvegardée (application tuée par le système) ou
  // encore suivie par la tâche GPS est retrouvée au lieu d'être perdue.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const existing =
        runTrackingStore.getSession() ?? runTrackingStore.restore({ tracking: false })?.session;
      // Aucune sortie à retrouver : l'écran de départ préchauffe le GPS.
      if (!existing) {
        if (!cancelled) await warmUp();
        return;
      }
      const live = await isRunLocationActive();
      if (cancelled) return;
      if (live && runTrackingStore.getSession()?.pausedAt === null) {
        setStatus({ kind: 'running', background: true });
      } else if (live) {
        setStatus({ kind: 'paused', background: true });
      } else {
        runTrackingStore.finish();
        setStatus({ kind: 'recovered' });
      }
      setNow(Date.now());
    })();
    return () => {
      cancelled = true;
    };
  }, [warmUp]);

  // Tracé plein (plus de 10 h) : la sortie est terminée. La tâche d'arrière-plan
  // s'arrête d'elle-même, le repli au premier plan dans son callback.
  const full = session !== null && isFull(session);
  const current: TrackerStatus =
    (status.kind === 'running' || status.kind === 'paused') && full ? { kind: 'stopped' } : status;

  // Chronomètre affiché : une mise à jour par seconde pendant la sortie (rattrapée au retour au premier plan).
  useEffect(() => {
    if (current.kind !== 'running') return;
    const timer = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(timer);
  }, [current.kind]);

  /** Démarre le GPS d'arrière-plan, ou le repli au premier plan. */
  const launchUpdates = useCallback(async () => {
    try {
      await Location.startLocationUpdatesAsync(RUN_LOCATION_TASK, RUN_LOCATION_OPTIONS);
      setStatus({ kind: 'running', background: true });
    } catch {
      foreground.current = await Location.watchPositionAsync(RUN_LOCATION_OPTIONS, (location) => {
        if (runTrackingStore.addLocations([location])) void stopTracking();
      });
      setStatus({ kind: 'running', background: false });
    }
  }, [stopTracking]);

  // Fin du délai sans position précise : le départ « quand même » devient possible.
  const searching = warm !== null && gpsReadiness(warm.fix, now - warm.since) === 'searching';
  useEffect(() => {
    if (!searching || warm === null) return;
    const timer = setTimeout(
      () => setNow(Date.now()),
      Math.max(0, warm.since + GPS_FORCE_START_AFTER_MS - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [searching, warm]);

  /** État du GPS avant le départ ; `null` sans préchauffage (sortie en cours, écoute impossible). */
  const readiness: GpsReadiness | null =
    warm !== null && current.kind === 'idle' ? gpsReadiness(warm.fix, now - warm.since) : null;

  const start = useCallback(
    async (kind: ActivityKind) => {
      stopWarmup();
      if (!(await ensureLocation())) return;
      // Une tâche restée active (sortie précédente interrompue) ne doit pas alimenter la nouvelle.
      await stopTracking();
      const startedAt = Date.now();
      runTrackingStore.begin(startSession(Crypto.randomUUID(), kind, startedAt));
      setNow(startedAt);
      await launchUpdates();
    },
    [ensureLocation, launchUpdates, stopTracking, stopWarmup],
  );

  /** Reprend une sortie retrouvée : le temps passé application fermée devient une pause. */
  const continueRecovered = useCallback(async () => {
    if (!(await ensureLocation())) {
      setStatus({ kind: 'recovered' });
      return;
    }
    runTrackingStore.continueRecovered(Date.now());
    setNow(Date.now());
    await launchUpdates();
  }, [ensureLocation, launchUpdates]);

  const pause = useCallback(() => {
    if (status.kind !== 'running') return;
    runTrackingStore.pause(Date.now());
    setNow(Date.now());
    setStatus({ kind: 'paused', background: status.background });
  }, [status]);

  const resume = useCallback(() => {
    if (status.kind !== 'paused') return;
    runTrackingStore.resume(Date.now());
    setNow(Date.now());
    setStatus({ kind: 'running', background: status.background });
  }, [status]);

  const stop = useCallback(() => {
    void stopTracking();
    setNow(Date.now());
    setStatus({ kind: 'stopped' });
  }, [stopTracking]);

  const reset = useCallback(() => {
    void stopTracking();
    runTrackingStore.clear();
    setStatus({ kind: 'idle' });
  }, [stopTracking]);

  return {
    status: current,
    session,
    now,
    readiness,
    warmUp,
    start,
    stop,
    reset,
    pause,
    resume,
    continueRecovered,
  };
}
