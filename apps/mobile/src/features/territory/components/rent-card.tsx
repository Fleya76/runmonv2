import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Banner } from '@/shared/components/banner';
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
    <View className="bg-card border-border gap-3 rounded-xl border p-4">
      <Text className="font-bold">Rente</Text>
      <Text>{rentText(rent)}</Text>
      {claim.error ? <Banner tone="error" message={describeApiError(claim.error)} /> : null}
      {rent.claimedToday ? null : (
        <Button pending={claim.isPending} onPress={() => claim.mutate()}>
          <Text>{`Collecter ${rent.amount} Foulées`}</Text>
        </Button>
      )}
    </View>
  );
}

/** Assauts à distance récents, lancés et subis. Rien s'il n'y en a pas. */
export function AssaultHistory() {
  const router = useRouter();
  const { data } = useAssaults();
  if (!data || data.items.length === 0) return null;
  return (
    <View className="gap-3">
      <Text variant="large" role="heading">
        Assauts à distance
      </Text>
      {data.items.map((assault) => {
        const battleId = assault.battleId;
        return (
          <View key={assault.id} className="bg-card border-border gap-2 rounded-xl border p-4">
            <Text>{assaultSummary(assault)}</Text>
            {battleId && assault.result !== null ? (
              <Button
                variant="outline"
                onPress={() =>
                  router.push({ pathname: '/battle/[battleId]', params: { battleId } })
                }
              >
                <Text>Revoir le combat</Text>
              </Button>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}
