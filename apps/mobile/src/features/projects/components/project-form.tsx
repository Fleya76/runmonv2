import { zodResolver } from '@hookform/resolvers/zod';
import {
  type CreateProjectInput,
  type CreateProjectRequest,
  createProjectRequestSchema,
  PROJECT_DESCRIPTION_MAX_LENGTH,
  ProjectErrorCode,
} from '@runmon/contracts';
import { Controller, useForm } from 'react-hook-form';
import { Banner } from '@/shared/components/banner';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { TextField } from '@/shared/components/text-field';
import { applyApiError } from '@/shared/lib/form-errors';

export const projectErrorMessages = {
  [ProjectErrorCode.NameTaken]: 'Vous avez déjà un projet portant ce nom.',
  [ProjectErrorCode.Archived]: 'Ce projet est archivé : désarchivez-le pour le modifier.',
};

interface ProjectFormProps {
  defaultValues?: CreateProjectInput;
  submitLabel: string;
  onSubmit: (values: CreateProjectRequest) => Promise<unknown>;
}

export function ProjectForm({ defaultValues, submitLabel, onSubmit }: ProjectFormProps) {
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CreateProjectInput, unknown, CreateProjectRequest>({
    resolver: zodResolver(createProjectRequestSchema),
    defaultValues: defaultValues ?? { name: '', description: '' },
  });

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit(values);
    } catch (error) {
      applyApiError(error, setError, projectErrorMessages);
    }
  });

  return (
    <>
      {errors.root?.message && <Banner tone="error" message={errors.root.message} />}
      <Controller
        control={control}
        name="name"
        render={({ field }) => (
          <TextField
            label="Nom"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.name?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="description"
        render={({ field }) => (
          <TextField
            label="Description"
            multiline
            numberOfLines={4}
            maxLength={PROJECT_DESCRIPTION_MAX_LENGTH}
            value={field.value ?? ''}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.description?.message}
          />
        )}
      />
      <Button pending={isSubmitting} onPress={() => void submit()}>
        <Text>{submitLabel}</Text>
      </Button>
    </>
  );
}
