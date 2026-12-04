import { zodResolver } from '@hookform/resolvers/zod';
import {
  AuthErrorCode,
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
import { useMessages } from '@/shared/i18n/messages';
import { applyApiError, fieldError } from '@/shared/lib/form-errors';
import { authMessages } from '../i18n';
import { useAuth } from '../auth-provider';
import { AuthHeader } from './auth-header';

export function SignUpForm() {
  const { signUp } = useAuth();
  const t = useMessages(authMessages);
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
        [AuthErrorCode.EmailAlreadyRegistered]: t.signUp.emailTaken,
      });
    }
  });

  return (
    <>
      <AuthHeader />
      <Text variant="h1">{t.signUp.title}</Text>
      {errors.root?.message && <Banner tone="error" message={errors.root.message} />}
      <Controller
        control={control}
        name="displayName"
        render={({ field }) => (
          <TextField
            label={t.signUp.displayName}
            hint={t.signUp.displayNameHint}
            testID="sign-up-display-name"
            autoComplete="name"
            textContentType="name"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldError(errors.displayName, t.fields.displayName)}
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
            label={t.email}
            testID="sign-up-email"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldError(errors.email, t.fields.email)}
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
            label={t.password}
            testID="sign-up-password"
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            hint={t.signUp.passwordHint}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldError(errors.password, t.fields.newPassword)}
            ref={field.ref}
            returnKeyType="go"
            onSubmitEditing={() => void onSubmit()}
          />
        )}
      />
      <Button pending={isSubmitting} onPress={() => void onSubmit()}>
        <Text>{t.signUp.submit}</Text>
      </Button>
      {/* Remplace l'écran : basculer entre inscription et connexion n'empile pas d'écrans. */}
      <Link href="/sign-in" replace asChild>
        <Button variant="link">
          <Text>{t.haveAccount}</Text>
        </Button>
      </Link>
    </>
  );
}
