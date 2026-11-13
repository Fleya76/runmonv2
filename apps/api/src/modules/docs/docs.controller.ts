import { Controller, Get, Header, Inject, VERSION_NEUTRAL } from '@nestjs/common';
import { buildOpenApiDocument, type OpenApiDocument } from '@runmon/contracts/openapi';
import { AppError } from '../../common/errors/app-error.js';
import { ENV, type Env } from '../../config/env.js';
import { Public } from '../auth/index.js';

const SCALAR_VERSION = '1.69.2';

/**
 * Documentation de l'API, générée depuis `@runmon/contracts`.
 * Exclue du contrat lui-même : ce sont des routes d'outillage.
 */
@Public()
@Controller({ path: 'docs', version: VERSION_NEUTRAL })
export class DocsController {
  private readonly document: OpenApiDocument = buildOpenApiDocument();

  constructor(@Inject(ENV) private readonly env: Env) {}

  @Get('openapi.json')
  openApi(): OpenApiDocument {
    this.assertEnabled();
    return this.document;
  }

  @Get()
  @Header('content-type', 'text/html; charset=utf-8')
  // La page charge le lecteur Scalar depuis un CDN : CSP élargie pour cette route seulement.
  @Header(
    'content-security-policy',
    "default-src 'self'; script-src 'self' https://cdn.jsdelivr.net 'unsafe-inline'; " +
      "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://fonts.scalar.com; " +
      "font-src 'self' https://fonts.scalar.com; img-src 'self' data:; connect-src 'self'",
  )
  page(): string {
    this.assertEnabled();
    return `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>RunMon API</title>
  </head>
  <body>
    <script id="api-reference" data-url="/api/docs/openapi.json"></script>
    <script src="https://cdn.jsdelivr.net/npm/@scalar/api-reference@${SCALAR_VERSION}"></script>
  </body>
</html>`;
  }

  private assertEnabled(): void {
    if (!this.env.API_DOCS_ENABLED) throw AppError.notFound();
  }
}
