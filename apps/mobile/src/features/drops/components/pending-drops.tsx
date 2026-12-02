import { useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { byRarity, VISIBLE_DROPS } from '../backlog';
import { usePendingDrops } from '../drops-queries';
import { DropCard } from './drop-card';

/**
 * Rencontres en attente de décision (accueil). Elles n'expirent pas : la plus rare
 * d'abord, trois visibles, les autres repliées. Rien n'est affiché s'il n'y en a pas.
 */
export function PendingDrops() {
  const { data } = usePendingDrops();
  const [all, setAll] = useState(false);
  if (!data || data.length === 0) return null;
  const sorted = byRarity(data);
  const shown = all ? sorted : sorted.slice(0, VISIBLE_DROPS);
  const hidden = sorted.length - shown.length;
  return (
    <View className="gap-3">
      <Text variant="h4" role="heading">
        {data.length > 1 ? `${data.length} rencontres en attente` : 'Rencontre en attente'}
      </Text>
      {data.length > VISIBLE_DROPS ? (
        <Text variant="muted">Elles vous attendent : rien ne presse, la plus rare d’abord.</Text>
      ) : null}
      {shown.map((drop) => (
        <DropCard key={drop.id} drop={drop} />
      ))}
      {hidden > 0 || all ? (
        <Button variant="link" onPress={() => setAll((open) => !open)}>
          <Text>{all ? 'Replier' : hidden > 1 ? `Voir les ${hidden} autres` : 'Voir l’autre'}</Text>
        </Button>
      ) : null}
    </View>
  );
}
