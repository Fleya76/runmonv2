import { unwrap } from '@runmon/api-client';
import type {
  LoginInput,
  PasswordResetConfirm,
  PasswordResetRequest,
  RegisterInput,
} from '@runmon/contracts';
import { browserApi } from '@/shared/lib/api-browser';

// Le web utilise toujours le cookie httpOnly (`transport: 'cookie'`) : le jeton
// n'est jamais exposé au JavaScript de la page.

export function login(input: LoginInput) {
  return unwrap(browserApi.POST('/api/v1/auth/login', { body: { ...input, transport: 'cookie' } }));
}

export function register(input: RegisterInput) {
  return unwrap(
    browserApi.POST('/api/v1/auth/register', { body: { ...input, transport: 'cookie' } }),
  );
}

export function logout() {
  return unwrap(browserApi.POST('/api/v1/auth/logout'));
}

export function requestPasswordReset(input: PasswordResetRequest) {
  return unwrap(browserApi.POST('/api/v1/auth/password-reset/request', { body: input }));
}

export function confirmPasswordReset(input: PasswordResetConfirm) {
  return unwrap(browserApi.POST('/api/v1/auth/password-reset/confirm', { body: input }));
}
