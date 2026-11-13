import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA, VERSION_METADATA } from '@nestjs/common/constants.js';
import { ModulesContainer } from '@nestjs/core';
import { buildOpenApiDocument } from '@runmon/contracts/openapi';
import request from 'supertest';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp } from './test-app.js';

/** Routes d'outillage, volontairement absentes du contrat. */
const excluded = new Set(['GET /api/docs', 'GET /api/docs/openapi.json']);

/**
 * Routes déclarées par les contrôleurs Nest, reconstituées à partir de leurs
 * métadonnées (préfixe global `/api`, version d'URI, chemins du contrôleur et
 * de la méthode).
 */
function implementedRoutes(app: NestExpressApplication): string[] {
  const routes: string[] = [];
  for (const module of app.get(ModulesContainer).values()) {
    for (const { metatype } of module.controllers.values()) {
      if (typeof metatype !== 'function') continue;
      const controllerPath = String(Reflect.getMetadata(PATH_METADATA, metatype) ?? '');
      const version: unknown = Reflect.getMetadata(VERSION_METADATA, metatype);
      const versionSegment = typeof version === 'string' ? `v${version}` : '';
      const prototype = metatype.prototype as Record<string, unknown>;
      for (const name of Object.getOwnPropertyNames(prototype)) {
        const handler = prototype[name];
        if (name === 'constructor' || typeof handler !== 'function') continue;
        const method: unknown = Reflect.getMetadata(METHOD_METADATA, handler);
        if (typeof method !== 'number') continue;
        const methodPath = String(Reflect.getMetadata(PATH_METADATA, handler) ?? '');
        const path = ['api', versionSegment, controllerPath, methodPath]
          .flatMap((segment) => segment.split('/'))
          .filter((segment) => segment.length > 0 && segment !== '/')
          .map((segment) => segment.replace(/^:(\w+)$/, '{$1}'))
          .join('/');
        routes.push(`${RequestMethod[method]} /${path}`);
      }
    }
  }
  return routes.filter((route) => !excluded.has(route)).sort();
}

function documentedRoutes(): string[] {
  const { paths = {} } = buildOpenApiDocument();
  return Object.entries(paths)
    .flatMap(([path, item]) =>
      Object.keys(item ?? {})
        .filter((key) => ['get', 'post', 'put', 'patch', 'delete'].includes(key))
        .map((method) => `${method.toUpperCase()} ${path}`),
    )
    .sort();
}

describe('Contrat OpenAPI', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('documente exactement les routes implémentées', () => {
    expect(implementedRoutes(app)).toEqual(documentedRoutes());
  });

  it('sert le document généré depuis @runmon/contracts', async () => {
    const res = await request(app.getHttpServer()).get('/api/docs/openapi.json').expect(200);
    expect(res.body).toEqual(JSON.parse(JSON.stringify(buildOpenApiDocument())));
  });
});
