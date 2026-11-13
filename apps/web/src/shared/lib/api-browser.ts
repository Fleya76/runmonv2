import { createApiClient } from '@runmon/api-client';
import { publicApiUrl } from './env';

/**
 * Client utilisé par les composants client. La session voyage dans le cookie
 * httpOnly posé par l'API : le code JavaScript n'y a jamais accès.
 */
export const browserApi = createApiClient({ baseUrl: publicApiUrl, credentials: 'include' });
