import { ApiError } from '@runmon/api-client';
import type { Drop } from '@runmon/contracts';
import { useRouter } from 'expo-router';
import { Alert, View } from 'react-native';
import { CreatureAvatar, speciesInfo } from '@/features/creatures';
import { Banner } from '@/shared/components/banner';
import { Pill } from '@/shared/components/pill';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { describeApiError } from '@/shared/lib/form-errors';
import { useClaimDrop, useStartBattle } from '../drops-queries';

const ERRORS: Partial<Record<string, string>> = {
  CREATURE_TEAM_FULL: 'Votre équipe est complète : gardez-la en réserve ou libérez une place.',
  CREATURE_RESERVE_FULL: 'Votre réserve est pleine.',
  DROP_ALREADY_RESOLVED: 'Cette rencontre est déjà résolue.',
  DROP_NOT_CAPTURED: 'Capturez d’abord cette créature en l’affrontant.',
  BATTLE_NO_ACTIVE_CREATURE: 'Choisissez une créature active pour combattre.',
};

function errorMessage(error: unknown): string | null {
  if (!error) return null;
  if (error instanceof ApiError) return ERRORS[error.code] ?? describeApiError(error);
  return describeApiError(error);
}

const CLOSED_MESSAGES = {
  kept: 'a rejoint vos créatures.',
  released: 'a été relâché.',
  fled: 's’est enfui.',
} as const;

/**
 * Rencontre de fin de sortie : à affronter (la capture se joue en combat),
 * puis, une fois capturée, à placer en équipe ou en réserve.
 */
export function DropCard({ drop }: { drop: Drop }) {
  const router = useRouter();
  const claim = useClaimDrop(drop.id);
  const start = useStartBattle(drop.id);
  const { name, typeLabel, rarityLabel, species } = speciesInfo(drop.speciesId);

  if (drop.status === 'kept' || drop.status === 'released' || drop.status === 'fled') {
    return (
      <Text className="text-muted-foreground">{`${name} ${CLOSED_MESSAGES[drop.status]}`}</Text>
    );
  }

  const captured = drop.status === 'captured';
  const busy = claim.isPending || start.isPending;
  const message = errorMessage(claim.error) ?? errorMessage(start.error);

  const fight = () =>
    start.mutate(undefined, {
      onSuccess: (battle) =>
        router.push({ pathname: '/battle/[battleId]', params: { battleId: battle.id } }),
    });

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
          <Text variant="muted">
            {captured ? 'Capturé ! Où le placer ?' : 'Une créature sauvage vous a suivi !'}
          </Text>
          <Text className="text-xl font-bold">{name}</Text>
          <View className="flex-row flex-wrap gap-2">
            {typeLabel ? <Pill label={typeLabel} /> : null}
            {rarityLabel ? <Pill label={rarityLabel} /> : null}
          </View>
          {species ? <Text variant="muted">{species.animal}</Text> : null}
        </View>
      </View>
      {message ? <Banner tone="error" message={message} /> : null}
      <View className="gap-2">
        {captured ? (
          <>
            <Button
              pending={claim.isPending && claim.variables === 'team'}
              disabled={busy}
              onPress={() => claim.mutate('team')}
            >
              <Text>Ajouter à l’équipe</Text>
            </Button>
            <Button
              variant="secondary"
              pending={claim.isPending && claim.variables === 'reserve'}
              disabled={busy}
              onPress={() => claim.mutate('reserve')}
            >
              <Text>Garder en réserve</Text>
            </Button>
          </>
        ) : (
          <>
            <Text variant="muted">
              Affaiblissez-la avec votre créature active pour la capturer : plus elle est fatiguée,
              plus la capture a de chances de réussir.
            </Text>
            <Button pending={start.isPending} disabled={busy} onPress={fight}>
              <Text>{drop.battleId ? 'Reprendre le combat' : 'Affronter'}</Text>
            </Button>
          </>
        )}
        <Button variant="ghost" disabled={busy} onPress={confirmRelease}>
          <Text>Relâcher</Text>
        </Button>
      </View>
    </View>
  );
}
