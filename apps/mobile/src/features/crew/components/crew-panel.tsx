import type { Crew, CrewMember } from '@runmon/contracts';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Share, View } from 'react-native';
import { speciesInfo } from '@/features/creatures';
import { useStartDuel } from '@/features/league';
import { Banner } from '@/shared/components/banner';
import { CreatureAvatar } from '@/shared/components/creature-avatar';
import { GameIcon } from '@/shared/components/game-icon';
import { Pill } from '@/shared/components/pill';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { ProgressBar } from '@/shared/components/progress-bar';
import { QueryState } from '@/shared/components/query-state';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { creatureSprite } from '@/shared/lib/creature-sprites';
import { describeApiError } from '@/shared/lib/form-errors';
import { rewardHaptic } from '@/shared/lib/haptics';
import { useClaimRaid, useExcludeMember, useLeaveCrew, useMyCrew } from '../crew-queries';
import {
  crewSizeText,
  inviteMessage,
  memberLine,
  raidBossSpeciesId,
  raidRewardText,
  raidText,
} from '../crew-text';
import { CrewBrowser } from './crew-browser';

function Raid({ crew }: { crew: Crew }) {
  const claim = useClaimRaid();
  const { raid } = crew;
  const bossId = raidBossSpeciesId(raid.bossType, (id) => creatureSprite(id, 128) !== undefined);
  return (
    <PixelFrame variant="panel" ring="violet" raised contentClassName="gap-3 p-4">
      <View className="flex-row items-center gap-3">
        {bossId ? (
          // Silhouette tant qu'il tient debout : l'équipe le découvre en le battant.
          <CreatureAvatar speciesId={bossId} size={128} silhouette={!raid.done} />
        ) : (
          <GameIcon name="sword" size={36} />
        )}
        <View className="flex-1 gap-1">
          <Text variant="h4">Boss de la semaine</Text>
          {raid.done && bossId ? (
            <Text variant="muted">{`${speciesInfo(bossId).name}, vaincu par l’équipe`}</Text>
          ) : null}
        </View>
      </View>
      <ProgressBar
        tone="danger"
        value={raid.hp > 0 ? raid.damage / raid.hp : 0}
        label={`Boss entamé : ${raid.damage} sur ${raid.hp} PV`}
      />
      <Text>{raidText(raid)}</Text>
      <Text variant="muted">{`Récompense pour chaque membre : ${raidRewardText(raid)}.`}</Text>
      {claim.error ? <Banner tone="error" message={describeApiError(claim.error)} /> : null}
      {raid.done && !raid.claimed ? (
        <Button
          variant="reward"
          pending={claim.isPending}
          onPress={() => claim.mutate(undefined, { onSuccess: rewardHaptic })}
        >
          <Text>Prendre ma récompense</Text>
        </Button>
      ) : null}
    </PixelFrame>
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
      <Text variant="h4">Membres</Text>
      <Text variant="muted">
        Un défi vous oppose à l’équipe de défense d’un membre : pour le plaisir, hors classement.
      </Text>
      {challenge.error ? <Banner tone="error" message={describeApiError(challenge.error)} /> : null}
      {exclusion.error ? <Banner tone="error" message={describeApiError(exclusion.error)} /> : null}
      {exclusion.isSuccess ? <Banner tone="success" message="Membre exclu de l’équipe." /> : null}
      {/* Les plus gros contributeurs de la semaine en tête : l'effort commun se voit. */}
      {[...crew.members]
        .sort((a, b) => b.raidPoints - a.raidPoints)
        .map((member) => {
          const creature = member.activeCreature;
          const line = memberLine({
            creatureName: creature ? speciesInfo(creature.speciesId).name : null,
            level: creature?.level ?? null,
            raidPoints: member.raidPoints,
          });
          return (
            <PixelFrame
              key={member.playerId}
              variant="panel"
              ring={member.isMe ? 'ember' : 'none'}
              contentClassName="gap-1 p-3"
            >
              <View className="flex-row items-center gap-3">
                {creature ? (
                  <CreatureAvatar speciesId={creature.speciesId} size={64} />
                ) : (
                  <View className="bg-night-900 h-16 w-16" />
                )}
                <View className="flex-1 gap-1">
                  <View className="flex-row flex-wrap items-center gap-2">
                    <Text variant="label" className="text-paper">
                      {member.displayName}
                    </Text>
                    {member.isMe ? <Pill label="Vous" tone="primary" /> : null}
                    {member.role === 'owner' ? <Pill label="Responsable" /> : null}
                  </View>
                  <Text variant="muted" className="text-sm">
                    {line}
                  </Text>
                </View>
                {member.isMe ? null : (
                  // Vue simple autour du bouton : sa face (`grow`) ne s'étire pas à la hauteur de la ligne.
                  <View>
                    <Button
                      variant="secondary"
                      disabled={challenge.isPending}
                      pending={
                        challenge.isPending && challenge.variables.opponentId === member.playerId
                      }
                      accessibilityLabel={`Défier ${member.displayName}`}
                      onPress={() => defy(member.playerId)}
                    >
                      <Text>Défier</Text>
                    </Button>
                  </View>
                )}
              </View>
              {iAmOwner && !member.isMe ? (
                <View className="flex-row justify-end">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={exclusion.isPending}
                    pending={exclusion.isPending && exclusion.variables === member.playerId}
                    accessibilityLabel={`Exclure ${member.displayName}`}
                    onPress={() => confirmExclude(member)}
                  >
                    <Text className="text-destructive">Exclure</Text>
                  </Button>
                </View>
              ) : null}
            </PixelFrame>
          );
        })}
    </View>
  );
}

