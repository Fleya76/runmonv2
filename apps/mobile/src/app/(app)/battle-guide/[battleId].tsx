import { useLocalSearchParams } from 'expo-router';
import { BattleGuide } from '@/features/battles';
import { Screen } from '@/shared/components/screen';

export default function BattleGuideScreen() {
  const { battleId } = useLocalSearchParams<{ battleId: string }>();
  return (
    <Screen>
      <BattleGuide battleId={battleId} />
    </Screen>
  );
}
