import { zodResolver } from '@hookform/resolvers/zod';
import {
  AuthErrorCode,
  PASSWORD_MIN_LENGTH,
  type RegisterInput,
  type RegisterRequest,
  registerRequestSchema,
} from '@runmon/contracts';
import { Link } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { Banner } from '@/shared/components/banner';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { TextField } from '@/shared/components/text-field';
import { applyApiError } from '@/shared/lib/form-errors';
import { useAuth } from '../auth-provider';
import { AuthHeader } from './auth-header';

export function SignUpForm() {
  const { signUp } = useAuth();
  const {
    control,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput, unknown, RegisterRequest>({
    resolver: zodResolver(registerRequestSchema),
    defaultValues: { displayName: '', email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await signUp(values);
    } catch (error) {
      applyApiError(error, setError, {
        [AuthErrorCode.EmailAlreadyRegistered]: 'Un compte existe déjà avec cette adresse.',
      });
    }
  });

  return (
    <>
      <AuthHeader />
      <Text variant="h1">Créer un compte</Text>
      {errors.root?.message && <Banner tone="error" message={errors.root.message} />}
      <Controller
        control={control}
        name="displayName"
        render={({ field }) => (
          <TextField
            label="Nom affiché"
            hint="Visible par les autres joueurs, en ligue et dans votre équipe."
            testID="sign-up-display-name"
            autoComplete="name"
            textContentType="name"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.displayName?.message}
            ref={field.ref}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => setFocus('email')}
          />
        )}
      />
      <Controller
        control={control}
        name="email"
        render={({ field }) => (
          <TextField
            label="E-mail"
            testID="sign-up-email"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.email?.message}
            ref={field.ref}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => setFocus('password')}
          />
        )}
      />
      <Controller
        control={control}
        name="password"
        render={({ field }) => (
          <TextField
            label="Mot de passe"
            testID="sign-up-password"
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            hint={`Au moins ${PASSWORD_MIN_LENGTH} caractères.`}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.password?.message}
            ref={field.ref}
            returnKeyType="go"
            onSubmitEditing={() => void onSubmit()}
          />
        )}
      />
      <Button pending={isSubmitting} onPress={() => void onSubmit()}>
        <Text>Créer mon compte</Text>
      </Button>
      {/* Remplace l'écran : basculer entre inscription et connexion n'empile pas d'écrans. */}
      <Link href="/sign-in" replace asChild>
        <Button variant="link">
          <Text>J’ai déjà un compte</Text>
        </Button>
      </Link>
    </>
  );
}