function MyCrew({ crew, welcome }: { crew: Crew; welcome: boolean }) {
  const leave = useLeaveCrew();
  // Partage natif : messagerie, groupe du club… Le code se tape aussi à la main.
  const invite = () => void Share.share({ message: inviteMessage(crew) });
  const confirmLeave = () =>
    Alert.alert(`Quitter ${crew.name} ?`, 'Vous pourrez rejoindre une autre équipe ensuite.', [
      { text: 'Rester', style: 'cancel' },
      { text: 'Quitter', style: 'destructive', onPress: () => leave.mutate(undefined) },
    ]);
  return (
    <View className="gap-4">
      {welcome ? (
        <Banner
          tone="success"
          message={`Bienvenue dans ${crew.name} ! Chaque km que vous courez entame le boss de la semaine.`}
        />
      ) : null}
      <View className="gap-1">
        <Text variant="h1">{`${crew.name} [${crew.tag}]`}</Text>
        <Text variant="muted">{crewSizeText(crew)}</Text>
      </View>
      <PixelFrame variant="panel" raised contentClassName="gap-2 p-4">
        <Text variant="label" className="text-paper">
          Faire venir votre club
        </Text>
        <Text variant="muted">
          {`Code d’équipe : ${crew.inviteCode}. Partagez-le, ou envoyez le lien qui ouvre l’équipe dans l’app.`}
        </Text>
        <Button variant="secondary" onPress={invite}>
          <Text>Inviter des coureurs</Text>
        </Button>
      </PixelFrame>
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
export function CrewPanel({ welcomeName }: { welcomeName?: string } = {}) {
  const { data, error, isPending, refetch } = useMyCrew();
  // Nom de l'équipe tout juste rejointe (ici, ou depuis une invitation) : l'accueil
  // s'affiche dans l'équipe.
  const [joinedName, setJoinedName] = useState<string | null>(welcomeName ?? null);
  const title = data === null ? 'Rejoindre une équipe' : 'Mon équipe';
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
  return (
    <>
      <Stack.Screen options={{ title }} />
      {data ? (
        <MyCrew crew={data} welcome={joinedName === data.name} />
      ) : (
        <CrewBrowser onJoined={setJoinedName} />
      )}
    </>
  );
}
