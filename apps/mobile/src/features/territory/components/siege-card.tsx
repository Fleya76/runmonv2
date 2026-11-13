import type { Siege } from '@runmon/contracts';
import { useRouter } from 'expo-router';
import { Swords } from 'lucide-react-native';
import { View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { describeApiError } from '@/shared/lib/form-errors';
import { formatTimeLeft } from '@/shared/lib/format';
import { useColors } from '@/shared/lib/theme';
import { useSieges, useStartSiege } from '../territory-queries';

function cells(count: number): string {
  return count > 1 ? `${count} cellules` : '1 cellule';
}

/** Ce que le joueur doit savoir d'un siège, selon son rôle et l'issue. */
export function siegeSummary(siege: Siege): string {
  const stake = cells(siege.cellCount);
  if (siege.role === 'attacker') {
    if (siege.status === 'pending') {
      return `${stake} en jeu · ${formatTimeLeft(siege.expiresAt)} pour le jouer, sinon combat rapide.`;
    }
    return siege.status === 'won'
      ? `Siège gagné : ${stake} conquises.`
      : 'Siège perdu : le défenseur garde sa zone.';
  }
  if (siege.status === 'pending') {
    return `Votre zone est assiégée : ${stake} en jeu. Votre défenseur se battra seul.`;
  }
  return siege.status === 'won'
    ? `Zone attaquée : ${stake} perdues.`
    : 'Défense réussie : la zone est protégée pendant 6 h.';
}

export function SiegeCard({ siege: snapshot }: { siege: Siege }) {
  const router = useRouter();
  const colors = useColors();
  // L'état courant du siège, s'il est connu, plutôt que celui du résultat de sortie.
  const siege = useSieges().data?.find((item) => item.id === snapshot.id) ?? snapshot;
  const start = useStartSiege(siege.id);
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
    <View
      accessibilityLabel={`Siège : ${siegeSummary(siege)}`}
      className={
        playable
          ? 'bg-card border-primary gap-3 rounded-xl border-2 p-4'
          : 'bg-card border-border gap-3 rounded-xl border p-4'
      }
    >
      <View className="flex-row items-center gap-2">
        <Swords size={18} color={colors.foreground} aria-hidden />
        <Text className="font-bold">
          {siege.role === 'attacker' ? 'Siège lancé' : 'Siège subi'}
        </Text>
      </View>
      <Text>{siegeSummary(siege)}</Text>
      {start.error ? <Banner tone="error" message={describeApiError(start.error)} /> : null}
      {playable ? (
        <Button pending={start.isPending} onPress={play}>
          <Text>{siege.battleId ? 'Reprendre le siège' : 'Jouer le siège'}</Text>
        </Button>
      ) : null}
      {!playable && siege.role === 'attacker' && siege.battleId ? (
        <Button variant="outline" onPress={() => siege.battleId && openBattle(siege.battleId)}>
          <Text>Revoir le combat</Text>
        </Button>
      ) : null}
    </View>
  );
}

/** Sièges à jouer (accueil). Rien n'est affiché s'il n'y en a pas. */
export function SiegesToPlay() {
  const { data } = useSieges();
  const toPlay = data?.filter((siege) => siege.role === 'attacker' && siege.status === 'pending');
  if (!toPlay || toPlay.length === 0) return null;
  return (
    <View className="gap-3">
      <Text variant="large" role="heading">
        {toPlay.length > 1 ? `${toPlay.length} sièges à jouer` : 'Siège à jouer'}
      </Text>
      {toPlay.map((siege) => (
        <SiegeCard key={siege.id} siege={siege} />
      ))}
    </View>
  );
}

/** Sièges de la semaine, en attaque comme en défense. */
export function SiegeHistory() {
  const { data } = useSieges();
  if (!data || data.length === 0) {
    return (
      <Text variant="muted">
        Aucun siège cette semaine. Traversez au moins 30 % d’une zone rivale pour l’assiéger.
      </Text>
    );
  }
  return (
    <View className="gap-3">
      {data.map((siege) => (
        <SiegeCard key={siege.id} siege={siege} />
      ))}
    </View>
  );
}
