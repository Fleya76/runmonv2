import {
  type Activity,
  type ActivityResult,
  type Drop,
  elementTypeSchema,
  weatherSchema,
} from '@runmon/contracts';
import { TERRAIN_TAGS } from '@runmon/game-core';
import { z } from 'zod';
import type { Activity as ActivityRow } from '../../../generated/prisma/client.js';
import {
  type ActivityRecord,
  type DropRecord,
  storedGains,
  storedRewards,
  storedTerritory,
} from '../infrastructure/activities.repository.js';

const categoriesSchema = z.array(elementTypeSchema);
const terrainSchema = z.array(z.enum(TERRAIN_TAGS));

export function toActivityDto(activity: ActivityRow): Activity {
  const weather = weatherSchema.safeParse(activity.weather);
  const categories = categoriesSchema.safeParse(activity.categories);
  const terrain = terrainSchema.safeParse(activity.terrain);
  return {
    id: activity.id,
    source: activity.source,
    kind: activity.kind,
    status: activity.status,
    statusReason: activity.statusReason,
    startedAt: activity.startedAt.toISOString(),
    endedAt: activity.endedAt.toISOString(),
    durationS: activity.durationS,
    distanceM: activity.distanceM,
    elevationGainM: activity.elevationGainM,
    creditedXp: activity.creditedXp,
    categories: categories.success ? categories.data : [],
    terrain: terrain.success ? terrain.data : [],
    weather: weather.success ? weather.data : null,
    polyline: activity.polyline,
    createdAt: activity.createdAt.toISOString(),
  };
}

export function toDropDto(drop: DropRecord): Drop {
  return {
    id: drop.id,
    speciesId: drop.speciesId,
    activityId: drop.activityId,
    status: drop.status,
    creatureId: drop.creatureId,
    battleId: drop.battle?.id ?? null,
    createdAt: drop.createdAt.toISOString(),
    resolvedAt: drop.resolvedAt?.toISOString() ?? null,
  };
}

export function toActivityResultDto(activity: ActivityRecord): ActivityResult {
  const drops = activity.drops.map(toDropDto);
  const rewards = storedRewards(activity);
  return {
    activity: toActivityDto(activity),
    gains: storedGains(activity),
    drop: drops[0] ?? null,
    drops,
    restBonus: rewards.restBonus,
    essences: rewards.essences,
    foulees: rewards.foulees,
    territory: storedTerritory(activity),
  };
}
