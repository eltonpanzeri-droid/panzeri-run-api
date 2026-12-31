import { activityLocalDate } from '../common/local-date';
import { aiActivityWhere } from '../ai-governance/ai-scope';
import { neutralizeSessionsForAi } from '../ai-governance/ai-session-filter';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TRAINING_INTELLIGENCE_DATA_CUTOFF } from '../common/training-history-policy';
import { pickCanonicalPerEvent } from '../activity-execution/canonical-observation';
import { weekStartOf as getWeekStart } from '../common/weekly-volume';
import { canonicalModality } from '../activity-execution/canonical-modality';
import { modalityGroup, resolveLoadGroup } from '../coach/training-load';
import { buildCurrentWeek, buildSummaryPanel, kmByDate, type PanelPeriod, type SummaryPanel } from './summary-panel';
import { buildWeekShare, closedWeeksKm, MAX_SHARE_PERIOD_DAYS, mergeShareTotals, periodVolume, weeklyVolumeUpTo, weekStartsBetween, type WeekShare } from './week-share';
import { pairPendingWithFeedback } from '../activity-execution/session-validity';
import { loadWeeklyRealizedTotals } from '../activity-execution/weekly-realized-totals.loader';
import { attributionFor } from '../activity-execution/activity-detail.service';
import { buildWeekStory } from './week-story';
import { prescriptionDateOf } from './evolution.types';
import type {
  AdherencePeriod,
  AdherenceSummary,
  ConsistencyStreak,
  EvolutionOverview,
  EvolutionSeries,
  ISODate,
  ModalityBreakdown,
  MonthlyAggregate,
  RawRealizedActivity,
  RawSessionData,
  WeeklyVolume,
} from './evolution.types';

// ---------------------------------------------------------------------------
// Helpers de data (UTC-3 Brasil)
// ---------------------------------------------------------------------------

