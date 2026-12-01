import { randomInt } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  ActivityErrorCode,
  type CreateActivityRequest,
  type TerritoryOutcome,
  type TrackPointDto,
  type ListActivitiesQuery,
} from '@runmon/contracts';
import {
  cleanTrack,
  encodePolyline,
  RULES,
  RULES_VERSION,
  summarizeTrack,
} from '@runmon/game-core';
import { AppError } from '../../../common/errors/app-error.js';
import type { ActivityKind, ActivitySource, Prisma } from '../../../generated/prisma/client.js';
import { CreaturesRepository, playerNotOnboarded, toCreatureState } from '../../creatures/index.js';
import { EconomyService } from '../../economy/index.js';
import {
  approximateUtcOffsetSeconds,
  decideActivity,
  isWithinAcceptedWindow,
  localHourAt,
} from '../domain/activity-outcome.js';
import {
  ActivitiesRepository,
  ActivityAlreadyRecordedError,
  type ActivityRecord,
  type DropRecord,
} from '../infrastructure/activities.repository.js';
import { TerrainProvider } from '../infrastructure/terrain.provider.js';
import { WeatherProvider } from '../infrastructure/weather.provider.js';
import { GroupRunsService } from './group-runs.service.js';

/**
 * Ingestion d'une sortie : le serveur recalcule tout à partir des points GPS
 * (distance, dénivelé, météo, XP, PE, rencontre). Le client n'envoie jamais
 * de résultat.
 */
/** Sortie acceptée, telle que la reçoit un point d'extension (la carte). */
export interface AcceptedRun {
  ownerId: string;
  activityId: string;
  points: readonly TrackPointDto[];
  now: Date;
}

/** Sortie à ingérer : `externalId` est unique par joueur et par source. */
export interface IngestedActivity {
  source: ActivitySource;
  externalId: string;
  kind: ActivityKind;
  points: readonly TrackPointDto[];
  /** Pauses déclarées par l'application (ignorées si invalides). */
  pauses?: readonly { from: number; to: number }[];
}

export type AcceptedRunHook = (
  tx: Prisma.TransactionClient,
  run: AcceptedRun,
) => Promise<TerritoryOutcome>;

/** Sortie acceptée, quelle que soit sa source (app ou import). */
export type RecordedRunListener = (
  tx: Prisma.TransactionClient,
  run: { ownerId: string; distanceM: number; startedAt: Date; now: Date },
) => Promise<void>;

@Injectable()
export class ActivitiesService {
  private acceptedRunHook: AcceptedRunHook | null = null;
  private readonly recordedRunListeners: RecordedRunListener[] = [];

  /**
   * Les modules qui comptent les sorties acceptées (boss d'équipe) s'abonnent ici.
   * Appelés dans la transaction, après l'écriture de la sortie ; imports compris.
   */
  onRecordedRun(listener: RecordedRunListener): void {
    this.recordedRunListeners.push(listener);
  }

  /** La carte s'enregistre ici : ce module ne dépend pas des territoires. */
  onAcceptedRun(hook: AcceptedRunHook): void {
    this.acceptedRunHook = hook;
  }

  constructor(
    private readonly activities: ActivitiesRepository,
    private readonly creatures: CreaturesRepository,
    private readonly weather: WeatherProvider,
    private readonly economy: EconomyService,
    private readonly terrain: TerrainProvider,
    private readonly groupRuns: GroupRunsService,
  ) {}

  /** Sortie envoyée par l'app : enregistrée par son GPS, ou importée d'un fichier GPX. */
  submit(
    ownerId: string,
    request: CreateActivityRequest,
    now = new Date(),
  ): Promise<ActivityRecord> {
    return this.ingest(
      ownerId,
      {
        source: request.source ?? 'app',
        externalId: request.clientId,
        kind: request.kind,
        points: request.points,
        pauses: request.pauses,
      },
      now,
    );
  }

