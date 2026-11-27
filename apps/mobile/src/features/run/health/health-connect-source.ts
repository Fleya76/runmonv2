import type { requestExerciseRoute } from 'react-native-health-connect';
import type { HealthRoutePoint, HealthSource, HealthWorkout } from './health-import';

type Location = Awaited<ReturnType<typeof requestExerciseRoute>>[number];

/** Codes `ExerciseType` de Health Connect. Le tapis de course n'a pas de parcours GPS. */
const KIND_BY_EXERCISE: ReadonlyMap<number, HealthWorkout['kind']> = new Map([
  [56, 'run'],
  [79, 'walk'],
  [37, 'walk'],
]);

const SDK_AVAILABLE = 3;

function toRoutePoint(location: Location): HealthRoutePoint {
  return {
    lat: location.latitude,
    lon: location.longitude,
    t: Date.parse(location.time),
    alt: location.altitude?.unit === 'meters' ? location.altitude.value : null,
    accuracy:
      location.horizontalAccuracy?.unit === 'meters' ? location.horizontalAccuracy.value : null,
  };
}

/** Health Connect, en lecture seule. Chargé à la demande : le module natif est absent d'Expo Go. */
export async function createHealthConnectSource(): Promise<HealthSource> {
  const healthConnect = await import('react-native-health-connect');

  return {
    async requestAccess() {
      if ((await healthConnect.getSdkStatus()) !== SDK_AVAILABLE) return 'unavailable';
      if (!(await healthConnect.initialize())) return 'unavailable';
      const granted = await healthConnect.requestPermission([
        { accessType: 'read', recordType: 'ExerciseSession' },
      ]);
      return granted.some(
        (permission) =>
          permission.accessType === 'read' &&
          'recordType' in permission &&
          permission.recordType === 'ExerciseSession',
      )
        ? 'granted'
        : 'denied';
    },

    async listWorkouts(since) {
      const { records } = await healthConnect.readRecords('ExerciseSession', {
        timeRangeFilter: {
          operator: 'between',
          startTime: since.toISOString(),
          endTime: new Date().toISOString(),
        },
        ascendingOrder: false,
        pageSize: 100,
      });
      const workouts: HealthWorkout[] = [];
      for (const record of records) {
        const kind = KIND_BY_EXERCISE.get(record.exerciseType);
        const id = record.metadata?.id;
        if (!kind || !id) continue;
        workouts.push({
          id,
          kind,
          startedAt: new Date(record.startTime),
          endedAt: new Date(record.endTime),
        });
      }
      return workouts;
    },

    async readRoute(workoutId) {
      const record = await healthConnect.readRecord('ExerciseSession', workoutId);
      const stored = record.exerciseRoute?.route ?? [];
      // Sans parcours lisible, Android demande l'accord pour cette séance précise.
      const route =
        stored.length > 0 ? stored : await healthConnect.requestExerciseRoute(workoutId);
      return (route ?? []).map(toRoutePoint);
    },
  };
}
