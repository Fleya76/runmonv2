import { useRouter } from 'expo-router';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';

/** Code introuvable : l'équipe se cherche aussi par son nom ou son sigle. */
export function SearchCrewByName() {
  const router = useRouter();
  return (
    <Button variant="secondary" onPress={() => router.replace('/crew')}>
      <Text>Chercher l’équipe par son nom</Text>
    </Button>
  );
}
