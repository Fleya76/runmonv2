import type { TerritoryCell } from '@runmon/contracts';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { GameIcon } from '@/shared/components/game-icon';
import { Pill } from '@/shared/components/pill';
import { PixelFrame } from '@/shared/components/pixel-frame';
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
    <PixelFrame variant="panel" ring="stone" raised contentClassName="gap-3 p-4">
      <View className="flex-row items-center justify-between gap-2">
        <Text variant="h4">Zone rivale</Text>
        {cell.crewTag ? <Pill tone="danger" label={`Équipe ${cell.crewTag}`} /> : null}
      </View>
      <View className="flex-row items-center gap-2">
        <GameIcon name="sword" size={24} />
        <Text variant="label" className="text-paper">{`Garnison ${cell.garrison} / 100`}</Text>
      </View>
      <ProgressBar
        tone="danger"
        value={cell.garrison / 100}
        label={`Garnison : ${cell.garrison} sur 100`}
      />
      {start.error ? <Banner tone="error" message={describeApiError(start.error)} /> : null}
      {blocker && !open ? (
        <Text>{blocker}</Text>
      ) : (
        <>
          <Button size="lg" pending={start.isPending} onPress={attack}>
            <GameIcon name="sword" size={24} />
            <Text>{open ? 'Reprendre l’assaut' : 'Assaut à distance'}</Text>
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
    </PixelFrame>
  );
}
