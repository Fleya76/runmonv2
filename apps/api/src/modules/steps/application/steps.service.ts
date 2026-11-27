import { Injectable } from '@nestjs/common';
import { StepsErrorCode } from '@runmon/contracts';
import {
  clampHourSteps,
  isAcceptedStepHour,
  RULES,
  type StepHour,
  utcDayIndex,
} from '@runmon/game-core';
import { AppError } from '../../../common/errors/app-error.js';
import type { Prisma } from '../../../generated/prisma/client.js';
import { CreaturesRepository, playerNotOnboarded } from '../../creatures/index.js';
import { EconomyService } from '../../economy/index.js';
import {
  creditableDays,
  stepsCreditFor,
  stepsCreditKey,
  stepsKeyPrefix,
  stepsOfDay,
} from '../domain/steps-credit.js';
import { StepsRepository } from '../infrastructure/steps.repository.js';

const DAY_MS = 24 * 3600 * 1000;

export interface StepsStatusView {
  enabledAt: Date | null;
  today: { steps: number; xp: number; xpCap: number };
}

/** Heures reçues, gardées si elles sont acceptées ; une heure en double garde son maximum. */
export function acceptedHours(hours: readonly StepHour[], nowMs: number): StepHour[] {
  const byHour = new Map<number, number>();
  for (const hour of hours) {
    if (!isAcceptedStepHour(hour.hourStartMs, nowMs)) continue;
    const count = clampHourSteps(hour.count);
    byHour.set(hour.hourStartMs, Math.max(byHour.get(hour.hourStartMs) ?? 0, count));
  }
  return [...byHour].map(([hourStartMs, count]) => ({ hourStartMs, count }));
}

/**
 * Pas quotidiens (ADR 0028) : les pas hors sorties remplissent l'XP « Partout » de la
 * créature active, dans la limite de leur sous-plafond et du plafond du jour.
 */
@Injectable()
export class StepsService {
  constructor(
    private readonly steps: StepsRepository,
    private readonly creatures: CreaturesRepository,
    private readonly economy: EconomyService,
  ) {}

  async status(playerId: string, now = new Date()): Promise<StepsStatusView> {
    const enabledAt = (await this.steps.enabledAt(playerId)) ?? null;
    return this.statusWith(playerId, enabledAt, now);
  }

  async updateSettings(playerId: string, enabled: boolean, now = new Date()) {
    const enabledAt = await this.creatures.transaction(async (tx) => {
      if (!(await this.creatures.lockPlayer(tx, playerId))) throw playerNotOnboarded();
      const current = (await this.steps.enabledAt(playerId, tx)) ?? null;
      if (enabled) {
        if (current) return current;
        await this.steps.setEnabledAt(tx, playerId, now);
        return now;
      }
      await this.steps.setEnabledAt(tx, playerId, null);
      await this.steps.deleteHours(tx, playerId);
      return null;
    });
    return this.statusWith(playerId, enabledAt, now);
  }

  async sync(playerId: string, hours: readonly StepHour[], now = new Date()) {
    const nowMs = now.getTime();
    const days = creditableDays(nowMs);
    const from = new Date(Math.min(...days) * DAY_MS);
    return this.creatures.transaction(async (tx) => {
      if (!(await this.creatures.lockPlayer(tx, playerId))) throw playerNotOnboarded();
      const enabledAt = (await this.steps.enabledAt(playerId, tx)) ?? null;
      if (!enabledAt) {
        throw AppError.conflict(StepsErrorCode.Disabled, 'Les pas ne sont pas activés.');
      }

      await this.steps.upsertHours(tx, playerId, acceptedHours(hours, nowMs));
      // Les heures plus anciennes ne rapportent plus rien : inutile de les garder.
      await this.steps.deleteHours(tx, playerId, from);

      const [stored, activities] = await Promise.all([
        this.steps.hoursBetween(playerId, from, now, tx),
        this.steps.activitySpans(playerId, from, now, tx),
      ]);
      let xpGranted = 0;
      for (const day of days) {
        const already = await this.economy.homeXpByKeyPrefix(playerId, stepsKeyPrefix(day), tx);
        const requested = stepsCreditFor(stepsOfDay(day, stored, activities), already);
        if (requested <= 0) continue;
        xpGranted += await this.economy.grantHomeXp(
          tx,
          playerId,
          requested,
          'steps',
          stepsCreditKey(day, already),
          now,
        );
      }
      return { xpGranted, status: await this.statusWith(playerId, enabledAt, now, tx) };
    });
  }

  private async statusWith(
    playerId: string,
    enabledAt: Date | null,
    now: Date,
    db?: Prisma.TransactionClient,
  ): Promise<StepsStatusView> {
    const day = utcDayIndex(now.getTime());
    const from = new Date(day * DAY_MS);
    const [hours, activities, xp] = await Promise.all([
      this.steps.hoursBetween(playerId, from, now, db),
      this.steps.activitySpans(playerId, from, now, db),
      this.economy.homeXpByKeyPrefix(playerId, stepsKeyPrefix(day), db),
    ]);
    return {
      enabledAt,
      today: { steps: stepsOfDay(day, hours, activities).steps, xp, xpCap: RULES.steps.dailyXpCap },
    };
  }
}
