import { useLocalSearchParams } from 'expo-router';
import { JoinCrew } from '@/features/crew';
import { Screen } from '@/shared/components/screen';

/** Lien d'invitation d'équipe : `runmon://join-crew?code=KX7M2P` (ADR 0034). */
export default function JoinCrewScreen() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  return (
    <Screen>
      <JoinCrew code={code ?? ''} />
    </Screen>
  );
}
