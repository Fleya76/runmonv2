import { useLocalSearchParams } from 'expo-router';
import { CreatureDetail } from '@/features/creatures';
import { Screen } from '@/shared/components/screen';

export default function CreatureScreen() {
  const { creatureId } = useLocalSearchParams<{ creatureId: string }>();
  return (
    <Screen>
      <CreatureDetail key={creatureId} creatureId={creatureId} />
    </Screen>
  );
}
