import { errorResponseSchema, readinessResponseSchema } from '@runmon/contracts';
import request from 'supertest';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp } from './test-app.js';

describe('Santé et socle HTTP', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/v1/health répond sans dépendre de la base', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('GET /api/v1/health/ready vérifie réellement la base', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health/ready').expect(200);
    expect(readinessResponseSchema.parse(res.body)).toEqual({
      status: 'ok',
      checks: { database: 'ok' },
    });
  });

  it('renvoie une route inconnue au format d’erreur standard', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/inexistant').expect(404);
    const body = errorResponseSchema.parse(res.body);
    expect(body.error.code).toBe('NOT_FOUND');
    expect(body.error.correlationId).toBe(res.headers['x-request-id']);
  });

  it('reprend l’identifiant de corrélation fourni par l’appelant', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/inexistant')
      .set('x-request-id', 'trace-0123456789');
    expect(res.headers['x-request-id']).toBe('trace-0123456789');
    expect(errorResponseSchema.parse(res.body).error.correlationId).toBe('trace-0123456789');
  });

  it('remplace un identifiant de corrélation suspect', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set('x-request-id', '<script>');
    expect(res.headers['x-request-id']).not.toBe('<script>');
  });

  it('rejette un JSON malformé avec un code stable', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/health')
      .set('content-type', 'application/json')
      .send('{"oops"');
    expect(res.status).toBe(400);
    expect(errorResponseSchema.parse(res.body).error.code).toBe('VALIDATION_FAILED');
  });

  it('ajoute les en-têtes de sécurité', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
