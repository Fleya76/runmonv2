import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { errorCode } from './helpers.js';
import { createTestApp } from './test-app.js';

describe('Version minimale des applications mobiles', () => {
  let app: NestExpressApplication;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp({ MOBILE_MIN_VERSION: '2.0.0' });
  });

  afterAll(async () => {
    await app.close();
    delete process.env['MOBILE_MIN_VERSION'];
  });

  it('demande la mise à jour d’une application trop ancienne', async () => {
    const res = await http()
      .post('/api/v1/auth/login')
      .set('x-client-platform', 'android')
      .set('x-client-version', '1.9.3')
      .send({ email: 'a@example.com', password: 'x' })
      .expect(426);
    expect(errorCode(res.body)).toBe('CLIENT_UPGRADE_REQUIRED');
  });

  it('laisse passer une application à jour', async () => {
    await http()
      .get('/api/v1/auth/me')
      .set('x-client-platform', 'ios')
      .set('x-client-version', '2.0.0')
      .expect(401);
  });

  it('ne concerne ni le web ni les sondes de santé', async () => {
    await http().get('/api/v1/auth/me').expect(401);
    await http()
      .get('/api/v1/health')
      .set('x-client-platform', 'android')
      .set('x-client-version', '0.1.0')
      .expect(200);
  });
});
