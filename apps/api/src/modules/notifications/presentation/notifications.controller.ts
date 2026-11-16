import { Body, Controller, Delete, HttpCode, Param, Put } from '@nestjs/common';
import {
  pushDeviceParamsSchema,
  type RegisterPushDeviceRequest,
  registerPushDeviceRequestSchema,
} from '@runmon/contracts';
import { ZodValidationPipe } from '../../../common/validation/zod-validation.pipe.js';
import { type AuthenticatedUser, CurrentUser } from '../../auth/index.js';
import { NotificationsService } from '../application/notifications.service.js';

@Controller({ path: 'notifications', version: '1' })
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Put('devices')
  @HttpCode(204)
  async register(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(registerPushDeviceRequestSchema)) body: RegisterPushDeviceRequest,
  ): Promise<void> {
    await this.notifications.registerDevice(user.id, body);
  }

  @Delete('devices/:token')
  @HttpCode(204)
  async unregister(
    @CurrentUser() user: AuthenticatedUser,
    @Param(new ZodValidationPipe(pushDeviceParamsSchema)) params: { token: string },
  ): Promise<void> {
    await this.notifications.unregisterDevice(user.id, params.token);
  }
}
