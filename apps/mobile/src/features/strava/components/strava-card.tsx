import { RefreshCw } from 'lucide-react-native';
import { useEffect, useRef } from 'react';
import { Alert, View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { describeApiError } from '@/shared/lib/form-errors';
import { useColors } from '@/shared/lib/theme';
import {
  useConnectStrava,
  useDisconnectStrava,
  useRefreshGame,
  useStravaStatus,
  useSyncStrava,
} from '../strava-queries';
import { outcomeMessage, statusLine } from '../strava-text';

/**
 * Liaison Strava (ADR 0026) : relier son compte, synchroniser, délier. Rien
 * n'est affiché si le serveur n'a pas Strava, ou tant que l'état est inconnu.
 */
export function StravaCard() {
  const colors = useColors();
  const { data: status } = useStravaStatus();
  const connect = useConnectStrava();
  const sync = useSyncStrava();
  const disconnect = useDisconnectStrava();
  const refresh = useRefreshGame();

  // Fin des imports en cours : les nouvelles sorties apparaissent dans la liste.
  const pending = status?.pendingImports ?? 0;
  const previous = useRef(pending);
  useEffect(() => {
    if (previous.current > 0 && pending === 0) void refresh();
    previous.current = pending;
  }, [pending, refresh]);

  if (!status?.available) return null;

  const outcome = connect.data === undefined ? null : outcomeMessage(connect.data);
  const error = connect.error ?? sync.error ?? disconnect.error;
  const confirmDisconnect = () =>
    Alert.alert(
      'Délier Strava ?',
      'Vos prochaines sorties Strava ne seront plus importées. Celles déjà importées restent.',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Délier', style: 'destructive', onPress: () => disconnect.mutate() },
      ],
    );

  return (
    <View className="bg-card border-border gap-3 rounded-xl border p-4">
      <Text className="font-bold">Strava</Text>
      <Text variant="muted" accessibilityLiveRegion="polite">
        {statusLine(status, new Date())}
      </Text>
      {outcome ? <Banner tone={outcome.tone} message={outcome.text} /> : null}
      {error ? <Banner tone="error" message={describeApiError(error)} /> : null}
      {sync.data ? (
        <Text variant="muted">
          {sync.data.queued > 0
            ? `${sync.data.queued} nouvelle(s) sortie(s) en route.`
            : 'Rien de nouveau sur Strava.'}
        </Text>
      ) : null}
      {status.connected ? (
        <View className="flex-row gap-2">
          <Button
            variant="outline"
            className="flex-1"
            pending={sync.isPending}
            disabled={disconnect.isPending}
            onPress={() => sync.mutate()}
          >
            <RefreshCw size={18} color={colors.foreground} aria-hidden />
            <Text>Synchroniser</Text>
          </Button>
          <Button
            variant="ghost"
            pending={disconnect.isPending}
            disabled={sync.isPending}
            onPress={confirmDisconnect}
          >
            <Text>Délier</Text>
          </Button>
        </View>
      ) : (
        <Button pending={connect.isPending} onPress={() => connect.mutate()}>
          <Text>Relier mon compte Strava</Text>
        </Button>
      )}
      <Text variant="muted" className="text-xs">
        Comme une trace GPX : 30 derniers jours, XP et rencontres, sans capture de territoire.
      </Text>
    </View>
  );
}
