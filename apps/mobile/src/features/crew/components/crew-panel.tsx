import type { Crew, CrewMember } from '@runmon/contracts';
import { useRouter } from 'expo-router';
import { Alert, View } from 'react-native';
import { useStartDuel } from '@/features/league';
import { Banner } from '@/shared/components/banner';
import { Pill } from '@/shared/components/pill';
import { ProgressBar } from '@/shared/components/progress-bar';
import { QueryState } from '@/shared/components/query-state';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { describeApiError } from '@/shared/lib/form-errors';
import { useClaimRaid, useExcludeMember, useLeaveCrew, useMyCrew } from '../crew-queries';
import { crewSizeText, raidRewardText, raidText } from '../crew-text';
import { CrewBrowser } from './crew-browser';

function Raid({ crew }: { crew: Crew }) {
  const claim = useClaimRaid();
  const { raid } = crew;
  return (
    <View className="bg-card border-border gap-3 rounded-xl border p-4">
      <Text className="font-bold">Boss de la semaine</Text>
      <ProgressBar
        value={raid.hp > 0 ? raid.damage / raid.hp : 0}
        label={`Boss entamé : ${raid.damage} sur ${raid.hp} PV`}
      />
      <Text>{raidText(raid)}</Text>
      <Text variant="muted">{`Récompense pour chaque membre : ${raidRewardText(raid)}.`}</Text>
      {claim.error ? <Banner tone="error" message={describeApiError(claim.error)} /> : null}
      {raid.done && !raid.claimed ? (
        <Button pending={claim.isPending} onPress={() => claim.mutate()}>
          <Text>Prendre ma récompense</Text>
        </Button>
      ) : null}
    </View>
  );
}

function Members({ crew }: { crew: Crew }) {
  const router = useRouter();
  const challenge = useStartDuel();
  const exclusion = useExcludeMember();
  const iAmOwner = crew.members.some((member) => member.isMe && member.role === 'owner');
  const confirmExclude = (member: CrewMember) =>
    Alert.alert(
      `Exclure ${member.displayName} ?`,
      'Ce joueur quitte l’équipe et ne pourra pas la rejoindre avant 7 jours.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Exclure',
          style: 'destructive',
          onPress: () => exclusion.mutate(member.playerId),
        },
      ],
    );
  const defy = (opponentId: string) =>
    challenge.mutate(
      { opponentId },
      {
        onSuccess: (duel) => {
          if (duel.battleId) {
            router.push({ pathname: '/battle/[battleId]', params: { battleId: duel.battleId } });
          }
        },
      },
    );
  return (
    <View className="gap-2">
      <Text variant="large" role="heading">
        Membres
      </Text>
      <Text variant="muted">
        Un défi vous oppose à l’équipe de défense d’un membre : pour le plaisir, hors classement.
      </Text>
      {challenge.error ? <Banner tone="error" message={describeApiError(challenge.error)} /> : null}
      {exclusion.error ? <Banner tone="error" message={describeApiError(exclusion.error)} /> : null}
      {exclusion.isSuccess ? <Banner tone="success" message="Membre exclu de l’équipe." /> : null}
      {crew.members.map((member) => (
        <View key={member.playerId} className="bg-card border-border gap-2 rounded-lg border p-3">
          <View className="flex-row items-center justify-between gap-3">
            <View className="flex-1 flex-row flex-wrap items-center gap-2">
              <Text className="font-medium">{member.displayName}</Text>
              {member.isMe ? <Pill label="Vous" tone="primary" /> : null}
              {member.role === 'owner' ? <Pill label="Responsable" /> : null}
            </View>
            <Text variant="muted">{`${member.raidPoints} pts`}</Text>
          </View>
          {member.isMe ? null : (
            <View className="flex-row justify-end gap-2">
              {iAmOwner ? (
                <Button
                  variant="ghost"
                  disabled={exclusion.isPending}
                  pending={exclusion.isPending && exclusion.variables === member.playerId}
                  accessibilityLabel={`Exclure ${member.displayName}`}
                  onPress={() => confirmExclude(member)}
                >
                  <Text className="text-destructive">Exclure</Text>
                </Button>
              ) : null}
              <Button
                variant="outline"
                disabled={challenge.isPending}
                pending={challenge.isPending && challenge.variables.opponentId === member.playerId}
                onPress={() => defy(member.playerId)}
              >
                <Text>Défier</Text>
              </Button>
            </View>
          )}
        </View>
      ))}
    </View>
  );
}

function MyCrew({ crew }: { crew: Crew }) {
  const leave = useLeaveCrew();
  const confirmLeave = () =>
    Alert.alert(`Quitter ${crew.name} ?`, 'Vous pourrez rejoindre une autre équipe ensuite.', [
      { text: 'Rester', style: 'cancel' },
      { text: 'Quitter', style: 'destructive', onPress: () => leave.mutate(undefined) },
    ]);
  return (
    <View className="gap-4">
      <View className="gap-1">
        <Text variant="h1">{`${crew.name} [${crew.tag}]`}</Text>
        <Text variant="muted">{crewSizeText(crew)}</Text>
      </View>
      <Raid crew={crew} />
      <Members crew={crew} />
      <Text variant="muted">
        Entre membres d’une même équipe, pas de siège ni d’assaut : vos zones sont alliées.
      </Text>
      {leave.error ? <Banner tone="error" message={describeApiError(leave.error)} /> : null}
      <Button variant="ghost" pending={leave.isPending} onPress={confirmLeave}>
        <Text>Quitter l’équipe</Text>
      </Button>
    </View>
  );
}

/** L'équipe du joueur ; sans équipe, de quoi en rejoindre ou en créer une. */
export function CrewPanel() {
  const { data, error, isPending, refetch } = useMyCrew();
  if (data === undefined) {
    return (
      <QueryState
        isPending={isPending}
        error={error}
        onRetry={() => void refetch()}
        loadingLabel="Chargement de l’équipe"
      />
    );
  }
  return data ? <MyCrew crew={data} /> : <CrewBrowser />;
}
