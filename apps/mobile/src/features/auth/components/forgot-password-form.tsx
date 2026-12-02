import { zodResolver } from '@hookform/resolvers/zod';
import { type PasswordResetRequest, passwordResetRequestSchema } from '@runmon/contracts';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Banner } from '@/shared/components/banner';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { TextField } from '@/shared/components/text-field';
import { applyApiError } from '@/shared/lib/form-errors';
import { requestPasswordReset } from '../auth-api';
import { AuthHeader } from './auth-header';

/** Le lien reçu par e-mail ouvre l'application web, où le nouveau mot de passe est choisi. */
export function ForgotPasswordForm() {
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
        <Text variant="h1">Vérifiez vos e-mails</Text>
        <Banner
          tone="success"
          message="Si un compte correspond à cette adresse, un lien de réinitialisation vient d’y être envoyé."
        />
        <Link href="/sign-in" dismissTo asChild>
          <Button variant="link">
            <Text>Retour à la connexion</Text>
          </Button>
        </Link>
      </>
    );
  }

  return (
    <>
      <AuthHeader />
      <Text variant="h1">Mot de passe oublié</Text>
      {errors.root?.message && <Banner tone="error" message={errors.root.message} />}
      <Controller
        control={control}
        name="email"
        render={({ field }) => (
          <TextField
            label="E-mail"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.email?.message}
            returnKeyType="send"
            onSubmitEditing={() => void onSubmit()}
          />
        )}
      />
      <Button pending={isSubmitting} onPress={() => void onSubmit()}>
        <Text>Recevoir un lien</Text>
      </Button>
      <Link href="/sign-in" dismissTo asChild>
        <Button variant="link">
          <Text>Retour à la connexion</Text>
        </Button>
      </Link>
    </>
  );
}
