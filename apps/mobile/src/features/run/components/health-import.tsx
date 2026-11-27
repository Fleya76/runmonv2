import { ApiError } from '@runmon/api-client';
import { RULES } from '@runmon/game-core';
import * as Crypto from 'expo-crypto';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { GameIcon } from '@/shared/components/game-icon';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { formatDateTime } from '@/shared/lib/format';
import { describeApiError } from '@/shared/lib/form-errors';
import {
  latestWorkouts,
  toTrackPoints,
  uuidFromHash,
  type HealthSource,
  type HealthWorkout,
} from '../health/health-import';
import { healthSourceLabel, isRunningInExpoGo, loadHealthSource } from '../health/health-source';
import { useSubmitActivity } from '../run-queries';

const MAX_LISTED_WORKOUTS = 10;
const KIND_LABELS = { run: 'Course', walk: 'Marche' } as const;

/** Import d'une séance d'Apple Santé ou de Health Connect, choisie par le joueur. */
export function HealthImport() {
  if (!healthSourceLabel) return null;
  if (isRunningInExpoGo) {
    return __DEV__ ? (
      <Text variant="muted">Import {healthSourceLabel} : indisponible dans Expo Go.</Text>
    ) : null;
  }
  return <HealthImportPanel label={healthSourceLabel} />;
}

function HealthImportPanel({ label }: { label: string }) {
  const router = useRouter();
  const submit = useSubmitActivity();
  const [source, setSource] = useState<HealthSource | null>(null);
  const [workouts, setWorkouts] = useState<HealthWorkout[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const load = async () => {
    setLocalError(null);
    setLoading(true);
    try {
      const health = source ?? (await loadHealthSource());
      setSource(health);
      const access = await health.requestAccess();
      if (access === 'unavailable') {
        setLocalError(`${label} n’est pas disponible sur cet appareil.`);
        return;
      }
      if (access === 'denied') {
        setLocalError(`Autorisez RunMon à lire vos entraînements dans ${label}.`);
        return;
      }
      const since = new Date(Date.now() - RULES.import.maxAgeDays * 24 * 60 * 60 * 1000);
      setWorkouts(latestWorkouts(await health.listWorkouts(since), MAX_LISTED_WORKOUTS));
    } catch {
      setLocalError(`Impossible de lire vos entraînements dans ${label}.`);
    } finally {
      setLoading(false);
    }
  };

  const importWorkout = async (workout: HealthWorkout) => {
    if (!source) return;
    setLocalError(null);
    setImportingId(workout.id);
    try {
      const points = toTrackPoints(await source.readRoute(workout.id));
      if (points.length < 2) {
        setLocalError('Cette séance n’a pas de parcours GPS à importer.');
        return;
      }
      const hash = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        `health:${workout.id}`,
      );
      const result = await submit.mutateAsync({
        clientId: uuidFromHash(hash),
        kind: workout.kind,
        source: 'gpx',
        points,
      });
      router.push({
        pathname: '/activity/[activityId]',
        params: { activityId: result.activity.id },
      });
    } catch (error) {
      // Les erreurs d'API sont affichées via `submit.error`.
      if (!(error instanceof ApiError)) {
        setLocalError('Impossible de lire le parcours de cette séance.');
      }
    } finally {
      setImportingId(null);
    }
  };

  const error = localError ?? (submit.error ? describeApiError(submit.error) : null);
  return (
    <View className="gap-2">
      {error ? <Banner tone="error" message={error} /> : null}
      <Button variant="secondary" pending={loading} onPress={() => void load()}>
        <GameIcon name="shoe" size={24} />
        <Text>Importer depuis {label}</Text>
      </Button>
      {workouts?.length === 0 ? (
        <Text variant="muted">
          Aucune course ou marche trouvée sur les {RULES.import.maxAgeDays} derniers jours. Vérifiez
          l’accès de RunMon dans {label}.
        </Text>
      ) : null}
      {workouts?.map((workout) => (
        <Button
          key={workout.id}
          variant="outline"
          pending={importingId === workout.id}
          disabled={importingId !== null}
          accessibilityLabel={`Importer ${KIND_LABELS[workout.kind]} du ${formatDateTime(workout.startedAt.toISOString())}`}
          onPress={() => void importWorkout(workout)}
        >
          <Text>
            {KIND_LABELS[workout.kind]} · {formatDateTime(workout.startedAt.toISOString())}
          </Text>
        </Button>
      ))}
    </View>
  );
}
