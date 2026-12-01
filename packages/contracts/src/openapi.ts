import { OpenAPIRegistry, OpenApiGeneratorV31 } from '@asteasolutions/zod-to-openapi';
import { registerActivityPaths } from './activities/openapi.js';
import { registerAuthPaths } from './auth/openapi.js';
import { registerBattlePaths } from './battles/openapi.js';
import { registerCreaturePaths } from './creatures/openapi.js';
import { registerCrewPaths } from './crews/openapi.js';
import { registerHealthPaths } from './health/openapi.js';
import { registerLeaguePaths } from './league/openapi.js';
import { registerMissionPaths } from './missions/openapi.js';
import { registerNotificationPaths } from './notifications/openapi.js';
import { registerProjectPaths } from './projects/openapi.js';
import { registerSeasonPaths } from './seasons/openapi.js';
import { registerShopPaths } from './shop/openapi.js';
import { registerStepsPaths } from './steps/openapi.js';
import { registerStravaPaths } from './strava/openapi.js';
import { registerTerritoryPaths } from './territories/openapi.js';

export type OpenApiDocument = ReturnType<OpenApiGeneratorV31['generateDocument']>;
type DocumentConfig = Parameters<OpenApiGeneratorV31['generateDocument']>[0];

/**
 * Document OpenAPI de l'API, construit à partir des schémas Zod du paquet :
 * une seule source de vérité pour la validation serveur, la documentation et
 * le client TypeScript généré.
 */
export function buildOpenApiDocument(): OpenApiDocument {
  const registry = new OpenAPIRegistry();
  registerHealthPaths(registry);
  registerAuthPaths(registry);
  registerProjectPaths(registry);
  registerCreaturePaths(registry);
  registerActivityPaths(registry);
  registerBattlePaths(registry);
  registerTerritoryPaths(registry);
  registerLeaguePaths(registry);
  registerMissionPaths(registry);
  registerCrewPaths(registry);
  registerSeasonPaths(registry);
  registerNotificationPaths(registry);
  registerStravaPaths(registry);
  registerShopPaths(registry);
  registerStepsPaths(registry);

  const config: DocumentConfig = {
    openapi: '3.1.0',
    info: {
      title: 'RunMon API',
      version: '1.0.0',
      description:
        'Les erreurs suivent toujours le schéma `ErrorResponse`. Les clients se fient à ' +
        '`error.code`, jamais au texte de `error.message`.',
    },
    servers: [{ url: '/' }],
  };
  return new OpenApiGeneratorV31(registry.definitions).generateDocument(config);
}
