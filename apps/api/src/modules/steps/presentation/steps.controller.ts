import { Body, Controller, Get, HttpCode, Post, Put } from '@nestjs/common';
import {
  type StepsStatus,
  type StepsSyncRequest,
  stepsSyncRequestSchema,
  type StepsSyncResponse,
  type UpdateStepsSettingsRequest,
  updateStepsSettingsRequestSchema,
} from '@runmon/contracts';
import { RULES } from '@runmon/game-core';
import { ZodValidationPipe } from '../../../common/validation/zod-validation.pipe.js';
import { type AuthenticatedUser, CurrentUser } from '../../auth/index.js';
import { type StepsStatusView, StepsService } from '../application/steps.service.js';

function toStatusDto(view: StepsStatusView): StepsStatus {
  return {
    enabled: view.enabledAt !== null,
    enabledAt: view.enabledAt?.toISOString() ?? null,
    stepsPerXp: RULES.steps.stepsPerXp,
    today: { ...view.today },
  };
}

@Controller({ path: 'steps', version: '1' })
export class StepsController {
  constructor(private readonly steps: StepsService) {}

  @Get()
  async status(@CurrentUser() user: AuthenticatedUser): Promise<StepsStatus> {
    return toStatusDto(await this.steps.status(user.id));
  }

  @Put('settings')
  async updateSettings(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(updateStepsSettingsRequestSchema)) body: UpdateStepsSettingsRequest,
  ): Promise<StepsStatus> {
    return toStatusDto(await this.steps.updateSettings(user.id, body.enabled));
  }

  @Post('sync')
  @HttpCode(200)
  async sync(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(stepsSyncRequestSchema)) body: StepsSyncRequest,
  ): Promise<StepsSyncResponse> {
    const hours = body.hours.map((hour) => ({
      hourStartMs: new Date(hour.hourStart).getTime(),
      count: hour.count,
    }));
    const { xpGranted, status } = await this.steps.sync(user.id, hours);
    return { xpGranted, status: toStatusDto(status) };
  }
}