  /**
   * Ingestion d'une sortie, quelle que soit sa source. Une sortie importée (GPX,
   * Strava) doit dater de moins de 30 jours et ne touche pas à la carte (ADR 0015).
   */
  async ingest(
    ownerId: string,
    input: IngestedActivity,
    now = new Date(),
  ): Promise<ActivityRecord> {
    const { source, externalId: clientId } = input;
    // Idempotence : une sortie déjà reçue renvoie son résultat d'origine.
    const existing = await this.activities.findByExternalId(ownerId, source, clientId);
    if (existing) return existing;
    if (!(await this.creatures.playerExists(ownerId))) throw playerNotOnboarded();

    const summary = summarizeTrack(input.points, { pauses: input.pauses });
    // Toutes les sources : les horodatages viennent du client (ADR 0015).
    if (!summary.rejection && !isWithinAcceptedWindow(summary, now.getTime())) {
      throw AppError.conflict(
        ActivityErrorCode.ImportOutOfRange,
        source === 'app'
          ? `Cette sortie n’est pas datée des ${RULES.import.maxAgeDays} derniers jours : vérifiez la date et l’heure du téléphone.`
          : `Seules les traces des ${RULES.import.maxAgeDays} derniers jours peuvent être importées.`,
      );
    }
    const { kept } = cleanTrack(input.points);
    const start = kept[0];
    // Appel réseau hors transaction : le verrou du joueur n'est pas tenu pendant l'attente.
    const lookup =
      start && !summary.rejection
        ? await this.weather.lookup(start.lat, start.lon, summary.startedAt)
        : null;
    const utcOffset = lookup?.utcOffsetSeconds ?? approximateUtcOffsetSeconds(start?.lon ?? 0);
    const span = { startedAt: summary.startedAt, endedAt: summary.endedAt };
    // Terrain et partenaires : lus hors transaction, comme la météo. Une trace importée
    // ne compte pas comme sortie de groupe (un fichier se fabrique).
    const usable = !summary.rejection;
    const terrain = usable ? await this.terrain.lookup(kept) : [];
    const partners =
      usable && source === 'app' ? await this.groupRuns.partners(ownerId, span, kept) : [];
    // Graine tirée par le serveur : le client ne peut pas chercher un identifiant favorable.
    const seed = randomInt(0, 2 ** 31);

    try {
      const record = await this.creatures.transaction(async (tx) => {
        if (!(await this.creatures.lockPlayer(tx, ownerId))) throw playerNotOnboarded();
        const history = await this.activities.history(tx, ownerId, {
          startedAt: summary.startedAt,
          endedAt: summary.endedAt,
          kind: input.kind,
        });
        const team = (await this.creatures.listOwned(ownerId, 'team', tx)).map((record) => ({
          record,
          state: toCreatureState(record),
        }));
        const active = team.find((member) => member.record.isActive)?.state ?? null;

        const outcome = decideActivity({
          kind: input.kind,
          summary,
          weather: lookup?.weather ?? null,
          terrain,
          groupSize: 1 + partners.length,
          fileImport: source === 'gpx',
          localHour: localHourAt(summary.startedAt, utcOffset),
          history,
          team: {
            active,
            others: team.filter((m) => !m.record.isActive).map((m) => m.state),
          },
          seed,
        });

        const rewards = {
          restBonus: outcome.restBonus,
          essences: outcome.essences,
          foulees: outcome.foulees,
        };
        for (const creature of outcome.updatedCreatures) {
          await this.creatures.saveState(tx, ownerId, creature);
        }
        const activity = await this.activities.create(tx, ownerId, {
          source,
          externalId: clientId,
          kind: input.kind,
          status: outcome.status,
          statusReason: outcome.statusReason,
          startedAt: new Date(summary.startedAt),
          endedAt: new Date(summary.endedAt),
          durationS: summary.durationS,
          rawDistanceM: summary.rawDistanceM,
          distanceM: summary.validDistanceM,
          elevationGainM: summary.elevationGainM,
          creditedXp: outcome.creditedXp,
          categories: outcome.categories,
          terrain: outcome.status === 'accepted' ? terrain : [],
          weather: lookup ? { ...lookup.weather } : null,
          polyline: encodePolyline(kept),
          seed,
          rulesVersion: RULES_VERSION,
          gains: outcome.gains,
          rewards,
        });
        await this.creatures.addEssences(tx, ownerId, outcome.essences);
        await this.economy.creditFoulees(tx, ownerId, outcome.foulees, 'run', `run:${activity.id}`);
        const drops: DropRecord[] = [];
        for (const speciesId of outcome.dropSpeciesIds) {
          drops.push(await this.activities.createDrop(tx, ownerId, activity.id, speciesId));
        }
        if (outcome.status === 'accepted') {
          for (const listener of this.recordedRunListeners) {
            await listener(tx, {
              ownerId,
              distanceM: activity.distanceM,
              startedAt: activity.startedAt,
              now,
            });
          }
        }
        // Une trace importée ne touche pas à la carte (ADR 0015).
        if (outcome.status !== 'accepted' || !this.acceptedRunHook || source !== 'app') {
          return { ...activity, drops };
        }
        const territory = await this.acceptedRunHook(tx, {
          ownerId,
          activityId: activity.id,
          points: input.points,
          now,
        });
        const result = await this.activities.saveTerritory(
          tx,
          activity,
          outcome.gains,
          rewards,
          territory,
        );
        return { ...activity, result, drops };
      });
      if (record.status !== 'accepted' || source !== 'app') return record;
      // Après validation : les partenaires arrivés avant reçoivent leur sortie de groupe.
      const changed = await this.groupRuns.syncAfterCommit(ownerId, record.id, span, kept);
      return changed ? ((await this.activities.findOwned(ownerId, record.id)) ?? record) : record;
    } catch (error) {
      if (error instanceof ActivityAlreadyRecordedError) {
        const recorded = await this.activities.findByExternalId(ownerId, source, clientId);
        if (recorded) return recorded;
      }
      throw error;
    }
  }

  async get(ownerId: string, id: string): Promise<ActivityRecord> {
    const activity = await this.activities.findOwned(ownerId, id);
    if (!activity) throw AppError.notFound(ActivityErrorCode.NotFound, 'Sortie introuvable.');
    return activity;
  }

  async list(ownerId: string, query: ListActivitiesQuery) {
    const rows = await this.activities.listOwned(ownerId, { ...query, limit: query.limit + 1 });
    const items = rows.slice(0, query.limit);
    const hasMore = rows.length > query.limit;
    return { items, nextCursor: hasMore ? (items.at(-1)?.id ?? null) : null };
  }
}
