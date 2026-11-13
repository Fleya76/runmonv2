import { useLocalSearchParams } from 'expo-router';
import { ProjectDetail } from '@/features/projects';
import { Screen } from '@/shared/components/screen';

export default function ProjectScreen() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>();
  return (
    <Screen>
      <ProjectDetail key={projectId} projectId={projectId} />
    </Screen>
  );
}
