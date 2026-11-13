import { describe, expect, it } from 'vitest';
import { buildOpenApiDocument } from '../openapi.js';

describe('composants OpenAPI', () => {
  it('ne rend jamais un composant nommé nullable à cause d’une de ses utilisations', () => {
    const schemas = buildOpenApiDocument().components?.schemas ?? {};
    const nullableComponents = Object.entries(schemas)
      .filter(([, schema]) => JSON.stringify(schema).startsWith('{"type":["object","null"]'))
      .map(([name]) => name);
    expect(nullableComponents).toEqual([]);
  });
});
