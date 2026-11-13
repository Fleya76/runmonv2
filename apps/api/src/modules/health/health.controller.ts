import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import type { HealthResponse, ReadinessResponse } from '@runmon/contracts';
import type { Response } from 'express';
import { PrismaService } from '../../common/database/prisma.service.js';
import { Public } from '../auth/index.js';

// Sondes d'infrastructure : appelées sans session.
@Public()
@Controller({ path: 'health', version: '1' })
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  /** Vivacité : le processus répond. Ne dépend d'aucun service externe. */
  @Get()
  liveness(): HealthResponse {
    return { status: 'ok' };
  }

  /** Disponibilité : l'API peut servir du trafic (base joignable). */
  @Get('ready')
  async readiness(@Res({ passthrough: true }) res: Response): Promise<ReadinessResponse> {
    const database = (await this.prisma.isReachable()) ? 'ok' : 'unavailable';
    const status = database === 'ok' ? 'ok' : 'unavailable';
    if (status !== 'ok') res.status(HttpStatus.SERVICE_UNAVAILABLE);
    return { status, checks: { database } };
  }
}
