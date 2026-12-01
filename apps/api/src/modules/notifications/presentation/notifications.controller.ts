import { Body, Controller, Delete, Get, HttpCode, Param, Put } from '@nestjs/common';
import {
  type NotificationSettings,
  notificationSettingsSchema,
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

  @Get('settings')
  settings(@CurrentUser() user: AuthenticatedUser): Promise<NotificationSettings> {
    return this.notifications.settings(user.id);
  }

  @Put('settings')
  updateSettings(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(notificationSettingsSchema)) body: NotificationSettings,
  ): Promise<NotificationSettings> {
    return this.notifications.updateSettings(user.id, body);
  }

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
