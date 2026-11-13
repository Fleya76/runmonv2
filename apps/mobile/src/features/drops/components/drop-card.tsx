import { ApiError } from '@runmon/api-client';
import type { Drop } from '@runmon/contracts';
import { Alert, View } from 'react-native';
import { CreatureAvatar, speciesInfo } from '@/features/creatures';
import { Banner } from '@/shared/components/banner';
import { Pill } from '@/shared/components/pill';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { describeApiError } from '@/shared/lib/form-errors';
import { useClaimDrop } from '../drops-queries';

const CLAIM_ERRORS: Partial<Record<string, string>> = {
  CREATURE_TEAM_FULL: 'Votre équipe est complète : gardez-la en réserve ou libérez une place.',
  CREATURE_RESERVE_FULL: 'Votre réserve est pleine.',
  DROP_ALREADY_RESOLVED: 'Cette rencontre est déjà résolue.',
};

export function DropCard({ drop }: { drop: Drop }) {
  const claim = useClaimDrop(drop.id);
  const { name, typeLabel, rarityLabel, species } = speciesInfo(drop.speciesId);
  const errorMessage =
    claim.error instanceof ApiError
      ? (CLAIM_ERRORS[claim.error.code] ?? describeApiError(claim.error))
      : claim.error
        ? describeApiError(claim.error)
        : null;

  if (drop.status !== 'pending') {
    return (
      <Text className="text-muted-foreground">
        {drop.status === 'kept' ? `${name} a rejoint vos créatures.` : `${name} a été relâché.`}
      </Text>
    );
  }

  const confirmRelease = () =>
    Alert.alert(`Relâcher ${name} ?`, 'Vous ne pourrez plus le récupérer.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Relâcher', style: 'destructive', onPress: () => claim.mutate('release') },
    ]);

  return (
    <View
      accessibilityLabel={`Rencontre : ${name}`}
      className="bg-card border-primary gap-4 rounded-xl border-2 p-4"
    >
      <View className="flex-row items-center gap-4">
        <CreatureAvatar speciesId={drop.speciesId} large />
        <View className="flex-1 gap-2">
          <Text variant="muted">Une créature sauvage vous a suivi !</Text>
          <Text className="text-xl font-bold">{name}</Text>
          <View className="flex-row flex-wrap gap-2">
            {typeLabel ? <Pill label={typeLabel} /> : null}
            {rarityLabel ? <Pill label={rarityLabel} /> : null}
          </View>
          {species ? <Text variant="muted">{species.animal}</Text> : null}
        </View>
      </View>
      {errorMessage ? <Banner tone="error" message={errorMessage} /> : null}
      <View className="gap-2">
        <Button
          pending={claim.isPending && claim.variables === 'team'}
          disabled={claim.isPending}
          onPress={() => claim.mutate('team')}
        >
          <Text>Ajouter à l’équipe</Text>
        </Button>
        <Button
          variant="secondary"
          pending={claim.isPending && claim.variables === 'reserve'}
          disabled={claim.isPending}
          onPress={() => claim.mutate('reserve')}
        >
          <Text>Garder en réserve</Text>
        </Button>
        <Button variant="ghost" disabled={claim.isPending} onPress={confirmRelease}>
          <Text>Relâcher</Text>
        </Button>
      </View>
    </View>
  );
}
