import { zodResolver } from '@hookform/resolvers/zod';
import {
  type CreateCrewRequest,
  createCrewRequestSchema,
  CREW_INVITE_LENGTH,
  CrewErrorCode,
  crewInviteCodeSchema,
  type CrewSummary,
} from '@runmon/contracts';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Alert, View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { TextField } from '@/shared/components/text-field';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { applyApiError, describeApiError } from '@/shared/lib/form-errors';
import { useDebouncedValue } from '@/shared/lib/use-debounced-value';
import { useCreateCrew, useCrewList, useJoinCrew } from '../crew-queries';
import { crewSizeText } from '../crew-text';

function CreateCrewForm({ onCreated }: { onCreated: (crewName: string) => void }) {
  const create = useCreateCrew();
  const {
    control,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<CreateCrewRequest, unknown, CreateCrewRequest>({
    resolver: zodResolver(createCrewRequestSchema),
    defaultValues: { name: '', tag: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      const crew = await create.mutateAsync(values);
      // Même accueil qu'en rejoignant : l'équipe s'affiche à la place du formulaire.
      onCreated(crew.name);
    } catch (error) {
      applyApiError(error, setError, {
        [CrewErrorCode.NameTaken]: 'Ce nom d’équipe est déjà pris.',
      });
    }
  });

  return (
    <PixelFrame variant="panel" raised contentClassName="gap-3 p-4">
      <Text variant="h4">Créer une équipe</Text>
      {errors.root?.message ? <Banner tone="error" message={errors.root.message} /> : null}
      <Controller
        control={control}
        name="name"
        render={({ field }) => (
          <TextField
            label="Nom de l’équipe"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.name?.message}
            ref={field.ref}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => setFocus('tag')}
          />
        )}
      />
      <Controller
        control={control}
        name="tag"
        render={({ field }) => (
          <TextField
            label="Sigle (2 à 4 lettres, affiché sur la carte)"
            autoCapitalize="characters"
            maxLength={4}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.tag?.message}
            ref={field.ref}
            returnKeyType="go"
            onSubmitEditing={() => void onSubmit()}
          />
        )}
      />
      <Button pending={isSubmitting} onPress={() => void onSubmit()}>
        <Text>Créer l’équipe</Text>
      </Button>
    </PixelFrame>
  );
}

/** Code d'invitation reçu à la main (ADR 0034) : ouvre l'équipe avant de la rejoindre. */
function InviteCodeForm() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const parsed = crewInviteCodeSchema.safeParse(code);
  const open = () => {
    if (parsed.success) router.push({ pathname: '/join-crew', params: { code: parsed.data } });
  };
  return (
    <PixelFrame variant="panel" raised contentClassName="gap-3 p-4">
      <TextField
        label="Code d’invitation"
        hint={`${CREW_INVITE_LENGTH} caractères, donnés par un membre de l’équipe.`}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={CREW_INVITE_LENGTH + 2}
        returnKeyType="go"
        value={code}
        onChangeText={setCode}
        onSubmitEditing={open}
      />
      <Button variant="secondary" disabled={!parsed.success} onPress={open}>
        <Text>Voir l’équipe</Text>
      </Button>
    </PixelFrame>
  );
}

/**
 * Sans équipe : chercher celle de son club (nom ou sigle), la rejoindre après
 * confirmation, ou en créer une.
 */
export function CrewBrowser({ onJoined }: { onJoined: (crewName: string) => void }) {
  const [search, setSearch] = useState('');
  const query = useDebouncedValue(search.trim());
  const crews = useCrewList(query);
  const join = useJoinCrew();

  const confirmJoin = (crew: CrewSummary) =>
    Alert.alert(
      `Rejoindre ${crew.name} ?`,
      `${crewSizeText(crew)}. Vous partagerez son boss de la semaine et ses zones alliées. Vous pourrez la quitter à tout moment.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Rejoindre',
          // `mutateAsync` : la liste est démontée dès que l'équipe se charge, l'accueil doit suivre.
          onPress: () =>
            join.mutateAsync(crew.id).then(
              () => onJoined(crew.name),
              () => undefined, // erreur affichée par `join.error`
            ),
        },
      ],
    );

  return (
    <View className="gap-4">
      <Text variant="muted">
        Une équipe partage un boss chaque semaine : chacun l’entame en courant ou en gagnant des
        combats. Vos zones deviennent alliées sur la carte.
      </Text>
      {join.error ? <Banner tone="error" message={describeApiError(join.error)} /> : null}
      <View className="gap-3">
        <TextField
          label="Rechercher une équipe"
          hint="Son nom, ou le sigle donné par votre club."
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          value={search}
          onChangeText={setSearch}
        />
        {crews.error ? <Banner tone="error" message={describeApiError(crews.error)} /> : null}
        {crews.isFetching && !crews.data ? (
          <Text variant="muted" accessibilityLiveRegion="polite">
            Recherche des équipes…
          </Text>
        ) : null}
        {crews.data?.length === 0 ? (
          <Text variant="muted" accessibilityLiveRegion="polite">
            {query
              ? `Aucune équipe ne correspond à « ${query} ».`
              : 'Aucune équipe pour l’instant : créez la première.'}
          </Text>
        ) : null}
        {crews.data?.map((crew) => {
          const full = crew.memberCount >= crew.maxMembers;
          return (
            <PixelFrame
              key={crew.id}
              variant="panel"
              contentClassName="flex-row items-center justify-between gap-3 p-4"
            >
              <View className="flex-1 gap-1">
                <Text variant="label" className="text-paper">{`${crew.name} [${crew.tag}]`}</Text>
                <Text variant="muted">{crewSizeText(crew)}</Text>
              </View>
              <Button
                variant="secondary"
                disabled={full || join.isPending}
                pending={join.isPending && join.variables === crew.id}
                accessibilityLabel={full ? `${crew.name} est complète` : `Rejoindre ${crew.name}`}
                onPress={() => confirmJoin(crew)}
              >
                <Text>Rejoindre</Text>
              </Button>
            </PixelFrame>
          );
        })}
      </View>
      <InviteCodeForm />
      <CreateCrewForm onCreated={onJoined} />
    </View>
  );
}
