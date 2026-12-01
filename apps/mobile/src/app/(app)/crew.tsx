import { useLocalSearchParams } from 'expo-router';
import { CrewPanel } from '@/features/crew';
import { Screen } from '@/shared/components/screen';

export default function CrewScreen() {
  // `welcome` : nom de l'équipe tout juste rejointe depuis une invitation.
  const { welcome } = useLocalSearchParams<{ welcome?: string }>();
  return (
    <Screen>
      <CrewPanel welcomeName={welcome} />
    </Screen>
  );
}
