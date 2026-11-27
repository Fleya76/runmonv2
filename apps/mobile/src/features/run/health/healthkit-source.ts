import type { queryWorkoutSamples } from '@kingstinct/react-native-healthkit';
import type { HealthRoutePoint, HealthSource, HealthWorkout } from './health-import';

type WorkoutProxy = Awaited<ReturnType<typeof queryWorkoutSamples>>[number];

/** Apple Santé, en lecture seule. Chargé à la demande : le module natif est absent d'Expo Go. */
export async function createHealthKitSource(): Promise<HealthSource> {
  const healthKit = await import('@kingstinct/react-native-healthkit');
  const { WorkoutActivityType } = healthKit;
  const kinds = new Map<number, HealthWorkout['kind']>([
    [WorkoutActivityType.running, 'run'],
    [WorkoutActivityType.walking, 'walk'],
    [WorkoutActivityType.hiking, 'walk'],
  ]);
  const proxies = new Map<string, WorkoutProxy>();

  return {
    async requestAccess() {
      if (!healthKit.isHealthDataAvailable()) return 'unavailable';
      await healthKit.requestAuthorization({
        toRead: ['HKWorkoutTypeIdentifier', 'HKWorkoutRouteTypeIdentifier'],
      });
      // iOS ne dit jamais si la lecture a été refusée : la liste revient simplement vide.
      return 'granted';
    },

    async listWorkouts(since) {
      const samples = await healthKit.queryWorkoutSamples({
        filter: { date: { startDate: since } },
        limit: 100,
        ascending: false,
      });
      proxies.clear();
      const workouts: HealthWorkout[] = [];
      for (const sample of samples) {
        const kind = kinds.get(sample.workoutActivityType);
        if (!kind) continue;
        proxies.set(sample.uuid, sample);
        workouts.push({
          id: sample.uuid,
          kind,
          startedAt: sample.startDate,
          endedAt: sample.endDate,
        });
      }
      return workouts;
    },

    async readRoute(workoutId) {
      const routes = (await proxies.get(workoutId)?.getWorkoutRoutes()) ?? [];
      return routes.flatMap((route) =>
        route.locations.map((location): HealthRoutePoint => ({
          lat: location.latitude,
          lon: location.longitude,
          t: location.date.getTime(),
          alt: location.verticalAccuracy >= 0 ? location.altitude : null,
          accuracy: location.horizontalAccuracy,
        })),
      );
    },
  };
}
