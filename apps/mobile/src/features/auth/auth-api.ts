import { unwrap } from '@runmon/api-client';
import type { LoginInput, PasswordResetRequest, RegisterInput } from '@runmon/contracts';
import { api } from '@/shared/lib/api';

// Le mobile demande toujours un jeton (`transport: 'token'`), rangé ensuite
// dans le stockage sécurisé du système.

export function login(input: LoginInput) {
  return unwrap(api.POST('/api/v1/auth/login', { body: { ...input, transport: 'token' } }));
}

export function register(input: RegisterInput) {
  return unwrap(api.POST('/api/v1/auth/register', { body: { ...input, transport: 'token' } }));
}

export function logout() {
  return unwrap(api.POST('/api/v1/auth/logout'));
}

export function fetchMe() {
  return unwrap(api.GET('/api/v1/auth/me'));
}

export function requestPasswordReset(input: PasswordResetRequest) {
  return unwrap(api.POST('/api/v1/auth/password-reset/request', { body: input }));
}
