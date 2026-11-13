import createClient, { type Client } from 'openapi-fetch';
import { ApiError } from './api-error.js';
import type { paths } from './generated/schema.js';

export type ApiClient = Client<paths>;

export interface ApiClientOptions {
  /** URL de l'API, sans le préfixe `/api/v1` (il fait partie des chemins). */
  baseUrl: string;
  /**
   * Jeton de session pour les clients qui n'utilisent pas de cookie (mobile).
   * Le web s'appuie sur le cookie httpOnly posé par l'API.
   */
  getAccessToken?: () => string | null | undefined | Promise<string | null | undefined>;
  /** `include` pour envoyer le cookie de session depuis un navigateur. */
  credentials?: RequestCredentials;
  /** En-têtes ajoutés à chaque requête (version de l'application, cookie côté serveur…). */
  headers?: Record<string, string>;
  fetch?: typeof fetch;
}

export function createApiClient(options: ApiClientOptions): ApiClient {
  const client = createClient<paths>({
    baseUrl: options.baseUrl,
    ...(options.credentials ? { credentials: options.credentials } : {}),
    ...(options.headers ? { headers: options.headers } : {}),
    ...(options.fetch ? { fetch: options.fetch } : {}),
  });

  const { getAccessToken } = options;
  if (getAccessToken) {
    client.use({
      async onRequest({ request }) {
        const token = await getAccessToken();
        if (token) request.headers.set('authorization', `Bearer ${token}`);
        return request;
      },
    });
  }

  return client;
}

interface FetchResult {
  data?: unknown;
  error?: unknown;
  response: Response;
}

/** Données d'une réponse réussie ; `void` pour les réponses sans corps (204, 202). */
export type SuccessData<R extends FetchResult> = [Exclude<R['data'], undefined>] extends [never]
  ? void
  : Exclude<R['data'], undefined>;

/**
 * Transforme le résultat d'un appel en valeur, ou lève une `ApiError`.
 * Pensé pour TanStack Query : `queryFn: () => unwrap(api.GET('/api/v1/...'))`.
 */
export async function unwrap<R extends FetchResult>(call: Promise<R>): Promise<SuccessData<R>> {
  let result: R;
  try {
    result = await call;
  } catch (cause) {
    throw ApiError.network(cause);
  }
  if (result.error !== undefined || !result.response.ok) {
    throw ApiError.fromResponse(result.response, result.error);
  }
  // Réponse 2xx conforme au contrat : `data` a le type du schéma OpenAPI.
  return result.data as SuccessData<R>;
}
