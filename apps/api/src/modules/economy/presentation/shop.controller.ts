import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import {
  type BuyEssencesRequest,
  buyEssencesRequestSchema,
  type BuyEssencesResponse,
  type Shop,
} from '@runmon/contracts';
import { ZodValidationPipe } from '../../../common/validation/zod-validation.pipe.js';
import { type AuthenticatedUser, CurrentUser } from '../../auth/index.js';
import { ShopService } from '../application/shop.service.js';

@Controller({ path: 'shop', version: '1' })
export class ShopController {
  constructor(private readonly shop: ShopService) {}

  @Get()
  get(@CurrentUser() user: AuthenticatedUser): Promise<Shop> {
    return this.shop.shop(user.id);
  }

  @Post('essences')
  @HttpCode(200)
  buyEssences(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(buyEssencesRequestSchema)) body: BuyEssencesRequest,
  ): Promise<BuyEssencesResponse> {
    return this.shop.buyEssences(user.id, body);
  }
}
