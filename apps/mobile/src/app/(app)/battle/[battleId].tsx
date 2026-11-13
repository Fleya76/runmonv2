import { useLocalSearchParams } from 'expo-router';
import { BattleView } from '@/features/battles';
import { Screen } from '@/shared/components/screen';

export default function BattleScreen() {
  const { battleId } = useLocalSearchParams<{ battleId: string }>();
  return (
    <Screen>
      <BattleView key={battleId} battleId={battleId} />
    </Screen>
  );
}
