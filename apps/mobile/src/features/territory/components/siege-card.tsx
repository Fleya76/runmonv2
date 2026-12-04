import type { Siege } from '@runmon/contracts';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { QueryState } from '@/shared/components/query-state';
import { GameIcon } from '@/shared/components/game-icon';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { useMessages } from '@/shared/i18n/messages';
import { describeApiError } from '@/shared/lib/form-errors';
import { territoryMessages } from '../i18n';
import { useSieges, useStartSiege } from '../territory-queries';
import { siegeSummary } from '../territory-text';

export function SiegeCard({ siege: snapshot }: { siege: Siege }) {
  const router = useRouter();
  // L'état courant du siège, s'il est connu, plutôt que celui du résultat de sortie.
  const siege = useSieges().data?.find((item) => item.id === snapshot.id) ?? snapshot;
  const start = useStartSiege(siege.id);
  const all = useMessages(territoryMessages);
  const t = all.siege;
  const replay = all.replay;
  const playable = siege.role === 'attacker' && siege.status === 'pending';

  const openBattle = (battleId: string) =>
    router.push({ pathname: '/battle/[battleId]', params: { battleId } });

  const play = () =>
    start.mutate(undefined, {
      onSuccess: (updated) => {
        if (updated.battleId) openBattle(updated.battleId);
      },
    });

  return (
    <PixelFrame
      variant="panel"
      ring={playable ? 'ember' : 'none'}
      raised={playable}
      accessibilityLabel={t.label(siegeSummary(siege))}
      contentClassName="gap-3 p-4"
    >
      <View className="flex-row items-center gap-2">
        <GameIcon name="flag" size={24} />
        <Text variant="label" className="text-paper">
          {siege.role === 'attacker' ? t.launched : t.suffered}
        </Text>
      </View>
      <Text>{siegeSummary(siege)}</Text>
      {start.error ? <Banner tone="error" message={describeApiError(start.error)} /> : null}
      {playable ? (
        <Button size="lg" pending={start.isPending} onPress={play}>
          <Text>{siege.battleId ? t.resume : t.play}</Text>
        </Button>
      ) : null}
      {siege.status !== 'pending' && siege.battleId ? (
        <Button variant="secondary" onPress={() => siege.battleId && openBattle(siege.battleId)}>
          <Text>{replay}</Text>
        </Button>
      ) : null}
    </PixelFrame>
  );
}

/** Sièges à jouer (accueil). Rien n'est affiché s'il n'y en a pas. */
export function SiegesToPlay() {
  const { data } = useSieges();
  const t = useMessages(territoryMessages).siege;
  const toPlay = data?.filter((siege) => siege.role === 'attacker' && siege.status === 'pending');
  if (!toPlay || toPlay.length === 0) return null;
  return (
    <View className="gap-3">
      <Text variant="h4" role="heading">
        {t.toPlay(toPlay.length)}
      </Text>
      {toPlay.map((siege) => (
        <SiegeCard key={siege.id} siege={siege} />
      ))}
    </View>
  );
}

/** Sièges de la semaine, en attaque comme en défense. */
export function SiegeHistory() {
  const { data, error, isPending, refetch } = useSieges();
  const t = useMessages(territoryMessages).siege;
  // Pas encore de réponse : chargement ou erreur, jamais « aucun siège ».
  if (!data) {
    return (
      <QueryState
        isPending={isPending}
        error={error}
        onRetry={() => void refetch()}
        loadingLabel={t.loading}
      />
    );
  }
  if (data.length === 0) {
    return <Text variant="muted">{t.none}</Text>;
  }
  return (
    <View className="gap-3">
      {data.map((siege) => (
        <SiegeCard key={siege.id} siege={siege} />
      ))}
    </View>
  );
}
