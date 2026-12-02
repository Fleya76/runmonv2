import { zodResolver } from '@hookform/resolvers/zod';
import {
  AuthErrorCode,
  type LoginInput,
  type LoginRequest,
  loginRequestSchema,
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

export function SignInForm() {
  const { signIn } = useAuth();
  const {
    control,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput, unknown, LoginRequest>({
    resolver: zodResolver(loginRequestSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await signIn(values);
    } catch (error) {
      applyApiError(error, setError, {
        [AuthErrorCode.InvalidCredentials]: 'E-mail ou mot de passe incorrect.',
      });
    }
  });

  return (
    <>
      <AuthHeader />
      <Text variant="h1">Connexion</Text>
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
            secureTextEntry
            autoComplete="current-password"
            textContentType="password"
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
        <Text>Se connecter</Text>
      </Button>
      <Link href="/forgot-password" asChild>
        <Button variant="link">
          <Text>Mot de passe oublié ?</Text>
        </Button>
      </Link>
      {/* Remplace l'écran : basculer entre connexion et inscription n'empile pas d'écrans. */}
      <Link href="/sign-up" replace asChild>
        <Button variant="link">
          <Text>Créer un compte</Text>
        </Button>
      </Link>
    </>
  );
}
