import { Body, Controller, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import {
  type Assault,
  type AssaultListResponse,
  type Rent,
  type Siege,
  siegeIdParamsSchema,
  type SiegeListResponse,
  type TerritoryCellsQuery,
  territoryCellsQuerySchema,
  type TerritoryCellsResponse,
  type UpdateZoneDefenseRequest,
  updateZoneDefenseRequestSchema,
  type Zone,
  zoneIdParamsSchema,
  type ZoneListResponse,
} from '@runmon/contracts';
import { ZodValidationPipe } from '../../../common/validation/zod-validation.pipe.js';
import { type AuthenticatedUser, CurrentUser } from '../../auth/index.js';
import { TerritoriesService } from '../application/territories.service.js';
import { toAssaultDto, toCellDto, toSiegeDto, toZoneDto } from './territory.mapper.js';

@Controller({ version: '1' })
export class TerritoriesController {
  constructor(private readonly territories: TerritoriesService) {}

  @Get('territory/cells')
  async cells(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(territoryCellsQuerySchema)) query: TerritoryCellsQuery,
  ): Promise<TerritoryCellsResponse> {
    const { cells, truncated, outsidePilotArea } = await this.territories.cells(user.id, query);
    return { items: cells.map(toCellDto), truncated, outsidePilotArea };
  }

  @Get('zones')
  async zones(@CurrentUser() user: AuthenticatedUser): Promise<ZoneListResponse> {
    return { items: (await this.territories.zones(user.id)).map(toZoneDto) };
  }

  @Put('zones/:zoneId/defense')
  async updateDefense(
    @CurrentUser() user: AuthenticatedUser,
    @Param(new ZodValidationPipe(zoneIdParamsSchema)) params: { zoneId: string },
    @Body(new ZodValidationPipe(updateZoneDefenseRequestSchema)) body: UpdateZoneDefenseRequest,
  ): Promise<Zone> {
    return toZoneDto(await this.territories.updateDefense(user.id, params.zoneId, body));
  }

  @Get('sieges')
  async sieges(@CurrentUser() user: AuthenticatedUser): Promise<SiegeListResponse> {
    return {
      items: (await this.territories.listSieges(user.id)).map((siege) =>
        toSiegeDto(siege, user.id),
      ),
    };
  }

  /** 200 et non 201 : un second appel renvoie le siège et son combat déjà engagé. */
  @Post('sieges/:siegeId/battle')
  @HttpCode(200)
  async startSiege(
    @CurrentUser() user: AuthenticatedUser,
    @Param(new ZodValidationPipe(siegeIdParamsSchema)) params: { siegeId: string },
  ): Promise<Siege> {
    return toSiegeDto(await this.territories.startSiege(user.id, params.siegeId), user.id);
  }

  /** 200 et non 201 : un assaut déjà en cours est renvoyé tel quel. */
  @Post('zones/:zoneId/assault')
  @HttpCode(200)
  async startAssault(
    @CurrentUser() user: AuthenticatedUser,
    @Param(new ZodValidationPipe(zoneIdParamsSchema)) params: { zoneId: string },
  ): Promise<Assault> {
    return toAssaultDto(await this.territories.startAssault(user.id, params.zoneId), user.id);
  }

  @Get('assaults')
  async assaults(@CurrentUser() user: AuthenticatedUser): Promise<AssaultListResponse> {
    const { items, assaultsLeft } = await this.territories.listAssaults(user.id);
    return { items: items.map((assault) => toAssaultDto(assault, user.id)), assaultsLeft };
  }

  @Get('territory/rent')
  rent(@CurrentUser() user: AuthenticatedUser): Promise<Rent> {
    return this.territories.rent(user.id);
  }

  @Post('territory/rent/claim')
  @HttpCode(200)
  claimRent(@CurrentUser() user: AuthenticatedUser): Promise<Rent> {
    return this.territories.claimRent(user.id);
  }
}
