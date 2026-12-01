import { ApiError } from '@runmon/api-client';
import { CrewErrorCode, crewInviteCodeSchema } from '@runmon/contracts';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { QueryState } from '@/shared/components/query-state';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { describeApiError } from '@/shared/lib/form-errors';
import { useCrewInvite, useJoinCrew } from '../crew-queries';
import { crewSizeText } from '../crew-text';
import { SearchCrewByName } from './search-crew-by-name';

/**
 * Invitation reçue (lien `runmon://join-crew?code=…` ou code tapé) : l'équipe est
 * montrée avant d'être rejointe, puis l'écran de l'équipe s'ouvre avec un accueil.
 */
export function JoinCrew({ code }: { code: string }) {
  const parsed = crewInviteCodeSchema.safeParse(code);
  if (!parsed.success) {
    return (
      <View className="gap-4">
        <Banner tone="error" message="Ce code d’invitation n’est pas valide : vérifiez-le." />
        <SearchCrewByName />
      </View>
    );
  }
  return <InvitedCrew code={parsed.data} />;
}

function InvitedCrew({ code }: { code: string }) {
  const router = useRouter();
  const invite = useCrewInvite(code);
  const join = useJoinCrew();
  const alreadyMember =
    join.error instanceof ApiError && join.error.code === CrewErrorCode.AlreadyMember;

  if (!invite.data) {
    if (invite.error instanceof ApiError && invite.error.code === CrewErrorCode.InviteNotFound) {
      return (
        <View className="gap-4">
          <Banner tone="error" message={describeApiError(invite.error)} />
          <SearchCrewByName />
        </View>
      );
    }
    return (
      <QueryState
        isPending={invite.isPending}
        error={invite.error}
        onRetry={() => void invite.refetch()}
        loadingLabel="Recherche de l’équipe"
      />
    );
  }

  const crew = invite.data;
  const full = crew.memberCount >= crew.maxMembers;
  const accept = () =>
    join.mutate(crew.id, {
      onSuccess: () => router.replace({ pathname: '/crew', params: { welcome: crew.name } }),
    });

  return (
    <View className="gap-4">
      <Text variant="muted">Vous êtes invité à rejoindre</Text>
      <PixelFrame variant="panel" ring="violet" raised contentClassName="gap-1 p-4">
        <Text variant="h2">{`${crew.name} [${crew.tag}]`}</Text>
        <Text variant="muted">{crewSizeText(crew)}</Text>
      </PixelFrame>
      <Text className="text-paper">
        Chaque km que vous courez entame son boss de la semaine, et vos zones deviennent alliées sur
        la carte. Vous pourrez la quitter à tout moment.
      </Text>
      {join.error ? <Banner tone="error" message={describeApiError(join.error)} /> : null}
      {alreadyMember ? (
        <Button variant="secondary" onPress={() => router.replace('/crew')}>
          <Text>Voir mon équipe</Text>
        </Button>
      ) : (
        <Button size="lg" disabled={full} pending={join.isPending} onPress={accept}>
          <Text>{full ? 'Équipe complète' : `Rejoindre ${crew.name}`}</Text>
        </Button>
      )}
    </View>
  );
}
