import { View } from 'react-native';
import { Text } from '@/shared/components/ui/text';
import { usePendingDrops } from '../drops-queries';
import { DropCard } from './drop-card';

/** Rencontres en attente de décision (accueil). Rien n'est affiché s'il n'y en a pas. */
export function PendingDrops() {
  const { data } = usePendingDrops();
  if (!data || data.length === 0) return null;
  return (
    <View className="gap-3">
      <Text variant="large" role="heading">
        {data.length > 1 ? `${data.length} rencontres en attente` : 'Rencontre en attente'}
      </Text>
      {data.map((drop) => (
        <DropCard key={drop.id} drop={drop} />
      ))}
    </View>
  );
}
