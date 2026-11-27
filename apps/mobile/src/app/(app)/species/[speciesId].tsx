import { useLocalSearchParams } from 'expo-router';
import { SpeciesDetail } from '@/features/creatures';
import { Screen } from '@/shared/components/screen';

export default function SpeciesScreen() {
  const { speciesId } = useLocalSearchParams<{ speciesId: string }>();
  return (
    <Screen>
      <SpeciesDetail key={speciesId} speciesId={speciesId} />
    </Screen>
  );
}
