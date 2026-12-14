import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { includeExcludedActivities } from '../prisma/activity-exclusion-scope';
import { SessionExecutionLinkService, localCalendarDate } from '../activity-execution/session-execution-link.service';
import { PhysicalActivityIdentityService } from '../activity-execution/physical-activity-identity.service';
import { weeklyReportRefresh } from '../activity-execution/correction-hooks';
import { MedalEvaluationService } from '../medals/medal-evaluation.service';
import { NORMALIZATION_VERSION } from '../activity-timeseries/activity-timeseries.service';
import { ActivityFileError, ImportRejectCode, ImportedActivity, readActivityFile } from './activity-file';
import { alreadyRecorded } from './already-recorded';
import { identitySport } from '../activity-execution/physical-activity-identity';
import { FileImportConsentService } from './file-import-consent.service';
import { FILE_IMPORT_PROVIDER_ID } from './file-import-consent';

// Importacao de UM arquivo de treino (13/12/2026): leitura -> autorizacao -> conferencia de "ja' esta aqui" -> RawExternalActivity/ActivityLog/serie -> identidade fisica -> classificacao.
// Nao envia notificacao por treino (um historico tem centenas). O arquivo original nao e' guardado.
export const FILE_IMPORT_PAYLOAD_SCHEMA = 'file-import-1';
const WINDOW_MS = 24 * 3600_000;

export interface ImportOptions { timezoneOffsetMinutes: number | null; fallbackModality: string }
export type ImportResult =
  | { status: 'imported'; date: string; modality: string }
  | { status: 'already_there'; date: string }
  | { status: 'rejected'; code: ImportRejectCode; message: string };

@Injectable()
export class FileImportService {
  private readonly logger = new Logger(FileImportService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly consent: FileImportConsentService,
    private readonly sessionExecutionLink: SessionExecutionLinkService,
    private readonly medals: MedalEvaluationService,
    private readonly physicalIdentity?: PhysicalActivityIdentityService,
  ) {}

