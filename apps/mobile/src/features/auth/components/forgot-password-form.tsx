import { zodResolver } from '@hookform/resolvers/zod';
import { type PasswordResetRequest, passwordResetRequestSchema } from '@runmon/contracts';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Banner } from '@/shared/components/banner';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { TextField } from '@/shared/components/text-field';
import { useMessages } from '@/shared/i18n/messages';
import { applyApiError, fieldError } from '@/shared/lib/form-errors';
import { authMessages } from '../i18n';
import { requestPasswordReset } from '../auth-api';
import { AuthHeader } from './auth-header';

/** Le lien reçu par e-mail ouvre l'application web, où le nouveau mot de passe est choisi. */
export function ForgotPasswordForm() {
  const t = useMessages(authMessages);
  const [sent, setSent] = useState(false);
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<PasswordResetRequest>({
    resolver: zodResolver(passwordResetRequestSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await requestPasswordReset(values);
      setSent(true);
    } catch (error) {
      applyApiError(error, setError);
    }
  });

  if (sent) {
    return (
      <>
        <AuthHeader />
        <Text variant="h1">{t.forgot.sentTitle}</Text>
        <Banner tone="success" message={t.forgot.sentBody} />
        <Link href="/sign-in" dismissTo asChild>
          <Button variant="link">
            <Text>{t.forgot.back}</Text>
          </Button>
        </Link>
      </>
    );
  }

  return (
    <>
      <AuthHeader />
      <Text variant="h1">{t.forgot.title}</Text>
      {errors.root?.message && <Banner tone="error" message={errors.root.message} />}
      <Controller
        control={control}
        name="email"
        render={({ field }) => (
          <TextField
            label={t.email}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldError(errors.email, t.fields.email)}
            returnKeyType="send"
            onSubmitEditing={() => void onSubmit()}
          />
        )}
      />
      <Button pending={isSubmitting} onPress={() => void onSubmit()}>
        <Text>{t.forgot.submit}</Text>
      </Button>
      <Link href="/sign-in" dismissTo asChild>
        <Button variant="link">
          <Text>{t.forgot.back}</Text>
        </Button>
      </Link>
    </>
  );
}
