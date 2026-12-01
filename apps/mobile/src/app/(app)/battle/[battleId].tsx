import { Stack, useLocalSearchParams } from 'expo-router';
import { BattleGuideButton, BattleView } from '@/features/battles';
import { Screen } from '@/shared/components/screen';

export default function BattleScreen() {
  const { battleId } = useLocalSearchParams<{ battleId: string }>();
  return (
    <Screen fill>
      <Stack.Screen options={{ headerRight: () => <BattleGuideButton battleId={battleId} /> }} />
      <BattleView key={battleId} battleId={battleId} />
    </Screen>
  );
}