/** Retorna 'YYYY-MM-DD' de hoje no fuso UTC-3 (Brasil) */
function getTodayBR(): ISODate {
  return new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

// getWeekStart: regra unica de semana em common/weekly-volume.ts (segunda a domingo; km pertence a' semana do dia local da execucao).

/** Dia local do atleta de um instante UTC: offset do provedor quando informado; sem ele, America/Sao_Paulo (regra unica em common/local-date.ts, lote 4). */
function localIsoDate(startedAt: Date, utcOffsetMinutes: number | null): ISODate {
  return activityLocalDate(startedAt, utcOffsetMinutes);
}

/** Retorna 'YYYY-MM' de uma data 'YYYY-MM-DD' */
function getMonth(dateStr: ISODate): string {
  return dateStr.slice(0, 7);
}

/** Subtrai N semanas de hoje (BR) e retorna 'YYYY-MM-DD' */
function subtractWeeks(todayBR: ISODate, n: number): ISODate {
  const d = new Date(todayBR + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() - n * 7);
  return d.toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// Helpers de cálculo
// ---------------------------------------------------------------------------

function calcAdherence(feitas: number, naoFeitas: number): number | null {
  const denom = feitas + naoFeitas;
  return denom > 0 ? Math.round((feitas / denom) * 100) : null;
}

function calcCoverage(feitas: number, naoFeitas: number, prescritas: number): number {
  return prescritas > 0 ? Math.round(((feitas + naoFeitas) / prescritas) * 100) : 0;
}

// ---------------------------------------------------------------------------
// Serviço principal
// ---------------------------------------------------------------------------

@Injectable()
export class EvolutionMetricService {
  constructor(private readonly prisma: PrismaService) {}

  // -------------------------------------------------------------------------
  // Busca de dados brutos
  // -------------------------------------------------------------------------

  private async fetchRawSessions(userId: string, modality?: string, exact = false): Promise<RawSessionData[]> {
    // Corte de data centralizado em training-history-policy.ts (25/09/2026) — antes ficava so'
    // aqui; agora ObservationReaderService usa a MESMA constante, pra nunca discordar sobre o que
    // conta como historico esportivo real.
    const sessionsAll = await this.prisma.trainingSession.findMany({
      where: {
        userId,
        scheduledDate: { gte: TRAINING_INTELLIGENCE_DATA_CUTOFF },
      },
      include: {
        completion: true,
        plan: { select: { id: true, status: true, startDate: true, createdAt: true } },
        executionLinks: {
          where: { status: 'active' },
          select: { activityLog: { select: { provider: true, startedAt: true, distanceMeters: true, durationSec: true, avgHeartRateBpm: true, maxHeartRateBpm: true } } },
        },
      },
      orderBy: { scheduledDate: 'asc' },
    });
    // Central Universal (Lote 1): dentro de um escopo de IA, as series partem de sessoes sem os dados de provedores nao autorizados. Fora de escopo e' a mesma lista.
    const sessions = neutralizeSessionsForAi(sessionsAll);

    // O que conta como prescrito (03/12/2026): o programa de cada semana e' a VERSAO MAIS RECENTE daquela semana, mesmo depois de arquivado (a semana nova arquiva a
    // anterior, e os treinos sem registro dela continuam prescritos). Versoes substituidas da mesma semana so' entram com registro ou relogio vinculado (a aluna nunca
    // as cumpriu). Mesma regra de selectHistoryWeeks. Antes, todo treino sem registro de semana passada sumia do prescrito (aderencia e razao ficavam em 100%).
    const latestPlanByWeek = new Map<number, { id: string; createdAt: number }>();
    for (const s of sessions) {
      const plan = s.plan as { id?: string; status: string; startDate?: Date; createdAt?: Date };
      if (!plan.id || !plan.startDate || !plan.createdAt || plan.status === 'scheduled') continue;
      const week = plan.startDate.getTime();
      const current = latestPlanByWeek.get(week);
      if (!current || plan.createdAt.getTime() > current.createdAt) latestPlanByWeek.set(week, { id: plan.id, createdAt: plan.createdAt.getTime() });
    }
    const relevant = sessions.filter((s) => {
      const plan = s.plan as { id?: string; status: string; startDate?: Date };
      return plan.status === 'active' || s.completion !== null || s.executionLinks.length > 0 ||
        (plan.startDate != null && latestPlanByWeek.get(plan.startDate.getTime())?.id === plan.id);
    }).filter((s) => !modality || (exact ? s.modality === modality : modalityGroup(s.modality) === resolveLoadGroup(modality))); // o filtro de modalidade vem DEPOIS: a versao mais recente da semana e' decidida com todas as modalidades

    return relevant.map((s) => {
      // isExtra: sessão criada pelo próprio aluno (campo derivado do JSON structure).
      // Não existe coluna dedicada no schema — é inferido do campo `structure` da sessão.
      const structureObj = typeof s.structure === 'object' && s.structure !== null ? s.structure as Record<string, unknown> : {};
      const isExtra = structureObj['source'] === 'student' && structureObj['type'] === 'extra';
      const origin = s.origin ?? null;
      // device_extra: sessão sintética de atividade alternativa — nunca foi prescrita pelo treinador.
      // Não usa isExtra (que só cobre source 'student'); a atividade real dela conta pelo ActivityLog.
      const isPrescribed = !isExtra && origin !== 'device_extra';
      const linked = s.executionLinks[0];

      return {
        sessionId: s.id,
        scheduledDate: s.scheduledDate.toISOString().slice(0, 10),
        prescribedDate: s.prescribedDate ? s.prescribedDate.toISOString().slice(0, 10) : undefined,
        modality: s.modality,
        completionStatus: (s.completion?.status ?? null) as RawSessionData['completionStatus'],
        completionDate: s.completion?.completedAt?.toISOString().slice(0, 10) ?? null,
        perceivedEffort: s.completion?.perceivedEffort ?? null,
        distanceKm: s.completion?.distanceKm ?? null,
        plannedDistanceKm: s.distanceKm ?? null,
        isExtra,
        isPrescribed,
        origin,
        hasActiveLink: Boolean(linked),
      };
    });
  }

  /**
   * Treinos realizados de QUALQUER modalidade que ainda nao viraram sessao: atividade 'alternative' (inclui o historico importado de antes do Panzeri Run)
   * sem sessao sintetica. As ja' materializadas contam pela propria sessao; as vinculadas a prescricao, pelo vinculo. Uma observacao por evento fisico.
   */
  private async fetchUnlinkedWorkouts(userId: string): Promise<Array<{ isoDate: ISODate; modality: string }>> {
    const select = { id: true, startedAt: true, utcOffsetMinutes: true, sport: true, executionClassification: true, physicalIdentityStatus: true, physicalEventId: true, physicalCanonicalActivityLogId: true } as const;
    const [rows, materialized] = await Promise.all([
      this.prisma.activityLog.findMany({ where: { userId, executionClassification: { in: ['alternative', 'ambiguous'] }, startedAt: { gte: TRAINING_INTELLIGENCE_DATA_CUTOFF }, ...aiActivityWhere() }, select }),
      this.prisma.trainingSession.findMany({ where: { userId, origin: 'device_extra' }, select: { structure: true } }),
    ]);
    const materializedIds = new Set(materialized.map((s) => (s.structure as { activityLogId?: string } | null)?.activityLogId).filter((id): id is string => Boolean(id)));
    const picks = await pickCanonicalPerEvent(rows, (ids) => this.prisma.activityLog.findMany({ where: { userId, id: { in: ids }, ...aiActivityWhere() }, select }));
    // 16/12/2026: atividade "a confirmar" tambem aconteceu; fica de fora so' a que ja' e' o registro de um treino.
    const pending = picks.filter(({ row }) => row.executionClassification === 'ambiguous');
    const paired = new Set<string>(pending.length === 0 ? [] : pairPendingWithFeedback(
      (await this.fetchRawSessions(userId))
        .filter((s) => !s.hasActiveLink && s.origin !== 'device_extra' && (s.completionStatus === 'done' || s.completionStatus === 'adjusted'))
        .map((s) => ({ id: s.sessionId, isoDate: s.scheduledDate, modality: s.modality, distanceKm: s.distanceKm })),
      pending.map(({ row }) => ({ id: row.id, isoDate: localIsoDate(row.startedAt, row.utcOffsetMinutes), sport: row.sport, distanceKm: null })),
    ).values());
    return picks
      .filter(({ row, members }) => !paired.has(row.id) && !materializedIds.has(row.id) && !members.some((m) => materializedIds.has(m.id)))
      .map(({ row }) => ({ isoDate: localIsoDate(row.startedAt, row.utcOffsetMinutes), modality: canonicalModality(row.sport) ?? row.sport ?? 'outra' }));
  }

  // Atividades realmente executadas (ActivityLog) já classificadas como corresponding ou alternative
  // (03/10/2026). Execução objetiva: entra no realizado independentemente de feedback. Atividades
  // ainda não classificadas (null/ambiguous) ficam fora até a decisão — nunca contadas por palpite.
  //
  // 3C.1: UMA observacao por PhysicalEvent — a canonica (3A). Polar + Apple do mesmo evento contam uma vez; a classificacao continua a da
  // linha lida. Filtro de modalidade pela representacao canonica (ex.: 'RUNNING' legado == 'corrida'), nao pelo sport bruto.
  private async fetchRealizedActivities(userId: string, sport?: string, exact = false): Promise<RawRealizedActivity[]> {
    const select = {
      id: true, startedAt: true, utcOffsetMinutes: true, distanceMeters: true, executionClassification: true, sport: true,
      physicalIdentityStatus: true, physicalEventId: true, physicalCanonicalActivityLogId: true,
    } as const;
    const rows = await this.prisma.activityLog.findMany({
      where: {
        userId,
        // 'ambiguous' = atividade valida que aguarda a resposta do aluno: entra no VOLUME realizado (uma vez); nao conta como extra nem como cumprimento ate' a resposta.
        executionClassification: { in: ['corresponding', 'alternative', 'ambiguous'] },
        startedAt: { gte: TRAINING_INTELLIGENCE_DATA_CUTOFF },
        ...aiActivityWhere(),
      },
      select,
    });
    // Mesmo filtro no carregamento da canonica: se a canonica do evento e' de provedor bloqueado, a observacao elegivel lida passa a representar o evento.
    // identidade fisica ambigua (possivel duplicidade) continua fora: so' a pendente de confirmacao com identidade resolvida entra.
    let resolvedRows = rows.filter((row) => row.executionClassification !== 'ambiguous' || row.physicalIdentityStatus === 'unique' || row.physicalIdentityStatus === 'matched');
    // 16/12/2026: treino com registro do aluno (sem vinculo) + atividade "a confirmar" do mesmo esforco contam UMA vez.
    if (resolvedRows.some((row) => row.executionClassification === 'ambiguous')) {
      const feedbackOnly = (await this.fetchRawSessions(userId))
        .filter((s) => !s.hasActiveLink && s.origin !== 'device_extra' && (s.completionStatus === 'done' || s.completionStatus === 'adjusted'))
        .map((s) => ({ id: s.sessionId, isoDate: s.scheduledDate, modality: s.modality, distanceKm: s.distanceKm }));
      const paired = new Set(pairPendingWithFeedback(feedbackOnly, resolvedRows
        .filter((row) => row.executionClassification === 'ambiguous')
        .map((row) => ({ id: row.id, isoDate: localIsoDate(row.startedAt, row.utcOffsetMinutes), sport: row.sport, distanceKm: row.distanceMeters != null ? row.distanceMeters / 1000 : null }))).values());
      resolvedRows = resolvedRows.filter((row) => !paired.has(row.id));
    }
    const picks = await pickCanonicalPerEvent(resolvedRows, (ids) => this.prisma.activityLog.findMany({ where: { userId, id: { in: ids }, ...aiActivityWhere() }, select }));
    // (10/2026) Volume em KM e' km de CORRIDA: sem modalidade pedida, so' corrida/esteira entram (bike, natacao, caminhada etc. continuam registradas
    // como atividades extras, mas nunca viram km de corrida). Com modalidade pedida, vale aquela modalidade (corrida inclui esteira).
    const wantedRaw = sport ? (canonicalModality(sport) ?? sport) : null;
    const wanted = wantedRaw === 'esteira' ? 'corrida' : wantedRaw;
    const wantedGroup = sport && !exact ? resolveLoadGroup(sport) : null;
    const matches = (value: string | null) => {
      if (wantedGroup) return modalityGroup(value) === wantedGroup;
      const modality = canonicalModality(value) ?? value;
      const family = modality === 'esteira' ? 'corrida' : modality;
      return wanted ? family === wanted : family === 'corrida';
    };
    return picks
      .filter(({ row }) => matches(row.sport))
      .map(({ row, representedBy }) => ({
        id: row.id,
        isoDate: localIsoDate(row.startedAt, row.utcOffsetMinutes),
        classification: representedBy.executionClassification as RawRealizedActivity['classification'],
        distanceKm: row.distanceMeters != null ? row.distanceMeters / 1000 : null,
      }));
  }

  // -------------------------------------------------------------------------
  // Classificação de sessão
  // -------------------------------------------------------------------------

  private classifySession(
    s: RawSessionData,
    todayBR: ISODate,
  ): 'feita' | 'nao_feita' | 'sem_registro' | 'futura' {
    // Execucao objetiva correspondente basta pra' 'feita' — feedback nao confirma nem nega a execucao
    // (03/10/2026). O feedback 'missed' so' prevalece quando nao ha' atividade correspondente.
    if (s.hasActiveLink) return 'feita';
    if (s.completionStatus === 'done' || s.completionStatus === 'adjusted') return 'feita';
    if (s.completionStatus === 'missed') return 'nao_feita';
    if (s.scheduledDate >= todayBR) return 'futura';
    return 'sem_registro';
  }

  // -------------------------------------------------------------------------
  // Volume semanal
  // -------------------------------------------------------------------------

  private buildWeeklyVolumes(sessions: RawSessionData[], activities: RawRealizedActivity[], todayBR: ISODate, roundKilometers = true): WeeklyVolume[] {
    const byWeek = new Map<
      ISODate,
      {
        prescritas: number; feitas: number; naoFeitas: number; semRegistro: number;
        kmTotal: number; kmCount: number;
        kmExtrasTotal: number; kmExtrasCount: number;
        kmPrescritosTotal: number; kmPrescritosCount: number;
      }
    >();

    const bucketOf = (ws: ISODate) => {
      if (!byWeek.has(ws)) {
        byWeek.set(ws, {
          prescritas: 0, feitas: 0, naoFeitas: 0, semRegistro: 0,
          kmTotal: 0, kmCount: 0,
          kmExtrasTotal: 0, kmExtrasCount: 0,
          kmPrescritosTotal: 0, kmPrescritosCount: 0,
        });
      }
      return byWeek.get(ws)!;
    };

    for (const s of sessions) {
      // Prescrito (numero de treinos, km planejado, cumprimento) conta na semana em que foi PRESCRITO; o realizado, na semana em que foi FEITO (18/12/2026).
      const bucket = bucketOf(getWeekStart(prescriptionDateOf(s)));
      const executedBucket = bucketOf(getWeekStart(s.scheduledDate));
      const status = this.classifySession(s, todayBR);

      // Sistema de Medalhas (30/09/2026) — CORREÇÃO DE DIVERGÊNCIA CANÔNICA: sessão extra
      // (`isExtra`) nunca entra em prescrito/elegível/aderência/cobertura — regra já documentada
      // em GLOSSARIO_METRICAS.md ("Extra: não entra em prescrito/elegível/aderência"), mas o
      // código incrementava `prescritas`/`feitas` pra QUALQUER sessão, extra ou não. Isso inflava
      // aderência artificialmente: um aluno que cumpriu 3 de 4 prescritas (75%) e fez 1 extra
      // aparecia com 4/5 = 80%. Extra continua contribuindo pro KM REALIZADO (`kmTotal`/
      // `kmExtrasTotal`, abaixo, fora deste bloco) — só sai da contagem de sessões prescritas.
      if (s.isPrescribed) {
        bucket.prescritas++;

        // km planejado (TrainingSession.distanceKm) — conta para todas as prescritas, não só as feitas
        if (s.plannedDistanceKm != null) {
          bucket.kmPrescritosTotal += s.plannedDistanceKm;
          bucket.kmPrescritosCount++;
        }

        if (status === 'feita') bucket.feitas++;
        else if (status === 'nao_feita') bucket.naoFeitas++;
        else if (status === 'sem_registro') bucket.semRegistro++;
        // futuras não entram em nenhum bucket de execução
      }

      // Volume realizado legado (feedback manual, sem atividade correspondente). Sessão com vínculo
      // ativo e sessão device_extra contam pela ActivityLog (loop abaixo) — nunca duas vezes.
      if (status === 'feita' && !s.hasActiveLink && s.origin !== 'device_extra' && s.distanceKm != null) {
        executedBucket.kmTotal += s.distanceKm;
        executedBucket.kmCount++;
        if (s.isExtra) {
          executedBucket.kmExtrasTotal += s.distanceKm;
          executedBucket.kmExtrasCount++;
        }
      }
    }

    // Realizado objetivo (03/10/2026): toda atividade correspondente ou alternativa com distância,
    // independentemente de feedback. Alternativa é realizado (km/extras), nunca cumprimento de prescrição.
    for (const a of activities) {
      if (a.distanceKm == null) continue;
      const ws = getWeekStart(a.isoDate);
      if (!byWeek.has(ws)) {
        byWeek.set(ws, {
          prescritas: 0, feitas: 0, naoFeitas: 0, semRegistro: 0,
          kmTotal: 0, kmCount: 0,
          kmExtrasTotal: 0, kmExtrasCount: 0,
          kmPrescritosTotal: 0, kmPrescritosCount: 0,
        });
      }
      const bucket = byWeek.get(ws)!;
      bucket.kmTotal += a.distanceKm;
      bucket.kmCount++;
      if (a.classification === 'alternative') {
        bucket.kmExtrasTotal += a.distanceKm;
        bucket.kmExtrasCount++;
      }
    }

    return [...byWeek.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([weekStart, b]) => {
        const adherencePercent = calcAdherence(b.feitas, b.naoFeitas);
        const coveragePercent = calcCoverage(b.feitas, b.naoFeitas, b.prescritas);
        const round1 = (v: number) => Math.round(v * 10) / 10;
        return {
          weekStart,
          sessoesPrescritas: b.prescritas,
          sessoesFeitas: b.feitas,
          sessoesNaoFeitas: b.naoFeitas,
          sessoesSemRegistro: b.semRegistro,
          adherencePercent,
          coveragePercent,
          lowCoverageWarning: coveragePercent < 30,
          kmPercorridos: b.kmCount > 0 ? (roundKilometers ? round1(b.kmTotal) : b.kmTotal) : null,
          kmPrescritos: b.kmPrescritosCount > 0 ? round1(b.kmPrescritosTotal) : null,
          kmExtras: b.kmExtrasCount > 0 ? round1(b.kmExtrasTotal) : null,
        };
      });
  }

  // -------------------------------------------------------------------------
  // Resumo de aderência por período
  // -------------------------------------------------------------------------

  private buildAdherenceSummary(
    sessions: RawSessionData[],
    todayBR: ISODate,
    period: AdherencePeriod,
  ): AdherenceSummary {
    let filtered = sessions.filter((s) => prescriptionDateOf(s) < todayBR); // só passado (pelo dia prescrito: aderencia e' da prescricao)

    if (period === 'last_4_weeks') {
      const cutoff = subtractWeeks(todayBR, 4);
      filtered = filtered.filter((s) => prescriptionDateOf(s) >= cutoff);
    } else if (period === 'last_8_weeks') {
      const cutoff = subtractWeeks(todayBR, 8);
      filtered = filtered.filter((s) => prescriptionDateOf(s) >= cutoff);
    }

    let feitas = 0;
    let naoFeitas = 0;
    let semRegistro = 0;

    // Sistema de Medalhas (30/09/2026) — mesma correção de divergência canônica de buildWeeklyVolumes:
    // extra nunca entra em prescrito/elegível/aderência.
    const eligible = filtered.filter((s) => s.isPrescribed);
    for (const s of eligible) {
      const status = this.classifySession(s, todayBR);
      if (status === 'feita') feitas++;
      else if (status === 'nao_feita') naoFeitas++;
      else semRegistro++; // sem_registro (futura já foi excluída acima)
    }

    const prescritas = eligible.length;
    const adherencePercent = calcAdherence(feitas, naoFeitas);
    const coveragePercent = calcCoverage(feitas, naoFeitas, prescritas);

    return {
      period,
      sessoesPrescritas: prescritas,
      sessoesFeitas: feitas,
      sessoesNaoFeitas: naoFeitas,
      sessoesSemRegistro: semRegistro,
      adherencePercent,
      coveragePercent,
      lowCoverageWarning: coveragePercent < 30,
    };
  }

  // -------------------------------------------------------------------------
  // Streak de consistência
  // -------------------------------------------------------------------------

  private buildConsistencyStreak(
    weeklyVolumes: WeeklyVolume[],
    sessions: RawSessionData[],
    todayBR: ISODate,
  ): ConsistencyStreak {
    // Semanas passadas (com ao menos 1 sessão prescrita e não toda futura)
    const pastWeeks = weeklyVolumes.filter((w) => w.weekStart < todayBR);

    // Streak atual: conta de trás para frente quantas semanas consecutivas têm
    // ao menos 1 feedback (feita ou naoFeita)
    let currentStreakWeeks = 0;
    for (let i = pastWeeks.length - 1; i >= 0; i--) {
      const w = pastWeeks[i];
      if (w.sessoesFeitas + w.sessoesNaoFeitas >= 1) {
        currentStreakWeeks++;
      } else {
        break;
      }
    }

    // Maior streak histórico: sliding window
    let longestStreakWeeks = 0;
    let runningStreak = 0;
    for (const w of pastWeeks) {
      if (w.sessoesFeitas + w.sessoesNaoFeitas >= 1) {
        runningStreak++;
        if (runningStreak > longestStreakWeeks) longestStreakWeeks = runningStreak;
      } else {
        runningStreak = 0;
      }
    }

    // Última sessão com qualquer registro
    const withCompletion = sessions
      .filter((s) => s.completionStatus !== null)
      .sort((a, b) => b.scheduledDate.localeCompare(a.scheduledDate));

    const lastRegisteredDate = withCompletion[0]?.scheduledDate ?? null;

    // Última sessão feita
    const withDone = sessions
      .filter((s) => s.completionStatus === 'done' || s.completionStatus === 'adjusted' || s.hasActiveLink)
      .sort((a, b) => b.scheduledDate.localeCompare(a.scheduledDate));

    const lastCompletedDate = withDone[0]?.scheduledDate ?? null;

    return {
      currentStreakWeeks,
      longestStreakWeeks,
      lastRegisteredDate,
      lastCompletedDate,
    };
  }

  // -------------------------------------------------------------------------
  // Distribuição de modalidade
  // -------------------------------------------------------------------------

  private buildModalityBreakdown(
    sessions: RawSessionData[],
    todayBR: ISODate,
  ): ModalityBreakdown[] {
    const byModality = new Map<string, { prescritas: number; feitas: number; naoFeitas: number }>();
    // Sistema de Medalhas (30/09/2026) — mesma correção: extra nunca entra em prescrito/aderência.
    const eligibleSessions = sessions.filter((s) => s.isPrescribed);
    const totalPrescritas = eligibleSessions.length;

    for (const s of eligibleSessions) {
      if (!byModality.has(s.modality)) {
        byModality.set(s.modality, { prescritas: 0, feitas: 0, naoFeitas: 0 });
      }
      const b = byModality.get(s.modality)!;
      b.prescritas++;
      const status = this.classifySession(s, todayBR);
      if (status === 'feita') b.feitas++;
      else if (status === 'nao_feita') b.naoFeitas++;
    }

    return [...byModality.entries()]
      .sort(([, a], [, b]) => b.prescritas - a.prescritas)
      .map(([modality, b]) => ({
        modality,
        sessoesPrescritas: b.prescritas,
        sessoesFeitas: b.feitas,
        adherencePercent: calcAdherence(b.feitas, b.naoFeitas),
        coveragePercent: calcCoverage(b.feitas, b.naoFeitas, b.prescritas),
        percentOfTotalPrescribed:
          totalPrescritas > 0 ? Math.round((b.prescritas / totalPrescritas) * 100) : 0,
      }));
  }

  // -------------------------------------------------------------------------
  // Agregados mensais
  // -------------------------------------------------------------------------

  private buildMonthlyAggregates(
    sessions: RawSessionData[],
    activities: RawRealizedActivity[],
    todayBR: ISODate,
    roundKilometers = true,
  ): MonthlyAggregate[] {
    const byMonth = new Map<
      string,
      { prescritas: number; feitas: number; naoFeitas: number; semRegistro: number; kmTotal: number; kmCount: number }
    >();

    for (const s of sessions) {
      const month = getMonth(s.scheduledDate);
      if (!byMonth.has(month)) byMonth.set(month, { prescritas: 0, feitas: 0, naoFeitas: 0, semRegistro: 0, kmTotal: 0, kmCount: 0 });
      const bucket = byMonth.get(month)!;
      const status = this.classifySession(s, todayBR);

      // Sistema de Medalhas (30/09/2026) — mesma correção: extra nunca entra em prescrito/aderência,
      // mas continua contribuindo pro km realizado do mês (ver bloco de kmTotal, fora do if abaixo).
      if (s.isPrescribed) {
        bucket.prescritas++;
        if (status === 'feita') bucket.feitas++;
        else if (status === 'nao_feita') bucket.naoFeitas++;
        else if (status === 'sem_registro') bucket.semRegistro++;
      }

      if (status === 'feita' && !s.hasActiveLink && s.origin !== 'device_extra' && s.distanceKm != null) {
        bucket.kmTotal += s.distanceKm;
        bucket.kmCount++;
      }
    }

    for (const a of activities) {
      if (a.distanceKm == null) continue;
      const month = getMonth(a.isoDate);
      if (!byMonth.has(month)) byMonth.set(month, { prescritas: 0, feitas: 0, naoFeitas: 0, semRegistro: 0, kmTotal: 0, kmCount: 0 });
      const bucket = byMonth.get(month)!;
      bucket.kmTotal += a.distanceKm;
      bucket.kmCount++;
    }

    return [...byMonth.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, b]) => ({
        month,
        sessoesPrescritas: b.prescritas,
        sessoesFeitas: b.feitas,
        sessoesNaoFeitas: b.naoFeitas,
        sessoesSemRegistro: b.semRegistro,
        adherencePercent: calcAdherence(b.feitas, b.naoFeitas),
        coveragePercent: calcCoverage(b.feitas, b.naoFeitas, b.prescritas),
        kmPercorridos: b.kmCount > 0 ? (roundKilometers ? Math.round(b.kmTotal * 10) / 10 : b.kmTotal) : null,
      }));
  }

  // -------------------------------------------------------------------------
  // API pública
  // -------------------------------------------------------------------------

  /** Painel de resumo da tela inicial (lista de Elton, 14/11/2026). Período opcional (`from`/`to`, 'YYYY-MM-DD'); sem período = desde o início. Endpoint: GET /me/evolution/panel */
  async getPanel(userId: string, period: PanelPeriod = { from: null, to: null }, sinceJoined = false): Promise<SummaryPanel & { historiaDaSemana: string[] }> {
    const todayBR = getTodayBR();
    const sessions = await this.fetchRawSessions(userId);
    const activities = await this.fetchRealizedActivities(userId);
    const statusOf = (s: RawSessionData) => this.classifySession(s, todayBR);
    const unlinked = await this.fetchUnlinkedWorkouts(userId);
    const firstPlan = await (this.prisma as { trainingPlan?: { findFirst?: (args: unknown) => Promise<{ startDate: Date } | null> } }).trainingPlan
      ?.findFirst?.({ where: { userId }, orderBy: { startDate: 'asc' }, select: { startDate: true } });
    const joinedOn = firstPlan?.startDate ? firstPlan.startDate.toISOString().slice(0, 10) : null;
    const panel = buildSummaryPanel(sessions, activities, todayBR, period, statusOf, unlinked, { joinedOn, sinceJoined });
    return { ...panel, historiaDaSemana: await this.weekStory(userId, sessions, activities, todayBR, statusOf) };
  }

  /** Figurinhas "Resumo da semana" (14/12/2026). Semana em curso ou a anterior; os km e os treinos do programa são os mesmos do cartão "Esta semana". GET /me/evolution/week-share */
  async getWeekShare(userId: string, which: 'current' | 'previous' = 'current'): Promise<WeekShare> {
    const todayBR = getTodayBR();
    const currentWeekStart = getWeekStart(todayBR);
    const shift = (days: number) => { const d = new Date(`${currentWeekStart}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); };
    // semana anterior: "hoje" passa a ser o último dia dela
    const reference = which === 'previous' ? shift(-1) : todayBR;
    const sessions = await this.fetchRawSessions(userId);
    const activities = await this.fetchRealizedActivities(userId);
    const statusOf = (s: RawSessionData) => this.classifySession(s, todayBR);
    const week = buildCurrentWeek(sessions, activities, reference, statusOf, undefined, 'executed');
    const prescribed = sessions.filter((s) => s.isPrescribed && s.scheduledDate >= week.weekStart && s.scheduledDate <= week.weekEnd);
    const totals = await loadWeeklyRealizedTotals(this.prisma, userId, week.weekStart, prescribed.map((s) => s.sessionId));
    // ai-scope: nao-ia (figurinhas que o proprio aluno compartilha; nada vai a IA)
    const logs = totals.total.activityLogIds.length === 0 ? [] : await this.prisma.activityLog.findMany({
      where: { userId, id: { in: totals.total.activityLogIds } },
      select: { id: true, sport: true, studentSport: true, provider: true, providerMetrics: true, caloriesKcal: true, avgHeartRateBpm: true, maxHeartRateBpm: true },
    });
    return buildWeekShare({
      totals,
      week,
      activities: logs.map((log) => ({ id: log.id, sport: log.sport, studentSport: log.studentSport, providerMetrics: log.providerMetrics, caloriesKcal: log.caloriesKcal, avgHeartRateBpm: log.avgHeartRateBpm, maxHeartRateBpm: log.maxHeartRateBpm, attribution: attributionFor(log.provider, log.providerMetrics) })),
      prescribed: prescribed.map((s) => ({ modality: s.modality, done: statusOf(s) === 'feita' })),
      volume: closedWeeksKm(kmByDate(sessions, activities, statusOf), currentWeekStart),
    });
  }

  /**
   * Resumo de evolucao (15/12/2026, ordem de Elton): o mesmo resumo das figurinhas para QUALQUER periodo (semana, mes, 3/6 meses, ano ou datas livres, ate' MAX_SHARE_PERIOD_DAYS).
   * Soma semana a semana pelos mesmos totais ja' usados (cada treino uma vez) e fica so' com os eventos entre as duas datas. GET /me/evolution/week-share?from=&to=
   */
  async getPeriodShare(userId: string, fromInput: string, toInput: string): Promise<WeekShare> {
    const todayBR = getTodayBR();
    const to = toInput > todayBR ? todayBR : toInput;
    const from = fromInput;
    if (from > to) return this.getPeriodShare(userId, to, to);
    if ((new Date(`${to}T12:00:00Z`).getTime() - new Date(`${from}T12:00:00Z`).getTime()) / 86_400_000 > MAX_SHARE_PERIOD_DAYS) throw new Error('periodo_longo');
    const sessions = await this.fetchRawSessions(userId);
    const activities = await this.fetchRealizedActivities(userId);
    const statusOf = (s: RawSessionData) => this.classifySession(s, todayBR);
    const starts = weekStartsBetween(from, to, getWeekStart);
    const weekly: Awaited<ReturnType<typeof loadWeeklyRealizedTotals>>[] = [];
    for (let i = 0; i < starts.length; i += 4) {
      weekly.push(...await Promise.all(starts.slice(i, i + 4).map((start) => {
        const end = (() => { const d = new Date(`${start}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 6); return d.toISOString().slice(0, 10); })();
        const ids = sessions.filter((s) => s.isPrescribed && s.scheduledDate >= start && s.scheduledDate <= end).map((s) => s.sessionId);
        return loadWeeklyRealizedTotals(this.prisma, userId, start, ids);
      })));
    }
    const totals = mergeShareTotals(weekly, from, to);
    const window = buildCurrentWeek(sessions, activities, todayBR, statusOf, { from, to }, 'executed');
    const prescribed = sessions.filter((s) => s.isPrescribed && s.scheduledDate >= from && s.scheduledDate <= to);
    // ai-scope: nao-ia (figurinhas que o proprio aluno compartilha; nada vai a IA)
    const logs = totals.total.activityLogIds.length === 0 ? [] : await this.prisma.activityLog.findMany({
      where: { userId, id: { in: totals.total.activityLogIds } },
      select: { id: true, sport: true, studentSport: true, provider: true, providerMetrics: true, caloriesKcal: true, avgHeartRateBpm: true, maxHeartRateBpm: true },
    });
    const singleWeek = starts.length === 1 && from === starts[0];
    const volume = singleWeek
      ? { weeks: weeklyVolumeUpTo(kmByDate(sessions, activities, statusOf), getWeekStart(from), getWeekStart(todayBR)), unit: 'week' as const }
      : periodVolume(kmByDate(sessions, activities, statusOf), from, to, getWeekStart);
    return buildWeekShare({
      totals,
      week: window,
      activities: logs.map((log) => ({ id: log.id, sport: log.sport, studentSport: log.studentSport, providerMetrics: log.providerMetrics, caloriesKcal: log.caloriesKcal, avgHeartRateBpm: log.avgHeartRateBpm, maxHeartRateBpm: log.maxHeartRateBpm, attribution: attributionFor(log.provider, log.providerMetrics) })),
      prescribed: prescribed.map((s) => ({ modality: s.modality, done: statusOf(s) === 'feita' })),
      volume: volume.weeks,
      volumeUnit: volume.unit,
    });
  }

  // Texto do cartao "Esta semana". Falha aqui nunca derruba o painel.
  private async weekStory(userId: string, sessions: RawSessionData[], activities: RawRealizedActivity[], todayBR: ISODate, statusOf: (s: RawSessionData) => ReturnType<EvolutionMetricService['classifySession']>): Promise<string[]> {
    try {
      const [firstPlan, account, answers] = await Promise.all([
        this.prisma.trainingPlan.findFirst({ where: { userId }, orderBy: { startDate: 'asc' }, select: { startDate: true } }),
        this.prisma.user.findUnique({ where: { id: userId }, select: { createdAt: true } }),
        this.prisma.workoutCompletion.findMany({ where: { userId, status: { in: ['done', 'adjusted'] }, completedAt: { gte: new Date(Date.now() - 21 * 86_400_000) } }, select: { painFlag: true, completedAt: true, session: { select: { scheduledDate: true } } } }),
      ]);
      const since = (firstPlan?.startDate ?? account?.createdAt ?? new Date()).toISOString().slice(0, 10);
      const pain = answers.filter((row) => Boolean(row.painFlag)).map((row) => ({ date: (row.session?.scheduledDate ?? row.completedAt).toISOString().slice(0, 10), pain: row.painFlag !== 'none' }));
      return buildWeekStory({ sessions, activities, todayBR, since, statusOf, pain });
    } catch (error) {
      console.warn(`Texto da semana indisponivel para ${userId}: ${error instanceof Error ? error.message.slice(0, 120) : 'erro'}`);
      return [];
    }
  }

  /** Calcula o overview de evolução de um aluno. Endpoint: GET /me/evolution/overview */
  async getOverview(userId: string, recentWeeks = 12): Promise<EvolutionOverview> {
    const todayBR = getTodayBR();
    const sessions = await this.fetchRawSessions(userId);
    const activities = await this.fetchRealizedActivities(userId);

    const weeklyVolumes = this.buildWeeklyVolumes(sessions, activities, todayBR);

    // Últimas N semanas para o gráfico
    const cutoffDate = subtractWeeks(todayBR, recentWeeks);
    const recentWeekVolumes = weeklyVolumes.filter((w) => w.weekStart >= cutoffDate);

    const totalSemRegistro = sessions.filter(
      (s) => this.classifySession(s, todayBR) === 'sem_registro',
    ).length;

    // Soma total de km realizado (03/10/2026): atividades objetivas correspondentes e alternativas
    // (ActivityLog) + km legado de sessões feitas por feedback manual, sem vínculo, sem contar duas vezes.
    const realizedFromActivities = activities.reduce((sum, a) => sum + (a.distanceKm ?? 0), 0);
    const realizedFromLegacySessions = sessions
      .filter(
        (s) =>
          (s.completionStatus === 'done' || s.completionStatus === 'adjusted') &&
          !s.hasActiveLink &&
          s.origin !== 'device_extra' &&
          s.distanceKm != null,
      )
      .reduce((sum, s) => sum + (s.distanceKm ?? 0), 0);
    const totalKmPercorridos = Math.round((realizedFromActivities + realizedFromLegacySessions) * 10) / 10;

    const dataAvailableSince =
      sessions.length > 0 ? sessions[0].scheduledDate : null;

    const totalWeeksWithPlan = weeklyVolumes.length;

    return {
      dataAvailableSince,
      totalWeeksWithPlan,
      totalSemRegistro,
      totalKmPercorridos,
      adherence: {
        allTime: this.buildAdherenceSummary(sessions, todayBR, 'all_time'),
        last4Weeks: this.buildAdherenceSummary(sessions, todayBR, 'last_4_weeks'),
        last8Weeks: this.buildAdherenceSummary(sessions, todayBR, 'last_8_weeks'),
      },
      consistency: this.buildConsistencyStreak(weeklyVolumes, sessions, todayBR),
      modalityBreakdown: this.buildModalityBreakdown(sessions, todayBR),
      recentWeeks: recentWeekVolumes,
      calculatedAt: new Date().toISOString(),
    };
  }

  /** Calcula a série temporal completa. Endpoint: GET /me/evolution/series */
  async getSeries(userId: string): Promise<EvolutionSeries> {
    const todayBR = getTodayBR();
    const sessions = await this.fetchRawSessions(userId);
    const activities = await this.fetchRealizedActivities(userId);

    return {
      weeks: this.buildWeeklyVolumes(sessions, activities, todayBR),
      months: this.buildMonthlyAggregates(sessions, activities, todayBR),
      calculatedAt: new Date().toISOString(),
    };
  }

  /**
   * Modalidades distintas com sessão real no histórico válido deste aluno (26/09/2026) — usado pra
   * descobrir quais séries por modalidade fazem sentido oferecer, sem hardcodar uma lista fixa que
   * pode ficar desatualizada (ver caso real: 'forca' e 'musculacao' já coexistiram como valores).
   */
  async getDistinctModalities(userId: string): Promise<string[]> {
    const rows = await this.prisma.trainingSession.findMany({
      where: { userId, scheduledDate: { gte: TRAINING_INTELLIGENCE_DATA_CUTOFF } },
      distinct: ['modality'],
      select: { modality: true },
    });
    return rows.map((r) => r.modality).filter((m): m is string => Boolean(m));
  }

  /**
   * Mesma série semanal, filtrada por UMA modalidade (26/09/2026 — auditoria Volume/Aderência/ACWR,
   * item 6 do pedido). Reaproveita 100% a mesma agregação/classificação — FILTRAR as sessões antes,
   * nunca uma segunda fórmula. Usado pela Training Intelligence pra oferecer Volume/Aderência por
   * modalidade sem duplicar o cálculo de EvolutionMetricService.
   */
  // 16/12/2026: `modality` e' um dos quatro GRUPOS (corrida inclui esteira; fortalecimento; musculacao; outras) ou uma modalidade bruta, que vira o seu grupo. `exact` mantem a leitura antiga, so' da modalidade bruta (ferramenta de conciliacao das medalhas).
  async getSeriesByModality(userId: string, modality: string, options: { exact?: boolean } = {}): Promise<EvolutionSeries> {
    const todayBR = getTodayBR();
    const sessions = await this.fetchRawSessions(userId, modality, options.exact);
    const activities = await this.fetchRealizedActivities(userId, modality, options.exact);

    return {
      weeks: this.buildWeeklyVolumes(sessions, activities, todayBR),
      months: this.buildMonthlyAggregates(sessions, activities, todayBR),
      calculatedAt: new Date().toISOString(),
    };
  }

  /** Volume de corrida/esteira sem repetir atividades que pertencem à mesma família. */
  async getRunSeries(userId: string): Promise<EvolutionSeries> {
    const todayBR = getTodayBR();
    const [sessions, activities] = await Promise.all([
      this.fetchRawSessions(userId),
      this.fetchRealizedActivities(userId, 'corrida'),
    ]);
    const runSessions = sessions.filter((session) => {
      const modality = canonicalModality(session.modality);
      return modality === 'corrida' || modality === 'esteira';
    });

    return {
      weeks: this.buildWeeklyVolumes(runSessions, activities, todayBR, false),
      months: this.buildMonthlyAggregates(runSessions, activities, todayBR, false),
      calculatedAt: new Date().toISOString(),
    };
  }

  /** Períodos que não podem fundamentar uma nova medalha sem reconciliar as observações. */
  async getRunMedalUncertainty(userId: string): Promise<{ weeks: Set<string>; months: Set<string> }> {
    // ai-scope: nao-ia (incerteza de volume para MEDALHAS — regra de produto do aluno, nunca enviada a IA)
    const [activities, sessions] = await Promise.all([
      this.prisma.activityLog.findMany({
        where: { userId, startedAt: { gte: TRAINING_INTELLIGENCE_DATA_CUTOFF } },
        select: {
          id: true, startedAt: true, utcOffsetMinutes: true, sport: true, distanceMeters: true,
          executionClassification: true, physicalIdentityStatus: true, physicalCanonicalActivityLogId: true,
        },
      }),
      this.prisma.trainingSession.findMany({
        where: { userId, scheduledDate: { gte: TRAINING_INTELLIGENCE_DATA_CUTOFF }, modality: { in: ['corrida', 'esteira'] } },
        select: {
          scheduledDate: true, modality: true, completion: { select: { status: true, distanceKm: true } },
          executionLinks: { where: { status: { in: ['active', 'candidate'] } }, select: { status: true } },
        },
      }),
    ]);
    const weeks = new Set<string>();
    const months = new Set<string>();
    const mark = (day: string) => { weeks.add(getWeekStart(day)); months.add(getMonth(day)); };
    const runActivities = activities.filter((a) => {
      const modality = canonicalModality(a.sport);
      return (modality === 'corrida' || modality === 'esteira') && a.distanceMeters != null;
    });
    for (const activity of runActivities) {
      if (activity.executionClassification === 'ambiguous' || activity.executionClassification == null ||
          !['unique', 'matched'].includes(activity.physicalIdentityStatus ?? '') ||
          (activity.physicalIdentityStatus === 'matched' && !activity.physicalCanonicalActivityLogId)) {
        mark(localIsoDate(activity.startedAt, activity.utcOffsetMinutes));
      }
    }
    for (const session of sessions) {
      if (!session.completion || !['done', 'adjusted'].includes(session.completion.status) || session.completion.distanceKm == null ||
          session.executionLinks.some((link) => link.status === 'active')) continue;
      const day = session.scheduledDate.toISOString().slice(0, 10);
      if (session.executionLinks.some((link) => link.status === 'candidate')) mark(day);
      const sessionDay = Date.parse(`${day}T12:00:00Z`);
      for (const activity of runActivities) {
        const activityDay = localIsoDate(activity.startedAt, activity.utcOffsetMinutes);
        if (Math.abs(Date.parse(`${activityDay}T12:00:00Z`) - sessionDay) <= 86_400_000 &&
            activity.distanceMeters != null &&
            Math.abs(activity.distanceMeters / 1000 - session.completion.distanceKm) <=
              Math.max(0.5, 0.1 * Math.max(activity.distanceMeters / 1000, session.completion.distanceKm))) {
          mark(day);
          mark(activityDay);
        }
      }
    }
    return { weeks, months };
  }
}
