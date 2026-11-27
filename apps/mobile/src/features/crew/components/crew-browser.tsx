import { zodResolver } from '@hookform/resolvers/zod';
import { type CreateCrewRequest, createCrewRequestSchema, CrewErrorCode } from '@runmon/contracts';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { TextField } from '@/shared/components/text-field';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { applyApiError, describeApiError } from '@/shared/lib/form-errors';
import { useCreateCrew, useCrewList, useJoinCrew } from '../crew-queries';
import { crewSizeText } from '../crew-text';

function CreateCrewForm() {
  const create = useCreateCrew();
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CreateCrewRequest, unknown, CreateCrewRequest>({
    resolver: zodResolver(createCrewRequestSchema),
    defaultValues: { name: '', tag: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await create.mutateAsync(values);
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
          />
        )}
      />
      <Button pending={isSubmitting} onPress={() => void onSubmit()}>
        <Text>Créer l’équipe</Text>
      </Button>
    </PixelFrame>
  );
}

/** Sans équipe : la liste de celles qu'on peut rejoindre, et le formulaire de création. */
export function CrewBrowser() {
  const crews = useCrewList('');
  const join = useJoinCrew();
  return (
    <View className="gap-4">
      <Text variant="muted">
        Une équipe partage un boss chaque semaine : chacun l’entame en courant ou en gagnant des
        combats. Vos zones deviennent alliées sur la carte.
      </Text>
      {join.error ? <Banner tone="error" message={describeApiError(join.error)} /> : null}
      <View className="gap-3">
        <Text variant="large" role="heading">
          Équipes à rejoindre
        </Text>
        {crews.error ? <Banner tone="error" message={describeApiError(crews.error)} /> : null}
        {crews.data?.length === 0 ? (
          <Text variant="muted">Aucune équipe pour l’instant : créez la première.</Text>
        ) : null}
        {crews.data?.map((crew) => (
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
              disabled={crew.memberCount >= crew.maxMembers || join.isPending}
              pending={join.isPending && join.variables === crew.id}
              onPress={() => join.mutate(crew.id)}
            >
              <Text>Rejoindre</Text>
            </Button>
          </PixelFrame>
        ))}
      </View>
      <CreateCrewForm />
    </View>
  );
}
