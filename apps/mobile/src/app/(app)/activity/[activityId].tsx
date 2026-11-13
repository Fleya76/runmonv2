import { useLocalSearchParams } from 'expo-router';
import { ActivityResult } from '@/features/run';
import { Screen } from '@/shared/components/screen';

export default function ActivityScreen() {
  const { activityId } = useLocalSearchParams<{ activityId: string }>();
  return (
    <Screen>
      <ActivityResult key={activityId} activityId={activityId} />
    </Screen>
  );
}
