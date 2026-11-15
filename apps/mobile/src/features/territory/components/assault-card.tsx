import type { TerritoryCell } from '@runmon/contracts';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { ProgressBar } from '@/shared/components/progress-bar';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { describeApiError } from '@/shared/lib/form-errors';
import { useAssaults, useStartAssault } from '../territory-queries';
import { assaultBlocker } from '../territory-text';

/** Zone rivale choisie sur la carte : sa garnison, et l'assaut à distance s'il est possible. */
export function AssaultCard({ cell, onClose }: { cell: TerritoryCell; onClose: () => void }) {
  const router = useRouter();
  const assaults = useAssaults();
  const start = useStartAssault();
  const zoneId = cell.zoneId;
  const open = assaults.data?.items.find(
    (assault) => assault.role === 'attacker' && assault.result === null,
  );
  const blocker = assaultBlocker(cell, assaults.data?.assaultsLeft ?? null);

  const attack = () => {
    if (!zoneId) return;
    start.mutate(zoneId, {
      onSuccess: (assault) => {
        if (assault.battleId) {
          router.push({ pathname: '/battle/[battleId]', params: { battleId: assault.battleId } });
        }
      },
    });
  };

  return (
    <View className="bg-card border-border gap-3 rounded-xl border p-4">
      <Text className="font-bold">
        {cell.crewTag ? `Zone rivale · équipe [${cell.crewTag}]` : 'Zone rivale'}
      </Text>
      <ProgressBar value={cell.garrison / 100} label={`Garnison : ${cell.garrison} sur 100`} />
      <Text variant="muted">{`Garnison ${cell.garrison} / 100`}</Text>
      {start.error ? <Banner tone="error" message={describeApiError(start.error)} /> : null}
      {blocker && !open ? (
        <Text>{blocker}</Text>
      ) : (
        <>
          <Button pending={start.isPending} onPress={attack}>
            <Text>{open ? 'Reprendre l’assaut en cours' : 'Assaut à distance'}</Text>
          </Button>
          <Text variant="muted">
            Un assaut gagné retire 30 points de garnison. À zéro, la zone se prend en la traversant
            en courant, sans siège.
          </Text>
        </>
      )}
      <Button variant="ghost" onPress={onClose}>
        <Text>Fermer</Text>
      </Button>
    </View>
  );
}
