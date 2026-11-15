import type { Crew } from '@runmon/contracts';
import { Alert, View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { Pill } from '@/shared/components/pill';
import { ProgressBar } from '@/shared/components/progress-bar';
import { QueryState } from '@/shared/components/query-state';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { describeApiError } from '@/shared/lib/form-errors';
import { useClaimRaid, useLeaveCrew, useMyCrew } from '../crew-queries';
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
  return (
    <View className="gap-2">
      <Text variant="large" role="heading">
        Membres
      </Text>
      {crew.members.map((member, index) => (
        <View
          key={`${member.displayName}-${index}`}
          className="bg-card border-border flex-row items-center justify-between gap-3 rounded-lg border p-3"
        >
          <View className="flex-1 flex-row flex-wrap items-center gap-2">
            <Text className="font-medium">{member.displayName}</Text>
            {member.isMe ? <Pill label="Vous" tone="primary" /> : null}
            {member.role === 'owner' ? <Pill label="Responsable" /> : null}
          </View>
          <Text variant="muted">{`${member.raidPoints} pts`}</Text>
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
