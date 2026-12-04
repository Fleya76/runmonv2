import { useEffect, useRef } from 'react';
import { Alert, View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { commonMessages } from '@/shared/i18n/common';
import { useMessages } from '@/shared/i18n/messages';
import { stravaMessages } from '../i18n';
import {
  useConnectStrava,
  useDisconnectStrava,
  useRefreshGame,
  useStravaStatus,
  useSyncStrava,
} from '../strava-queries';
import { outcomeMessage, statusLine, stravaErrorMessage, syncResultText } from '../strava-text';

/**
 * Liaison Strava (ADR 0026) : relier son compte, synchroniser, délier. Rien
 * n'est affiché si le serveur n'a pas Strava, ou tant que l'état est inconnu.
 */
export function StravaCard() {
  const { data: status } = useStravaStatus();
  const connect = useConnectStrava();
  const sync = useSyncStrava();
  const disconnect = useDisconnectStrava();
  const refresh = useRefreshGame();
  const t = useMessages(stravaMessages);
  const common = useMessages(commonMessages);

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
  // Une action à la fois à l'écran : le message d'une action précédente (relié, erreur,
  // résultat de synchronisation) ne survit pas à la suivante, ni à la déliaison.
  const run = (mutation: { mutate: () => void }) => {
    for (const other of [connect, sync, disconnect]) other.reset();
    mutation.mutate();
  };
  const confirmDisconnect = () =>
    Alert.alert(t.disconnectTitle, t.disconnectBody, [
      { text: common.cancel, style: 'cancel' },
      { text: t.disconnect, style: 'destructive', onPress: () => run(disconnect) },
    ]);

  return (
    <PixelFrame variant="panel" raised contentClassName="gap-3 p-4">
      <Text variant="h4" role="heading">
        Strava
      </Text>
      <Text variant="muted" accessibilityLiveRegion="polite">
        {statusLine(status, new Date())}
      </Text>
      {outcome ? <Banner tone={outcome.tone} message={outcome.text} /> : null}
      {error ? <Banner tone="error" message={stravaErrorMessage(error)} /> : null}
      {sync.data ? (
        <Text variant="muted" accessibilityLiveRegion="polite">
          {syncResultText(sync.data.queued)}
        </Text>
      ) : null}
      {status.connected ? (
        <View className="flex-row gap-2">
          <Button
            variant="outline"
            className="flex-1"
            pending={sync.isPending}
            disabled={disconnect.isPending}
            onPress={() => run(sync)}
          >
            <Text>{t.sync}</Text>
          </Button>
          <Button
            variant="ghost"
            pending={disconnect.isPending}
            disabled={sync.isPending}
            onPress={confirmDisconnect}
          >
            <Text>{t.disconnect}</Text>
          </Button>
        </View>
      ) : (
        <Button pending={connect.isPending} onPress={() => run(connect)}>
          <Text>{t.connect}</Text>
        </Button>
      )}
      <Text variant="muted">{t.rules}</Text>
    </PixelFrame>
  );
}
