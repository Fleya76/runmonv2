/**
 * Enregistrement d'une sortie, sans dépendance à React Native : la logique se
 * teste en isolation, le hook GPS ne fait que lui transmettre les positions.
 *
 * L'affichage en direct utilise les mêmes règles que le serveur
 * (`summarizeTrack`), pour que la distance affichée corresponde à celle qui
 * sera créditée. Le serveur recalcule tout de toute façon.
 */
import { ACTIVITY_MAX_POINTS, type ActivityKind, type TrackPointDto } from '@runmon/contracts';
import { RULES, summarizeTrack } from '@runmon/game-core';

export interface RunSession {
  /** Identifiant d'idempotence : renvoyer la sortie après un échec réseau ne la compte qu'une fois. */
  clientId: string;
  kind: ActivityKind;
  startedAt: number;
  points: TrackPointDto[];
  /** Positions simulées (option développeur « position fictive ») : ignorées. */
  mockedPoints: number;
  inaccuratePoints: number;
}

/** Position telle que la fournit `expo-location`. */
export interface LocationSample {
  timestamp: number;
  mocked?: boolean | undefined;
  coords: {
    latitude: number;
    longitude: number;
    altitude: number | null;
    accuracy: number | null;
  };
}

export function startSession(clientId: string, kind: ActivityKind, now: number): RunSession {
  return { clientId, kind, startedAt: now, points: [], mockedPoints: 0, inaccuratePoints: 0 };
}

export function addLocation(session: RunSession, sample: LocationSample): RunSession {
  if (sample.mocked) return { ...session, mockedPoints: session.mockedPoints + 1 };
  const accuracy = sample.coords.accuracy;
  if (accuracy !== null && accuracy > RULES.track.maxAccuracyM) {
    return { ...session, inaccuratePoints: session.inaccuratePoints + 1 };
  }
  const last = session.points.at(-1);
  if (last && sample.timestamp <= last.t) return session;
  if (session.points.length >= ACTIVITY_MAX_POINTS) return session;
  return {
    ...session,
    points: [
      ...session.points,
      {
        lat: sample.coords.latitude,
        lon: sample.coords.longitude,
        t: Math.round(sample.timestamp),
        alt: sample.coords.altitude,
        accuracy,
      },
    ],
  };
}

export interface LiveStats {
  distanceM: number;
  elevationGainM: number;
  elapsedS: number;
  /** Trop peu de points pour être enregistrée. */
  tooShort: boolean;
  /** Tout ou presque est trop rapide pour la course à pied : la sortie serait refusée. */
  tooFast: boolean;
}

export function liveStats(session: RunSession, now: number): LiveStats {
  const summary = summarizeTrack(session.points);
  return {
    distanceM: summary.validDistanceM,
    elevationGainM: summary.elevationGainM,
    elapsedS: Math.max(0, Math.floor((now - session.startedAt) / 1000)),
    tooShort: summary.rejection === 'TOO_FEW_POINTS',
    tooFast: summary.rejection === 'MOSTLY_TOO_FAST',
  };
}

export function isFull(session: RunSession): boolean {
  return session.points.length >= ACTIVITY_MAX_POINTS;
}
