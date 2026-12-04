import { useRouter } from 'expo-router';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { useMessages } from '@/shared/i18n/messages';
import { crewMessages } from '../i18n';

/** Code introuvable : l'équipe se cherche aussi par son nom ou son sigle. */
export function SearchCrewByName() {
  const router = useRouter();
  const t = useMessages(crewMessages);
  return (
    <Button variant="secondary" onPress={() => router.replace('/crew')}>
      <Text>{t.searchByName}</Text>
    </Button>
  );
}
