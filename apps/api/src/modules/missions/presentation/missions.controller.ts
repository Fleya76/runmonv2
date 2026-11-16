import { Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import {
  type ClaimMissionResponse,
  type Mission,
  type MissionListResponse,
  type MissionParams,
  missionParamsSchema,
  type WeeklyMissions,
  weeklySlotParamsSchema,
} from '@runmon/contracts';
import { ZodValidationPipe } from '../../../common/validation/zod-validation.pipe.js';
import { type AuthenticatedUser, CurrentUser } from '../../auth/index.js';
import {
  type MissionView,
  MissionsService,
  type WeeklyView,
} from '../application/missions.service.js';

const missionParams = new ZodValidationPipe(missionParamsSchema);

function toMissionDto(view: MissionView): Mission {
  return {
    day: view.day.toISOString().slice(0, 10),
    slot: view.slot,
    missionId: view.definition.id,
    kind: view.definition.kind,
    title: view.definition.title,
    target: view.definition.target,
    progress: view.progress,
    completed: view.completed,
    claimed: view.claimed,
    reward: { ...view.definition.reward },
  };
}

function toWeeklyDto(view: WeeklyView): WeeklyMissions {
  return {
    weekStart: view.weekStart.toISOString().slice(0, 10),
    items: view.items.map((item) => ({
      slot: item.slot,
      missionId: item.definition.id,
      kind: item.definition.kind,
      title: item.definition.title,
      target: item.definition.target,
      progress: item.progress,
      completed: item.completed,
      claimed: item.claimed,
      foulees: item.definition.foulees,
    })),
    chest: { ...view.chest },
  };
}

@Controller({ path: 'missions', version: '1' })
export class MissionsController {
  constructor(private readonly missions: MissionsService) {}

  @Get()
  async list(@CurrentUser() user: AuthenticatedUser): Promise<MissionListResponse> {
    const { items, rerollsLeft, weekly } = await this.missions.list(user.id);
    return { items: items.map(toMissionDto), rerollsLeft, weekly: toWeeklyDto(weekly) };
  }

  // Déclarées avant `:day/:slot/…` : sinon « weekly » serait lu comme un jour.
  @Post('weekly/chest/claim')
  @HttpCode(200)
  async claimChest(@CurrentUser() user: AuthenticatedUser): Promise<WeeklyMissions> {
    return toWeeklyDto(await this.missions.claimChest(user.id));
  }

  @Post('weekly/:slot/claim')
  @HttpCode(200)
  async claimWeekly(
    @CurrentUser() user: AuthenticatedUser,
    @Param(new ZodValidationPipe(weeklySlotParamsSchema)) params: { slot: number },
  ): Promise<WeeklyMissions> {
    return toWeeklyDto(await this.missions.claimWeekly(user.id, params.slot));
  }

  @Post(':day/:slot/claim')
  @HttpCode(200)
  async claim(
    @CurrentUser() user: AuthenticatedUser,
    @Param(missionParams) params: MissionParams,
  ): Promise<ClaimMissionResponse> {
    const result = await this.missions.claim(user.id, params.day, params.slot);
    return { mission: toMissionDto(result.mission), granted: result.granted };
  }

  @Post(':day/:slot/reroll')
  @HttpCode(200)
  async reroll(
    @CurrentUser() user: AuthenticatedUser,
    @Param(missionParams) params: MissionParams,
  ): Promise<Mission> {
    return toMissionDto(await this.missions.reroll(user.id, params.day, params.slot));
  }
}