  async importFile(userId: string, buffer: Buffer, options: ImportOptions, now: Date = new Date()): Promise<ImportResult> {
    let activity: ImportedActivity;
    try {
      activity = await readActivityFile(buffer, { ...options, now });
    } catch (error) {
      if (error instanceof ActivityFileError) return { status: 'rejected', code: error.code, message: error.message };
      this.logger.warn(`Arquivo de treino nao lido (aluno ${userId}): ${error instanceof Error ? error.message.slice(0, 160) : 'erro'}`);
      return { status: 'rejected', code: 'invalid_file', message: 'Não foi possível ler este arquivo.' };
    }
    // A chave e' o horario de inicio (nao o nome nem o formato): o mesmo treino em FIT e GPX e' um so'.
    const externalId = `start:${activity.startedAt.toISOString().slice(0, 19)}`;
    const date = localCalendarDate(activity.startedAt, activity.utcOffsetMinutes);

    const written = await this.consent.writeWhileAuthorized(userId, async (tx, access) => {
      if (!access.allowed.has('activity')) return null;
      // Um envio por vez por aluno: dois arquivos do mesmo treino nao passam juntos pela conferencia.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`${FILE_IMPORT_PROVIDER_ID}:${userId}`}))`;
      const nearby = await includeExcludedActivities(() => tx.activityLog.findMany({
        where: { userId, startedAt: { gte: new Date(activity.startedAt.getTime() - WINDOW_MS), lte: new Date(activity.startedAt.getTime() + WINDOW_MS) } },
        select: { startedAt: true, durationSec: true, sport: true, provider: true, externalId: true, providerMetrics: true },
      }));
      const span = { startedAt: activity.startedAt, durationSec: activity.durationSec, sport: activity.modalityPresumed ? null : activity.modality };
      if (nearby.some((row) => (row.provider === FILE_IMPORT_PROVIDER_ID && row.externalId === externalId) || alreadyRecorded(span, { ...row, sport: identitySport(row.provider, row.sport, row.providerMetrics) }))) return { duplicate: true as const };

      const route = access.allowed.has('activity_route');
      const points = activity.points.map((p) => (route ? p : { ...p, latitude: null, longitude: null, elevationMeters: null }));
      const hasRoute = points.some((p) => p.latitude !== null && p.longitude !== null);
      const payload = { format: activity.format, startedAt: activity.startedAt.toISOString(), durationSec: activity.durationSec, distanceMeters: activity.distanceMeters, modality: activity.modality, routeIncluded: hasRoute, points: points.length };
      const ingestionMeta = { source: 'file_upload', fileStored: false, receivedAt: now.toISOString(), removedGroups: route ? [] : ['route'] };
      const raw = await tx.rawExternalActivity.upsert({
        where: { provider_userId_externalId: { provider: FILE_IMPORT_PROVIDER_ID, userId, externalId } },
        create: { userId, provider: FILE_IMPORT_PROVIDER_ID, externalId, payload: payload as Prisma.InputJsonValue, payloadSchemaVersion: FILE_IMPORT_PAYLOAD_SCHEMA, ingestionMeta: ingestionMeta as Prisma.InputJsonValue },
        update: { payload: payload as Prisma.InputJsonValue, ingestionMeta: ingestionMeta as Prisma.InputJsonValue },
      });
      const log = await tx.activityLog.create({
        data: {
          userId, provider: FILE_IMPORT_PROVIDER_ID, externalId, rawActivityId: raw.id,
          startedAt: activity.startedAt, utcOffsetMinutes: activity.utcOffsetMinutes, durationSec: activity.durationSec, distanceMeters: activity.distanceMeters, sport: activity.modality,
          caloriesKcal: activity.caloriesKcal === null ? null : Math.round(activity.caloriesKcal),
          avgHeartRateBpm: activity.avgHeartRateBpm === null ? null : Math.round(activity.avgHeartRateBpm),
          maxHeartRateBpm: activity.maxHeartRateBpm === null ? null : Math.round(activity.maxHeartRateBpm),
          cadenceAvg: activity.cadenceAvg === null ? null : Math.round(activity.cadenceAvg),
          powerAvgWatts: activity.powerAvgWatts === null ? null : Math.round(activity.powerAvgWatts),
          elevationGainMeters: route ? activity.elevationGainMeters : null, hasRoute, detailFetchedAt: now,
          providerMetrics: { file: { format: activity.format, modalityPresumed: activity.modalityPresumed } } as Prisma.InputJsonValue,
        },
      });
      if (points.length > 0) {
        await tx.activityTimeSeriesPoint.createMany({
          data: points.map((p) => ({
            activityLogId: log.id, provider: FILE_IMPORT_PROVIDER_ID, offsetSec: p.offsetSec, normalizationVersion: NORMALIZATION_VERSION,
            heartRateBpm: p.heartRateBpm, speedKmh: p.speedKmh, distanceMeters: p.distanceMeters, cadenceSpm: p.cadenceSpm, powerWatts: p.powerWatts,
            elevationMeters: p.elevationMeters, latitude: p.latitude, longitude: p.longitude,
          })),
          skipDuplicates: true,
        });
      }
      return { duplicate: false as const, activityLogId: log.id };
    });
    if (!written) throw new ForbiddenException({ code: 'file_import_consent_required', message: 'Autorize a importação para enviar arquivos de treino.' });
    if (written.duplicate) return { status: 'already_there', date };

    // Pipeline existente, best-effort: o treino ja' esta salvo.
    const identity = await this.physicalIdentity?.evaluateSafely(written.activityLogId);
    try {
      await this.sessionExecutionLink.classify(written.activityLogId);
      await this.sessionExecutionLink.reconcileAffectedByIdentity(identity, written.activityLogId);
    } catch (error) {
      this.logger.warn(`Falha ao classificar treino importado ${written.activityLogId}: ${error instanceof Error ? error.message : String(error)}`);
    }
    return { status: 'imported', date, modality: activity.modality };
  }

  // Uma vez no fim do envio: relatorios das semanas tocadas e medalhas.
  async finish(userId: string, dates: unknown): Promise<{ ok: true }> {
    const list = Array.isArray(dates) ? [...new Set(dates.filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)))].slice(0, 5000) : [];
    if (list.length === 0) return { ok: true };
    await weeklyReportRefresh.run(userId, list);
    await this.medals.evaluateForUser(userId, 'workout_completed');
    await this.medals.evaluateForUser(userId, 'week_closed');
    return { ok: true };
  }
}
