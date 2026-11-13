'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  type CreateProjectInput,
  type CreateProjectRequest,
  createProjectRequestSchema,
  PROJECT_DESCRIPTION_MAX_LENGTH,
  ProjectErrorCode,
} from '@runmon/contracts';
import { useForm } from 'react-hook-form';
import { TextareaField, TextField } from '@/shared/components/text-field';
import { Alert } from '@/shared/components/ui/alert';
import { Button } from '@/shared/components/ui/button';
import { applyApiError } from '@/shared/lib/form-errors';

interface ProjectFormProps {
  defaultValues?: CreateProjectInput;
  submitLabel: string;
  onSubmit: (values: CreateProjectRequest) => Promise<unknown>;
  onCancel?: () => void;
}

export const projectErrorMessages = {
  [ProjectErrorCode.NameTaken]: 'Vous avez déjà un projet portant ce nom.',
  [ProjectErrorCode.Archived]: 'Ce projet est archivé : désarchivez-le pour le modifier.',
};

export function ProjectForm({ defaultValues, submitLabel, onSubmit, onCancel }: ProjectFormProps) {
  const {
    register,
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
    <form
      className="flex max-w-xl flex-col gap-6"
      onSubmit={(event) => void submit(event)}
      noValidate
    >
      {errors.root?.message && <Alert variant="destructive">{errors.root.message}</Alert>}
      <TextField label="Nom" error={errors.name?.message} {...register('name')} />
      <TextareaField
        label="Description"
        rows={4}
        maxLength={PROJECT_DESCRIPTION_MAX_LENGTH}
        error={errors.description?.message}
        {...register('description')}
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" pending={isSubmitting}>
          {submitLabel}
        </Button>
        {onCancel && (
          <Button variant="outline" onClick={onCancel}>
            Annuler
          </Button>
        )}
      </div>
    </form>
  );
}
