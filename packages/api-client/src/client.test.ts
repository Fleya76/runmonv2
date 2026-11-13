import { describe, expect, it, vi } from 'vitest';
import { ApiError } from './api-error.js';
import { createApiClient, unwrap } from './client.js';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('createApiClient + unwrap', () => {
  it('retourne les données d’une réponse réussie', async () => {
    const api = createApiClient({
      baseUrl: 'http://api.test',
      fetch: () => Promise.resolve(jsonResponse(200, { status: 'ok' })),
    });
    await expect(unwrap(api.GET('/api/v1/health'))).resolves.toEqual({ status: 'ok' });
  });

  it('ajoute le jeton fourni dans l’en-tête Authorization', async () => {
    const fetchSpy = vi.fn((_request: Request) =>
      Promise.resolve(jsonResponse(200, { status: 'ok' })),
    );
    const api = createApiClient({
      baseUrl: 'http://api.test',
      getAccessToken: () => 'jeton-123',
      fetch: (input) => fetchSpy(input as Request),
    });
    await unwrap(api.GET('/api/v1/health'));
    expect(fetchSpy.mock.calls[0]?.[0].headers.get('authorization')).toBe('Bearer jeton-123');
  });

  it('convertit une erreur au format du contrat en ApiError', async () => {
    const api = createApiClient({
      baseUrl: 'http://api.test',
      fetch: () =>
        Promise.resolve(
          jsonResponse(400, {
            error: {
              code: 'VALIDATION_FAILED',
              message: 'La requête est invalide.',
              details: [{ path: 'name', message: 'Requis' }],
              correlationId: 'req-1',
            },
          }),
        ),
    });
    const error = await unwrap(api.GET('/api/v1/health')).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe('VALIDATION_FAILED');
    expect(apiError.correlationId).toBe('req-1');
    expect(apiError.fieldErrors()).toEqual({ name: 'Requis' });
  });

  it('signale une réponse hors contrat sans planter', async () => {
    const api = createApiClient({
      baseUrl: 'http://api.test',
      fetch: () => Promise.resolve(new Response('<html>502</html>', { status: 502 })),
    });
    const error = (await unwrap(api.GET('/api/v1/health')).catch((e: unknown) => e)) as ApiError;
    expect(error.code).toBe('UNEXPECTED_RESPONSE');
    expect(error.status).toBe(502);
  });

  it('signale une panne réseau', async () => {
    const api = createApiClient({
      baseUrl: 'http://api.test',
      fetch: () => Promise.reject(new TypeError('Failed to fetch')),
    });
    const error = (await unwrap(api.GET('/api/v1/health')).catch((e: unknown) => e)) as ApiError;
    expect(error.isNetworkError).toBe(true);
    expect(error.status).toBe(0);
  });
});
