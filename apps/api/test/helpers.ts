import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { authResponseSchema, errorResponseSchema } from '@runmon/contracts';
import request from 'supertest';

export function uniqueEmail(): string {
  return `user-${randomUUID()}@example.com`;
}

export function errorCode(body: unknown): string {
  return errorResponseSchema.parse(body).error.code;
}

/** Crée un compte et renvoie un client HTTP authentifié par jeton Bearer. */
export async function signUp(app: NestExpressApplication, displayName = 'Ada') {
  const res = await request(app.getHttpServer())
    .post('/api/v1/auth/register')
    .send({
      email: uniqueEmail(),
      password: 'correct horse battery staple',
      displayName,
      transport: 'token',
    })
    .expect(201);
  const { user, session } = authResponseSchema.parse(res.body);
  if (!session) throw new Error('Jeton attendu');

  const server = app.getHttpServer();
  const bearer = { type: 'bearer' as const };
  return {
    user,
    get: (url: string) => request(server).get(url).auth(session.token, bearer),
    post: (url: string) => request(server).post(url).auth(session.token, bearer),
    put: (url: string) => request(server).put(url).auth(session.token, bearer),
    patch: (url: string) => request(server).patch(url).auth(session.token, bearer),
    delete: (url: string) => request(server).delete(url).auth(session.token, bearer),
  };
}
