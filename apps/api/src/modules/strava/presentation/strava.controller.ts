import { Body, Controller, Delete, Get, HttpCode, Post, Query, Res } from '@nestjs/common';
import {
  type StartStravaAuthRequest,
  type StartStravaAuthResponse,
  startStravaAuthRequestSchema,
  type StravaCallbackQuery,
  stravaCallbackQuerySchema,
  type StravaStatus,
  type StravaSyncResponse,
  type StravaWebhookChallengeQuery,
  stravaWebhookChallengeQuerySchema,
  type StravaWebhookEvent,
  stravaWebhookEventSchema,
} from '@runmon/contracts';
import type { Response } from 'express';
import { AppError } from '../../../common/errors/app-error.js';
import { ZodValidationPipe } from '../../../common/validation/zod-validation.pipe.js';
import { type AuthenticatedUser, CurrentUser, Public } from '../../auth/index.js';
import { StravaImporter } from '../application/strava-importer.js';
import { StravaService } from '../application/strava.service.js';

@Controller({ path: 'strava', version: '1' })
export class StravaController {
  constructor(
    private readonly strava: StravaService,
    private readonly importer: StravaImporter,
  ) {}

  @Get()
  async status(@CurrentUser() user: AuthenticatedUser): Promise<StravaStatus> {
    const { available, connection, pendingImports } = await this.strava.status(user.id);
    return {
      available,
      connected: connection !== null,
      athleteName: connection?.athleteName ?? null,
      connectedAt: connection?.connectedAt.toISOString() ?? null,
      lastSyncAt: connection?.lastSyncAt?.toISOString() ?? null,
      pendingImports,
    };
  }

  @Delete()
  @HttpCode(204)
  async disconnect(@CurrentUser() user: AuthenticatedUser): Promise<void> {
    await this.strava.disconnect(user.id);
  }

  @Post('authorize')
  @HttpCode(200)
  async authorize(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(startStravaAuthRequestSchema)) body: StartStravaAuthRequest,
  ): Promise<StartStravaAuthResponse> {
    return { authorizeUrl: await this.strava.authorizeUrl(user.id, body.returnUrl) };
  }

  /** Navigateur de retour de Strava : pas de session, le `state` identifie la demande. */
  @Public()
  @Get('callback')
  async callback(
    @Query(new ZodValidationPipe(stravaCallbackQuerySchema)) query: StravaCallbackQuery,
    @Res() res: Response,
  ): Promise<void> {
    const target = await this.strava.completeAuthorization(query);
    if (!target) {
      res
        .status(400)
        .type('text/plain; charset=utf-8')
        .send('Demande de liaison Strava inconnue ou déjà utilisée. Recommencez depuis l’app.');
      return;
    }
    res.redirect(302, target);
  }

  @Post('sync')
  @HttpCode(200)
  async sync(@CurrentUser() user: AuthenticatedUser): Promise<StravaSyncResponse> {
    const queued = await this.strava.sync(user.id);
    this.importer.kick();
    return { queued };
  }

  @Public()
  @Get('webhook')
  challenge(
    @Query(new ZodValidationPipe(stravaWebhookChallengeQuerySchema))
    query: StravaWebhookChallengeQuery,
  ): { 'hub.challenge': string } {
    if (!this.strava.verifyChallenge(query['hub.verify_token'])) throw AppError.forbidden();
    return { 'hub.challenge': query['hub.challenge'] };
  }

  @Public()
  @Post('webhook')
  @HttpCode(200)
  async event(
    @Body(new ZodValidationPipe(stravaWebhookEventSchema)) event: StravaWebhookEvent,
  ): Promise<void> {
    await this.strava.handleEvent(event);
    this.importer.kick();
  }
}
