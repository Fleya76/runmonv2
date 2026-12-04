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
import { commonMessages } from '@/shared/i18n/common';
import { useMessages } from '@/shared/i18n/messages';
import { applyApiError, describeApiError, fieldError } from '@/shared/lib/form-errors';
import { useDebouncedValue } from '@/shared/lib/use-debounced-value';
import { useCreateCrew, useCrewList, useJoinCrew } from '../crew-queries';
import { crewMessages } from '../i18n';
import { crewSizeText } from '../crew-text';

function CreateCrewForm({ onCreated }: { onCreated: (crewName: string) => void }) {
  const create = useCreateCrew();
  const t = useMessages(crewMessages);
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
        [CrewErrorCode.NameTaken]: t.create.nameTaken,
      });
    }
  });

  return (
    <PixelFrame variant="panel" raised contentClassName="gap-3 p-4">
      <Text variant="h4">{t.create.title}</Text>
      {errors.root?.message ? <Banner tone="error" message={errors.root.message} /> : null}
      <Controller
        control={control}
        name="name"
        render={({ field }) => (
          <TextField
            label={t.create.name}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldError(errors.name, t.fields.name)}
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
            label={t.create.tag}
            autoCapitalize="characters"
            maxLength={4}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldError(errors.tag, t.fields.tag)}
            ref={field.ref}
            returnKeyType="go"
            onSubmitEditing={() => void onSubmit()}
          />
        )}
      />
      <Button pending={isSubmitting} onPress={() => void onSubmit()}>
        <Text>{t.create.submit}</Text>
      </Button>
    </PixelFrame>
  );
}

/** Code d'invitation reçu à la main (ADR 0034) : ouvre l'équipe avant de la rejoindre. */
function InviteCodeForm() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const t = useMessages(crewMessages);
  const parsed = crewInviteCodeSchema.safeParse(code);
  const open = () => {
    if (parsed.success) router.push({ pathname: '/join-crew', params: { code: parsed.data } });
  };
  return (
    <PixelFrame variant="panel" raised contentClassName="gap-3 p-4">
      <TextField
        label={t.inviteCode}
        hint={t.inviteCodeHint}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={CREW_INVITE_LENGTH + 2}
        returnKeyType="go"
        value={code}
        onChangeText={setCode}
        onSubmitEditing={open}
      />
      <Button variant="secondary" disabled={!parsed.success} onPress={open}>
        <Text>{t.viewCrew}</Text>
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
  const t = useMessages(crewMessages);
  const common = useMessages(commonMessages);

  const confirmJoin = (crew: CrewSummary) =>
    Alert.alert(t.joinTitle(crew.name), t.joinBody(crewSizeText(crew)), [
      { text: common.cancel, style: 'cancel' },
      {
        text: t.join,
        // `mutateAsync` : la liste est démontée dès que l'équipe se charge, l'accueil doit suivre.
        onPress: () =>
          join.mutateAsync(crew.id).then(
            () => onJoined(crew.name),
            () => undefined, // erreur affichée par `join.error`
          ),
      },
    ]);

  return (
    <View className="gap-4">
      <Text variant="muted">{t.intro}</Text>
      {join.error ? <Banner tone="error" message={describeApiError(join.error)} /> : null}
      <View className="gap-3">
        <TextField
          label={t.search}
          hint={t.searchHint}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          value={search}
          onChangeText={setSearch}
        />
        {crews.error ? <Banner tone="error" message={describeApiError(crews.error)} /> : null}
        {crews.isFetching && !crews.data ? (
          <Text variant="muted" accessibilityLiveRegion="polite">
            {t.searching}
          </Text>
        ) : null}
        {crews.data?.length === 0 ? (
          <Text variant="muted" accessibilityLiveRegion="polite">
            {query ? t.noMatch(query) : t.none}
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
                accessibilityLabel={full ? t.isFull(crew.name) : t.joinName(crew.name)}
                onPress={() => confirmJoin(crew)}
              >
                <Text>{t.join}</Text>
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
