import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { fileDetails } from './file-details';
import { StravaRow, readStravaSummary } from './strava-summary';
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
// Nao envia notificacao por treino (um historico tem centenas). Arquivo original e detalhes so' com as autorizacoes proprias (14/12/2026); reenviar um arquivo completa o que faltava sem repetir o treino.
export const FILE_IMPORT_PAYLOAD_SCHEMA = 'file-import-1';
const WINDOW_MS = 24 * 3600_000;

export interface ImportOptions { timezoneOffsetMinutes: number | null; fallbackModality: string }
export type ImportResult =
  // returnedAfterExclusion: o treino tinha sido excluido pela propria aluna e voltou porque ela enviou o arquivo (15/12/2026).
  | { status: 'imported'; date: string; modality: string; returnedAfterExclusion?: true }
  | { status: 'already_there'; date: string }
  | { status: 'rejected'; code: ImportRejectCode; message: string };

export type StravaSummaryResult =
  // returned: datas dos treinos que a aluna tinha excluido e voltaram porque ela enviou a planilha (15/12/2026).
  | { status: 'done'; rows: number; completed: number; created: number; unmatched: number; dates: string[]; returned: string[] }
  | { status: 'rejected'; message: string };

// Sem autorizacao de percurso, nenhuma coordenada nem altitude fica guardada nos detalhes.
export function withoutPositions(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutPositions);
  if (!value || typeof value !== 'object' || value instanceof Date) return value;
  return Object.fromEntries(Object.entries(value).filter(([key]) => !/position|latitude|longitude|_lat$|_long$|altitude|elevation|ascent|descent|eleva|cidade|location/i.test(key)).map(([key, inner]) => [key, withoutPositions(inner)]));
}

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
    const details = await fileDetails(buffer, activity.format); // fora da transacao: leitura do arquivo

    const written = await this.consent.writeWhileAuthorized(userId, async (tx, access) => {
      if (!access.allowed.has('activity')) return null;
      // Um envio por vez por aluno: dois arquivos do mesmo treino nao passam juntos pela conferencia.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`${FILE_IMPORT_PROVIDER_ID}:${userId}`}))`;
      const nearby = await includeExcludedActivities(() => tx.activityLog.findMany({
        where: { userId, startedAt: { gte: new Date(activity.startedAt.getTime() - WINDOW_MS), lte: new Date(activity.startedAt.getTime() + WINDOW_MS) } },
        select: { id: true, startedAt: true, durationSec: true, sport: true, provider: true, externalId: true, providerMetrics: true, exclusionMode: true },
      }));
      const span = { startedAt: activity.startedAt, durationSec: activity.durationSec, sport: activity.modalityPresumed ? null : activity.modality };
      const sameTraining = (row: (typeof nearby)[number]) => (row.provider === FILE_IMPORT_PROVIDER_ID && row.externalId === externalId) || alreadyRecorded(span, { ...row, sport: identitySport(row.provider, row.sport, row.providerMetrics) });
      // 15/12/2026 (caso Duane): enviar o arquivo e' um ato deliberado. Registro EXCLUIDO nao barra: so' um registro ATIVO do mesmo treino faz o arquivo valer como repetido.
      // As observacoes excluidas continuam excluidas; o treino volta pelo arquivo (e a app lista as datas que voltaram para a aluna revisar).
      const existing = nearby.find((row) => row.exclusionMode == null && sameTraining(row));
      const excludedSame = existing ? undefined : nearby.find((row) => row.exclusionMode != null && row.provider === FILE_IMPORT_PROVIDER_ID && row.externalId === externalId);
      const returnedAfterExclusion = !existing && nearby.some((row) => row.exclusionMode != null && sameTraining(row));
      if (existing) {
        await this.keepExtras(tx, userId, access.allowed, buffer, details, activity.format, externalId, existing.id ?? null);
        return { duplicate: true as const };
      }

      const route = access.allowed.has('activity_route');
      const points = activity.points.map((p) => (route ? p : { ...p, latitude: null, longitude: null, elevationMeters: null }));
      const hasRoute = points.some((p) => p.latitude !== null && p.longitude !== null);
      const payload = { format: activity.format, startedAt: activity.startedAt.toISOString(), durationSec: activity.durationSec, distanceMeters: activity.distanceMeters, modality: activity.modality, routeIncluded: hasRoute, points: points.length };
      const ingestionMeta = { source: 'file_upload', fileStored: access.allowed.has('profile'), receivedAt: now.toISOString(), removedGroups: route ? [] : ['route'] };
      const raw = await tx.rawExternalActivity.upsert({
        where: { provider_userId_externalId: { provider: FILE_IMPORT_PROVIDER_ID, userId, externalId } },
        create: { userId, provider: FILE_IMPORT_PROVIDER_ID, externalId, payload: payload as Prisma.InputJsonValue, payloadSchemaVersion: FILE_IMPORT_PAYLOAD_SCHEMA, ingestionMeta: ingestionMeta as Prisma.InputJsonValue },
        update: { payload: payload as Prisma.InputJsonValue, ingestionMeta: ingestionMeta as Prisma.InputJsonValue },
      });
      const fields = {
          userId, provider: FILE_IMPORT_PROVIDER_ID, externalId, rawActivityId: raw.id,
          startedAt: activity.startedAt, utcOffsetMinutes: activity.utcOffsetMinutes, durationSec: activity.durationSec, distanceMeters: activity.distanceMeters, sport: activity.modality,
          caloriesKcal: activity.caloriesKcal === null ? null : Math.round(activity.caloriesKcal),
          avgHeartRateBpm: activity.avgHeartRateBpm === null ? null : Math.round(activity.avgHeartRateBpm),
          maxHeartRateBpm: activity.maxHeartRateBpm === null ? null : Math.round(activity.maxHeartRateBpm),
          cadenceAvg: activity.cadenceAvg === null ? null : Math.round(activity.cadenceAvg),
          powerAvgWatts: activity.powerAvgWatts === null ? null : Math.round(activity.powerAvgWatts),
          elevationGainMeters: route ? activity.elevationGainMeters : null, hasRoute, detailFetchedAt: now,
          providerMetrics: { file: { format: activity.format, modalityPresumed: activity.modalityPresumed } } as Prisma.InputJsonValue,
      };
      // O mesmo arquivo (mesmo inicio) ja' foi importado e depois excluido: reativa aquele registro com os dados do arquivo, em vez de criar um segundo.
      const log = excludedSame
        ? await tx.activityLog.update({ where: { id: excludedSame.id }, data: { ...fields, exclusionMode: null, excludedAt: null, excludedBy: null, excludedById: null, exclusionReason: null, physicalIdentityStatus: null, physicalEventId: null, physicalCanonicalActivityLogId: null } })
        : await tx.activityLog.create({ data: fields });
      if (excludedSame) await tx.activityTimeSeriesPoint.deleteMany({ where: { activityLogId: log.id } });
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
      await this.keepExtras(tx, userId, access.allowed, buffer, details, activity.format, externalId, log.id);
      return { duplicate: false as const, activityLogId: log.id, returnedAfterExclusion };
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
    return { status: 'imported', date, modality: activity.modality, ...(written.returnedAfterExclusion ? { returnedAfterExclusion: true as const } : {}) };
  }

  // Detalhes ('activity_sensors') e arquivo original ('profile', que exige o percurso): cada um so' com a sua autorizacao.
  private async keepExtras(tx: Prisma.TransactionClient, userId: string, allowed: Set<string>, buffer: Buffer, details: Record<string, unknown> | null, format: string, externalKey: string, activityLogId: string | null): Promise<void> {
    if (allowed.has('activity_sensors') && details) {
      const data = (allowed.has('activity_route') ? details : withoutPositions(details)) as Prisma.InputJsonValue;
      await tx.importedActivityDetail.upsert({
        where: { userId_source_externalKey: { userId, source: 'file', externalKey } },
        create: { userId, source: 'file', externalKey, activityLogId, data },
        update: { activityLogId, data },
      });
    }
    if (allowed.has('profile') && allowed.has('activity_route')) {
      const gz: Uint8Array = buffer[0] === 0x1f && buffer[1] === 0x8b ? buffer : gzipSync(buffer);
      const sha256 = createHash('sha256').update(gz).digest('hex');
      await tx.importedFile.createMany({ data: [{ userId, sha256, format, byteSize: buffer.length, data: Buffer.from(gz) }], skipDuplicates: true });
    }
  }

  // Planilha do Strava: completa os treinos ja' importados (nome, tenis, esforco...) e cria os registrados a' mao (linha sem arquivo). Linha com arquivo NUNCA cria treino.
  async importStravaSummary(userId: string, csv: string): Promise<StravaSummaryResult> {
    const rows = readStravaSummary(csv);
    if (!rows) return { status: 'rejected', message: 'Não reconheci as colunas desta planilha. Envie o arquivo activities.csv que vem na exportação do Strava.' };
    const result = { rows: rows.length, completed: 0, created: 0, unmatched: 0, dates: [] as string[], returned: [] as string[] };
    const createdIds: string[] = [];
    for (let start = 0; start < rows.length; start += 200) {
      const chunk = rows.slice(start, start + 200);
      const written = await this.consent.writeWhileAuthorized(userId, async (tx, access) => {
        if (!access.allowed.has('activity') || !access.allowed.has('activity_sensors')) return null;
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`${FILE_IMPORT_PROVIDER_ID}:${userId}`}))`;
        const times = chunk.map((row) => row.startedAt.getTime());
        const logs = await includeExcludedActivities(() => tx.activityLog.findMany({
          where: { userId, startedAt: { gte: new Date(Math.min(...times) - WINDOW_MS), lte: new Date(Math.max(...times) + WINDOW_MS) } },
          select: { id: true, startedAt: true, durationSec: true, sport: true, provider: true, externalId: true, providerMetrics: true, exclusionMode: true },
        }));
        for (const row of chunk) {
          const externalKey = row.stravaId ?? row.startedAt.toISOString();
          const span = { startedAt: row.startedAt, durationSec: row.movingSec ?? row.elapsedSec, sport: row.modality === 'outra' ? null : row.modality };
          // 15/12/2026: enviar a planilha e' deliberado, como enviar um arquivo; so' registro ATIVO conta como "ja' esta aqui". Excluido nao barra (o treino sem arquivo volta e a aluna e' avisada).
          const sameTraining = (log: (typeof logs)[number]) => Math.abs(log.startedAt.getTime() - row.startedAt.getTime()) <= 180_000
            || alreadyRecorded(span, { ...log, sport: identitySport(log.provider, log.sport, log.providerMetrics) });
          let matchId: string | null = logs.find((log) => log.exclusionMode == null && sameTraining(log))?.id ?? null;
          if (matchId) result.completed += 1;
          else if (!row.fileName && (span.durationSec || row.distanceMeters)) {
            const excludedHere = logs.filter((log) => log.exclusionMode != null && sameTraining(log));
            const reuse = excludedHere.find((log) => log.provider === FILE_IMPORT_PROVIDER_ID && log.externalId === `start:${row.startedAt.toISOString().slice(0, 19)}`)?.id ?? null;
            const created = await this.createManual(tx, userId, row, access.allowed.has('activity_route'), reuse);
            logs.push(created);
            matchId = created.id;
            createdIds.push(created.id);
            result.created += 1;
            result.dates.push(localCalendarDate(row.startedAt, null));
            if (excludedHere.length > 0) result.returned.push(localCalendarDate(row.startedAt, null));
          } else result.unmatched += 1;
          const data = (access.allowed.has('activity_route') ? row.columns : withoutPositions(row.columns)) as Prisma.InputJsonValue;
          await tx.importedActivityDetail.upsert({
            where: { userId_source_externalKey: { userId, source: 'strava_csv', externalKey } },
            create: { userId, source: 'strava_csv', externalKey, activityLogId: matchId, data },
            update: { activityLogId: matchId, data },
          });
        }
        return true;
      });
      if (!written) throw new ForbiddenException({ code: 'file_import_consent_required', message: 'Marque “Detalhes dos treinos” na autorização para enviar a planilha do Strava.' });
    }
    for (const activityLogId of createdIds) {
      const identity = await this.physicalIdentity?.evaluateSafely(activityLogId);
      try {
        await this.sessionExecutionLink.classify(activityLogId);
        await this.sessionExecutionLink.reconcileAffectedByIdentity(identity, activityLogId);
      } catch (error) {
        this.logger.warn(`Falha ao classificar treino da planilha ${activityLogId}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    return { status: 'done', ...result };
  }

  // reuseId: o mesmo treino sem arquivo ja' foi importado e depois excluido; reativa aquele registro (rawActivityId e' unico) em vez de criar outro.
  private async createManual(tx: Prisma.TransactionClient, userId: string, row: StravaRow, route: boolean, reuseId: string | null = null) {
    const externalId = `start:${row.startedAt.toISOString().slice(0, 19)}`;
    const durationSec = row.movingSec ?? row.elapsedSec;
    const payload = { format: 'strava_csv', startedAt: row.startedAt.toISOString(), durationSec, distanceMeters: row.distanceMeters, modality: row.modality, manual: true };
    const raw = await tx.rawExternalActivity.upsert({
      where: { provider_userId_externalId: { provider: FILE_IMPORT_PROVIDER_ID, userId, externalId } },
      create: { userId, provider: FILE_IMPORT_PROVIDER_ID, externalId, payload, payloadSchemaVersion: FILE_IMPORT_PAYLOAD_SCHEMA, ingestionMeta: { source: 'strava_csv' } },
      update: { payload },
    });
    const data = {
      userId, provider: FILE_IMPORT_PROVIDER_ID, externalId, rawActivityId: raw.id, startedAt: row.startedAt, durationSec, distanceMeters: row.distanceMeters, sport: row.modality,
      caloriesKcal: row.calories, avgHeartRateBpm: row.avgHeartRate, maxHeartRateBpm: row.maxHeartRate, elevationGainMeters: route ? row.elevationGain : null, hasRoute: false,
      providerMetrics: { file: { format: 'strava_csv', modalityPresumed: row.modality === 'outra' } },
    };
    if (reuseId) {
      return tx.activityLog.update({ where: { id: reuseId }, data: { ...data, exclusionMode: null, excludedAt: null, excludedBy: null, excludedById: null, exclusionReason: null, physicalIdentityStatus: null, physicalEventId: null, physicalCanonicalActivityLogId: null } });
    }
    return tx.activityLog.create({ data });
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
