import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  authResponseSchema,
  errorResponseSchema,
  meResponseSchema,
  SESSION_COOKIE_NAME,
} from '@runmon/contracts';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/common/database/prisma.service.js';
import { createTestApp, sentMails, WEB_ORIGIN } from './test-app.js';

const PASSWORD = 'correct horse battery staple';

function uniqueEmail(): string {
  return `user-${randomUUID()}@example.com`;
}

function errorCode(body: unknown): string {
  return errorResponseSchema.parse(body).error.code;
}

function sessionCookie(setCookie: string | string[] | undefined): string {
  const cookies = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  const cookie = cookies.find((c) => c.startsWith(`${SESSION_COOKIE_NAME}=`));
  if (!cookie) throw new Error('Cookie de session absent');
  return cookie;
}

describe('Authentification', () => {
  let app: NestExpressApplication;
  const http = () => request(app.getHttpServer());

  async function registerWithToken(email = uniqueEmail()) {
    const res = await http()
      .post('/api/v1/auth/register')
      .send({ email, password: PASSWORD, displayName: 'Ada', transport: 'token' })
      .expect(201);
    const body = authResponseSchema.parse(res.body);
    if (!body.session) throw new Error('Jeton attendu');
    return { email, user: body.user, token: body.session.token };
  }

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('inscription', () => {
    it('crée le compte et renvoie un jeton au client mobile', async () => {
      const { user, token } = await registerWithToken();
      expect(user).not.toHaveProperty('passwordHash');
      // Non-régression : dates relues avec le décalage du fuseau du serveur PostgreSQL.
      expect(Math.abs(Date.parse(user.createdAt) - Date.now())).toBeLessThan(60_000);

      const me = await http().get('/api/v1/auth/me').auth(token, { type: 'bearer' }).expect(200);
      expect(meResponseSchema.parse(me.body).user.id).toBe(user.id);
    });

    it('pose un cookie httpOnly pour le web, sans exposer le jeton', async () => {
      const res = await http()
        .post('/api/v1/auth/register')
        .send({ email: uniqueEmail(), password: PASSWORD, displayName: 'Ada' })
        .expect(201);

      expect(res.body).not.toHaveProperty('session');
      const cookie = sessionCookie(res.headers['set-cookie']);
      expect(cookie).toMatch(/HttpOnly/i);
      expect(cookie).toMatch(/SameSite=Lax/i);

      await http()
        .get('/api/v1/auth/me')
        .set('cookie', cookie.split(';')[0] ?? '')
        .expect(200);
    });

    it('refuse une adresse déjà utilisée, quelle que soit la casse', async () => {
      const { email } = await registerWithToken();
      const res = await http()
        .post('/api/v1/auth/register')
        .send({ email: email.toUpperCase(), password: PASSWORD, displayName: 'Bis' })
        .expect(409);
      expect(errorCode(res.body)).toBe('EMAIL_ALREADY_REGISTERED');
    });

    it('détaille les champs invalides', async () => {
      const res = await http()
        .post('/api/v1/auth/register')
        .send({ email: 'pas-une-adresse', password: 'court', displayName: '' })
        .expect(400);
      const { error } = errorResponseSchema.parse(res.body);
      expect(error.code).toBe('VALIDATION_FAILED');
      expect(error.details?.map((d) => d.path).sort()).toEqual([
        'displayName',
        'email',
        'password',
      ]);
    });
  });

  describe('connexion', () => {
    it('ouvre une nouvelle session avec les bons identifiants', async () => {
      const { email } = await registerWithToken();
      const res = await http()
        .post('/api/v1/auth/login')
        .send({ email: `  ${email.toUpperCase()} `, password: PASSWORD, transport: 'token' })
        .expect(200);
      expect(authResponseSchema.parse(res.body).session?.token).toBeTruthy();
    });

    it('répond pareil pour un mauvais mot de passe et un compte inexistant', async () => {
      const { email } = await registerWithToken();
      const wrongPassword = await http()
        .post('/api/v1/auth/login')
        .send({ email, password: 'mauvais mot de passe' })
        .expect(401);
      const unknownAccount = await http()
        .post('/api/v1/auth/login')
        .send({ email: uniqueEmail(), password: PASSWORD })
        .expect(401);

      const a = errorResponseSchema.parse(wrongPassword.body).error;
      const b = errorResponseSchema.parse(unknownAccount.body).error;
      expect(a.code).toBe('INVALID_CREDENTIALS');
      expect({ code: b.code, message: b.message }).toEqual({ code: a.code, message: a.message });
    });
  });

  describe('protection des routes', () => {
    it('refuse une requête sans session', async () => {
      const res = await http().get('/api/v1/auth/me').expect(401);
      expect(errorCode(res.body)).toBe('UNAUTHENTICATED');
    });

    it('refuse un jeton inconnu', async () => {
      await http().get('/api/v1/auth/me').auth('jeton-invente', { type: 'bearer' }).expect(401);
    });

    it('refuse une session expirée', async () => {
      const { token, user } = await registerWithToken();
      // L'heure est fixée par PostgreSQL (`now()`) et non par Node : vérifie aussi
      // que l'application et la base s'accordent sur les fuseaux horaires.
      await app.get(PrismaService).$executeRaw`
        UPDATE sessions SET expires_at = now() - interval '1 second',
                            created_at = now() - interval '1 day'
        WHERE user_id = ${user.id}::uuid`;
      await http().get('/api/v1/auth/me').auth(token, { type: 'bearer' }).expect(401);
    });

    it('révoque la session à la déconnexion', async () => {
      const { token } = await registerWithToken();
      await http().post('/api/v1/auth/logout').auth(token, { type: 'bearer' }).expect(204);
      await http().get('/api/v1/auth/me').auth(token, { type: 'bearer' }).expect(401);
    });
  });

  describe('protection CSRF des sessions par cookie', () => {
    async function cookieSession(): Promise<string> {
      const res = await http()
        .post('/api/v1/auth/register')
        .send({ email: uniqueEmail(), password: PASSWORD, displayName: 'Ada' })
        .expect(201);
      return sessionCookie(res.headers['set-cookie']).split(';')[0] ?? '';
    }

    it('refuse une écriture sans en-tête Origin', async () => {
      const cookie = await cookieSession();
      const res = await http().post('/api/v1/auth/logout').set('cookie', cookie).expect(403);
      expect(errorCode(res.body)).toBe('FORBIDDEN');
    });

    it('refuse une écriture depuis une origine inconnue', async () => {
      const cookie = await cookieSession();
      await http()
        .post('/api/v1/auth/logout')
        .set('cookie', cookie)
        .set('origin', 'https://site-malveillant.test')
        .expect(403);
    });

    it("accepte une écriture depuis l'application web et efface le cookie", async () => {
      const cookie = await cookieSession();
      const res = await http()
        .post('/api/v1/auth/logout')
        .set('cookie', cookie)
        .set('origin', WEB_ORIGIN)
        .expect(204);
      expect(sessionCookie(res.headers['set-cookie'])).toMatch(/Expires=Thu, 01 Jan 1970/);
    });

    it("n'impose pas l'origine aux jetons Bearer, jamais envoyés implicitement", async () => {
      const { token } = await registerWithToken();
      await http().post('/api/v1/auth/logout').auth(token, { type: 'bearer' }).expect(204);
    });
  });

  describe('réinitialisation du mot de passe', () => {
    function resetTokenFromMail(email: string): string {
      const mail = sentMails(app).lastTo(email);
      const link = mail?.text.match(/https?:\/\/\S+/)?.[0];
      const token = link ? new URL(link).searchParams.get('token') : null;
      if (!token) throw new Error('Lien de réinitialisation introuvable');
      return token;
    }

    it("répond 202 sans envoyer d'e-mail pour une adresse inconnue", async () => {
      const email = uniqueEmail();
      await http().post('/api/v1/auth/password-reset/request').send({ email }).expect(202);
      expect(sentMails(app).lastTo(email)).toBeUndefined();
    });

    it('remplace le mot de passe et ferme toutes les sessions', async () => {
      const { email, token: oldSession } = await registerWithToken();
      await http().post('/api/v1/auth/password-reset/request').send({ email }).expect(202);
      const resetToken = resetTokenFromMail(email);
      expect(sentMails(app).lastTo(email)?.text).toContain(`${WEB_ORIGIN}/reset-password?token=`);

      const newPassword = 'un tout nouveau mot de passe';
      await http()
        .post('/api/v1/auth/password-reset/confirm')
        .send({ token: resetToken, newPassword })
        .expect(204);

      await http().get('/api/v1/auth/me').auth(oldSession, { type: 'bearer' }).expect(401);
      await http().post('/api/v1/auth/login').send({ email, password: PASSWORD }).expect(401);
      await http().post('/api/v1/auth/login').send({ email, password: newPassword }).expect(200);
    });

    it("n'accepte chaque lien qu'une fois", async () => {
      const { email } = await registerWithToken();
      await http().post('/api/v1/auth/password-reset/request').send({ email }).expect(202);
      const resetToken = resetTokenFromMail(email);
      const confirm = () =>
        http()
          .post('/api/v1/auth/password-reset/confirm')
          .send({ token: resetToken, newPassword: 'premier nouveau mot de passe' });

      await confirm().expect(204);
      const res = await confirm().expect(400);
      expect(errorCode(res.body)).toBe('INVALID_RESET_TOKEN');
    });

    it('invalide le lien précédent quand un nouveau est demandé', async () => {
      const { email } = await registerWithToken();
      await http().post('/api/v1/auth/password-reset/request').send({ email }).expect(202);
      const first = resetTokenFromMail(email);
      await http().post('/api/v1/auth/password-reset/request').send({ email }).expect(202);

      await http()
        .post('/api/v1/auth/password-reset/confirm')
        .send({ token: first, newPassword: 'encore un autre mot de passe' })
        .expect(400);
    });
  });

  describe('intégrité garantie par la base', () => {
    it('refuse une adresse non normalisée même en contournant le code', async () => {
      await expect(
        app.get(PrismaService).user.create({
          data: { email: 'Majuscules@Example.com', passwordHash: 'x', displayName: 'X' },
        }),
      ).rejects.toThrow();
    });
  });
});

describe("Limitation de débit des routes d'authentification", () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createTestApp({ AUTH_RATE_LIMIT_PER_MINUTE: '3' });
  });

  afterAll(async () => {
    await app.close();
  });

  it('bloque les tentatives de connexion au-delà de la limite', async () => {
    const attempt = () =>
      request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: uniqueEmail(), password: 'essai' });

    for (let i = 0; i < 3; i++) await attempt().expect(401);
    const res = await attempt().expect(429);
    expect(errorCode(res.body)).toBe('RATE_LIMITED');
  });

  it('ne limite pas aussi strictement les autres routes', async () => {
    for (let i = 0; i < 5; i++) {
      await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    }
  });
});
