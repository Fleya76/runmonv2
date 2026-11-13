import {
  type Activity,
  type ActivityResult,
  type Drop,
  elementTypeSchema,
  weatherSchema,
} from '@runmon/contracts';
import { z } from 'zod';
import type { Activity as ActivityRow } from '../../../generated/prisma/client.js';
import {
  type ActivityRecord,
  type DropRecord,
  storedGains,
  storedTerritory,
} from '../infrastructure/activities.repository.js';

const categoriesSchema = z.array(elementTypeSchema);

export function toActivityDto(activity: ActivityRow): Activity {
  const weather = weatherSchema.safeParse(activity.weather);
  const categories = categoriesSchema.safeParse(activity.categories);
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
  return {
    activity: toActivityDto(activity),
    gains: storedGains(activity),
    drop: activity.drop ? toDropDto(activity.drop) : null,
    territory: storedTerritory(activity),
  };
}
