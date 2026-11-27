import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { GameIcon } from '@/shared/components/game-icon';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { describeApiError } from '@/shared/lib/form-errors';
import { useAssaults, useClaimRent, useRent } from '../territory-queries';
import { assaultSummary, rentText } from '../territory-text';

/** Rente quotidienne des cellules tenues. Rien tant que le joueur n'a pas de cellule. */
export function RentCard() {
  const { data: rent } = useRent();
  const claim = useClaimRent();
  if (!rent || rent.cells === 0) return null;
  return (
    <PixelFrame variant="panel" raised contentClassName="gap-3 p-4">
      <View className="flex-row items-center gap-2">
        <GameIcon name="coin" size={24} />
        <Text variant="h4">Rente</Text>
      </View>
      <Text>{rentText(rent)}</Text>
      {claim.error ? <Banner tone="error" message={describeApiError(claim.error)} /> : null}
      {rent.claimedToday ? null : (
        <Button variant="reward" pending={claim.isPending} onPress={() => claim.mutate()}>
          <Text>{`Collecter ${rent.amount} Foulées`}</Text>
        </Button>
      )}
    </PixelFrame>
  );
}

/** Rente prête, sur la carte : un bouton doré, rien une fois collectée. */
export function RentButton() {
  const { data: rent } = useRent();
  const claim = useClaimRent();
  if (!rent || rent.cells === 0 || rent.claimedToday) return null;
  return (
    <Button
      variant="reward"
      accessibilityLabel={
        claim.isError
          ? `Collecte impossible : ${describeApiError(claim.error)}`
          : `Collecter la rente : ${rent.amount} Foulées`
      }
      pending={claim.isPending}
      onPress={() => claim.mutate()}
    >
      <GameIcon name="coin" size={24} />
      <Text>{`+${rent.amount}`}</Text>
    </Button>
  );
}

/** Assauts à distance récents, lancés et subis. Rien s'il n'y en a pas. */
export function AssaultHistory() {
  const router = useRouter();
  const { data } = useAssaults();
  if (!data || data.items.length === 0) return null;
  return (
    <View className="gap-3">
      <Text variant="h4" role="heading">
        Assauts à distance
      </Text>
      {data.items.map((assault) => {
        const battleId = assault.battleId;
        return (
          <PixelFrame key={assault.id} variant="panel" contentClassName="gap-2 p-4">
            <Text>{assaultSummary(assault)}</Text>
            {battleId && assault.result !== null ? (
              <Button
                variant="secondary"
                onPress={() =>
                  router.push({ pathname: '/battle/[battleId]', params: { battleId } })
                }
              >
                <Text>Revoir le combat</Text>
              </Button>
            ) : null}
          </PixelFrame>
        );
      })}
    </View>
  );
}
