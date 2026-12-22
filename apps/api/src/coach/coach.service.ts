import { EMPTY_SCHEDULE_CONTEXT, normalizeScheduleContext } from '../common/schedule-context';
import { calculateThreeKmMetrics, LATEST_TEST_ORDER, testDate } from '../fitness-tests/performance-calculations';
﻿import { completedMetrics, objectiveExecutionOf } from './objective-execution';
import { requestZeppWorkoutSync } from '../zepp/zepp-workout-trigger';
import { ActivityDetailService } from '../activity-execution/activity-detail.service';
import { buildImportAudit } from './import-audit';
import { buildStudentCalendar, mondayOf, normalizeCalendarRange, CalendarLinkedActivity, CALENDAR_CUTOFF_ISO } from './student-calendar';
import { buildCalendarOverview } from './calendar-overview';
import { pickCanonicalPerEvent } from '../activity-execution/canonical-observation';
import { mapHistorySession } from './history-session';
import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { observerKeyOf } from '../activity-execution/physical-activity-identity';
import { canonicalModality } from '../activity-execution/canonical-modality';
import { CreateStudentDto } from './dto/create-student.dto';
import { MergeStudentDto } from './dto/merge-student.dto';
import { ResetStudentPasswordDto } from './dto/reset-student-password.dto';
import { UpdateStudentDto } from './dto/update-student.dto';
import { UpdateTrainingSessionDto } from './dto/update-training-session.dto';
import { CreateManualSessionDto } from './dto/create-manual-session.dto';
import { TrainingPlansService, hasSubscriptionAccess, todayInSaoPaulo } from '../training-plans/training-plans.service';
import { MessagingService } from '../messaging/messaging.service';
import { addressCompleteness } from '../common/address-completeness';
import { SendStudentMessageDto } from './dto/send-student-message.dto';
import { runnerStrengthExercises } from '../training-plans/runner-strength-library';
import { gymExerciseLibrary } from '../training-plans/gym-exercise-library';
import { BackupService } from '../backup/backup.service';
import { MeService } from '../me/me.service';
import { BillingService } from '../billing/billing.service';
import { formatStudentCode } from '../billing/telegram.service';
import { sanitizeInterviewAnswers } from '../training-plans/training-methodology';
import { movedInfo } from '../activity-execution/date-change';
import { WeeklyPlanSchedulerService } from '../training-plans/weekly-plan-scheduler.service';
import { UpdateStudentAvailabilityDto } from './dto/update-student-availability.dto';
import { RoutineService } from '../me/routine.service';
import { readRoutineState } from '../common/routine-state';
import { parseStrengthSplitRecord } from '../common/strength-split';
import { satisfactionLabel, cargaLabel, SATISFACTION_SCORE, CARGA_SCORE } from '../workout-completions/workout-completions.service';
import { NotificationTriggersService } from '../messaging/notification-triggers.service';
import { computeProspectLevel } from '../messaging/prospect-level';
import { ProspectNurtureService } from '../messaging/prospect-nurture.service';
import { MenstrualCycleService } from '../menstrual-cycle/menstrual-cycle.service';
import { CONFIRMED_STATUSES, COURTESY_STATUS, OVERDUE_STATUS, PENDING_STATUS, PRICE_PER_STUDENT_CENTS, STUDENT_METRICS_POPULATION, estimatedMrrCents, statusAfterManualChange } from './subscription-groups.util';
import { ContextEventsService } from '../context-events/context-events.service';
import { ReassessmentService } from '../reassessment/reassessment.service';
import { EvolutionMetricService } from '../evolution/evolution-metric.service';
import type { TrainingIntelligenceQueryService } from '../training-intelligence/training-intelligence-query.service';
import type { CorrectionOptions } from '../activity-execution/session-execution-link.service';
import { SessionExecutionLinkService } from '../activity-execution/session-execution-link.service';
import { PhysicalActivityIdentityService } from '../activity-execution/physical-activity-identity.service';
import { IdentityConfirmationService } from '../activity-execution/identity-confirmation.service';
import { includeExcludedActivities } from '../prisma/activity-exclusion-scope';
import type { ExclusionMode, ExclusionReason } from '../activity-execution/activity-exclusion';
import { validateDefinition } from '../billing/coupon-rules';
import { CANCELLED_REASON, completionDataFromPayload, shoeIdFromPayload, summarizePayload } from './cancelled-feedback';

@Injectable()
export class CoachService {
  private readonly logger = new Logger(CoachService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly trainingPlans: TrainingPlansService,
    private readonly messaging: MessagingService,
    private readonly backup: BackupService,
    private readonly meService: MeService,
    private readonly billing: BillingService,
    private readonly weeklyPlanScheduler: WeeklyPlanSchedulerService,
    private readonly notificationTriggers: NotificationTriggersService,
    private readonly prospectNurture: ProspectNurtureService,
    private readonly menstrualCycle: MenstrualCycleService,
    private readonly contextEvents: ContextEventsService,
    private readonly reassessmentService: ReassessmentService,
    private readonly evolutionMetric: EvolutionMetricService,
    private readonly sessionExecutionLink: SessionExecutionLinkService,
    // Opcional so' para testes antigos que constroem o servico sem ele; em producao e' sempre injetado.
    private readonly physicalIdentity?: PhysicalActivityIdentityService,
    // Confirmacao de identidade fisica (aluno/treinador). Opcional so' para testes antigos; em producao e' sempre injetado.
    private readonly identityConfirmation?: IdentityConfirmationService,
    // Detalhe do treino do relogio no painel do dia (Fase 3 do calendario). Opcional so' para testes antigos; em producao e' sempre injetado.
    private readonly activityDetail?: ActivityDetailService,
    // Comando unico de gravacao da rotina (26/10/2026). Ultimo parametro e opcional so' para testes antigos que constroem o servico por posicao; em producao e' sempre injetado.
    private readonly routine?: RoutineService,
  ) {}

  // Passo 5 (continuacao) — lista leve de TODOS os alunos ativos (id/nome/codigo), sem paginacao —
  // usada pelos seletores de aluno do Explorador/Relacoes/Populacao (o dashboard principal pagina
  // em 20, insuficiente pra um picker que precisa ver todo mundo).
  async allActiveStudentsLight() {
    return this.prisma.user.findMany({
      where: { role: 'student', isTestAccount: false, accountStatus: { not: 'archived' } },
      select: { id: true, name: true, studentCode: true },
      orderBy: { name: 'asc' },
    });
  }

  // Diagnostico Admin-only, somente leitura (01/10/2026) — observabilidade da camada de integracao
  // de atividade externa (Polar hoje, Strava/Garmin/COROS no futuro). So' expoe o que ja esta
  // gravado em ActivityLog/RawExternalActivity, sem criar vinculo com TrainingSession, sem
  // transformar/recalcular nada. Substitui a necessidade de rodar SQL manual em producao pra
  // investigar uma atividade importada.
  // Calendario do aluno (aba "Semanas anteriores"): SO' LEITURA. Sessoes do periodo pela mesma regra de semana do historico que a IA usa, status por precedencia
  // objetiva, atividades fora do programa (extras/a confirmar) e o resumo de cada semana. Nunca escreve, nunca chama IA e nao altera o historico das outras abas.
  async calendar(studentId: string, fromRaw: unknown, toRaw: unknown) {
    await this.assertStudent(studentId);
    const range = normalizeCalendarRange(fromRaw, toRaw);
    const today = todayInSaoPaulo().toISOString().slice(0, 10);
    if (range.empty) return { from: range.from, to: range.to, today, sessions: [], activities: [], weeks: [] };
    return { from: range.from, to: range.to, today, ...(await this.buildCalendarFor(studentId, range, today)) };
  }

  // Calendario de bolinhas do painel (18/12/2026): TODO o historico (sem o limite de 70 dias), compacto. So' leitura; mesma montagem do calendario acima.
  async calendarOverview(studentId: string) {
    await this.assertStudent(studentId);
    const today = todayInSaoPaulo().toISOString().slice(0, 10);
    const [built, user] = await Promise.all([
      this.buildCalendarFor(studentId, { from: CALENDAR_CUTOFF_ISO, to: today }, today),
      this.prisma.user.findUnique({ where: { id: studentId }, select: { createdAt: true } }),
    ]);
    return buildCalendarOverview({ sessions: built.sessions as never, activities: built.activities as never, today, joinedAt: user?.createdAt ? user.createdAt.toISOString().slice(0, 10) : null });
  }

  private async buildCalendarFor(studentId: string, range: { from: string; to: string }, today: string) {
    const plans = await this.prisma.trainingPlan.findMany({
      where: { userId: studentId, startDate: { gte: new Date(`${mondayOf(range.from)}T00:00:00Z`), lte: new Date(`${range.to}T23:59:59Z`) } },
      orderBy: { createdAt: 'desc' },
      include: {
        sessions: {
          orderBy: { scheduledDate: 'asc' },
          include: {
            completion: true,
            executionLinks: {
              where: { status: 'active' },
              select: { activityLog: { select: { id: true, provider: true, startedAt: true, distanceMeters: true, durationSec: true, avgHeartRateBpm: true, physicalIdentityStatus: true, physicalEventId: true, physicalCanonicalActivityLogId: true, executionClassification: true } } },
            },
          },
        },
      },
    });

    // A observacao exibida de um evento fisico e' a CANONICA (3A); as demais observacoes do mesmo evento nao aparecem como atividades separadas.
    const linkRows = plans.flatMap((plan) => plan.sessions.flatMap((session) => session.executionLinks.map((link) => link.activityLog)));
    const linkPicks = await pickCanonicalPerEvent(linkRows, (ids) => this.prisma.activityLog.findMany({ where: { userId: studentId, id: { in: ids } } }));
    const canonicalById = new Map<string, CalendarLinkedActivity>();
    for (const pick of linkPicks) for (const member of pick.members) canonicalById.set(member.id, pick.row);

    // Atividades fora do programa (alternativas) e ainda sem decisao (ambiguas/nao processadas); janela larga pelo fuso, filtro exato pelo dia local na montagem.
    const rows = await this.prisma.activityLog.findMany({
      where: {
        userId: studentId,
        startedAt: { gte: new Date(Date.parse(`${range.from}T00:00:00Z`) - 86_400_000), lt: new Date(Date.parse(`${range.to}T00:00:00Z`) + 2 * 86_400_000) },
        OR: [{ executionClassification: { in: ['alternative', 'ambiguous'] } }, { executionClassification: null }],
      },
      select: { id: true, provider: true, startedAt: true, utcOffsetMinutes: true, sport: true, durationSec: true, distanceMeters: true, avgHeartRateBpm: true, executionClassification: true, physicalEventId: true, physicalIdentityStatus: true, physicalCanonicalActivityLogId: true },
    });
    const picks = await pickCanonicalPerEvent(rows, (ids) => this.prisma.activityLog.findMany({ where: { userId: studentId, id: { in: ids } }, select: { id: true, provider: true, startedAt: true, utcOffsetMinutes: true, sport: true, durationSec: true, distanceMeters: true, avgHeartRateBpm: true, executionClassification: true, physicalEventId: true, physicalIdentityStatus: true, physicalCanonicalActivityLogId: true } }));
    const activities = picks.map((pick) => ({ ...pick.row, executionClassification: pick.representedBy.executionClassification }));

    const built = buildStudentCalendar({
      plans: plans as never,
      from: range.from,
      to: range.to,
      today,
      canonicalById,
      activities,
      summarize: (sessions) => summarizeSessions(sessions as never),
    });
    return built;
  }

  // Detalhe do treino do relogio para o treinador (painel do dia do calendario): MESMO servico do "Ver treino completo" da aluna, com a posse checada pelo
  // proprio studentId (atividade de outra conta => 404). Leitura; o unico efeito e' o cache idempotente da serie/analise que o servico ja faz.
  async activityDetailForStudent(studentId: string, activityLogId: string) {
    await this.assertStudent(studentId);
    if (!this.activityDetail) throw new NotFoundException('Detalhe de atividade indisponivel.');
    return this.activityDetail.getDetail(studentId, activityLogId);
  }

  // Conferencia dos treinos importados por arquivo (18/12/2026). So' leitura.
  async importAudit(studentId: string) {
    const rows = await this.prisma.activityLog.findMany({
      where: { userId: studentId, provider: 'file_import' },
      select: { id: true, startedAt: true, sport: true, distanceMeters: true, executionClassification: true, exclusionMode: true, physicalIdentityStatus: true },
    });
    return buildImportAudit(rows);
  }

  async listExternalActivities(studentId: string) {
    const query = () => this.prisma.activityLog.findMany({
      where: { userId: studentId },
      orderBy: { startedAt: 'desc' },
      select: {
        id: true,
        provider: true,
        externalId: true,
        startedAt: true,
        utcOffsetMinutes: true,
        sport: true,
        durationSec: true,
        distanceMeters: true,
        caloriesKcal: true,
        avgHeartRateBpm: true,
        maxHeartRateBpm: true,
        cadenceAvg: true,
        powerAvgWatts: true,
        elevationGainMeters: true,
        hasRoute: true,
        detailFetchedAt: true,
        // Identidade fisica cross-provider (Apple Etapa 2) — so' leitura diagnostica.
        physicalEventId: true,
        physicalIdentityStatus: true,
        physicalCanonicalActivityLogId: true,
        // Diagnostico da canonica v2 (motivo com papeis) e proveniencia (source/device) — leitura, sem payload bruto.
        physicalCanonicalReason: true,
        physicalIdentityEvidence: true,
        physicalIdentityEvaluatedAt: true,
        // Estado de execucao atual (so' leitura): o painel so' oferece "confirmar que e' outra atividade" para ambigua ainda sem classificacao.
        executionClassification: true,
        executionClassifiedBy: true,
        // Excluir/ignorar (01/11/2026): o painel do treinador ENXERGA as ignoradas/excluidas (marcadas, para desfazer ou conferir); todo o resto do sistema as esconde.
        exclusionMode: true,
        excludedAt: true,
        excludedBy: true,
        exclusionReason: true,
        providerMetrics: true,
        rawActivity: { select: { receivedAt: true, sourceUpdatedAt: true } },
      },
    });
    let logs = await includeExcludedActivities(query);
    // Decisoes humanas de identidade ainda sem o efeito concluido (falha transitoria anterior) sao reprocessadas aqui, sem acao do treinador (idempotente).
    // Atividades ignoradas/excluidas ficam fora do reprocessamento de identidade (nunca podem ganhar vinculo de volta); aparecem na lista so' marcadas.
    if (this.identityConfirmation && (await this.identityConfirmation.healForCoachView(studentId, logs.filter((log) => !log.exclusionMode)))) logs = await includeExcludedActivities(query);
    return logs.map(({ rawActivity, ...log }) => ({
      ...log,
      // Derivados so' para exibicao diagnostica (mesmas funcoes do matcher); o sport original segue em `sport`.
      observerKey: observerKeyOf(log.provider, log.providerMetrics),
      sportCanonical: canonicalModality(log.sport),
      receivedAt: rawActivity.receivedAt,
      sourceUpdatedAt: rawActivity.sourceUpdatedAt,
    }));
  }

  // Par do metodo acima: abre o RawExternalActivity de UMA atividade especifica, pro treinador
  // inspecionar o payload bruto do provedor. userId checado na query (nao so' no rawActivityId)
  // pra nunca deixar um studentId abrir a atividade externa de outro aluno.
  async getExternalActivityRaw(studentId: string, activityLogId: string, actor: { id: string; role: string }) {
    const log = await this.prisma.activityLog.findFirst({
      where: { id: activityLogId, userId: studentId },
      select: { rawActivityId: true, provider: true, externalId: true },
    });
    if (!log) {
      throw new NotFoundException('Atividade externa nao encontrada para este aluno.');
    }
    // Auditoria ANTES de devolver o dado (falha de auditoria = leitura negada). Guarda so' identificadores
    // e a operacao — nunca payload, samples, GPS, FIT nem credenciais.
    await this.prisma.providerConnectionEvent.create({
      data: {
        userId: studentId,
        provider: log.provider,
        type: 'raw_read',
        details: { actorId: actor.id, actorRole: actor.role, activityLogId, operation: 'read_raw_payload_and_samples' },
      },
    });
    const [rawActivity, samples, timeSeries, seriesDiagnostics] = await Promise.all([
      this.prisma.rawExternalActivity.findUnique({
        where: { id: log.rawActivityId },
        select: {
          id: true,
          provider: true,
          externalId: true,
          payload: true,
          payloadSchemaVersion: true,
          ingestionMeta: true,
          sourceUpdatedAt: true,
          receivedAt: true,
        },
      }),
      this.listActivitySamples(activityLogId),
      this.timeSeriesSummary(activityLogId),
      this.seriesDiagnosticsFor(studentId, log.provider, log.externalId),
    ]);
    if (!rawActivity) {
      return rawActivity;
    }
    return { ...rawActivity, samples, timeSeries, seriesDiagnostics };
  }

  // Diagnostico enviado pelo app do iPhone sobre a leitura das series deste treino (13/11/2026). Ultimos 5, so' contagens e motivo curto.
  private async seriesDiagnosticsFor(studentId: string, provider: string, externalId: string | null) {
    if (provider !== 'apple_health' || !externalId) return [];
    const rows = await this.prisma.providerConnectionEvent.findMany({ where: { userId: studentId, provider: 'apple_health', type: 'series_diagnostic' }, orderBy: { createdAt: 'desc' }, take: 60, select: { details: true, createdAt: true } });
    const wanted = externalId.toLowerCase();
    return rows.filter((row) => (row.details as { recordId?: string } | null)?.recordId === wanted).slice(0, 5).map((row) => ({ at: row.createdAt, ...(row.details as Record<string, unknown>) }));
  }

  // Diagnostico Admin-only (13/11/2026, caso Lorena): quantos pontos da serie por segundo (ActivityTimeSeriesPoint) esta atividade tem, por medida. So' contagem do que ja' esta guardado; nada e' interpretado.
  private async timeSeriesSummary(activityLogId: string) {
    const where = { activityLogId };
    const [points, heartRate, speed, cadence, power, distance, route] = await Promise.all([
      this.prisma.activityTimeSeriesPoint.count({ where }),
      this.prisma.activityTimeSeriesPoint.count({ where: { ...where, heartRateBpm: { not: null } } }),
      this.prisma.activityTimeSeriesPoint.count({ where: { ...where, speedKmh: { not: null } } }),
      this.prisma.activityTimeSeriesPoint.count({ where: { ...where, cadenceSpm: { not: null } } }),
      this.prisma.activityTimeSeriesPoint.count({ where: { ...where, powerWatts: { not: null } } }),
      this.prisma.activityTimeSeriesPoint.count({ where: { ...where, distanceMeters: { not: null } } }),
      this.prisma.activityTimeSeriesPoint.count({ where: { ...where, latitude: { not: null } } }),
    ]);
    return { points, heartRate, speed, cadence, power, distance, route };
  }

