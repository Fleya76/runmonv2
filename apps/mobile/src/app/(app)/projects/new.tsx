import { Stack } from 'expo-router';
import { NewProject } from '@/features/projects';
import { Screen } from '@/shared/components/screen';

export default function NewProjectScreen() {
  return (
    <Screen>
      <Stack.Screen options={{ title: 'Nouveau projet' }} />
      <NewProject />
    </Screen>
  );
}
