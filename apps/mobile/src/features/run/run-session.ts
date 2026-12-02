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
  /** Pauses terminées, envoyées au serveur : leur durée et leur chemin ne comptent pas. */
  pauses: RunPause[];
  /** Début de la pause en cours, ou `null`. */
  pausedAt: number | null;
}

export interface RunPause {
  from: number;
  to: number;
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
  return {
    clientId,
    kind,
    startedAt: now,
    points: [],
    mockedPoints: 0,
    inaccuratePoints: 0,
    pauses: [],
    pausedAt: null,
  };
}

export function isPaused(session: RunSession): boolean {
  return session.pausedAt !== null;
}

export function pauseSession(session: RunSession, now: number): RunSession {
  return isPaused(session) ? session : { ...session, pausedAt: now };
}

export function resumeSession(session: RunSession, now: number): RunSession {
  if (session.pausedAt === null) return session;
  const pause = { from: session.pausedAt, to: Math.max(now, session.pausedAt + 1) };
  return { ...session, pauses: [...session.pauses, pause], pausedAt: null };
}

/**
 * Fin de sortie pendant une pause : la pause ouverte est simplement oubliée, la
 * sortie s'arrête au dernier point enregistré.
 */
export function closeSession(session: RunSession): RunSession {
  return session.pausedAt === null ? session : { ...session, pausedAt: null };
}

/** Une position datée d'une pause (lot livré en retard) n'est pas enregistrée. */
function duringPause(session: RunSession, timestamp: number): boolean {
  if (session.pausedAt !== null && timestamp >= session.pausedAt) return true;
  return session.pauses.some((pause) => timestamp > pause.from && timestamp < pause.to);
}

/** Durée des pauses jusqu'à `now`, pause en cours comprise. */
export function pausedMs(session: RunSession, now: number): number {
  const done = session.pauses.reduce((sum, pause) => sum + (pause.to - pause.from), 0);
  return done + (session.pausedAt === null ? 0 : Math.max(0, now - session.pausedAt));
}

export function addLocation(session: RunSession, sample: LocationSample): RunSession {
  if (duringPause(session, sample.timestamp)) return session;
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
  const summary = summarizeTrack(session.points, { pauses: session.pauses });
  return {
    distanceM: summary.validDistanceM,
    elevationGainM: summary.elevationGainM,
    elapsedS: Math.max(0, Math.floor((now - session.startedAt - pausedMs(session, now)) / 1000)),
    tooShort: summary.rejection === 'TOO_FEW_POINTS',
    tooFast: summary.rejection === 'MOSTLY_TOO_FAST',
  };
}

export function isFull(session: RunSession): boolean {
  return session.points.length >= ACTIVITY_MAX_POINTS;
}

/**
 * Plus lent que 10:00/km en moyenne, la sortie est présélectionnée « Marche ».
 * Au-delà de 7:00/km la VIT est nulle dans les deux cas (`trainingWeights`) :
 * ce seuil ne décide que de l'étiquette, jamais de ce qu'un coureur gagne.
 */
export const WALK_SUGGESTION_PACE_S_PER_KM = 600;

/** Nature proposée à la fin de la sortie ; le joueur peut la changer avant d'enregistrer. */
export function suggestedKind(distanceM: number, elapsedS: number): ActivityKind {
  if (distanceM <= 0) return 'run';
  return elapsedS / (distanceM / 1000) > WALK_SUGGESTION_PACE_S_PER_KM ? 'walk' : 'run';
}