  // Diagnostico Admin-only (02/10/2026) — mesmo espirito do metodo acima, mas pra RawActivitySample
  // (series/samples do provedor, ingeridas separadamente do resumo). So' expoe o que ja esta
  // persistido: nenhuma chamada nova ao provedor, nenhuma interpretacao/normalizacao do payload.
  // "recordCount"/"payloadSize" sao indicadores brutos (tamanho de array/string serializada), nunca
  // uma leitura do significado do conteudo.
  private async listActivitySamples(activityLogId: string) {
    const rows = await this.prisma.rawActivitySample.findMany({
      where: { activityLogId },
      orderBy: { sampleType: 'asc' },
      select: {
        id: true,
        provider: true,
        sampleType: true,
        payload: true,
        providerMeta: true,
        fetchedAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    return rows.map(({ payload, ...row }) => ({
      ...row,
      payload,
      recordCount: Array.isArray(payload) ? payload.length : null,
      payloadSize: JSON.stringify(payload).length,
    }));
  }

  // Diagnostico Admin-only (03/10/2026) — reprocessamento manual MINIMO pra' atividades externas
  // que ja' existiam em ActivityLog ANTES do gatilho automatico de classify() apos ingestao Polar
  // (ver PolarActivityIngestionService.ingestExercise) ter sido criado. Nao reimplementa nenhuma
  // logica de correspondencia nova — so' chama o classify() JA' EXISTENTE e testado em
  // SessionExecutionLinkService, com a mesma checagem de posse (activityLogId pertence a esse
  // studentId) ja' usada em getExternalActivityRaw. Idempotente (classify() nao reclassifica se ja'
  // houver classificacao — ver cabecalho de session-execution-link.service.ts).
  // Excluir/ignorar e desfazer pelo TREINADOR (01/11/2026): mesma regra da aluna (SessionExecutionLinkService), com origem 'coach' no registro e no Prontuario.
  async excludeExternalActivity(studentId: string, activityLogId: string, actorId: string, body: { mode?: unknown; reason?: unknown }) {
    return this.sessionExecutionLink.excludeActivity({ userId: studentId, activityLogId, mode: body?.mode as ExclusionMode, reason: body?.reason as ExclusionReason, actor: { role: 'coach', id: actorId } });
  }

  // Treinador reabre uma atividade EXCLUIDA para o relogio reenviar (15/12/2026).
  async reopenDeletedExternalActivity(studentId: string, activityLogId: string, actorId: string) {
    return this.sessionExecutionLink.reopenDeletedActivityAsCoach({ userId: studentId, activityLogId, actorId });
  }

  /**
   * Feedbacks que a aluna cancelou (15/12/2026): a copia guardada de cada um, para o treinador restaurar. So' aparece o que ainda pode voltar: o treino existe e nao tem outro feedback.
   * Nao ha coluna de "restaurado": depois de restaurar, o treino passa a ter feedback e a linha sai da lista.
   */
  async listCancelledFeedbacks(studentId: string) {
    const versions = await this.prisma.workoutFeedbackVersion.findMany({ where: { userId: studentId, reason: CANCELLED_REASON }, orderBy: { createdAt: 'desc' }, take: 50 });
    if (versions.length === 0) return [];
    const sessions = await this.prisma.trainingSession.findMany({ where: { userId: studentId, id: { in: versions.map((v) => v.sessionId) } }, select: { id: true, scheduledDate: true, title: true, modality: true, completion: { select: { id: true } } } });
    const byId = new Map(sessions.map((s) => [s.id, s]));
    return versions.flatMap((version) => {
      const session = byId.get(version.sessionId);
      if (!session || session.completion) return [];
      return [{ versionId: version.id, cancelledAt: version.createdAt, sessionId: session.id, scheduledDate: session.scheduledDate.toISOString().slice(0, 10), title: session.title, modality: session.modality, ...summarizePayload(version.payload), hadShoe: shoeIdFromPayload(version.payload) != null }];
    });
  }

  async restoreCancelledFeedback(studentId: string, versionId: string, actorId: string) {
    const version = await this.prisma.workoutFeedbackVersion.findFirst({ where: { id: versionId, userId: studentId, reason: CANCELLED_REASON } });
    if (!version) throw new NotFoundException('Feedback cancelado nao encontrado para este aluno.');
    const session = await this.prisma.trainingSession.findFirst({ where: { id: version.sessionId, userId: studentId }, include: { completion: { select: { id: true } } } });
    if (!session) throw new BadRequestException('O treino deste feedback nao existe mais; nao ha onde restaurar.');
    if (session.completion) throw new BadRequestException('Este treino ja tem feedback (talvez ja restaurado ou refeito pela aluna).');
    const payload = version.payload as Record<string, unknown>;
    const exists = async (model: 'nightlySleepLog' | 'stressCheckin' | 'contextEvent', id: unknown) => typeof id === 'string' && (await (this.prisma[model] as unknown as { count: (a: unknown) => Promise<number> }).count({ where: { id } })) > 0;
    const refs = { nightlySleepLog: await exists('nightlySleepLog', payload.nightlySleepLogId), stressCheckin: await exists('stressCheckin', payload.stressCheckinId), contextEvent: await exists('contextEvent', payload.firstObservationAfterGapEventId) };
    const data = completionDataFromPayload(version.payload, studentId, session.id, refs);
    const shoeId = shoeIdFromPayload(version.payload);
    const since = new Date();
    try {
      await this.prisma.$transaction(async (tx) => {
        const created = await tx.workoutCompletion.create({ data });
        if (shoeId && (await tx.shoe.count({ where: { id: shoeId, userId: studentId } })) > 0) await tx.shoeUsage.create({ data: { shoeId, workoutCompletionId: created.id, userId: studentId } });
        await tx.studentProfileEvent.create({ data: { userId: studentId, code: 'EXECUTION_LINK_CORRECTED', content: `Feedback restaurado pelo treinador em ${new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}.\nA aluna havia cancelado o feedback do treino de ${session.scheduledDate.toISOString().slice(0, 10).split('-').reverse().join('/')}; a cópia guardada voltou como estava.` } });
      });
    } catch (error) {
      // Clique duplo / corrida com a aluna refazendo o feedback: a restricao unica de sessionId impede o segundo registro.
      if ((error as { code?: string })?.code === 'P2002') throw new BadRequestException('Este treino ja tem feedback (talvez ja restaurado ou refeito pela aluna).');
      throw error;
    }
    // mesmas consequencias de qualquer correcao: analise do treino, relatorio semanal e medalhas refeitos com o feedback de volta
    await this.sessionExecutionLink.recomputeAfterCorrection(studentId, since, { sessionIds: [session.id], forceSessionIds: [session.id], kind: 'link_correction', origin: 'coach', actorId, completionsChanged: true, affectedDates: [session.scheduledDate.toISOString().slice(0, 10)] });
    return { restored: true, sessionId: session.id, shoeRestored: shoeId != null };
  }

  async restoreExternalActivity(studentId: string, activityLogId: string, actorId: string) {
    return this.sessionExecutionLink.restoreActivity({ userId: studentId, activityLogId, actor: { role: 'coach', id: actorId } });
  }

  async reclassifyExternalActivity(studentId: string, activityLogId: string) {
    const log = await this.prisma.activityLog.findFirst({ where: { id: activityLogId, userId: studentId } });
    if (!log) {
      throw new NotFoundException('Atividade externa nao encontrada para este aluno.');
    }
    const since = new Date();
    const classification = await this.sessionExecutionLink.classify(activityLogId);
    const activeLink = await this.sessionExecutionLink.getActiveLinkForActivity(activityLogId);
    await this.refreshAnalysesAfterCorrection(studentId, since, { kind: 'link_correction' });
    return {
      activityLogId,
      classification,
      activeLinkTrainingSessionId: activeLink?.trainingSessionId ?? null,
    };
  }

  // Resolucao HUMANA de ambiguidade pelo treinador (10/2026): decisao sobre a IDENTIDADE (nao sobre os dados do dispositivo), gravada com autoria e
  // horario. 'distinct' = esta observacao e' uma execucao diferente das demais do conjunto; 'same' = todo o conjunto e' uma execucao so'.
  // A identidade e' reavaliada e so' o que mudou e' reconciliado (servicos existentes). Nunca altera sessoes prescritas.
  async resolveExternalActivityIdentity(studentId: string, coachId: string, activityLogId: string, decision: unknown) {
    if (!this.identityConfirmation) throw new NotFoundException('Servico de confirmacao de identidade indisponivel.');
    const log = await this.prisma.activityLog.findFirst({ where: { id: activityLogId, userId: studentId } });
    if (!log) throw new NotFoundException('Atividade externa nao encontrada para este aluno.');
    if (decision !== 'same' && decision !== 'distinct') throw new BadRequestException('decision deve ser "same" ou "distinct".');
    return this.identityConfirmation.resolveAsCoach(studentId, { id: coachId }, activityLogId, decision);
  }

  // Reverte uma decisao humana ativa (do aluno ou do treinador) que envolve esta observacao; nada e' apagado (fica 'reverted', com quem/quando).
  async revertExternalActivityIdentity(studentId: string, coachId: string, activityLogId: string) {
    if (!this.identityConfirmation) throw new NotFoundException('Servico de confirmacao de identidade indisponivel.');
    return this.identityConfirmation.revertAsCoach(studentId, { id: coachId }, activityLogId);
  }

  // Indicadores minimos da qualidade da identidade fisica (so' leitura).
  async identityQuality(days?: number) {
    if (!this.identityConfirmation) throw new NotFoundException('Servico de confirmacao de identidade indisponivel.');
    return this.identityConfirmation.quality(days);
  }

  // Avalia a identidade fisica (observacoes do mesmo evento) de TODO o historico de UM aluno. Idempotente; nao apaga nem altera
  // ActivityLog/RawExternalActivity, nao classifica nem reconcilia. Ver PhysicalActivityIdentityService.
  async evaluateExternalActivityIdentity(studentId: string) {
    if (!this.physicalIdentity) throw new NotFoundException('Servico de identidade fisica indisponivel.');
    const result = await this.physicalIdentity.evaluateUserHistory(studentId);
    // Efeito posterior SO' quando a identidade ou a observacao canonica mudou de fato; reavaliar sem mudanca nao reprocessa nada.
    if (result.affectedActivityLogIds.length > 0) {
      await this.refreshAnalysesAfterCorrection(studentId, null, { activityLogIds: result.affectedActivityLogIds, kind: 'identity_correction' });
    }
    return result;
  }

  // Ponto unico dos fluxos do treinador que alteram vinculos, identidade ou o treino de uma execucao: atualiza as analises derivadas (deterministicas, sem IA e
  // SEM gerar treino) das sessoes afetadas. Roda depois da acao ja gravada e nunca a faz falhar — se algo falhar, a leitura descarta a linha obsoleta e a
  // recuperacao a refaz (ver analysis-recompute.ts).
  private async refreshAnalysesAfterCorrection(studentId: string, since: Date | null, options?: CorrectionOptions) {
    try {
      // Tudo aqui e' acao do treinador: origem 'coach' (o Prontuario registra quem fez).
      return await this.sessionExecutionLink.recomputeAfterCorrection(studentId, since, { origin: 'coach', ...options });
    } catch (error) {
      this.logger.warn(`Atualizacao das analises apos correcao do treinador falhou (aluno ${studentId}): ${(error as Error).message}`);
      return null;
    }
  }

  // SIMULACAO (so' leitura, 02/11/2026): copias do mesmo app que sao o mesmo treino regravado (ex.: Garmin Connect reescrevendo no Apple Saude). Nao grava nada.
  async previewSameObserverDuplicates(studentId: string) {
    if (!this.physicalIdentity) throw new NotFoundException('Servico de identidade fisica indisponivel.');
    return this.physicalIdentity.previewSameObserverDuplicates(studentId);
  }

  // Mesma simulacao para todos os alunos: so' lista quem teria algo a ser agrupado (ou quase). Um aluno por vez; falha de um nao derruba o resto.
  async previewSameObserverDuplicatesForAll() {
    if (!this.physicalIdentity) throw new NotFoundException('Servico de identidade fisica indisponivel.');
    const students = await this.prisma.user.findMany({ where: { role: 'student', isTestAccount: false, accountStatus: { not: 'archived' } }, select: { id: true, name: true, studentCode: true } });
    const affected: Array<{ studentId: string; name: string; studentCode: number | string | null; groups: number; extraRecords: number; inflatedKm: number; nearMisses: number }> = [];
    let failed = 0;
    for (const student of students) {
      try {
        const scan = await this.physicalIdentity.previewSameObserverDuplicates(student.id);
        if (scan.groups.length === 0 && scan.nearMisses.length === 0) continue;
        affected.push({
          studentId: student.id, name: student.name, studentCode: student.studentCode as number | string | null,
          groups: scan.groups.length, extraRecords: scan.groups.reduce((sum, g) => sum + g.members.length - 1, 0),
          inflatedKm: Math.round(scan.groups.reduce((sum, g) => sum + (g.inflatedKm ?? 0), 0) * 100) / 100, nearMisses: scan.nearMisses.length,
        });
      } catch (error) {
        failed += 1;
        this.logger.warn(`Simulacao de copias do mesmo app falhou (aluno ${student.id}): ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    return { examined: students.length, failed, studentsAffected: affected.length, totalExtraRecords: affected.reduce((s, a) => s + a.extraRecords, 0), students: affected };
  }

  // 3B: reconciliacao do HISTORICO de um aluno por PhysicalEvent (idempotente). dryRun (padrao) so' descreve o que mudaria, sem gravar
  // nada (nem a identidade). Com dryRun=false avalia a identidade fisica do aluno primeiro e depois reconcilia os eventos.
  async reconcileExternalActivityHistory(studentId: string, dryRun: boolean) {
    if (!this.physicalIdentity) throw new NotFoundException('Servico de identidade fisica indisponivel.');
    const since = new Date();
    const identity = dryRun ? null : await this.physicalIdentity.evaluateUserHistory(studentId);
    const reconciliation = await this.sessionExecutionLink.reconcileUserHistory(studentId, { dryRun });
    if (!dryRun) await this.refreshAnalysesAfterCorrection(studentId, since, { kind: 'bulk_reconcile', ...(identity ? { activityLogIds: identity.affectedActivityLogIds } : {}) });
    return { identity, reconciliation };
  }

  // Diagnostico Admin: comparacao sob demanda (sem persistir) de duas observacoes pelo matcher atual.
  async compareExternalActivities(studentId: string, a: string, b: string) {
    if (!this.physicalIdentity) throw new NotFoundException('Servico de identidade fisica indisponivel.');
    const result = await this.physicalIdentity.compareStored(studentId, a, b);
    if (!result) throw new NotFoundException('Duas atividades distintas deste aluno sao necessarias.');
    return result;
  }

  // Ecossistema de execucao PRIMARIO do atleta a partir de uma data (Apple Etapa 3A). Cria um periodo novo; nao reescreve eventos anteriores.
  async setStudentPrimarySource(studentId: string, body: { provider?: unknown; effectiveFrom?: unknown; note?: unknown }) {
    if (!this.physicalIdentity) throw new NotFoundException('Servico de identidade fisica indisponivel.');
    const provider = typeof body.provider === 'string' ? body.provider.trim().toLowerCase() : '';
    if (!/^[a-z][a-z_]{1,29}$/.test(provider)) throw new BadRequestException('provider invalido (ex.: polar, garmin, apple_health).');
    let effectiveFrom: Date | undefined;
    if (body.effectiveFrom !== undefined && body.effectiveFrom !== null) {
      effectiveFrom = new Date(String(body.effectiveFrom));
      if (Number.isNaN(effectiveFrom.getTime())) throw new BadRequestException('effectiveFrom invalido (use ISO 8601).');
    }
    const note = typeof body.note === 'string' ? body.note.slice(0, 300) : undefined;
    const since = new Date();
    const result = await this.physicalIdentity.setPrimarySource(studentId, provider, { effectiveFrom, origin: 'coach', note });
    // D2: a troca da canonica move o vinculo automatico dos eventos afetados (so' os que mudaram).
    await this.sessionExecutionLink.reconcileAffectedByIdentity(result.recomputed, null);
    await this.refreshAnalysesAfterCorrection(studentId, since, { activityLogIds: result.recomputed.affectedActivityLogIds, kind: 'bulk_reconcile' });
    return result;
  }

  // Passo 5 (continuacao, 25/09/2026) — todos os testes de 3km do aluno, sem o take:3 que o
  // student() principal usa (esse existe pra nao pesar a tela padrao do aluno). Preserva o
  // historico inteiro pra trajetoria de FitnessTest e pra Timeline.
  async allFitnessTests(studentId: string) {
    const tests = await this.prisma.fitnessTest.findMany({
      where: { userId: studentId, testType: '3km' },
      orderBy: { createdAt: 'asc' },
      select: { id: true, testType: true, totalSeconds: true, paceSecondsPerKm: true, vo2maxEstimated: true, environment: true, createdAt: true, performedAt: true },
    });
    // Mesmo modelo em toda leitura (Daniels e Gilbert): o painel nunca mostra a equacao anterior, mesmo antes do recalculo definitivo dos registros.
    return tests
      .map((test) => ({ ...test, createdAt: testDate(test), vo2maxEstimated: calculateThreeKmMetrics(test.totalSeconds).vo2maxEstimated }))
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }

  // Passo 5 (continuacao) — "Populacao por variavel": mesma matematica do individual
  // (TrainingIntelligenceQueryService.getVariableSnapshot), aplicada a cada aluno ativo. So'
  // computado quando o treinador pede uma variavel especifica (nunca ao abrir a tela — secao 13).
  // Nao inventa media populacional como descricao do individuo: devolve a lista real, nomeada.
  async variablePopulation(variableId: string, trainingIntelligenceQuery: TrainingIntelligenceQueryService) {
    const students = await this.prisma.user.findMany({
      where: { role: 'student', isTestAccount: false, accountStatus: { not: 'archived' } },
      select: { id: true, name: true, studentCode: true },
    });

    const rows = await Promise.all(students.map(async (student) => {
      try {
        const snapshot = await trainingIntelligenceQuery.getVariableSnapshot(student.id, variableId);
        return {
          id: student.id, name: student.name, studentCode: student.studentCode,
          current: snapshot.current, n: snapshot.evidence.n,
          trendShort: snapshot.trend?.short_21d ?? null,
          comparabilityWarning: snapshot.evidence.comparabilityWarning,
        };
      } catch {
        return { id: student.id, name: student.name, studentCode: student.studentCode, current: null, n: 0, trendShort: null, comparabilityWarning: null };
      }
    }));

    return {
      variableId,
      generatedAt: new Date().toISOString(),
      studentsWithData: rows.filter((r) => r.n > 0),
      studentsWithoutData: rows.filter((r) => r.n === 0).map((r) => ({ id: r.id, name: r.name, studentCode: r.studentCode })),
    };
  }

  // Passo 5 (continuacao) — "Resultados do Metodo": agregado real (media de aderencia allTime
  // ja calculada pelo EvolutionMetricService por aluno, apenas MEDIADA aqui — nao e' uma formula
  // nova) + contagem de alunos com reavaliacao concluida + contagem com Evolution Report recente
  // tendo mais avancos (wins) que pontos de atencao (concerns) — leitura direta do texto ja
  // categorizado pelo Evolution Agent, nunca um score numerico novo. Linguagem: "evolucao
  // observada durante o acompanhamento", nunca "o metodo causou".
  async methodResults() {
    const students = await this.prisma.user.findMany({
      where: { role: 'student', isTestAccount: false, accountStatus: { not: 'archived' } },
      select: { id: true, name: true, studentCode: true },
    });

    const rows = await Promise.all(students.map(async (student) => {
      const [overview, reassessments, latestReport] = await Promise.all([
        this.evolutionMetric.getOverview(student.id).catch(() => null),
        this.prisma.reassessment.count({ where: { userId: student.id, completedAt: { not: null } } }),
        this.reassessmentService.getLatestValidEvolutionReport(student.id),
      ]);
      return {
        id: student.id, name: student.name, studentCode: student.studentCode,
        adherencePercent: overview?.adherence.allTime.adherencePercent ?? null,
        reassessmentsCompleted: reassessments,
        winsCount: latestReport ? (Array.isArray(latestReport.wins) ? latestReport.wins.length : 0) : null,
        concernsCount: latestReport ? (Array.isArray(latestReport.concerns) ? latestReport.concerns.length : 0) : null,
      };
    }));

    const withAdherence = rows.filter((r) => r.adherencePercent != null);
    const avgAdherence = withAdherence.length > 0
      ? Math.round(withAdherence.reduce((sum, r) => sum + (r.adherencePercent ?? 0), 0) / withAdherence.length)
      : null;
    const withReports = rows.filter((r) => r.winsCount != null && r.concernsCount != null);

    return {
      generatedAt: new Date().toISOString(),
      totalStudents: rows.length,
      avgAdherencePercentAllTime: avgAdherence,
      studentsWithCompletedReassessment: rows.filter((r) => r.reassessmentsCompleted > 0).map((r) => ({ id: r.id, name: r.name, studentCode: r.studentCode, count: r.reassessmentsCompleted })),
      studentsWithMoreWinsThanConcerns: withReports.filter((r) => (r.winsCount ?? 0) > (r.concernsCount ?? 0)).map((r) => ({ id: r.id, name: r.name, studentCode: r.studentCode })),
      perStudent: rows,
    };
  }

  // Passo 5 (25/09/2026) — "Visao Geral" da Training Intelligence no Admin: AGREGADO primeiro,
  // detalhe sob demanda (secao 30). Reusa exclusivamente o que ja existe (ContextEventsService.
  // getGapStatus, ReassessmentService.state, contagem simples de PainReport) — nenhuma matematica
  // nova, nenhum score. So' roda pra alunos ativos (volume real e' pequeno; se crescer muito,
  // revisar pra paginacao/paralelismo limitado).
  async trainingIntelligenceOverview() {
    const students = await this.prisma.user.findMany({
      where: { role: 'student', isTestAccount: false, accountStatus: { not: 'archived' } },
      select: { id: true, name: true, studentCode: true, subscriptionStatus: true },
    });

    const rows = await Promise.all(students.map(async (student) => {
      const [gap, reassessmentState, recentPain] = await Promise.all([
        this.contextEvents.getGapStatus(student.id),
        this.reassessmentService.state(student.id),
        this.prisma.painReport.findFirst({
          where: { userId: student.id, createdAt: { gte: new Date(Date.now() - 30 * 86400000) } },
          orderBy: { createdAt: 'desc' },
          select: { id: true, intensity: true, createdAt: true },
        }),
      ]);
      return {
        id: student.id,
        name: student.name,
        studentCode: student.studentCode,
        gap: { inGap: gap.inGap, daysSinceLastObserved: gap.daysSinceLastObserved },
        reassessment: { due: reassessmentState.due, warning: reassessmentState.warning, daysSinceLast: reassessmentState.daysSinceLast },
        recentPain: recentPain ? { intensity: recentPain.intensity, createdAt: recentPain.createdAt } : null,
      };
    }));

    return {
      generatedAt: new Date().toISOString(),
      totalStudents: rows.length,
      studentsInGap: rows.filter((r) => r.gap.inGap).map((r) => ({ id: r.id, name: r.name, studentCode: r.studentCode, daysSinceLastObserved: r.gap.daysSinceLastObserved })),
      studentsReassessmentDue: rows.filter((r) => r.reassessment.due).map((r) => ({ id: r.id, name: r.name, studentCode: r.studentCode, daysSinceLast: r.reassessment.daysSinceLast })),
      studentsReassessmentWarning: rows.filter((r) => r.reassessment.warning).map((r) => ({ id: r.id, name: r.name, studentCode: r.studentCode, daysSinceLast: r.reassessment.daysSinceLast })),
      studentsWithRecentPain: rows.filter((r) => r.recentPain).map((r) => ({ id: r.id, name: r.name, studentCode: r.studentCode, intensity: r.recentPain!.intensity, reportedAt: r.recentPain!.createdAt })),
    };
  }

  // Botao "Rodar verificacao de avisos agora" no painel admin — roda o MESMO codigo do cron
  // diario das 9h (pagamento pendente/atrasado, entrevista incompleta, reavaliacao vencida) sob
  // demanda, sem esperar o horario. Usado pra testar/confirmar o conteudo real dos e-mails
  // automaticos (18/08) e, dai em diante, fica disponivel pro treinador rodar quando quiser.
  async runNotificationTriggersNow() {
    await this.notificationTriggers.runDailyChecks();
    return { ok: true };
  }

  async runProspectNurtureNow() {
    return this.prospectNurture.runNurtureSequence();
  }

  // 27/08: diagnostico de verdade pro treinador ver se QUALQUER e-mail do sistema (aquecimento de
  // prospecto, cobranca, mensagem manual do treinador, o que for) esta sendo entregue ou falhando
  // silenciosamente. "status" (sent/failed) so' reflete se a Resend aceitou processar o envio;
  // "deliveryStatus" (delivered/bounced/complained/opened) vem do webhook e mostra se realmente
  // chegou — sem essa segunda parte, um endereco com erro de digitacao (ja aconteceu de verdade,
  // ver PRONTUARIO.md) "enviava com sucesso" e nunca chegava em lugar nenhum, sem ninguem
  // perceber. triggerPrefix opcional filtra por tipo (ex: 'nurture_' so' pra aquecimento de
  // prospecto); sem filtro, mostra todos os e-mails recentes do sistema.
  async messageLog(triggerPrefix?: string) {
    const logs = await this.prisma.messageLog.findMany({
      where: triggerPrefix ? { trigger: { startsWith: triggerPrefix } } : {},
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        userId: true,
        trigger: true,
        status: true,
        errorDetail: true,
        createdAt: true,
        // deliveryStatus: preenchido pelo webhook da Resend (delivered/bounced/complained/opened)
        // depois do envio — "sent" so' significa que a Resend aceitou processar, nao que chegou.
        deliveryStatus: true,
        deliveryUpdatedAt: true,
        user: { select: { name: true, email: true } },
      },
    });
    // 27/08: contagem generica por deliveryStatus (nao so' delivered/bounced/opened) — a Resend
    // manda mais eventos reais (sent, complained, clicked, delivery_delayed, failed). Uma lista
    // fixa de 3 buckets deixava qualquer um desses outros invisivel na contagem, exatamente o
    // tipo de falha silenciosa que esse diagnostico existe pra evitar.
    const byDeliveryStatus: Record<string, number> = {};
    for (const log of logs) {
      const key = log.deliveryStatus ?? 'sem_evento_ainda';
      byDeliveryStatus[key] = (byDeliveryStatus[key] ?? 0) + 1;
    }
    return {
      total: logs.length,
      sent: logs.filter((l) => l.status === 'sent').length,
      failed: logs.filter((l) => l.status === 'failed').length,
      byDeliveryStatus,
      logs,
    };
  }

  // Gatilho manual do mesmo job que rodaria sozinho todo domingo 19h (ver
  // WeeklyPlanSchedulerService — pausado em 02/08 apos o incidente do loop de deploy). Usado pelo
  // treinador pra gerar a semana seguinte de TODOS os alunos de uma vez quando o robo automatico
  // estiver desligado (ou pra recuperar alunos que ficaram sem a pre-geracao por qualquer motivo).
  // NAO AWAIT: com varios alunos, cada um podendo levar minutos (retentativas de IA), isso pode
  // demorar dezenas de minutos no total — segurar a resposta HTTP travaria o botao do painel ate
  // estourar o timeout do proprio navegador/EasyPanel bem antes de terminar. Responde na hora
  // avisando que comecou; o log do EasyPanel e os avisos de falha no Telegram (ja existentes por
  // aluno) mostram o progresso real.
  generateNextWeekForAllStudents() {
    this.weeklyPlanScheduler.assertManualTriggerAllowed();
    void this.weeklyPlanScheduler.generateNextWeekPlans().catch((error) => {
      this.logger.warn(`generateNextWeekForAllStudents falhou (nao bloqueante): ${(error as Error).message}`);
    });
    return { started: true, message: 'Geracao da semana seguinte iniciada em segundo plano para todos os alunos.' };
  }

  // Gera o mesmo link de pagamento que o app do aluno geraria, para o treinador poder
  // enviar manualmente por WhatsApp/e-mail quando o app do aluno nao consegue concluir o
  // pagamento sozinho (ex: bloqueio de rede especifico do aparelho dele).
  createStudentCheckoutLink(studentId: string, cpf?: string) {
    return this.billing.createCheckout(studentId, cpf);
  }

  saveStudentCpf(studentId: string, cpf: string) {
    return this.billing.saveCpf(studentId, cpf);
  }

  refreshStudentBillingStatus(studentId: string) {
    return this.billing.refreshStatusForStudent(studentId);
  }

  refreshAllPendingBillingStatus() {
    return this.billing.refreshAllPendingStudents();
  }

  studentBillingHistory(studentId: string) {
    return this.billing.paymentHistory(studentId);
  }

  async createStudent(dto: CreateStudentDto) {
    const email = dto.email.toLowerCase().trim();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new BadRequestException('E-mail ja cadastrado.');
    }

    const temporaryPassword = dto.password ?? randomBytes(18).toString('hex');
    const passwordHash = await bcrypt.hash(temporaryPassword, 12);
    let user;
    try {
      user = await this.prisma.user.create({
        data: {
          email,
          name: dto.name.trim(),
          passwordHash,
          role: 'student',
          accountStatus: dto.password ? 'active' : 'paused',
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          accountStatus: true,
          createdAt: true,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new BadRequestException('E-mail ja cadastrado.');
      }
      throw error;
    }

    if (!dto.password) {
      const invite = await this.createStudentInvite(user.id);
      return {
        user,
        message: 'Aluno criado. Envie o convite para ele criar a propria senha.',
        ...invite,
      };
    }

    return {
      user,
      message: 'Aluno criado. Envie o e-mail e a senha inicial para ele acessar o app.',
      accessText: buildAccessText(user.email, dto.password),
    };
  }

  async updateStudent(studentId: string, dto: UpdateStudentDto) {
    await this.assertStudent(studentId);
    const data: { name?: string; email?: string; accountStatus?: string; subscriptionStatus?: string; subscriptionUpdatedAt?: Date; subscriptionManualOverride?: boolean; refreshTokenHash?: null } = {};

    if (dto.name) {
      data.name = dto.name.trim();
    }

    if (dto.email) {
      const email = dto.email.toLowerCase().trim();
      const existing = await this.prisma.user.findUnique({ where: { email } });
      if (existing && existing.id !== studentId) {
        throw new BadRequestException('E-mail ja cadastrado.');
      }
      data.email = email;
    }

    if (dto.accountStatus) {
      data.accountStatus = dto.accountStatus;
      if (dto.accountStatus !== 'active') {
        data.refreshTokenHash = null;
      }
    }

    // 05/11/2026 (regra de Elton): quem perde a cortesia vira EX-ALUNO ('canceled'), nunca prospecto ('pending').
    const previousStatus = dto.subscriptionStatus
      ? (await this.prisma.user.findUnique({ where: { id: studentId }, select: { subscriptionStatus: true } }))?.subscriptionStatus
      : undefined;
    const requestedStatus = dto.subscriptionStatus ? statusAfterManualChange(previousStatus, dto.subscriptionStatus) : undefined;

    if (requestedStatus) {
      data.subscriptionStatus = requestedStatus;
      data.subscriptionUpdatedAt = new Date();
      // Trava contra o auto-sync do Asaas (getMine/refreshFromAsaas) sobrescrever essa decisao
      // manual do treinador assim que o aluno abrir a aba de assinatura no app — foi exatamente
      // isso que reverteu a liberacao manual da Roberta de volta para pendente sem avisar ninguem.
      data.subscriptionManualOverride = true;
    }

    if (!Object.keys(data).length) {
      throw new BadRequestException('Nenhum dado para atualizar.');
    }

    // Treinador liberando o acesso manualmente pelo dropdown (ex: aluno pagou por fora, cortesia)
    // dispara a mesma geracao de primeira semana que a confirmacao automatica do Asaas dispara —
    // generateFirstWeekIfNeeded ja garante que so gera se for realmente a primeira vez.
    if (requestedStatus && hasSubscriptionAccess(requestedStatus)) {
      // Mesmo criterio de "virou aluno de verdade" usado no fluxo automatico do Asaas — o
      // treinador liberando manualmente pelo dropdown (cortesia, pagamento por fora) tambem conta.
      await this.billing.assignStudentCodeIfNeeded(studentId);
      void this.trainingPlans.generateFirstWeekIfNeeded(studentId).catch((error) => {
        this.logger.warn(`generateFirstWeekIfNeeded falhou para ${studentId} (nao bloqueante): ${(error as Error).message}`);
      });
    }

    // 19/09: mudanca manual de status tambem entra no historico comercial (BillingEvent status_changed).
    const updated = await this.prisma.user.update({
      where: { id: studentId },
      data,
      select: {
        id: true,
        name: true,
        email: true,
        accountStatus: true,
        subscriptionStatus: true,
        subscriptionUpdatedAt: true,
        updatedAt: true,
      },
    });
    if (requestedStatus) {
      await this.billing.recordStatusTransition(studentId, previousStatus, requestedStatus, 'coach:manual');
    }
    return updated;
  }

  async resetStudentPassword(studentId: string, dto: ResetStudentPasswordDto) {
    await this.assertStudent(studentId);
    const passwordHash = await bcrypt.hash(dto.password, 12);
    await this.prisma.user.update({
      where: { id: studentId },
      data: { passwordHash, refreshTokenHash: null },
    });

    return {
      message: 'Senha do aluno atualizada.',
      accessText: buildAccessText((await this.prisma.user.findUniqueOrThrow({ where: { id: studentId }, select: { email: true } })).email, dto.password),
    };
  }

  async updateTrainingSession(studentId: string, sessionId: string, dto: UpdateTrainingSessionDto) {
    await this.assertStudent(studentId);
    const session = await this.prisma.trainingSession.findFirst({
      where: { id: sessionId, userId: studentId },
      select: {
        id: true, modality: true, durationMin: true, distanceKm: true, structure: true, prescriptionHistory: true,
        completion: { select: { id: true } },
        executionLinks: { where: { status: 'active' }, select: { id: true }, take: 1 },
      },
    });
    if (!session) {
      throw new BadRequestException('Treino nao encontrado para este aluno.');
    }

    const data: Prisma.TrainingSessionUpdateInput = {
      ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
      ...(dto.modality !== undefined ? { modality: dto.modality.trim() } : {}),
      ...(dto.durationMin !== undefined ? { durationMin: dto.durationMin || null } : {}),
      ...(dto.distanceKm !== undefined ? { distanceKm: dto.distanceKm || null } : {}),
      ...(dto.intensityZone !== undefined ? { intensityZone: dto.intensityZone.trim() || null } : {}),
      ...(dto.notes !== undefined ? { notes: dto.notes.trim() || null } : {}),
      ...(dto.structure !== undefined ? { structure: dto.structure as Prisma.InputJsonObject } : {}),
    };
    if (!Object.keys(data).length) {
      throw new BadRequestException('Nenhuma alteracao informada.');
    }

    // Correcao definitiva do ciclo de vida da prescricao (25/09/2026, secao 18 do fechamento do
    // Passo 2): edicao manual do treinador continua permitida mesmo com completion ja registrada
    // (intervencao manual e' diferente de regeneracao automatica — treinador tem autoridade pra
    // editar o passado). O que NAO pode acontecer e' perder silenciosamente qual prescricao estava
    // associada aquela execucao. Se a edicao muda um campo MATERIAL (modalidade/duracao/distancia/
    // estrutura) numa sessao que ja tem completion, guarda um snapshot append-only do que a
    // prescricao era antes, em vez de so' sobrescrever. So' pra esse caso especifico — nao e' um
    // sistema de auditoria generico, e nunca dispara pra sessao sem completion.
    const materialFieldsChanged =
      (dto.modality !== undefined && dto.modality.trim() !== session.modality) ||
      (dto.durationMin !== undefined && (dto.durationMin || null) !== session.durationMin) ||
      (dto.distanceKm !== undefined && (dto.distanceKm || null) !== session.distanceKm) ||
      dto.structure !== undefined;
    if (session.completion && materialFieldsChanged) {
      const priorSnapshot = {
        editedAt: new Date().toISOString(),
        modality: session.modality,
        durationMin: session.durationMin,
        distanceKm: session.distanceKm,
        structure: session.structure,
      };
      const historyArray = Array.isArray(session.prescriptionHistory) ? (session.prescriptionHistory as Prisma.JsonArray) : [];
      data.prescriptionHistory = [...historyArray, priorSnapshot] as unknown as Prisma.InputJsonValue;
    }

    const updated = await this.prisma.trainingSession.update({ where: { id: sessionId }, data });
    requestZeppWorkoutSync(studentId, 'session_edited'); // treinador editou: reenvia ao relogio (so' para quem autorizou)
    // Edicao material do treinador (modalidade, duracao, distancia, estrutura): a analise da execucao dessa sessao e' refeita (force: a modalidade nao entra na
    // impressao digital). Sem feedback e sem vinculo nao ha execucao a reanalisar. Nao gera treino nem avisa agentes.
    if (materialFieldsChanged) {
      // Antes/depois EXATOS dos campos materiais (o Prontuario so' registra quando algo mudou de fato, e so' em sessao com feedback ou execucao vinculada).
      const fields: Record<string, { before: unknown; after: unknown }> = {};
      if (dto.modality !== undefined && dto.modality.trim() !== session.modality) fields.modality = { before: session.modality, after: dto.modality.trim() };
      if (dto.durationMin !== undefined && (dto.durationMin || null) !== session.durationMin) fields.durationMin = { before: session.durationMin, after: dto.durationMin || null };
      if (dto.distanceKm !== undefined && (dto.distanceKm || null) !== session.distanceKm) fields.distanceKm = { before: session.distanceKm, after: dto.distanceKm || null };
      if (dto.structure !== undefined && JSON.stringify(dto.structure) !== JSON.stringify(session.structure)) fields.structure = { before: 'estrutura anterior', after: 'estrutura alterada' };
      await this.refreshAnalysesAfterCorrection(studentId, null, {
        sessionIds: [sessionId], forceSessionIds: [sessionId], kind: 'session_edit', force: true,
        ...(Object.keys(fields).length > 0 ? { sessionEdit: { sessionId, fields, hasFeedback: Boolean(session.completion), hasActiveLink: session.executionLinks.length > 0 } } : {}),
      });
    }
    return updated;
  }

  // Reparo de rollover de domingo (Roberta/Fernanda/Silvia, 27/09/2026) executado e confirmado em
  // producao — endpoint one-off removido de proposito apos o uso (nunca deixar reparo pontual de
  // dado permanente no codigo). Ver PRONTUARIO.md pra historico.

  // Escape hatch manual do treinador pra limpar sessao duplicada/errada que a IA gerou (pedido
  // real 10/08 — Lucelane com 3 sessoes de fortalecimento empilhadas no mesmo dia, sem nenhum
  // jeito de tirar uma so pelo painel). Nunca deixa apagar um treino que a aluna ja registrou
  // como feito — isso destruiria um dado real de aderencia, nao so "limpar uma sobra".
  async deleteTrainingSession(studentId: string, sessionId: string) {
    await this.assertStudent(studentId);
    const session = await this.prisma.trainingSession.findFirst({
      where: { id: sessionId, userId: studentId },
      select: { id: true, completion: { select: { id: true } } },
    });
    if (!session) {
      throw new BadRequestException('Treino nao encontrado para este aluno.');
    }
    if (session.completion) {
      throw new BadRequestException('Esse treino ja foi registrado pela aluna — nao da pra excluir, so editar.');
    }
    await this.prisma.trainingSession.delete({ where: { id: sessionId } });
    requestZeppWorkoutSync(studentId, 'session_removed');
    return { message: 'Treino excluido.' };
  }

  async createStudentInvite(studentId: string) {
    const user = await this.assertStudent(studentId);
    const token = randomBytes(32).toString('hex');
    await this.prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 7),
      },
    });

    return {
      inviteLink: `${publicAppUrl()}/reset-password?token=${token}`,
      accessText: `Acesso Panzeri Run\n\nLink para criar senha: ${publicAppUrl()}/reset-password?token=${token}\nE-mail: ${user.email}`,
    };
  }

  async mergeStudent(targetId: string, dto: MergeStudentDto) {
    const target = await this.assertStudent(targetId);
    const sourceEmail = dto.sourceEmail.toLowerCase().trim();
    const source = await this.prisma.user.findUnique({ where: { email: sourceEmail } });

    if (!source || source.role !== 'student') {
      throw new BadRequestException('Nao encontrei nenhum aluno com esse e-mail.');
    }
    if (source.id === targetId) {
      throw new BadRequestException('Informe o e-mail da OUTRA conta duplicada, diferente da conta selecionada.');
    }

    const existingInterview = await this.prisma.onboardingInterview.findUnique({ where: { userId: targetId } });
    if (existingInterview?.completedAt) {
      throw new BadRequestException('Esta conta ja tem uma entrevista concluida. Resolva manualmente antes de mesclar.');
    }

    const [existingHealth, existingPreferences, existingAvailability, targetRoutineState, sourceRoutineState] = await Promise.all([
      this.prisma.healthProfile.findUnique({ where: { userId: targetId } }),
      this.prisma.userPreferences.findUnique({ where: { userId: targetId } }),
      this.prisma.weeklyAvailability.findMany({ where: { userId: targetId }, select: { id: true } }),
      this.prisma.weeklyRoutineState.findUnique({ where: { userId: targetId }, select: { revision: true } }),
      this.prisma.weeklyRoutineState.findUnique({ where: { userId: source.id }, select: { revision: true } }),
    ]);
    // A revisao da rotina nunca regride na mesclagem: um cliente que abriu a rotina antes continua recebendo 409.
    const mergedRoutineRevision = (targetRoutineState?.revision ?? 0) + (sourceRoutineState?.revision ?? 0) + 1;

    await this.prisma.$transaction([
      ...(existingInterview ? [this.prisma.onboardingInterview.delete({ where: { userId: targetId } })] : []),
      ...(existingHealth ? [this.prisma.healthProfile.delete({ where: { userId: targetId } })] : []),
      ...(existingPreferences ? [this.prisma.userPreferences.delete({ where: { userId: targetId } })] : []),
      ...(existingAvailability.length ? [this.prisma.weeklyAvailability.deleteMany({ where: { userId: targetId } })] : []),
      this.prisma.onboardingInterview.updateMany({ where: { userId: source.id }, data: { userId: targetId } }),
      this.prisma.healthProfile.updateMany({ where: { userId: source.id }, data: { userId: targetId } }),
      this.prisma.userPreferences.updateMany({ where: { userId: source.id }, data: { userId: targetId } }),
      // Rotina = linhas + estado/revisao: acompanham a origem (o destino descarta as suas linhas, como ja' fazia). O historico (append-only) de AMBAS fica com o destino e a
      // revisao e' sempre maior que as duas anteriores.
      this.prisma.weeklyRoutineState.deleteMany({ where: { userId: targetId } }),
      // Atividades por conta propria: a conta de origem so' substitui a da conta que fica quando tem as suas.
      ...((await this.prisma.studentScheduleContext?.findUnique({ where: { userId: source.id } }))
        ? [this.prisma.studentScheduleContext.deleteMany({ where: { userId: targetId } }), this.prisma.studentScheduleContext.updateMany({ where: { userId: source.id }, data: { userId: targetId } })]
        : []),
      this.prisma.weeklyAvailability.updateMany({ where: { userId: source.id }, data: { userId: targetId } }),
      this.prisma.weeklyRoutineState.updateMany({ where: { userId: source.id }, data: { userId: targetId, revision: mergedRoutineRevision } }),
      this.prisma.weeklyRoutineChange.updateMany({ where: { userId: source.id }, data: { userId: targetId } }),
      this.prisma.fitnessTest.updateMany({ where: { userId: source.id }, data: { userId: targetId } }),
      this.prisma.user.update({ where: { id: source.id }, data: { accountStatus: 'archived', refreshTokenHash: null } }),
    ]);

    return {
      message: `Dados de anamnese, saude, preferencias, disponibilidade e testes de ${source.email} foram transferidos para ${target.email}. A conta duplicada foi arquivada.`,
    };
  }

  async regenerateStudentWeek(studentId: string, allowToday?: boolean) {
    await this.assertStudent(studentId);
    await this.trainingPlans.generateWeek(studentId, { allowToday });
    return { message: 'Nova semana de treinos gerada.' };
  }

  async recoverStudentSessions(studentId: string) {
    await this.assertStudent(studentId);
    return this.trainingPlans.recoverOrphanedSessions(studentId);
  }

  async allowExtraGenerationAttempt(studentId: string) {
    await this.assertStudent(studentId);
    return this.trainingPlans.grantExtraGenerationAttempt(studentId);
  }

  // Botao "Editar rotina" no painel — pedido explicito do treinador (03/08, caso da Roberta): ele
  // precisa poder corrigir a rotina de um aluno na hora, sem depender do proprio aluno acertar
  // isso sozinho pelo app nem esbarrar na trava de 1x por mes (essa trava e so pro aluno; o
  // treinador sempre pode corrigir). NAO mexe em lastRoutineChangeAt — uma correcao do treinador
  // nao deveria consumir a janela mensal do aluno.
  // applyNow (04/08): o treinador escolhe se quer ver o efeito na hora (gera a semana ja com a
  // rotina nova) ou so deixar salvo pra valer na proxima geracao automatica de domingo, igual a
  // quando o proprio aluno pede a mudanca — default true, pra nao mudar o comportamento de quem
  // ja usava esse botao esperando efeito imediato.
  async updateStudentAvailability(studentId: string, dto: UpdateStudentAvailabilityDto, actorId?: string) {
    await this.assertStudent(studentId);
    const applyNow = dto.applyNow ?? true;
    // (26/10/2026) Comando UNICO de rotina (RoutineService): mesma validacao, revisao e historico do aluno. Com a rotina ja' cadastrada a revisao carregada no painel e' obrigatoria:
    // escrever sobre uma versao mais nova recebe 409 (nunca sobrescreve). As respostas da entrevista sao HISTORICO e nunca sao lidas nem reescritas aqui.
    const current = await readRoutineState(this.prisma, studentId);
    if (current.configured && dto.expectedRevision == null) {
      throw new BadRequestException({ code: 'routine_revision_required', message: 'Recarregue o aluno no painel antes de salvar a rotina (versao da rotina ausente).' });
    }
    // applyNow so' gera a PRIMEIRA semana (quem ainda nao tem programa), e so' para quem tem acesso; nunca regenera nem substitui treinos ja' entregues.
    if (!this.routine) throw new Error('RoutineService nao disponivel.');
    return this.routine.replaceWeek(studentId, dto.availability, { expectedRevision: dto.expectedRevision ?? null, source: 'coach', actorId: actorId ?? null, skipFirstGeneration: !applyNow });
  }

  async runDatabaseBackup() {
    return this.backup.runBackup();
  }

  async regenerateStudentSession(studentId: string, sessionId: string, allowToday?: boolean) {
    await this.assertStudent(studentId);
    return this.trainingPlans.regenerateSession(studentId, sessionId, { allowToday });
  }

  async createManualSession(studentId: string, dto: CreateManualSessionDto) {
    await this.assertStudent(studentId);
    return this.trainingPlans.createManualSession(studentId, dto);
  }

  async archiveObservation(studentId: string, observationId: string) {
    await this.assertStudent(studentId);
    const observation = await this.prisma.studentObservation.findFirst({ where: { id: observationId, userId: studentId } });
    if (!observation) {
      throw new BadRequestException('Observacao nao encontrada.');
    }
    return this.prisma.studentObservation.update({ where: { id: observationId }, data: { active: false } });
  }

  exerciseLibrary() {
    return {
      fortalecimentoCorredores: runnerStrengthExercises.map((exercise) => ({
        id: exercise.id,
        name: exercise.name,
        description: exercise.description,
        hasVideo: Boolean(exercise.videoUrl),
        videoUrl: exercise.videoUrl,
      })),
      musculacao: gymExerciseLibrary.map((exercise) => ({
        id: exercise.id,
        name: exercise.name,
        description: exercise.description,
        hasVideo: Boolean(exercise.videoUrl),
        videoUrl: exercise.videoUrl,
      })),
    };
  }

  async sendStudentMessage(studentId: string, dto: SendStudentMessageDto) {
    await this.assertStudent(studentId);
    const results: Record<string, boolean | string | undefined> = {};

    if (dto.channels.includes('email')) {
      const result = await this.messaging.sendEmail(studentId, {
        subject: 'Mensagem do seu treinador - Panzeri Run',
        content: dto.message,
        trigger: 'manual',
      });
      results.email = result.ok;
      results.emailError = result.error;
    }

    return results;
  }

  async reopenStudentOnboarding(studentId: string) {
    await this.assertStudent(studentId);
    await this.prisma.onboardingInterview.upsert({
      where: { userId: studentId },
      create: { userId: studentId, answers: {}, currentStep: 0 },
      update: { completedAt: null, currentStep: 0 },
    });
    return { message: 'Entrevista liberada para revisao.' };
  }

  async dashboard(input: { search: string; page: number; pageSize: number; includeArchived?: boolean; paymentGroup?: string; trainingStatus?: string }) {
    // Reparo de emergencia (03/08) do incidente de planos "agendados" presos — ver comentario
    // detalhado em fixAllStuckScheduledPlans. So troca status no banco, nao chama IA.
    await this.trainingPlans.fixAllStuckScheduledPlans().catch((error) => {
      this.logger.warn(`fixAllStuckScheduledPlans falhou (nao bloqueante): ${(error as Error).message}`);
    });
    // baseStudentWhere: populacao usada pro breakdown de pagamento (paymentConfirmed/courtesyAccess/
    // etc, exibidos sempre juntos independente de qual grupo esta selecionado no filtro) e pro grand
    // total. studentWhere: a MESMA coisa + o grupo de pagamento escolhido, usada pra decidir quem
    // realmente entra na Lista operacional agora.
    const baseStudentWhere: Prisma.UserWhereInput = {
      role: 'student',
      isTestAccount: false,
      // 18/08: quem nunca pagou (nem recebeu cortesia) e' prospecto, nao aluno — fica de fora da
      // lista operacional principal. Ver CoachService.prospects() pra essas pessoas, com nivel de
      // interesse (entrevista/cobranca) em vez de misturadas aqui como se ja fossem alunas.
      // 27/08, incidente real: um bug de fuso horario em billing.service.ts (comparacao de
      // vencimento por timestamp cru em vez de dia de calendario) fez o subscriptionStatus de uma
      // aluna pagante de longa data virar 'pending' so' porque o vencimento dela era HOJE — ja
      // corrigido na fonte (ver saoPauloDateString em billing.service.ts). Tentei trocar esse
      // filtro pra studentCode (assumindo que seria mais permanente/confiavel), mas isso trouxe de
      // volta pra lista contas fantasma antigas (Daiana, Claudio) que tem studentCode de um
      // esquema anterior a 18/08 (atribuido automaticamente pelo banco, sem nunca ter pago) —
      // revertido. O filtro certo continua sendo subscriptionStatus, agora que a causa raiz do
      // recalculo errado esta corrigida.
      // 27/08: 'canceled' tambem fica de fora daqui, alem de 'pending' — essas alunas agora tem
      // lista propria (CoachService.exStudents()). Sem essa exclusao, uma ex-aluna aparecia ao
      // mesmo tempo na lista operacional principal E em Ex-alunos, duplicado.
      subscriptionStatus: { notIn: ['pending', 'canceled'] },
      ...(input.includeArchived ? {} : { accountStatus: { not: 'archived' } }),
      ...(input.search ? {
        OR: [
          { name: { contains: input.search, mode: 'insensitive' } },
          { email: { contains: input.search, mode: 'insensitive' } },
        ],
      } : {}),
    };
    // 23/09: 'manual_active' (cortesia/liberacao manual) e' um grupo PROPRIO, separado de
    // 'active'/'grace' (pagamento de verdade via Asaas/RevenueCat) — ver mesma correcao no filtro
    // do admin (page.tsx paymentGroupOf). 'pending'/'canceled' nunca aparecem aqui (baseStudentWhere
    // ja os exclui), entao nao tem grupo pra eles neste endpoint.
    const paymentGroupWhere: Prisma.UserWhereInput =
      input.paymentGroup === 'confirmed' ? { subscriptionStatus: { in: [...CONFIRMED_STATUSES] } }
      : input.paymentGroup === 'courtesy' ? { subscriptionStatus: COURTESY_STATUS }
      : input.paymentGroup === 'overdue' ? { subscriptionStatus: OVERDUE_STATUS }
      : {};
    const studentWhere: Prisma.UserWhereInput = { ...baseStudentWhere, ...paymentGroupWhere };
    // allStudentsWhere: a MESMA populacao de baseStudentWhere, mas sem o filtro de busca — usada nos
    // totais gerais que nunca devem mudar so' porque o treinador digitou algo na busca (totalStudents,
    // e os planos ativos/criados-nesta-semana abaixo).
    const allStudentsWhere: Prisma.UserWhereInput = {
      role: 'student',
      isTestAccount: false,
      subscriptionStatus: { notIn: ['pending', 'canceled'] },
      ...(input.includeArchived ? {} : { accountStatus: { not: 'archived' } }),
    };
    const weekStart = coachWeekStart(new Date());
    const weekEnd = addDays(weekStart, 6);
    weekEnd.setUTCHours(23, 59, 59, 999);
    // Regra de semanas de Elton (05/11/2026): os cartoes SEMANAIS somados entre alunas (treinos propostos/feitos, aderencia, programas novos) usam a ultima semana corrida ENCERRADA
    // (segunda a domingo); a semana atual fica sempre de fora. A coluna "Treino" de cada aluna (plano da semana dela) segue usando weekStart acima.
    const closedWeekStart = addDays(weekStart, -7);
    const closedWeekEnd = addDays(closedWeekStart, 6);
    closedWeekEnd.setUTCHours(23, 59, 59, 999);
    const closedWeekSessions = { scheduledDate: { gte: closedWeekStart, lte: closedWeekEnd }, plan: { user: allStudentsWhere } } satisfies Prisma.TrainingSessionWhereInput;
    const [allMatching, totalStudents, activePlanUsers, prescribedSessions, eligibleSessions, completedSessions, differentSessions, paymentConfirmed, courtesyAccess, paymentOverdue, paymentPending, plansCreatedThisWeekUsers] = await Promise.all([
      // 23/09: SEM skip/take — antes a lista vinha paginada direto do banco (25 por vez) e os
      // filtros de Treino/Pagamento eram aplicados so' em cima dessa pagina no cliente, entao a
      // contagem exibida (e ate' quem aparecia) ficava restrita a quem coube na pagina, nao ao
      // total real daquela divisao (bug real relatado 23/09: "Treino gerado" mostrava 16 numa
      // pagina e 10 na outra, mas o cabecalho nunca somava). Agora busca TODOS os que batem com
      // studentWhere (pagamento ja filtrado + busca por nome/email), calcula o status de treino de
      // cada um (precisa do plano/sessoes, por isso o include abaixo), e so' DEPOIS filtra por
      // trainingStatus e pagina em memoria. Custo aceitavel no tamanho atual da operacao (dezenas de
      // alunas, nao milhares) — revisitar se a base crescer muito (ver auditoria de escala).
      this.prisma.user.findMany({
      where: studentWhere,
      orderBy: { createdAt: 'desc' },
      include: {
        preferences: true,
        tests: {
          where: { testType: '3km' },
          orderBy: LATEST_TEST_ORDER,
          take: 1,
        },
        // startDate: weekStart e essencial aqui (mesmo bug corrigido em TrainingPlansService.current()
        // em 10/08 — aluna Eduarda): sem esse filtro, um plano "active" da SEMANA PASSADA (que so
        // fica active ate a propria aluna gerar a nova semana pelo botao) aparecia como "Acesso
        // liberado" na coluna Treino, escondendo que a semana atual dela nem foi gerada ainda.
        plans: {
          where: { status: 'active', startDate: weekStart },
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: { sessions: { orderBy: { scheduledDate: 'asc' }, include: { completion: true, executionLinks: ACTIVE_LINK_DISTANCE_INCLUDE } } },
        },
        billingSubscription: true,
        // Conta TODOS os planos (ativo ou arquivado) — usado so pra saber se a aluna ja teve
        // algum plano gerado alguma vez, pra distinguir "nunca teve nada" de "esta entre semanas,
        // aguardando tocar o botao de gerar" no status exibido (ver statusFromSummary).
        _count: { select: { plans: true } },
      },
      }),
      this.prisma.user.count({ where: allStudentsWhere }),
      // 24/09: BUG REAL corrigido — "43 programas ativos" com so' 40 alunos. Esta query nao tinha
      // NENHUM filtro ligando o TrainingPlan a' mesma populacao de "aluno" usada no resto do
      // dashboard: contava TrainingPlan com status active de QUALQUER usuario (inclusive
      // arquivado/cancelado/pendente, ou ate' um plano orfao de conta removida). Agora exige que o
      // dono do plano esteja na mesma populacao de allStudentsWhere.
      this.prisma.trainingPlan.findMany({ where: { status: 'active', user: allStudentsWhere }, distinct: ['userId'], select: { userId: true } }),
      // A semana encerrada pode ter sessoes em programa ja arquivado (regeracao): conta a sessao se o programa e' ativo OU se ela tem feedback registrado (mesmo criterio da evolucao semanal).
      this.prisma.trainingSession.count({ where: { ...closedWeekSessions, OR: [{ plan: { status: 'active' } }, { completion: { isNot: null } }] } }),
      this.prisma.trainingSession.count({ where: { ...closedWeekSessions, OR: [{ plan: { status: 'active' } }, { completion: { isNot: null } }] } }),
      this.prisma.workoutCompletion.count({ where: { status: { in: ['done', 'adjusted'] }, session: closedWeekSessions } }),
      this.prisma.workoutCompletion.count({ where: { status: 'adjusted', session: closedWeekSessions } }),
      this.prisma.user.count({ where: { ...baseStudentWhere, subscriptionStatus: { in: [...CONFIRMED_STATUSES] } } }),
      this.prisma.user.count({ where: { ...baseStudentWhere, subscriptionStatus: COURTESY_STATUS } }),
      this.prisma.user.count({ where: { ...baseStudentWhere, subscriptionStatus: OVERDUE_STATUS } }),
      this.prisma.user.count({ where: { ...baseStudentWhere, subscriptionStatus: PENDING_STATUS } }),
      this.prisma.trainingPlan.findMany({ where: { createdAt: { gte: closedWeekStart, lte: closedWeekEnd }, user: allStudentsWhere }, distinct: ['userId'], select: { userId: true } }),
    ]);

    // Cartao "Alunas de teste" (05/11/2026): so' a contagem; essas contas ficam fora de todas as outras.
    const testAccountsCount = await this.prisma.user.count({ where: { role: 'student', isTestAccount: true } });

    const stravaConnections = await this.prisma.stravaConnection.findMany({
      where: { userId: { in: allMatching.map((student) => student.id) } },
      select: { userId: true, updatedAt: true },
    });
    const stravaConnectionByUserId = new Map(stravaConnections.map((connection) => [connection.userId, connection]));

    const allRows = allMatching.map((student) => {
      const plan = student.plans[0] ?? null;
      const summary = plan ? summarizeSessions(plan.sessions) : emptySummary();
      const stravaConnection = stravaConnectionByUserId.get(student.id);
      return {
        id: student.id,
        studentCode: formatStudentCode(student.studentCode),
        name: student.name,
        email: student.email,
        goal: student.preferences?.mainGoal ?? 'Objetivo nao informado',
        planName: plan?.name ?? 'Sem programa ativo',
        adherencePercent: summary.adherencePercent,
        completedSessions: summary.completedSessions,
        prescribedSessions: summary.prescribedSessions,
        eligibleSessions: summary.eligibleSessions,
        differentSessions: summary.differentSessions,
        missedSessions: summary.missedSessions,
        prescribedKm: summary.prescribedKm,
        completedKm: summary.completedKm,
        lastThreeKm: student.tests[0]?.totalSeconds ? formatDuration(student.tests[0].totalSeconds) : 'Sem teste',
        status: statusFromSummary(summary, student.subscriptionStatus, student._count.plans > 0, student.lastPlanGenerationFailedAt),
        accountStatus: student.accountStatus,
        subscriptionStatus: student.subscriptionStatus,
        subscriptionManualOverride: student.subscriptionManualOverride,
        billingNextChargeAt: student.billingSubscription?.nextChargeAt ?? null,
        billingProviderStatus: student.billingSubscription?.providerStatus ?? null,
        billingLastSyncAt: student.billingSubscription?.updatedAt ?? null,
        stravaConnected: Boolean(stravaConnection),
        stravaLastSyncAt: stravaConnection?.updatedAt ?? null,
      };
    });

    // trainingStatus so' existe calculado (statusFromSummary), entao o filtro por ele so' pode
    // acontecer depois de montar allRows — nao da pra empurrar pro Prisma como o pagamento.
    const filteredRows = input.trainingStatus
      ? allRows.filter((row) => row.status === input.trainingStatus)
      : allRows;
    const pagedRows = filteredRows.slice((input.page - 1) * input.pageSize, input.page * input.pageSize);
    // Foto de perfil: so' a VERSAO (para o painel buscar/atualizar o cache); os bytes nunca vao na listagem.
    const photoRows = pagedRows.length > 0 ? await this.prisma.userProfilePhoto.findMany({ where: { userId: { in: pagedRows.map((row) => row.id) } }, select: { userId: true, updatedAt: true } }) : [];
    const photoVersionByUser = new Map(photoRows.map((row) => [row.userId, row.updatedAt.toISOString()]));
    const pageRows = pagedRows.map((row) => ({ ...row, photoUpdatedAt: photoVersionByUser.get(row.id) ?? null }));

    return {
      totals: {
        students: totalStudents,
        activePlans: activePlanUsers.length,
        prescribedSessions,
        eligibleSessions,
        completedSessions,
        differentSessions,
        adherencePercent: eligibleSessions ? Math.round((completedSessions / eligibleSessions) * 100) : 0,
        paymentConfirmed,
        courtesyAccess,
        paymentOverdue,
        paymentPending,
        plansCreatedThisWeek: plansCreatedThisWeekUsers.length,
        testAccounts: testAccountsCount,
        // semana corrida encerrada a que os cartoes semanais se referem (segunda e domingo, AAAA-MM-DD)
        week: { start: closedWeekStart.toISOString().slice(0, 10), end: closedWeekEnd.toISOString().slice(0, 10) },
      },
      students: pageRows,
      pagination: {
        page: input.page,
        pageSize: input.pageSize,
        // 23/09: total real da divisao filtrada (Treino + Pagamento juntos), nao mais so' quem
        // coube na pagina. Ver comentario grande la em cima, no findMany sem skip/take.
        totalItems: filteredRows.length,
        totalPages: Math.max(Math.ceil(filteredRows.length / input.pageSize), 1),
      },
    };
  }

  // 18/08: pedido explicito do treinador apos o caso real de um cadastro fantasma ("Daiana",
  // criou login e sumiu) aparecer misturada na lista de "alunos" como se fosse uma aluna de
  // verdade. Quem nunca pagou (nem recebeu cortesia) e' PROSPECTO, nunca aluno — vive numa lista
  // separada, com nivel de interesse baseado no que a pessoa realmente fez ate agora (nao em
  // suposicao): nao respondeu nada / entrevista em andamento / entrevista concluida mas ainda sem
  // pagamento / entrevista concluida + cobranca ja gerada, so falta pagar (o nivel mais quente).
  // 04/09: gerenciada pelo proprio treinador no admin (sem precisar de deploy de codigo pra cada
  // testador novo) — ver createCheckout em billing.service.ts, que consulta essa tabela antes de
  // gerar qualquer cobranca real. Quem ja e assinante pagante nao e afetado (createCheckout so
  // aplica a cortesia se a assinatura ainda nao estiver ativa).
  // 04/09: alem da lista, mostra o status real de cada um — sem isso o treinador nao tinha como
  // saber quem realmente abriu o app e foi liberado como testador (so via Play Console, que so
  // sabe quem aceitou o convite de teste, nao o que aconteceu dentro do nosso sistema).
  async listFreeTesterEmails() {
    const prisma = this.prisma as any;
    const entries = await prisma.freeTesterEmail.findMany({ orderBy: { createdAt: 'desc' } });
    if (!entries.length) return entries;

    const emails = entries.map((entry: { email: string }) => entry.email);
    const users = await this.prisma.user.findMany({
      where: { email: { in: emails } },
      select: { email: true, subscriptionStatus: true, subscriptionProvider: true, studentCode: true, createdAt: true },
    });
    const byEmail = new Map(users.map((user) => [user.email.toLowerCase(), user]));

    return entries.map((entry: { email: string; [key: string]: unknown }) => {
      const user = byEmail.get(entry.email);
      let status: string;
      if (!user) status = 'Ainda nao criou conta';
      else if (user.subscriptionStatus === 'manual_active') status = 'Liberado como testador gratuito';
      else if (['active', 'grace'].includes(user.subscriptionStatus)) status = 'Ja e aluna pagante (nao afetada pela cortesia)';
      else status = 'Conta criada, ainda nao tentou assinar';
      return { ...entry, accountStatus: status, studentCode: user?.studentCode ?? null };
    });
  }

  async addFreeTesterEmail(email: string, note?: string) {
    const normalized = email.trim().toLowerCase();
    if (!normalized || !normalized.includes('@')) throw new BadRequestException('E-mail invalido.');
    const prisma = this.prisma as any;
    return prisma.freeTesterEmail.upsert({
      where: { email: normalized },
      create: { email: normalized, note: note?.trim() || null },
      update: { note: note?.trim() || null },
    });
  }

  async removeFreeTesterEmail(id: string) {
    const prisma = this.prisma as any;
    try {
      await prisma.freeTesterEmail.delete({ where: { id } });
    } catch (error) {
      // So ignora "ja nao existe" (idempotente) — qualquer outro erro real (banco fora do ar,
      // etc.) sobe de verdade, sem mentir "removido" pro treinador quando na verdade falhou.
      if ((error as { code?: string })?.code !== 'P2025') throw error;
    }
    return { ok: true };
  }

  async prospects() {
    const rows = await this.prisma.user.findMany({
      // 09/11/2026 (caso Renatha, regra de Elton "nada oculto"): quem NUNCA foi aluna (sem studentCode) e teve a assinatura removida/cancelada ('canceled') some das tres listas (principal exclui canceled,
      // Ex-alunos exige studentCode). Ela continua prospecto: entra aqui em vez de desaparecer.
      where: { role: 'student', isTestAccount: false, accountStatus: { not: 'archived' }, OR: [{ subscriptionStatus: 'pending' }, { subscriptionStatus: 'canceled', studentCode: null }] },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
        onboardingInterview: { select: { quickIntakeCompletedAt: true, currentStep: true, answers: true } },
        billingSubscription: { select: { checkoutUrl: true } },
      },
    });

    const levelRank: Record<'quente' | 'morno' | 'frio', number> = { quente: 0, morno: 1, frio: 2 };

    const withLevel = rows.map((row) => {
      // 18/08 (Bloco 2): "completou a entrevista" ANTES de pagar agora significa completou as 5
      // perguntas rapidas — a entrevista detalhada roda depois do pagamento, entao um prospecto
      // (ainda 'pending') nunca chega a ter completedAt preenchido.
      const { level, levelLabel } = computeProspectLevel({
        interviewCurrentStep: row.onboardingInterview?.currentStep,
        interviewAnswers: row.onboardingInterview?.answers,
        interviewCompletedAt: row.onboardingInterview?.quickIntakeCompletedAt,
        hasCheckoutUrl: Boolean(row.billingSubscription?.checkoutUrl),
      });
      // 15/10/2026 (pedido de Elton): etapa em que o prospecto parou, para filtrar a lista e casar com os graficos.
      // checkout = cobranca gerada e nao paga; interview = respondeu as perguntas iniciais; signup = so criou a conta.
      const stage: 'signup' | 'interview' | 'checkout' = row.billingSubscription?.checkoutUrl ? 'checkout' : row.onboardingInterview?.quickIntakeCompletedAt ? 'interview' : 'signup';
      return { id: row.id, name: row.name, email: row.email, createdAt: row.createdAt, level, levelLabel, stage };
    });

    withLevel.sort((a, b) => levelRank[a.level] - levelRank[b.level] || b.createdAt.getTime() - a.createdAt.getTime());

    return {
      totals: {
        total: withLevel.length,
        quente: withLevel.filter((p) => p.level === 'quente').length,
        morno: withLevel.filter((p) => p.level === 'morno').length,
        frio: withLevel.filter((p) => p.level === 'frio').length,
        byStage: {
          signup: withLevel.filter((p) => p.stage === 'signup').length,
          interview: withLevel.filter((p) => p.stage === 'interview').length,
          checkout: withLevel.filter((p) => p.stage === 'checkout').length,
        },
      },
      prospects: withLevel,
    };
  }

  // 27/08: pedido do treinador — lista separada de ex-alunas (quem ja pagou pelo menos uma vez e
  // depois cancelou), distinta tanto da lista operacional (so' quem tem acesso hoje) quanto de
  // Prospectos (so' quem NUNCA pagou). Sem isso, uma aluna que cancelava desaparecia do painel
  // inteiro sem deixar rastro nenhum.
  async exStudents() {
    const rows = await this.prisma.user.findMany({
      // studentCode: not null garante que so' entra aqui quem realmente chegou a ser aluna (pago
      // ou cortesia liberada pelo treinador) alguma vez — sem essa trava, um cadastro fantasma que
      // nunca pagou (subscriptionStatus vira 'canceled' se alguem chamar cancel() nele, sem nunca
      // ter tido assinatura de verdade) apareceria aqui como se fosse uma ex-aluna real.
      where: { role: 'student', isTestAccount: false, accountStatus: { not: 'archived' }, subscriptionStatus: 'canceled', studentCode: { not: null } },
      orderBy: { subscriptionUpdatedAt: 'desc' },
      select: {
        id: true,
        name: true,
        email: true,
        studentCode: true,
        createdAt: true,
        subscriptionUpdatedAt: true,
        subscriptionCancelRequestedAt: true,
        preferences: { select: { mainGoal: true } },
      },
    });

    return {
      total: rows.length,
      exStudents: rows.map((row) => ({
        id: row.id,
        studentCode: formatStudentCode(row.studentCode),
        name: row.name,
        email: row.email,
        goal: row.preferences?.mainGoal ?? 'Objetivo nao informado',
        studentSince: row.createdAt,
        canceledAt: row.subscriptionUpdatedAt,
        // Cadastro ate cancelar, nao "tempo pagando" — nao existe hoje um campo com a data do 1o
        // pagamento pra medir isso com precisao (quem demorou pra assinar depois de se cadastrar
        // teria esse numero inflado). Nomeado explicitamente pra nao afirmar o que nao mede.
        daysSinceSignup: Math.round((row.subscriptionUpdatedAt.getTime() - row.createdAt.getTime()) / 86400000),
        // subscriptionCancelRequestedAt: marcado direto por cancel() (aluna, no app) ou pelo
        // webhook do RevenueCat (evento CANCELLATION, loja) — nunca sobrescrito por sync
        // automatico, diferente do antigo criterio (billingSubscription.providerStatus) que se
        // apagava sozinho no proximo sync. null = assinatura caiu sozinha, ninguem pediu
        // (ex: varias tentativas de cobranca falharam ate o Asaas desistir).
        selfRequested: row.subscriptionCancelRequestedAt !== null,
      })),
    };
  }

  // Levantamento do funil de conversao (pedido do treinador 2026-08-05, apos perceber que muitos
  // cadastros completam a entrevista mas nunca pagam, e outros nem completam a entrevista).
  // So leitura, nenhuma chamada de IA — cruza User + OnboardingInterview + subscriptionStatus.
  async signupFunnel() {
    const studentWhere: Prisma.UserWhereInput = { role: 'student', isTestAccount: false, accountStatus: { not: 'archived' } };
    const students = await this.prisma.user.findMany({
      where: studentWhere,
      select: {
        id: true,
        name: true,
        email: true,
        studentCode: true,
        createdAt: true,
        subscriptionStatus: true,
        subscriptionUpdatedAt: true,
        subscriptionManualOverride: true,
        onboardingInterview: { select: { completedAt: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const daysBetween = (from: Date, to: Date) => Math.round((to.getTime() - from.getTime()) / 86400000);
    const average = (values: number[]) => (values.length ? Math.round((values.reduce((total, value) => total + value, 0) / values.length) * 10) / 10 : null);
    const now = new Date();

    const neverStartedInterview = students.filter((student) => !student.onboardingInterview?.completedAt);
    // Cortesia/liberacao manual (subscriptionManualOverride) NAO conta como "pagou" pra esse
    // levantamento — o objetivo aqui e medir conversao de pagamento real, nao acesso liberado.
    const paid = students.filter((student) => hasSubscriptionAccess(student.subscriptionStatus) && !student.subscriptionManualOverride);
    const completedInterviewNoPayment = students.filter(
      (student) => student.onboardingInterview?.completedAt && !hasSubscriptionAccess(student.subscriptionStatus),
    );

    const daysSignupToInterview = students
      .filter((student): student is typeof student & { onboardingInterview: { completedAt: Date } } => Boolean(student.onboardingInterview?.completedAt))
      .map((student) => daysBetween(student.createdAt, student.onboardingInterview.completedAt));
    const daysInterviewToPayment = paid
      .filter((student): student is typeof student & { onboardingInterview: { completedAt: Date } } => Boolean(student.onboardingInterview?.completedAt))
      .map((student) => daysBetween(student.onboardingInterview.completedAt, student.subscriptionUpdatedAt));

    return {
      totals: {
        totalStudents: students.length,
        neverStartedOrFinishedInterview: neverStartedInterview.length,
        completedInterviewNoPayment: completedInterviewNoPayment.length,
        paid: paid.length,
      },
      averages: {
        // Aproximado: subscriptionUpdatedAt e a ultima mudanca de status, nao um historico
        // completo — pra quem esta pagando hoje e nunca teve outra mudanca depois, isso reflete
        // bem o momento da confirmacao do pagamento.
        diasCadastroAteEntrevista: average(daysSignupToInterview),
        diasEntrevistaAtePagamento: average(daysInterviewToPayment),
      },
      completedInterviewNoPaymentList: completedInterviewNoPayment
        .slice()
        .sort((a, b) => (a.onboardingInterview?.completedAt?.getTime() ?? 0) - (b.onboardingInterview?.completedAt?.getTime() ?? 0))
        .map((student) => ({
          id: student.id,
          studentCode: formatStudentCode(student.studentCode),
          name: student.name,
          email: student.email,
          interviewCompletedAt: student.onboardingInterview?.completedAt ?? null,
          diasDesdeAEntrevista: student.onboardingInterview?.completedAt ? daysBetween(student.onboardingInterview.completedAt, now) : null,
        })),
      neverStartedInterviewList: neverStartedInterview
        .slice()
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
        .map((student) => ({
          id: student.id,
          studentCode: formatStudentCode(student.studentCode),
          name: student.name,
          email: student.email,
          createdAt: student.createdAt,
          diasDesdeOCadastro: daysBetween(student.createdAt, now),
        })),
    };
  }

  // 15/10/2026 (pedido de Elton, submenu Prospectos): series DIARIAS do interesse, para graficos com media movel. Somente leitura.
  // accessed = sessoes que abriram o app e (na janela) nao criaram conta; signups = contas criadas; interview = entrevista rapida
  // concluida; checkout = cobranca gerada por quem segue pendente e nunca pagou. Quem pagou vira aluna e sai desta visao.
  // Dia = dia do calendario em Sao Paulo.
  async prospectsSeries(input: { days?: number }) {
    const requested = Number.isFinite(input.days) ? Math.floor(input.days as number) : 90;
    const days = Math.min(Math.max(requested, 7), 365);
    const dayKey = (date: Date) => date.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    const today = dayKey(new Date());
    const dates: string[] = [];
    for (let offset = days - 1; offset >= 0; offset -= 1) {
      const date = new Date(`${today}T12:00:00.000Z`);
      date.setUTCDate(date.getUTCDate() - offset);
      dates.push(date.toISOString().slice(0, 10));
    }
    const since = new Date(`${dates[0]}T00:00:00-03:00`);
    const [users, interviews, checkouts, sessionEvents] = await Promise.all([
      this.prisma.user.findMany({ where: { ...STUDENT_METRICS_POPULATION, createdAt: { gte: since } }, select: { createdAt: true } }),
      this.prisma.onboardingInterview.findMany({ where: { quickIntakeCompletedAt: { gte: since }, user: STUDENT_METRICS_POPULATION }, select: { quickIntakeCompletedAt: true } }),
      this.prisma.billingSubscription.findMany({
        where: { createdAt: { gte: since }, checkoutUrl: { not: null }, firstPaidAt: null, user: { ...STUDENT_METRICS_POPULATION, subscriptionStatus: PENDING_STATUS } },
        select: { createdAt: true },
      }),
      this.prisma.funnelEvent.groupBy({
        by: ['sessionId', 'event'],
        where: { event: { in: ['app_opened', 'signup_completed'] }, createdAt: { gte: since } },
        _min: { createdAt: true },
      }),
    ]);

    const index = new Map(dates.map((date, position) => [date, position]));
    const empty = () => dates.map(() => 0);
    const series = { accessed: empty(), signups: empty(), interview: empty(), checkout: empty() };
    const add = (target: number[], date: Date | null | undefined) => {
      if (!date) return;
      const position = index.get(dayKey(date));
      if (position !== undefined) target[position] += 1;
    };
    users.forEach((row) => add(series.signups, row.createdAt));
    interviews.forEach((row) => add(series.interview, row.quickIntakeCompletedAt));
    checkouts.forEach((row) => add(series.checkout, row.createdAt));
    const signedUpSessions = new Set(sessionEvents.filter((row) => row.event === 'signup_completed').map((row) => row.sessionId));
    sessionEvents
      .filter((row) => row.event === 'app_opened' && !signedUpSessions.has(row.sessionId))
      .forEach((row) => add(series.accessed, row._min.createdAt));

    return {
      days,
      dates,
      series,
      totals: Object.fromEntries(Object.entries(series).map(([key, values]) => [key, values.reduce((sum, value) => sum + value, 0)])),
      note: 'Contagem por dia (horário de São Paulo). "Só acessaram" são sessões do app sem cadastro, não pessoas. Quem pagou vira aluna e sai desta visão.',
    };
  }

  // 15/10/2026 (Fase 6 do plano de revitalizacao): visao "Programas e IA" para o treinador acompanhar a IA. Somente leitura,
  // so contagens e listas do que ja esta gravado (programas, travas de geracao, decisoes da IA, diretrizes, reavaliacoes).
  // Nenhum limite ou veredito: mostra o que existe e deixa a leitura para o treinador.
  async aiOverview() {
    const now = Date.now();
    const weekAgo = new Date(now - 7 * 86400000);
    const monthAgo = new Date(now - 30 * 86400000);
    const withAccess = { ...STUDENT_METRICS_POPULATION, subscriptionStatus: { in: [...CONFIRMED_STATUSES, COURTESY_STATUS] } };
    const [accessUsers, recentPlans, locks, decisions, activeDirectives, newDirectives, openReassessments] = await Promise.all([
      this.prisma.user.findMany({
        where: withAccess,
        select: { id: true, name: true, studentCode: true, plans: { where: { status: { in: ['active', 'scheduled'] } }, select: { id: true } } },
      }),
      this.prisma.trainingPlan.findMany({ where: { createdAt: { gte: weekAgo }, user: STUDENT_METRICS_POPULATION }, select: { userId: true, createdAt: true, generatedBy: true } }),
      this.prisma.trainingPlanGenerationLock.findMany({ select: { userId: true, startedAt: true } }),
      this.prisma.prescriptionDecision.findMany({ where: { createdAt: { gte: weekAgo } }, select: { kind: true, traceStatus: true } }),
      this.prisma.studentDirective.count({ where: { active: true, user: STUDENT_METRICS_POPULATION } }),
      this.prisma.studentDirective.count({ where: { createdAt: { gte: monthAgo }, user: STUDENT_METRICS_POPULATION } }),
      this.prisma.reassessment.findMany({ where: { completedAt: null, user: STUDENT_METRICS_POPULATION }, select: { userId: true, createdAt: true, user: { select: { name: true, studentCode: true } } }, orderBy: { createdAt: 'asc' }, take: 50 }),
    ]);

    const withoutProgram = accessUsers.filter((user) => user.plans.length === 0).map((user) => ({ id: user.id, studentCode: formatStudentCode(user.studentCode), name: user.name }));
    const plansPerUser = new Map<string, number>();
    const byGenerator: Record<string, number> = {};
    const perDay: Record<string, number> = {};
    for (const plan of recentPlans) {
      plansPerUser.set(plan.userId, (plansPerUser.get(plan.userId) ?? 0) + 1);
      byGenerator[plan.generatedBy] = (byGenerator[plan.generatedBy] ?? 0) + 1;
      const day = plan.createdAt.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
      perDay[day] = (perDay[day] ?? 0) + 1;
    }
    const traceCounts: Record<string, number> = { complete: 0, partial: 0, absent: 0 };
    const kindCounts: Record<string, number> = {};
    for (const decision of decisions) {
      traceCounts[decision.traceStatus] = (traceCounts[decision.traceStatus] ?? 0) + 1;
      kindCounts[decision.kind] = (kindCounts[decision.kind] ?? 0) + 1;
    }
    return {
      generatedAt: new Date(now),
      studentsWithAccess: accessUsers.length,
      withoutProgram: { count: withoutProgram.length, students: withoutProgram },
      generation: {
        programsLast7Days: recentPlans.length,
        studentsWithRegeneration: [...plansPerUser.values()].filter((count) => count >= 2).length,
        byGenerator,
        perDay: Object.entries(perDay).sort(([a], [b]) => (a < b ? -1 : 1)).map(([date, count]) => ({ date, count })),
        runningNow: locks.map((lock) => ({ userId: lock.userId, minutesRunning: Math.max(0, Math.round((now - lock.startedAt.getTime()) / 60000)) })),
      },
      decisionsLast7Days: { total: decisions.length, byTrace: traceCounts, byKind: kindCounts },
      coach: { activeDirectives, directivesCreatedLast30Days: newDirectives },
      openReassessments: {
        count: openReassessments.length,
        students: openReassessments.slice(0, 10).map((row) => ({ studentCode: formatStudentCode(row.user.studentCode), name: row.user.name, daysOpen: Math.max(0, Math.floor((now - row.createdAt.getTime()) / 86400000)) })),
      },
      note: 'Contagens do que está gravado no banco. "Sem programa ativo" considera alunas com acesso (pagantes e cortesias) sem programa ativo ou agendado. Nenhum limite ou alerta automático: a leitura é sua.',
    };
  }

  // 15/10/2026 (Fase 5 do plano de revitalizacao, decisao de Elton): funil de PESSOAS lido do banco, nao de sessoes de
  // evento. Cada pessoa cadastrada no periodo e' contada uma vez, na etapa mais avancada que alcancou; "alcancou"
  // inclui etapas posteriores (quem pagou conta como quem fez a entrevista), entao o funil nunca cresce de uma etapa
  // para a seguinte. Somente leitura. Cortesia (acesso liberado sem pagamento) fica a parte e nunca conta como "pagou".
  async signupFunnelPeople(input: { days?: number }) {
    const days = Number.isFinite(input.days) && (input.days as number) > 0 ? Math.min(Math.floor(input.days as number), 3650) : 0;
    const since = days ? new Date(Date.now() - days * 86400000) : null;
    const users = await this.prisma.user.findMany({
      where: { ...STUDENT_METRICS_POPULATION, ...(since ? { createdAt: { gte: since } } : {}) },
      select: {
        id: true,
        name: true,
        studentCode: true,
        createdAt: true,
        subscriptionStatus: true,
        onboardingInterview: { select: { quickIntakeCompletedAt: true, completedAt: true } },
        billingSubscription: { select: { checkoutUrl: true, firstPaidAt: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const STAGES = [
      { key: 'signup', label: 'Criou a conta' },
      { key: 'interview', label: 'Fez o cadastro (aguardando pagamento)' },
      { key: 'checkout', label: 'Recebeu a cobrança' },
      { key: 'paid', label: 'Pagou' },
    ] as const;
    const now = Date.now();
    const stoppedAt: Record<string, Array<{ id: string; studentCode: string; name: string; daysSinceSignup: number; status: string }>> = { signup: [], interview: [], checkout: [], paid: [] };
    const reached = [0, 0, 0, 0];
    let courtesy = 0;
    for (const user of users) {
      const isCourtesy = user.subscriptionStatus === COURTESY_STATUS;
      if (isCourtesy) { courtesy += 1; continue; }
      const paid = user.billingSubscription?.firstPaidAt != null || (CONFIRMED_STATUSES as readonly string[]).includes(user.subscriptionStatus ?? '') || user.subscriptionStatus === OVERDUE_STATUS;
      const checkout = paid || Boolean(user.billingSubscription?.checkoutUrl);
      const interview = checkout || user.onboardingInterview?.quickIntakeCompletedAt != null || user.onboardingInterview?.completedAt != null;
      const stage = paid ? 3 : checkout ? 2 : interview ? 1 : 0;
      for (let index = 0; index <= stage; index += 1) reached[index] += 1;
      stoppedAt[STAGES[stage].key].push({
        id: user.id,
        studentCode: formatStudentCode(user.studentCode),
        name: user.name,
        daysSinceSignup: Math.max(0, Math.floor((now - user.createdAt.getTime()) / 86400000)),
        status: user.subscriptionStatus ?? 'desconhecido',
      });
    }
    const first = reached[0] || 1;
    return {
      days: days || null,
      since,
      stages: STAGES.map((stage, index) => ({ key: stage.key, label: stage.label, count: reached[index], percentOfSignups: reached[0] ? Math.round((reached[index] / first) * 100) : null })),
      stoppedAt,
      courtesy,
      note: 'Pessoas cadastradas no período, contadas uma vez na etapa mais avançada que alcançaram. Quem tem cortesia fica de fora do funil. "Pagou" usa o primeiro pagamento confirmado e, para contas antigas sem essa data, o status atual de assinatura.',
    };
  }

  async student(studentId: string) {
    await this.assertStudent(studentId);
    // Deteccao pura (nenhuma escrita, nenhuma chamada de IA) — so pra AVISAR o treinador se o
    // plano deste aluno esta desatualizado (teste novo, rotina mudou, nivel de dor elevado). A
    // decisao de gerar e sempre dele, pelo botao "Refazer nova semana" — nunca automatica so por
    // ter aberto esta pagina. Erro aqui nunca pode impedir o resto da pagina de carregar.
    const planFreshness = await this.trainingPlans.checkPlanFreshness(studentId).catch((error) => {
      this.logger.warn(`checkPlanFreshness falhou para o aluno ${studentId} (nao bloqueante): ${(error as Error).message}`);
      return { needsUpdate: false, reason: null };
    });
    // 19/10/2026: leitura PURA da trava de geracao (a mesma que generateWeek cria e apaga) — o painel mostra 'gerando...' mesmo que a geracao tenha sido
    // disparada pelo aluno ou antes de recarregar a pagina. Trava mais velha que o teto de uma geracao (10 min) e' tratada como morta.
    const generationLock = await this.prisma.trainingPlanGenerationLock.findUnique({ where: { userId: studentId } }).catch(() => null);
    const generationInProgress = Boolean(generationLock && Date.now() - generationLock.startedAt.getTime() < 10 * 60 * 1000);
    const routineState = await readRoutineState(this.prisma, studentId);
    const scheduleRow = await this.prisma.studentScheduleContext?.findUnique({ where: { userId: studentId } });
    const strengthSplitRaw = await this.prisma.weeklyRoutineState.findUnique({ where: { userId: studentId }, select: { strengthSplit: true } });
    const student = await (this.prisma.user as any).findFirstOrThrow({
      where: { id: studentId, role: 'student' },
      include: {
        onboardingInterview: true,
        healthProfile: true,
        preferences: true,
        availability: { orderBy: { weekday: 'asc' } },
        tests: {
          where: { testType: '3km' },
          orderBy: LATEST_TEST_ORDER,
          take: 3,
        },
        plans: {
          orderBy: { createdAt: 'desc' },
          // 10/09: ampliado de 8 para 16 semanas para cobrir ~4 meses de histórico nos gráficos do admin.
          take: 16,
          include: { sessions: { orderBy: { scheduledDate: 'asc' }, include: { completion: true, executionLinks: ACTIVE_LINK_DISTANCE_INCLUDE } } },
        },
        coachReports: { orderBy: { createdAt: 'desc' }, take: 20 },
        reassessments: {
          where: { completedAt: { not: null } },
          orderBy: { completedAt: 'desc' },
          take: 5,
        },
        targetRaces: { orderBy: { raceDate: 'asc' } },
        billingSubscription: true,
      },
    });

    const plan = student.plans.find((item: any) => item.status === 'active') ?? student.plans[0] ?? null;
    const observations = await this.prisma.studentObservation.findMany({ where: { userId: studentId }, orderBy: { createdAt: 'desc' }, take: 30 });
    const summary = plan ? summarizeSessions(plan.sessions) : emptySummary();
    const uniqueHistory = Array.from(
      student.plans.reduce((plans: Map<string, any>, historyPlan: any) => {
        const weekKey = historyPlan.startDate.toISOString().slice(0, 10);
        if (!plans.has(weekKey)) plans.set(weekKey, historyPlan);
        return plans;
      }, new Map<string, any>()).values(),
    ) as any[];

    return {
      id: student.id,
      studentCode: formatStudentCode(student.studentCode),
      name: student.name,
      email: student.email,
      phone: student.phone,
      accountStatus: student.accountStatus,
      subscriptionStatus: student.subscriptionStatus,
      subscriptionUpdatedAt: student.subscriptionUpdatedAt,
      subscriptionManualOverride: student.subscriptionManualOverride,
      billing: student.billingSubscription
        ? {
            provider: student.billingSubscription.provider,
            // 10/12/2026: quem paga pela loja nao pode ser lido como cobranca do Asaas no painel (casos Roberta e Silvia).
            paidByStore: student.subscriptionProvider === 'revenuecat',
            renewalCanceled: Boolean(student.subscriptionCancelRequestedAt),
            providerStatus: student.billingSubscription.providerStatus,
            nextChargeAt: student.billingSubscription.nextChargeAt,
            lastSyncAt: student.billingSubscription.updatedAt,
            checkoutUrl: student.billingSubscription.checkoutUrl,
          }
        : null,
      needsUpdate: planFreshness.needsUpdate,
      needsUpdateReason: planFreshness.reason,
      generation: { inProgress: generationInProgress, startedAt: generationInProgress && generationLock ? generationLock.startedAt.toISOString() : null },
      // true exatamente quando o aluno esgotou as tentativas de "Gerar treino da semana" sozinho
      // e voce ja foi avisado por Telegram (ver alertCoachAttemptsExhausted em
      // training-plans.service.ts) — usado so pra decidir se mostra o botao "Liberar mais uma
      // tentativa" no painel; volta a false sozinho quando a semana muda ou voce libera.
      generationBlocked: Boolean(student.generationExhaustedAlertSent),
      observations: observations.map((observation: any) => ({
        id: observation.id,
        content: observation.content,
        active: observation.active,
        createdAt: observation.createdAt,
      })),
      birthDate: student.birthDate,
      heightCm: student.heightCm,
      weightKg: student.weightKg,
      cpf: student.cpf,
      education: student.education,
      address: student.address,
      // 13/11/2026: o que falta do endereco (so' leitura; o painel avisa o treinador). Nunca bloqueia nada.
      addressCheck: addressCompleteness(jsonObject(student.onboardingInterview?.answers)),
      goal: student.preferences?.mainGoal ?? 'Objetivo nao informado',
      targetRaces: student.targetRaces.map((race: any) => ({
        id: race.id,
        name: race.name,
        raceDate: race.raceDate,
        distanceKm: race.distanceKm,
        targetSeconds: race.targetSeconds,
        priority: race.priority,
        status: race.status,
        paceSecondsPerKm: race.targetSeconds && race.distanceKm ? Math.round(race.targetSeconds / race.distanceKm) : null,
        city: race.city ?? null,
        state: race.state ?? null,
        startTime: race.startTime ?? null,
      })),
      interview: student.onboardingInterview ? {
        answers: sanitizeInterviewAnswers(jsonObject(student.onboardingInterview.answers)),
        currentStep: student.onboardingInterview.currentStep,
        completedAt: student.onboardingInterview.completedAt,
        updatedAt: student.onboardingInterview.updatedAt,
      } : null,
      health: {
        sleep: student.healthProfile?.averageSleep ?? 'Nao informado',
        stress: student.healthProfile?.stressLevel ?? 'Nao informado',
        anxiety: student.healthProfile?.anxietyLevel ?? 'Nao informado',
        injuries: student.healthProfile?.previousInjuries ?? 'Nao informado',
        healthProblems: student.healthProfile?.healthProblems ?? 'Nao informado',
        medications: student.healthProfile?.medications ?? 'Nao informado',
      },
      preferences: {
        preferredModalities: student.preferences?.preferredModalities ?? [],
        otherModalities: student.preferences?.otherModalities ?? [],
        trainingLocations: student.preferences?.trainingLocations ?? [],
      },
      routine: { configured: routineState.configured, revision: routineState.revision, allRest: routineState.allRest },
      scheduleContext: normalizeScheduleContext(scheduleRow?.data) ?? EMPTY_SCHEDULE_CONTEXT,
      // Preferencia de divisao da musculacao (16/11/2026): so' mostra a resposta da revisao ATUAL da rotina (a mesma regra que vale para a IA); anterior nao vale.
      strengthSplit: (() => { const record = parseStrengthSplitRecord(strengthSplitRaw?.strengthSplit); return record && record.answeredRevision === routineState.revision ? { hasPreference: record.hasPreference, days: record.days, answeredAt: record.answeredAt } : null; })(),
      availability: student.availability.map((day: any) => ({
        weekday: day.weekday,
        noTraining: day.noTraining,
        modalities: day.modalities,
        availableMin: day.availableMin,
        modalityDurations: day.modalityDurations,
      })),
      tests: student.tests.map((test: any) => ({
        date: testDate(test).toISOString(),
        totalSeconds: test.totalSeconds,
        pace: formatPace(test.paceSecondsPerKm),
        vo2max: calculateThreeKmMetrics(test.totalSeconds).vo2maxEstimated,
      })),
      reassessments: student.reassessments.map((reassessment: any) => ({
        completedAt: reassessment.completedAt,
        answers: sanitizeInterviewAnswers(jsonObject(reassessment.answers)),
        evolutionSummary: reassessment.evolutionSummary,
        evolutionWins: reassessment.evolutionWins ?? [],
        evolutionConcerns: reassessment.evolutionConcerns ?? [],
      })),
      plan: plan
        ? {
            id: plan.id,
            // Codigo de rastreio (pedido do treinador 16/08) — numero de controle sequencial
            // dessa prescricao especifica, pra referenciar sem ambiguidade em conversa/suporte.
            planCode: plan.planCode,
            name: plan.name,
            startDate: plan.startDate,
            endDate: plan.endDate,
            recommendation: plan.aiRecommendation,
            methodology: readMethodologySnapshot(plan.inputSnapshot),
            uncoveredRunWeekdays: readUncoveredRunWeekdays(plan.inputSnapshot),
            hasActiveDirective: hasStudentDirective(plan.inputSnapshot),
            summary,
            sessions: plan.sessions.map((session: any) => ({
              id: session.id,
              date: session.scheduledDate,
              weekday: session.weekday,
              movedFrom: movedInfo(session.dateChanges, session.scheduledDate.toISOString().slice(0, 10)),
              isExtra: session.origin === 'device_extra' || session.origin === 'student_extra',
              title: session.title,
              modality: session.modality,
              durationMin: session.durationMin,
              distanceKm: session.distanceKm,
              zone: session.intensityZone,
              pace: session.paceMinSec,
              sessionType: session.sessionType,
              structure: session.structure,
              completionStatus: objectiveExecutionOf(session).linked ? 'done' : (session.completion?.status ?? 'sem_registro'),
              perceivedEffort: session.completion?.perceivedEffort ?? null,
              satisfactionElaboracao: session.completion?.satisfactionElaboracao ?? null,
              satisfaction: session.completion?.satisfaction ?? null,
              satisfactionCapacidade: session.completion?.satisfactionCapacidade ?? null,
              satisfactionCarga: session.completion?.satisfactionCarga ?? null,
              feedback: session.completion?.notes ?? null,
              ...completedMetrics(session),
              completedAt: session.completion?.completedAt ?? null,
              // walkingReasons: motivos de caminhada/parada, multi-select (14/09/2026)
              walkingReasons: session.completion?.details != null && typeof session.completion.details === 'object'
                ? (Array.isArray((session.completion.details as Record<string, unknown>).walkingReasons)
                  ? (session.completion.details as Record<string, unknown>).walkingReasons as string[]
                  : null)
                : null,
              // Feedback v1 — bloco 1: estado pre-treino
              preSleepQuality: session.completion?.preSleepQuality ?? null,
              prePhysicalFatigue: session.completion?.prePhysicalFatigue ?? null,
              preStressLevel: session.completion?.preStressLevel ?? null,
              preMotivation: session.completion?.preMotivation ?? null,
              // Feedback v1 — bloco 2: experiencia
              postWorkoutFeeling: session.completion?.postWorkoutFeeling ?? null,
              postWorkoutMood: session.completion?.details != null && typeof session.completion.details === 'object'
                ? (Number((session.completion.details as Record<string, unknown>).postWorkoutMood) || null)
                : null,
              // Feedback v2 (24/09/2026) — 16 perguntas reestruturadas. Sessoes feedbackVersion 1
              // continuam vindo com estes campos null (nunca foram perguntadas nelas).
              sleepDurationCategory: session.completion?.sleepDurationCategory ?? null,
              sleepScheduleIrregularity: session.completion?.sleepScheduleIrregularity ?? null,
              sleepInterruption: session.completion?.sleepInterruption ?? null,
              sleepDifficulty: session.completion?.sleepDifficulty ?? null,
              preMentalFatigue: session.completion?.preMentalFatigue ?? null,
              executionVsPrescribed: session.completion?.executionVsPrescribed ?? null,
              postPhysicalFatigue: session.completion?.postPhysicalFatigue ?? null,
              postMentalFatigue: session.completion?.postMentalFatigue ?? null,
              emotionalExperienceDuring: session.completion?.emotionalExperienceDuring ?? null,
              mentalStateChangePrePost: session.completion?.mentalStateChangePrePost ?? null,
              // Feedback v1 — bloco 3: dor
              painFlag: session.completion?.painFlag ?? null,
              painTiming: session.completion?.painTiming ?? null,
              feedbackVersion: session.completion?.feedbackVersion ?? null,
              // Campo unico de texto explicativo — "recommendations" foi removido em 07/08 (dois
              // campos so confundiam e gastavam token da IA a toa); sessoes antigas que ainda tem
              // algo la aparecem juntas aqui, num so texto.
              notes: [session.notes, session.recommendations].filter(Boolean).join(' '),
              routineMismatchNote: session.routineMismatchNote,
            })),
          }
        : null,
      reports: student.coachReports.map((report: any) => ({
        id: report.id,
        reportType: report.reportType,
        title: report.title,
        content: report.content,
        createdAt: report.createdAt,
      })),
      history: uniqueHistory.map((historyPlan: any) => ({
        id: historyPlan.id,
        name: historyPlan.name,
        status: historyPlan.status,
        startDate: historyPlan.startDate,
        endDate: historyPlan.endDate,
        summary: summarizeSessions(historyPlan.sessions),
        sessions: historyPlan.sessions.map(mapHistorySession),
      })),
    };
  }

  async coupons() {
    const prisma = this.prisma as any;
    const coupons = await prisma.coupon.findMany({
      orderBy: { createdAt: 'desc' },
      include: { redemptions: { include: { user: { select: { id: true, name: true, email: true, subscriptionStatus: true } } } } },
    });
    return {
      coupons: coupons.map((coupon: any) => ({
        id: coupon.id,
        code: coupon.code,
        name: coupon.name,
        discountPercent: coupon.discountPercent,
        discountType: coupon.discountType,
        discountAmountCents: coupon.discountAmountCents,
        durationMonths: coupon.durationMonths,
        maxRedemptions: coupon.maxRedemptions,
        validFrom: coupon.validFrom,
        validUntil: coupon.validUntil,
        active: coupon.active,
        usageCount: coupon.usageCount,
        createdAt: coupon.createdAt,
        redemptions: coupon.redemptions.map((redemption: any) => ({
          id: redemption.id,
          createdAt: redemption.createdAt,
          status: redemption.status,
          student: redemption.user,
        })),
      })),
    };
  }

  async createCoupon(dto: CouponInput) {
    const code = normalizeCouponCode(dto.code);
    if (!code) throw new BadRequestException('Informe o código do cupom.');
    const conditions = couponConditionsFrom(dto, null);
    const problem = validateDefinition(conditions);
    if (problem) throw new BadRequestException(problem);
    const prisma = this.prisma as any;
    return prisma.coupon.create({ data: { code, name: dto.name?.trim() || code, ...conditions, active: dto.active ?? true } });
  }

  async updateCoupon(couponId: string, dto: Partial<CouponInput>) {
    const prisma = this.prisma as any;
    const current = await prisma.coupon.findUnique({ where: { id: couponId } });
    if (!current) throw new BadRequestException('Cupom não encontrado.');
    const data: Record<string, unknown> = {};
    if (dto.code !== undefined) data.code = normalizeCouponCode(dto.code);
    if (dto.name !== undefined) data.name = dto.name.trim() || normalizeCouponCode(dto.code ?? current.code);
    if (dto.active !== undefined) data.active = dto.active;
    const touchesConditions = ['discountType', 'discountPercent', 'discountAmountCents', 'durationMonths', 'maxRedemptions', 'validFrom', 'validUntil'].some((key) => (dto as Record<string, unknown>)[key] !== undefined);
    if (touchesConditions) {
      const conditions = couponConditionsFrom(dto, current);
      const problem = validateDefinition(conditions);
      if (problem) throw new BadRequestException(problem);
      Object.assign(data, conditions);
    }
    if (!Object.keys(data).length) throw new BadRequestException('Nenhuma alteração informada.');
    return prisma.coupon.update({ where: { id: couponId }, data });
  }

  async finance() {
    const [students, subscriptions, coupons] = await Promise.all([
      this.prisma.user.groupBy({ by: ['subscriptionStatus'], where: STUDENT_METRICS_POPULATION, _count: true }),
      this.prisma.billingSubscription.findMany({ include: { user: { select: { id: true, name: true, email: true, subscriptionStatus: true } } } }),
      (this.prisma as any).coupon.findMany({ include: { redemptions: true } }),
    ]);
    const countByStatus = Object.fromEntries(students.map((item) => [item.subscriptionStatus, item._count]));
    // Fonte canonica unica destes agrupamentos: subscription-groups.util.ts. Antes esta soma
    // (active+grace = "pagando") era reimplementada de forma independente aqui, em dashboard() e em
    // dataBusinessSummary() — risco real de as tres divergirem silenciosamente.
    const paying = CONFIRMED_STATUSES.reduce((total, status) => total + Number(countByStatus[status] ?? 0), 0);
    const courtesy = Number(countByStatus[COURTESY_STATUS] ?? 0);
    const active = paying + courtesy;
    return {
      priceCents: PRICE_PER_STUDENT_CENTS,
      priceLabel: 'R$ 19,90',
      activePlans: active,
      payingPlans: paying,
      courtesyPlans: courtesy,
      pendingPlans: Number(countByStatus[PENDING_STATUS] ?? 0),
      overduePlans: Number(countByStatus[OVERDUE_STATUS] ?? 0),
      canceledPlans: Number(countByStatus.canceled ?? 0),
      estimatedMonthlyRevenueCents: estimatedMrrCents(paying),
      subscriptions: subscriptions.map((item) => ({
        id: item.id,
        provider: item.provider,
        providerStatus: item.providerStatus,
        nextChargeAt: item.nextChargeAt,
        checkoutUrl: item.checkoutUrl,
        student: item.user,
      })),
      coupons: coupons.map((coupon: any) => ({
        id: coupon.id,
        code: coupon.code,
        discountPercent: coupon.discountPercent,
        active: coupon.active,
        usageCount: coupon.usageCount,
        redemptions: coupon.redemptions.length,
      })),
    };
  }

  async generateStudentReport(studentId: string, reportType: string) {
    if (!['technical', 'evolution'].includes(reportType)) {
      throw new BadRequestException('Tipo de relatorio invalido.');
    }
    const detail = await this.student(studentId);
    const content = reportType === 'technical' ? buildTechnicalReportContent(detail) : buildEvolutionReportContent(detail);
    const prisma = this.prisma as any;
    return prisma.coachReport.create({
      data: {
        userId: studentId,
        reportType,
        title: reportType === 'technical' ? 'Prestacao de contas tecnica do agente' : 'Relatorio de evolucao do aluno',
        content: content as Prisma.InputJsonObject,
      },
    });
  }
  // 10/09: calendário de provas — retorna todas as TargetRaces com status em_andamento de todos
  // os alunos, ordenadas por data, com nome e código do aluno para montagem do calendário no admin.
  async racesCalendar() {
    const races = await this.prisma.targetRace.findMany({
      where: { status: 'em_andamento' },
      orderBy: { raceDate: 'asc' },
      include: {
        user: { select: { name: true, studentCode: true } },
      },
    });
    return races.map((r) => ({
      id: r.id,
      studentName: r.user.name,
      studentCode: r.user.studentCode,
      name: r.name,
      raceDate: r.raceDate.toISOString().slice(0, 10),
      distanceKm: r.distanceKm,
      targetSeconds: r.targetSeconds,
      priority: r.priority,
      paceSecondsPerKm:
        r.targetSeconds && r.distanceKm ? Math.round(r.targetSeconds / r.distanceKm) : null,
    }));
  }

  // Retorna perfil menstrual + logs + correlacoes de fase para o painel do treinador (11/09).
  // Disponivel apenas para alunas — o endpoint no controller ja garante isso, mas o servico
  // tambem retorna null graciosamente caso o perfil nao exista.
  async getStudentMenstrualData(studentId: string) {
    await this.assertStudent(studentId);
    const [profile, logs, phase, correlations, overview] = await Promise.all([
      this.menstrualCycle.getProfile(studentId),
      this.menstrualCycle.getLogs(studentId),
      this.menstrualCycle.getEstimatedPhaseContext(studentId),
      this.menstrualCycle.getCorrelations(studentId),
      // 25/09/2026 (evolucao do acompanhamento menstrual) — historico real com inicio/fim/duracao
      // e janela prevista, derivados pela mesma Camada Matematica (nao recalculado aqui).
      this.menstrualCycle.getCycleOverview(studentId),
    ]);
    return { profile, logs, phase, correlations, overview };
  }

  private assertStudent(studentId: string) {
    return this.prisma.user.findFirstOrThrow({
      where: { id: studentId, role: 'student' },
    });
  }

  // ─── Panzeri Data Layer — Fase 1 (read-only) ────────────────────────────────

  async dataGrowthFunnel() {
    const raw = await this.prisma.funnelEvent.groupBy({
      by: ['event'],
      _count: { sessionId: true },
    });
    const counts = Object.fromEntries(raw.map((r) => [r.event, r._count.sessionId]));
    const ordered = [
      'app_opened',
      'signup_started',
      'signup_completed',
      'interview_started',
      'interview_completed',
      'payment_started',
      'payment_completed',
      'first_workout_viewed',
      'first_workout_completed',
    ];
    const funnel = ordered.map((event) => ({ event, count: counts[event] ?? 0 }));
    const known = new Set(ordered);
    const extra = raw.filter((r) => !known.has(r.event)).map((r) => ({ event: r.event, count: r._count.sessionId }));
    return { funnel: [...funnel, ...extra], generatedAt: new Date() };
  }

  async dataGrowthAttribution() {
    const prisma = this.prisma as any;
    const total: number = await this.prisma.user.count({ where: { role: 'student', isTestAccount: false } });
    const allWithAttrib: { acquisitionAttribution: unknown }[] = await prisma.user.findMany({
      where: { role: 'student', isTestAccount: false, acquisitionAttribution: { not: null } },
      select: { acquisitionAttribution: true },
    });
    const attributed = allWithAttrib.length;
    if (attributed === 0) {
      return { available: false, reason: 'Nenhum aluno com acquisitionAttribution registrado ainda.', totalStudents: total, sampleSize: 0 };
    }
    const bySource: Record<string, number> = {};
    for (const u of allWithAttrib) {
      const attr = u.acquisitionAttribution as Record<string, unknown> | null;
      const source = (attr?.source as string) ?? 'desconhecido';
      bySource[source] = (bySource[source] ?? 0) + 1;
    }
    return {
      available: true,
      totalStudents: total,
      sampleSize: attributed,
      bySource: Object.entries(bySource)
        .sort(([, a], [, b]) => (b as number) - (a as number))
        .map(([source, count]) => ({ source, count })),
      generatedAt: new Date(),
    };
  }

  // 15/10/2026: calendario de vencimentos para o painel (somente leitura). BillingSubscription.nextChargeAt guarda
  // o nextDueDate do Asaas ao meio-dia UTC daquele dia, entao a data do vencimento e' o ISO date do proprio valor
  // (mesma regra de billing.service.ts, accessEndsAt) — sem deslocamento de fuso. Alunas pela loja (RevenueCat) nao
  // tem data de vencimento exata no sistema e ficam de fora, sem inventar data. O valor e' o de tabela (R$ 19,90 por
  // aluna), nao o cobrado de fato (cupons e descontos nao sao considerados).
  async financeDueDates(input: { from?: string; to?: string }) {
    const isDay = (value?: string) => Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T12:00:00.000Z`)));
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    const addDays = (day: string, days: number) => {
      const date = new Date(`${day}T12:00:00.000Z`);
      date.setUTCDate(date.getUTCDate() + days);
      return date.toISOString().slice(0, 10);
    };
    const from = isDay(input.from) ? (input.from as string) : today;
    let to = isDay(input.to) ? (input.to as string) : addDays(from, 30);
    if (to < from) to = from;
    const MAX_SPAN_DAYS = 120;
    if (to > addDays(from, MAX_SPAN_DAYS)) to = addDays(from, MAX_SPAN_DAYS);

    const select = {
      nextChargeAt: true,
      user: { select: { id: true, name: true, studentCode: true, subscriptionStatus: true } },
    } as const;
    const [upcoming, overdueRows] = await Promise.all([
      this.prisma.billingSubscription.findMany({
        where: {
          provider: 'asaas',
          nextChargeAt: { gte: new Date(`${from}T00:00:00.000Z`), lte: new Date(`${to}T23:59:59.999Z`) },
          user: { ...STUDENT_METRICS_POPULATION, subscriptionStatus: { in: [...CONFIRMED_STATUSES, OVERDUE_STATUS] } },
        },
        select,
        orderBy: { nextChargeAt: 'asc' },
      }),
      this.prisma.billingSubscription.findMany({
        where: { provider: 'asaas', user: { ...STUDENT_METRICS_POPULATION, subscriptionStatus: OVERDUE_STATUS } },
        select,
        orderBy: { nextChargeAt: 'asc' },
      }),
    ]);

    const toStudent = (row: (typeof upcoming)[number]) => ({
      id: row.user.id,
      studentCode: formatStudentCode(row.user.studentCode),
      name: row.user.name,
      status: row.user.subscriptionStatus,
    });
    const byDay = new Map<string, ReturnType<typeof toStudent>[]>();
    for (const row of upcoming) {
      if (!row.nextChargeAt) continue;
      const day = row.nextChargeAt.toISOString().slice(0, 10);
      byDay.set(day, [...(byDay.get(day) ?? []), toStudent(row)]);
    }
    const days = [...byDay.entries()]
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([date, students]) => ({ date, count: students.length, expectedCents: students.length * PRICE_PER_STUDENT_CENTS, students }));

    // 15/10/2026 (correcao, relato de Elton: "0 dia(s) de atraso" para todas): para quem esta em atraso, nextChargeAt ja e' o
    // PROXIMO vencimento (o Asaas avanca a data), entao nao serve para contar atraso. O inicio do atraso vem do registro de
    // mudancas de status (BillingEvent com nextStatus = 'overdue'). Quem ja estava em atraso antes do registro existir
    // (16/09/2026) so tem o "baseline_snapshot" e fica sem data exata — nunca inventamos.
    const overdueIds = overdueRows.map((row) => row.user.id);
    const overdueEvents = overdueIds.length
      ? await this.prisma.billingEvent.findMany({
          where: { userId: { in: overdueIds }, nextStatus: OVERDUE_STATUS },
          orderBy: { timestamp: 'desc' },
          select: { userId: true, event: true, timestamp: true },
        })
      : [];
    const dayMs = 86400000;
    const todayMs = Date.parse(`${today}T12:00:00.000Z`);
    const spDay = (date: Date) => date.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    const overdueInfo = (userId: string) => {
      const mine = overdueEvents.filter((event) => event.userId === userId);
      const exact = mine.find((event) => event.event !== 'baseline_snapshot');
      if (exact) {
        const since = spDay(exact.timestamp);
        return { overdueSince: since, daysLate: Math.max(0, Math.round((todayMs - Date.parse(`${since}T12:00:00.000Z`)) / dayMs)), precision: 'exata' as const };
      }
      return { overdueSince: null, daysLate: null, precision: (mine.length ? 'antes_do_registro' : 'sem_registro') as 'antes_do_registro' | 'sem_registro' };
    };
    return {
      from,
      to,
      today,
      priceCents: PRICE_PER_STUDENT_CENTS,
      totals: { count: upcoming.length, expectedCents: upcoming.length * PRICE_PER_STUDENT_CENTS },
      days,
      overdueNow: overdueRows.map((row) => ({ ...toStudent(row), ...overdueInfo(row.user.id) })),
      note: 'Vencimentos do Asaas. Alunas que pagam pela loja não têm data de vencimento no sistema e não aparecem. Valor de tabela, sem descontos. Dias de atraso contam a partir do registro de mudança para "atrasado"; para quem já estava atrasada antes de 16/09/2026 a data exata não existe.',
    };
  }

  async dataCustomerSummary() {
    const since30 = new Date();
    since30.setDate(since30.getDate() - 30);

    const [students, sessions, completions] = await Promise.all([
      this.prisma.user.findMany({
        where: { role: 'student', isTestAccount: false },
        select: { id: true, name: true, subscriptionStatus: true },
      }),
      this.prisma.trainingSession.findMany({
        // 22/12/2026: a aderencia conta o treino pelo dia PRESCRITO (o card vai para o dia feito, mas a prescricao ficou no dia original).
        where: { OR: [{ prescribedDate: { gte: since30 } }, { prescribedDate: null, scheduledDate: { gte: since30 } }] },
        select: { id: true, userId: true },
      }),
      this.prisma.workoutCompletion.findMany({
        where: { completedAt: { gte: since30 } },
        select: { userId: true, status: true, completedAt: true, perceivedEffort: true },
      }),
    ]);

    const sessionsByUser: Record<string, number> = {};
    for (const s of sessions) sessionsByUser[s.userId] = (sessionsByUser[s.userId] ?? 0) + 1;

    const compByUser: Record<string, { count: number; last: Date; effortSum: number; effortCount: number }> = {};
    for (const c of completions) {
      if (c.status !== 'done' && c.status !== 'adjusted') continue;
      const e = compByUser[c.userId] ?? { count: 0, last: new Date(0), effortSum: 0, effortCount: 0 };
      e.count += 1;
      if (c.completedAt > e.last) e.last = c.completedAt;
      if (c.perceivedEffort) { e.effortSum += c.perceivedEffort; e.effortCount += 1; }
      compByUser[c.userId] = e;
    }

    const today = new Date();
    const rows = students.map((student) => {
      const prescribed = sessionsByUser[student.id] ?? 0;
      const comp = compByUser[student.id];
      const completed = comp?.count ?? 0;
      const lastCompletedAt = comp ? comp.last : null;
      const daysSinceLast = lastCompletedAt && lastCompletedAt.getTime() > 0
        ? Math.floor((today.getTime() - lastCompletedAt.getTime()) / 86400000)
        : null;
      const avgEffort = comp && comp.effortCount > 0
        ? Math.round((comp.effortSum / comp.effortCount) * 10) / 10
        : null;
      const adherencePct = prescribed > 0 ? Math.round((completed / prescribed) * 100) : null;
      return { id: student.id, name: student.name, subscriptionStatus: student.subscriptionStatus,
        last30Days: { prescribed, completed, adherencePct },
        lastCompletedAt, daysSinceLast, avgPerceivedEffort: avgEffort };
    });

    return { students: rows, generatedAt: new Date() };
  }

  async dataBusinessSummary() {
    const prisma = this.prisma as any;
    const [byStatus, firstPaidCount, recentBillingEvents] = await Promise.all([
      this.prisma.user.groupBy({ by: ['subscriptionStatus'], where: STUDENT_METRICS_POPULATION, _count: true }),
      this.prisma.billingSubscription.count({ where: { firstPaidAt: { not: null } } }),
      prisma.billingEvent.findMany({
        // baseline_snapshot (foto do status no dia da instrumentacao, 1 por aluno) e' ancora tecnica
        // do estado comercial temporal — nao e' um "evento recente" e poluiria esta lista.
        where: { event: { not: 'baseline_snapshot' } },
        orderBy: { timestamp: 'desc' },
        take: 20,
        select: { id: true, userId: true, event: true, prevStatus: true, nextStatus: true, value: true, timestamp: true },
      }),
    ]);
    const cs = Object.fromEntries((byStatus as any[]).map((r) => [r.subscriptionStatus, Number(r._count)]));
    const paying = CONFIRMED_STATUSES.reduce((total, status) => total + Number(cs[status] ?? 0), 0);
    const courtesy = Number(cs[COURTESY_STATUS] ?? 0);
    const active = paying + courtesy;
    const mrrCents = estimatedMrrCents(paying);
    return {
      subscribers: {
        active,
        paying,
        courtesy,
        pending: Number(cs[PENDING_STATUS] ?? 0),
        overdue: Number(cs[OVERDUE_STATUS] ?? 0),
        canceled: Number(cs.canceled ?? 0),
      },
      // estimatedMRR = payingSubscribers × R$19,90 (não é receita efetivamente recebida — é projeção baseada no status atual)
      estimatedMRR: { payingSubscribers: paying, pricePerStudentBrl: PRICE_PER_STUDENT_CENTS / 100, totalBrl: mrrCents / 100, totalCents: mrrCents },
      cohort: { studentsWithFirstPaidAt: firstPaidCount },
      recentBillingEvents: recentBillingEvents.length > 0
        ? recentBillingEvents
        : { disponivel: false, motivo: 'Nenhum BillingEvent registrado ainda — tabela recém-criada.' },
      generatedAt: new Date(),
    };
  }

  async dataTrainingStudentTimeline(studentId: string, { limit = 50, offset = 0 }: { limit?: number; offset?: number } = {}) {
    await this.assertStudent(studentId);
    const safeLimit = Math.min(Math.max(1, limit), 100);
    const sessions = await this.prisma.trainingSession.findMany({
      where: { userId: studentId },
      orderBy: { scheduledDate: 'desc' },
      take: safeLimit,
      skip: offset,
      select: {
        id: true, scheduledDate: true, modality: true, title: true,
        durationMin: true, distanceKm: true, intensityZone: true, paceMinSec: true, notes: true,
        completion: {
          select: {
            status: true, completedAt: true, durationMin: true, distanceKm: true,
            avgPaceSecondsKm: true, perceivedEffort: true, postWorkoutFeeling: true,
            preSleepQuality: true, prePhysicalFatigue: true, preStressLevel: true, preMotivation: true,
            painFlag: true, painTiming: true, feedbackVersion: true,
            // Feedback v2 (24/09/2026)
            sleepDurationCategory: true, sleepScheduleIrregularity: true, sleepInterruption: true, sleepDifficulty: true,
            preMentalFatigue: true, executionVsPrescribed: true, postPhysicalFatigue: true, postMentalFatigue: true,
            emotionalExperienceDuring: true, mentalStateChangePrePost: true,
          },
        },
      },
    });
    return {
      studentId,
      limit: safeLimit,
      offset,
      sessions: sessions.map((s) => ({
        sessionId: s.id,
        scheduledDate: s.scheduledDate,
        modality: s.modality,
        title: s.title,
        prescribed: { durationMin: s.durationMin, distanceKm: s.distanceKm, intensityZone: s.intensityZone, paceMinSec: s.paceMinSec, notes: s.notes },
        execution: s.completion ? {
          status: s.completion.status,
          completedAt: s.completion.completedAt,
          durationMin: s.completion.durationMin,
          distanceKm: s.completion.distanceKm,
          avgPaceSecondsKm: s.completion.avgPaceSecondsKm,
          perceivedEffort: s.completion.perceivedEffort,
          postWorkoutFeeling: s.completion.postWorkoutFeeling,
          feedbackVersion: s.completion.feedbackVersion,
          preState: {
            sleepQuality: s.completion.preSleepQuality,
            sleepDurationCategory: s.completion.sleepDurationCategory,
            sleepScheduleIrregularity: s.completion.sleepScheduleIrregularity,
            sleepInterruption: s.completion.sleepInterruption,
            sleepDifficulty: s.completion.sleepDifficulty,
            physicalFatigue: s.completion.prePhysicalFatigue,
            mentalFatigue: s.completion.preMentalFatigue,
            stressLevel: s.completion.preStressLevel,
            motivation: s.completion.preMotivation,
          },
          postState: {
            executionVsPrescribed: s.completion.executionVsPrescribed,
            physicalFatigue: s.completion.postPhysicalFatigue,
            mentalFatigue: s.completion.postMentalFatigue,
            emotionalExperienceDuring: s.completion.emotionalExperienceDuring,
            mentalStateChangePrePost: s.completion.mentalStateChangePrePost,
          },
          pain: { flag: s.completion.painFlag, timing: s.completion.painTiming },
        } : null,
      })),
      generatedAt: new Date(),
    };
  }
}

function jsonObject(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function normalizeCouponCode(value: string) {
  return value.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
}

function clampPercent(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

// 19/08: satisfacao virou 4 perguntas separadas (elaboracao/fazer/capacidade/carga) em vez de uma
// so vaga — aqui so resume/quantifica pra exibicao (media 1-5, ou -2..2 na carga), nunca decide
// nem valida o treino em si (isso continua 100% da IA).
function averageScore(sessions: any[], field: string, scoreMap: Record<string, number>): number | null {
  const scores = sessions.map((session) => scoreMap[session[field]]).filter((value): value is number => typeof value === 'number');
  if (!scores.length) return null;
  return Math.round((scores.reduce((total, value) => total + value, 0) / scores.length) * 10) / 10;
}

function satisfactionDimensionSummary(sessions: any[], field: string): string {
  const answered = sessions.filter((session) => session[field]);
  if (!answered.length) return 'sem registro';
  const avg = averageScore(sessions, field, SATISFACTION_SCORE);
  const counts = answered.reduce((acc: Record<string, number>, session: any) => {
    acc[session[field]] = (acc[session[field]] ?? 0) + 1;
    return acc;
  }, {});
  const breakdown = Object.entries(counts).map(([value, count]) => `${satisfactionLabel(value)} (${count})`).join(', ');
  return `media ${avg}/5 — ${breakdown}`;
}

function cargaSummary(sessions: any[]): string {
  const answered = sessions.filter((session) => session.satisfactionCarga);
  if (!answered.length) return 'sem registro';
  const avg = averageScore(sessions, 'satisfactionCarga', CARGA_SCORE);
  const counts = answered.reduce((acc: Record<string, number>, session: any) => {
    acc[session.satisfactionCarga] = (acc[session.satisfactionCarga] ?? 0) + 1;
    return acc;
  }, {});
  const breakdown = Object.entries(counts).map(([value, count]) => `${cargaLabel(value)} (${count})`).join(', ');
  // avg perto de 0 = adequado; positivo = tendencia pesada; negativo = tendencia leve. Nunca
  // "quanto maior, melhor" — por isso o rotulo explicito, nao so o numero cru.
  const tendencia = avg === null ? '' : avg > 0.3 ? ' (tendencia: pesada)' : avg < -0.3 ? ' (tendencia: leve)' : ' (tendencia: adequada)';
  return `media ${avg}${tendencia} — ${breakdown}`;
}

function readMethodologySnapshot(inputSnapshot: unknown) {
  if (!inputSnapshot || typeof inputSnapshot !== 'object' || !('methodology' in inputSnapshot)) return null;
  const methodology = (inputSnapshot as { methodology?: unknown }).methodology;
  if (!methodology || typeof methodology !== 'object') return null;
  const { rationale, safetyAdjustment } = methodology as {
    rationale?: unknown;
    safetyAdjustment?: unknown;
  };
  return {
    rationale: Array.isArray(rationale) ? rationale.filter((item): item is string => typeof item === 'string') : [],
    safetyAdjustment: Boolean(safetyAdjustment),
  };
}

function buildTechnicalReportContent(detail: any) {
  const summary = detail.plan?.summary ?? emptySummary();
  const tests = detail.tests ?? [];
  const availability = detail.availability ?? [];
  const rationale: string[] = detail.plan?.methodology?.rationale ?? [];
  // Todo programa e gerado pelo agente de IA — nao existe mais motor deterministico desde
  // 2026-07-30 (ver PRONTUARIO.md), entao o rotulo aqui e sempre o mesmo, sem condicional.
  const sourceLabel = 'Agente de IA (Metodologia Elton Panzeri)';
  return {
    generatedAt: new Date().toISOString(),
    type: 'technical',
    student: { id: detail.id, name: detail.name, email: detail.email, goal: detail.goal },
    metrics: {
      sessions: summary.prescribedSessions,
      weeklyKm: summary.prescribedKm,
      latest3km: tests[0]?.pace ?? 'Sem teste',
      availabilityDays: availability.filter((day: any) => !day.noTraining).length,
    },
    sections: [
      {
        title: 'Leitura inicial do aluno',
        text: `Objetivo registrado: ${detail.goal}. Teste recente: ${tests[0]?.pace ?? 'nao informado'}. Disponibilidade util na semana: ${availability.filter((day: any) => !day.noTraining).length} dia(s).`,
      },
      {
        title: 'Programa criado',
        text: `Programa atual: ${detail.plan?.name ?? 'sem programa ativo'}. Foram prescritos ${summary.prescribedSessions} treino(s), com ${summary.prescribedKm} km planejados quando aplicavel.`,
      },
      {
        title: 'Justificativa tecnica',
        text: rationale.length
          ? `Decisao gerada por: ${sourceLabel}. Decisoes desta semana: ${rationale.join(' ')}`
          : 'O programa foi montado cruzando objetivo, teste de 3 km, rotina semanal informada, modalidades disponiveis e sinais de saude/recuperacao. A progressao deve respeitar aderencia, feedback, dor, fadiga e dados externos do Strava quando disponiveis.',
      },
      {
        title: 'Expectativa de resposta',
        text: 'A expectativa e aumentar consistencia, preservar seguranca e ajustar volume/intensidade conforme execucao real. Caso a aderencia caia, o agente deve reduzir complexidade e adequar rotina antes de elevar carga.',
      },
      {
        title: 'Pontos para supervisao do treinador',
        text: `Monitorar treinos diferentes do proposto (${summary.differentSessions}), treinos marcados como nao feito (${summary.missedSessions}), treinos sem registro (${summary.unregisteredSessions}) e comentarios do aluno. Sem registro nao equivale a nao feito — aluno pode ter treinado sem registrar. Validar manualmente se houver dor, fadiga alta ou queda consistente de desempenho.`,
      },
    ],
  };
}

function buildEvolutionReportContent(detail: any) {
  const summary = detail.plan?.summary ?? emptySummary();
  const sessions = detail.plan?.sessions ?? [];
  const done = sessions.filter((session: any) => session.completionStatus === 'done' || session.completionStatus === 'adjusted');
  // null = não registrado (histórico pré-v1 ou sessão sem feedback) — não entra no denominador.
  // Nunca colapsar null em 0: zero não pertence à escala 1–10.
  const effortObs = done.filter((session: any) => session.perceivedEffort != null);
  const avgEffort = effortObs.length
    ? Math.round((effortObs.reduce((total: number, session: any) => total + Number(session.perceivedEffort), 0) / effortObs.length) * 10) / 10
    : null;
  return {
    generatedAt: new Date().toISOString(),
    type: 'evolution',
    student: { id: detail.id, name: detail.name, email: detail.email, goal: detail.goal },
    metrics: {
      adherencePercent: summary.adherencePercent,
      completedSessions: summary.completedSessions,
      prescribedSessions: summary.prescribedSessions,
      prescribedKm: summary.prescribedKm,
      completedKm: summary.completedKm,
      averageEffort: avgEffort,
      trend: 'sem tendencia calculada',
    },
    sections: [
      {
        title: 'Execucao do programa',
        text: `Aderencia atual: ${summary.adherencePercent != null ? `${summary.adherencePercent}%` : 'sem dado suficiente ainda'}. Foram concluidos ${summary.completedSessions} de ${summary.prescribedSessions} treino(s), com ${summary.completedKm}/${summary.prescribedKm} km registrados no app.`,
      },
      {
        title: 'Feedback do aluno',
        text: done.length
          ? `PSE media informada: ${avgEffort ?? 'nao informada'}/10. Satisfacao com a elaboracao: ${satisfactionDimensionSummary(done, 'satisfactionElaboracao')}. Satisfacao em fazer o treino: ${satisfactionDimensionSummary(done, 'satisfaction')}. Satisfacao com como conseguiu fazer: ${satisfactionDimensionSummary(done, 'satisfactionCapacidade')}. Carga percebida: ${cargaSummary(done)}. Comentarios recentes: ${done.map((session: any) => session.feedback).filter(Boolean).slice(0, 3).join(' | ') || 'sem comentarios recentes'}.`
          : 'Ainda nao ha feedback manual suficiente para conclusao.',
      },
      {
        title: 'Tendencia observada',
        text: 'Sem tendencia automatica consolidada. A proxima analise deve priorizar consistencia, resposta cardiovascular e diferenca entre prescrito e realizado.',
      },
      {
        title: 'Proximas decisoes sugeridas',
        text: 'Manter ajuste semanal baseado na rotina real. Se houver boa aderencia e feedback leve/moderado, progredir carga com cautela. Se houver baixa aderencia ou esforco alto, reduzir volume/intensidade e simplificar a semana.',
      },
    ],
  };
}
function sameUtcDay(left: Date, right: Date) {
  return left.toISOString().slice(0, 10) === right.toISOString().slice(0, 10);
}

function addDays(date: Date, days: number) {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

function coachWeekStart(date: Date) {
  const result = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const weekday = result.getUTCDay();
  result.setUTCDate(result.getUTCDate() + (weekday === 0 ? -6 : 1 - weekday));
  return result;
}

function buildAccessText(email: string, password: string) {
  return `Acesso Panzeri Run\n\nLink: ${studentAppUrl()}\nE-mail: ${email}\nSenha inicial: ${password}`;
}

function studentAppUrl() {
  return process.env.STUDENT_APP_URL ?? 'https://agenteselton-panzeri-run-app.hbljgk.easypanel.host';
}

function publicAppUrl() {
  return process.env.APP_PUBLIC_URL ?? 'https://agenteselton-panzeri-run-api.hbljgk.easypanel.host';
}

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

// Vinculos ativos com a atividade do relogio (so' o que o resumo precisa): execucao objetiva prevalece sobre o feedback digitado (ver objective-execution.ts).
export const ACTIVE_LINK_DISTANCE_INCLUDE = { where: { status: 'active' }, select: { activityLog: { select: { id: true, distanceMeters: true, durationSec: true, provider: true, providerMetrics: true } } } } as const;

export function summarizeSessions(sessions: Array<{ scheduledDate: Date; durationMin: number | null; distanceKm: number | null; completion: { status: string; distanceKm: number | null } | null; executionLinks?: Array<{ activityLog: { id?: string; distanceMeters: number | null; durationSec: number | null } }> | null }>) {
  const today = new Date();
  today.setUTCHours(23, 59, 59, 999);
  const prescribedSessions = sessions.length;
  const eligible = sessions.filter((session) => session.scheduledDate <= today);
  const eligibleSessions = eligible.length;
  const linked = (session: (typeof sessions)[number]) => objectiveExecutionOf(session).linked;
  const completedSessions = eligible.filter((session) => linked(session) || session.completion?.status === 'done' || session.completion?.status === 'adjusted').length;
  // 09/09: separar missed (aluno marcou "não fiz" explicitamente) de sem registro (completion===null,
  // aluno não interagiu — pode ter feito sem registrar). Antes ambos iam para missedSessions, gerando
  // contagem de faltas inflada. SEM REGISTRO ≠ NÃO FEITO. Ver [[unregistered_vs_missed_sessions]].
  const missedSessions = eligible.filter((session) => !linked(session) && session.completion?.status === 'missed').length;
  const unregisteredSessions = eligible.filter((session) => !session.completion && !linked(session)).length;
  const differentSessions = eligible.filter((session) => !linked(session) && session.completion?.status === 'adjusted').length;
  const prescribedKm = round(sessions.reduce((total, session) => total + (session.distanceKm ?? 0), 0));
  // Km realizado: relogio vinculado; senao so' o que a aluna registrou como FEITO/AJUSTADO. Treino marcado "nao fiz" nunca soma km (o formulario guarda o km prescrito como
  // rascunho e ele vazava para o realizado: Duane, semana 12/10 mostrava 33,9 km em vez de 20,0).
  const completedKm = round(sessions.reduce((total, session) => {
    const objective = objectiveExecutionOf(session);
    if (objective.linked) return total + (objective.distanceKm ?? session.completion?.distanceKm ?? 0);
    const counted = session.completion?.status === 'done' || session.completion?.status === 'adjusted';
    return total + (counted ? (session.completion?.distanceKm ?? 0) : 0);
  }, 0));
  // Aderência: feito ÷ (feito + não feito). Sem registro não entra no denominador — não sabemos se foi feito.
  const adherenceDenominator = completedSessions + missedSessions;

  return {
    prescribedSessions,
    eligibleSessions,
    completedSessions,
    missedSessions,
    unregisteredSessions,
    differentSessions,
    prescribedKm,
    completedKm,
    // 27/09/2026 (auditoria Volume/Aderência/ACWR, item 3/10 do pedido): sem nenhuma sessão
    // feita/perdida ainda, não sabemos a aderência — null, nunca 0%. Antes retornava 0, que um
    // aluno recém-chegado (ou uma semana ainda sem nenhum feedback) exibia como "0% de aderência"
    // quando na verdade é "ainda sem dado". EvolutionMetricService (evolution-metric.service.ts)
    // já fazia isso certo; esta função (usada pelo histórico de planos do Admin) não fazia.
    adherencePercent: adherenceDenominator ? Math.round((completedSessions / adherenceDenominator) * 100) : null,
  };
}

function emptySummary() {
  return {
    prescribedSessions: 0,
    eligibleSessions: 0,
    completedSessions: 0,
    missedSessions: 0,
    unregisteredSessions: 0,
    differentSessions: 0,
    prescribedKm: 0,
    completedKm: 0,
    adherencePercent: null as number | null,
  };
}

function statusFromSummary(
  summary: { prescribedSessions: number; eligibleSessions: number },
  subscriptionStatus: string,
  hasEverHadPlan: boolean,
  lastPlanGenerationFailedAt: Date | null,
) {
  // Este status reflete apenas o estagio de acesso ao treino (existe plano? ja teve algum treino
  // elegivel?) — a qualidade da aderencia ja aparece na coluna "Aderencia" e no detalhe do aluno,
  // nao deve ser duplicada aqui como um rotulo de alerta que confunde quem acabou de comecar.
  // Um plano pode existir no banco (gerado antes do pagamento cair) sem que o aluno realmente
  // consiga ve-lo no app — "Acesso liberado" so pode refletir a mesma regra usada para o aluno
  // (hasSubscriptionAccess), nunca so a existencia de sessoes prescritas.
  if (!summary.prescribedSessions) {
    // Diferente de "Aguardando aluna gerar treino" (normal, ainda nao tocou o botao): aqui ela
    // (ou o treinador) JA tocou e a chamada de IA falhou — precisa de acao (ver
    // TrainingPlansService.generateWeek, lastPlanGenerationFailedAt). Fica assim ate a proxima
    // tentativa ter sucesso (o campo e limpo la), nunca se resolve sozinho.
    if (lastPlanGenerationFailedAt) return 'Falha ao gerar semana de treino';
    // Desde que a geracao virou sob demanda (botao "Gerar treino da semana", 06/08), e normal uma
    // aluna com historico real ficar alguns dias sem plano ativo pra semana atual — nao e "Nunca
    // gerou treino" (isso e' so pra quem nunca gerou NENHUM plano na vida).
    if (hasEverHadPlan) return 'Aguardando aluna gerar treino';
    return 'Nunca gerou treino';
  }
  if (!hasSubscriptionAccess(subscriptionStatus)) return 'Bloqueado';
  // 04/09: unificado com o antigo "Acesso liberado" — a distincao (tem sessao "elegivel" ainda
  // hoje ou nao) so' dizia se o primeiro dia da rotina ja tinha chegado, nao se o treino existia.
  // Confundia o treinador (caso real: Felipe — treino ja gerado e visivel pra ele, mas aparecia
  // como se nao tivesse nada). O que importa aqui e' so' "o treino existe", nao qual dia esta nele.
  return 'Treino gerado';
}

function round(value: number) {
  return Number(value.toFixed(2));
}

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}:${rest.toString().padStart(2, '0')}`;
}

function formatPace(secondsPerKm: number) {
  const minutes = Math.floor(secondsPerKm / 60);
  const seconds = secondsPerKm % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}/km`;
}









export interface CouponInput {
  code: string; name?: string; active?: boolean;
  discountType?: string; discountPercent?: number; discountAmountCents?: number | null;
  durationMonths?: number | null; maxRedemptions?: number | null; validFrom?: string | null; validUntil?: string | null;
}

// Condicoes do cupom a partir do que o painel enviou; campo nao enviado mantem o valor atual (edicao) ou o padrao (criacao). Nada comercial e' presumido: sem limite/validade/duracao = sem limite.
function couponConditionsFrom(dto: Partial<CouponInput>, current: Record<string, any> | null) {
  const pick = <T>(value: T | undefined, fallback: T) => (value === undefined ? fallback : value);
  const date = (value: string | null | undefined, fallback: Date | null) => (value === undefined ? fallback : value ? new Date(value) : null);
  const validFrom = date(dto.validFrom, current?.validFrom ?? null);
  const validUntil = date(dto.validUntil, current?.validUntil ?? null);
  if ((validFrom && Number.isNaN(validFrom.getTime())) || (validUntil && Number.isNaN(validUntil.getTime()))) throw new BadRequestException('Data de validade inválida.');
  return {
    discountType: pick(dto.discountType, current?.discountType ?? 'percent'),
    discountPercent: pick(dto.discountPercent, current?.discountPercent ?? 100),
    discountAmountCents: pick(dto.discountAmountCents, current?.discountAmountCents ?? null),
    durationMonths: pick(dto.durationMonths, current?.durationMonths ?? null),
    maxRedemptions: pick(dto.maxRedemptions, current?.maxRedemptions ?? null),
    validFrom,
    validUntil,
  };
}

// Gravado na geracao do programa (14/12/2026). Programas antigos nao tem o campo.
export function readUncoveredRunWeekdays(inputSnapshot: unknown): number[] {
  const list = (inputSnapshot as { uncoveredRunWeekdays?: unknown } | null)?.uncoveredRunWeekdays;
  return Array.isArray(list) ? list.filter((day): day is number => Number.isInteger(day) && day >= 0 && day <= 6) : [];
}

export function hasStudentDirective(inputSnapshot: unknown): boolean {
  const list = (inputSnapshot as { methodology?: { studentDirectives?: unknown } } | null)?.methodology?.studentDirectives;
  return Array.isArray(list) && list.length > 0;
}
