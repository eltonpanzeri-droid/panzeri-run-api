import { HistorySummaryService } from '../history-summary/history-summary.service';
import { extraSessionMeasureError } from './extra-session-limits';
import { SEVERE_PAIN_ABOVE, severePainAlert } from '../pain-reports/severe-pain-alert';
import { scheduleContextForPrompt } from '../common/schedule-context';
import { keepLinksAsStudentDecision } from '../activity-execution/executed-date-move';
import { appendDateChange, movedInfo } from '../activity-execution/date-change';
import { BadRequestException, HttpException, Injectable, InternalServerErrorException, Logger, NotFoundException, OnApplicationBootstrap, Optional } from '@nestjs/common';
import { requestZeppWorkoutSync } from '../zepp/zepp-workout-trigger';
import { sanitizeStructuredExtra } from './structured-extra';
import { estimateStrengthMinutes } from './strength-entry';
import { isRunModality } from '../activity-execution/canonical-modality';
import { TEST_MARKER, TEST_SESSION_NOTES, TEST_SESSION_TITLE, toThreeKmTest } from './physical-test';
import { threeKmInPlanTelegramText } from '../physiology/physical-test-notices';
import { hasMainRaceInWeek, lastTestDate, testIsStale } from './test-offer';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { parseStrengthSplitRecord, strengthSplitForPrompt } from '../common/strength-split';
import { readRoutineState, ROUTINE_ALL_REST_CODE, ROUTINE_REQUIRED_CODE } from '../common/routine-state';
import { collapseEqualRange, runPaceHeaderLabel } from './range-display';
import { pickCanonicalPerEvent } from '../activity-execution/canonical-observation';
import { buildRecordingChoices, type RecordingChoice } from '../activity-execution/recording-choices';
import { canonicalModality } from '../activity-execution/canonical-modality';
import type { AnalysisCorrectionRecord } from '../activity-execution/analysis-validity';
import { readPending } from '../activity-execution/pending-reevaluation';
import { sleepDurationHoursEstimate } from '../workout-completions/workout-completions.service';
import { normalizePain } from '../workout-completions/pain-scale';
import { runnerStrengthExercises } from './runner-strength-library';
import { gymExerciseLibrary } from './gym-exercise-library';
import {
  MethodologyAvailability,
  MethodologyInput,
  RunSessionDecision,
  StrengthSessionDecision,
  WeeklyMethodologyDecision,
  SessionPartDecision,
  PANZERI_METHODOLOGY_VERSION,
  PANZERI_PRESCRIPTION_PRINCIPLES,
  sanitizeInterviewAnswers,
  stripRoutineKeysFromAnswers,
  parseMmSsToSeconds,
  isCurrentlyRunning,
  requiredStrengthSlots,
} from './training-methodology';
import { buildMissingStrengthNotice } from './missing-strength-notice';
import { isNotAWalk, PAIN_WALK_STUDENT_NOTE, PAIN_WALK_TITLE } from './pain-walk';
import { PrescriptionAgentService, PaceEvidence, AiFailureInfo } from './prescription-agent.service';
import { PainReportsService } from '../pain-reports/pain-reports.service';
import { TargetRacesService } from '../target-races/target-races.service';
import { selfReportedRuns } from '../best-marks/best-marks';
import { TargetRaceCalendarService } from '../target-races/target-race-calendar.service';
import { HealthIndicatorsService } from '../training-intelligence/health-indicators.service';
import { OperationalReferenceService } from '../physiology/operational-reference.service';
import { TelegramService, formatStudentCode } from '../billing/telegram.service';
import { PrescriptionTraceService } from './prescription-trace.service';
import { ExecutionAnalysisService, WeeklyReportDraft } from '../activity-execution/execution-analysis.service';
import { AnalystDraft, TrainingAnalystService } from './training-analyst.service';
import { toPrescriberEvidence } from './training-analyst';
import { runWithAiScope, aiBlockedProviders } from '../ai-governance/ai-scope';
import { AiDataEligibility } from '../ai-governance/ai-data-eligibility.service';
import { neutralizePlansForAi, neutralizeSessionsForAi } from '../ai-governance/ai-session-filter';
import { withEffectiveExecutionAll, withEffectiveExecutionPlans } from '../activity-execution/effective-execution';
import { AgentCallTrace, buildEvidenceIndex, DeclaredReasoning, declaredKey, SessionForTrace, sourceProvidersOf } from './prescription-trace';
import {
  ContextGap, describeError, formatObservationForAgent, formatPendingProfileEvent, selectHistoryWeeks, selectRelevantReportEntries,
} from './student-information-context';
import { NotificationsService } from '../notifications/notifications.service';
import { MessagingService } from '../messaging/messaging.service';
import { planGeneratedEmail, planGeneratedPush } from './plan-generated-notice';
import { collectWeeklyEmailData } from './weekly-email-data';
import { WeeklyCheckInService } from './weekly-checkin.service';
import { belongsToPlanWeek, pairPendingWithFeedback } from '../activity-execution/session-validity';
import { executionWeekStart, weekStartOfDate as getWeekStartFromDate } from '../common/weekly-volume';
import { StudentProfileService, ProfileEventCode } from './student-profile.service';
import { MenstrualCycleService } from '../menstrual-cycle/menstrual-cycle.service';
import { AthleteStateSnapshotService } from '../training-intelligence/athlete-state-snapshot.service';
import { ReassessmentService } from '../reassessment/reassessment.service';
import { buildCompactAgentContext, describeContextSize, limitCompactAgentContext } from '../training-intelligence/compact-agent-context';
import { ReportTimelineService } from '../reporter/report-timeline.service';
import { STUDENT_REPORT_SOURCE_TYPES } from '../reporter/report-timeline.constants';
import { EXTRA_ANSWER_LINK_PREFIX, SessionExecutionLinkService, WeekReconciliation, localCalendarDate } from '../activity-execution/session-execution-link.service';
import { ShoesService } from '../shoes/shoes.service';
import { describeSessionShape, formatDirectiveForAgent, formatRecordedSession } from './agent-context-format';
import { shortStepLabel } from './step-label';
import { LATEST_TEST_ORDER, testDate } from '../fitness-tests/performance-calculations';

interface SessionTemplate {
  title: string;
  modality: string;
  sessionType: string;
  zone: string;
  durationMin: number;
  notes: string;
}

interface RunStep {
  label: string;
  durationMin: number;
  durationMinLower: number;
  durationMinUpper: number;
  durationRange: string;
  durationType: string;
  distanceValue: number;
  distanceUnit: string;
  paceRange?: string | null;
  speedRange?: string | null;
  guidance?: string;
}

interface RunBlock extends Partial<RunStep> {
  label: string;
  repeatCount?: number;
  steps?: RunStep[];
}

const dayNames = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab'];
const planEngineVersion = 'rules-v11-' + PANZERI_METHODOLOGY_VERSION;

// Orientacao de aquecimento (treinador, 10/12/2026): so' texto. Nao e' treino, nao entra em blocos nem conta no volume. Nao ha' texto de desaquecimento.
const STANDARD_WARMUP_TEXT = 'Faça de 5 a 15 minutos de aquecimento com uma caminhada ou trote leve.';

// Disjuntor contra gasto em loop: current() e chamado toda vez que ALGUEM SO ABRE a pagina do
// aluno (painel do treinador ou app da aluna) — nao e uma acao explicita de "gerar treino". Se a
// geracao com IA falhar (bug, cota, instabilidade), o plano fica desatualizado pra sempre e
// current() tenta gerar de novo TODA vez que a pagina e reaberta, sem limite nenhum. Na pratica
// isso ja causou um gasto real e repetido so de reabrir a pagina de um aluno com problema
// enquanto o proprio bug estava sendo investigado — cada reabertura custava uma chamada cara ao
// Opus, com 2 tentativas internas, e falhava de novo. Este cooldown garante que, apos uma falha,
// o sistema espera antes de tentar de novo automaticamente, em vez de gastar a cada visualizacao.
const AI_FAILURE_COOLDOWN_MS = 10 * 60 * 1000;
// Auditoria Astra (29/09/2026), item 02 — acima do teto real de uma geracao (TASK_TIMEOUT_MS em
// ai-queue.service.ts, 10min) com folga, pra nunca reclamar uma trava de uma geracao ainda em
// andamento de verdade.
export const GENERATION_LOCK_STALE_AFTER_MS = 15 * 60 * 1000;
const PAIN_ALERT_COOLDOWN_MS = 12 * 60 * 60 * 1000;
// Domingo a partir dessa hora (Sao Paulo): a semana seguinte fica "liberada" pro botao
// "Gerar treino da semana" (generateCurrentWeekOnDemand) poder gerar a semana seguinte em vez
// da atual (a primeira geracao, generateFirstWeekIfNeeded, nao usa mais essa constante — ver
// comentario la, o adiamento pra "domingo" foi removido por deixar alunas presas sem programa).
const WEEKLY_RELEASE_HOUR = 12;

// Limite de tentativas do proprio aluno gerando a semana pelo botao (pedido explicito do
// treinador 16/08 — nao ligar a IA de novo automaticamente a cada toque de botao, custo real e
// decisao dele). Base de 2 tentativas por semana (reseta sozinho quando a semana-alvo muda);
// alem disso so com liberacao manual do treinador (User.generationExtraAttempts). O intervalo
// minimo entre a 1a e a 2a tentativa existe pra dar tempo da 1a realmente terminar (sucesso ou
// timeout, ver AiQueueService TASK_TIMEOUT_MS) antes de deixar tentar de novo — por isso tem que
// ser >= TASK_TIMEOUT_MS sempre. Atualizado junto em 20/08 quando o timeout subiu de 300s pra
// 600s (10min) — se esse valor ficasse pra tras, o aluno poderia tentar de novo antes da 1a
// tentativa sequer ter tido chance de terminar.
const BASE_GENERATION_ATTEMPTS = 2;

// Resultado de routineAlignment (01/11/2026): `stale` = o programa ativo da semana-alvo foi gerado com outra rotina; `canRegenerate` = a aluna pode refaze-lo sozinha (nada executado, semana nao iniciada).
export interface RoutineAlignment {
  status: 'sem_rotina' | 'sem_programa' | 'alinhado' | 'ha_execucao' | 'semana_iniciada' | 'pode_refazer';
  stale: boolean;
  canRegenerate: boolean;
  weekStart: string | null;
}
const GENERATION_ATTEMPT_COOLDOWN_MS = 601_000; // 10 min e 1 s depois da tentativa (Elton, 14/12/2026)

// Shape bruto de WorkoutCompletion (tal como vem do Prisma, com include:{completion:true}) usado
// tanto por `sessions[].completion` (prescricao normal) quanto, a partir do Feedback de Atividade
// Alternativa (02/10/2026), por `alternativeActivities[].completion` (sessao sintetica
// 'device_extra') — ver TrainingPlansService.mapCompletion.
interface RawWorkoutCompletion {
  status: string;
  completedAt: Date;
  feedbackSkippedAt?: Date | null;
  durationMin: number | null;
  distanceKm: number | null;
  avgPaceSecondsKm: number | null;
  perceivedEffort: number | null;
  satisfaction: string | null;
  satisfactionElaboracao: string | null;
  satisfactionCapacidade: string | null;
  satisfactionCarga: string | null;
  painFlag: string | null;
  painTiming: string | null;
  notes: string | null;
  details: unknown;
  preSleepQuality: number | null;
  prePhysicalFatigue: number | null;
  preStressLevel: number | null;
  preMotivation: number | null;
  postWorkoutFeeling: number | null;
  sleepDurationCategory: string | null;
  sleepScheduleIrregularity: number | null;
  sleepInterruption: number | null;
  sleepDifficulty: number | null;
  preMentalFatigue: number | null;
  executionVsPrescribed: number | null;
  executionBehavior: string | null;
  postPhysicalFatigue: number | null;
  postMentalFatigue: number | null;
  emotionalExperienceDuring: number | null;
  mentalStateChangePrePost: number | null;
  feedbackVersion: number;
  avgHeartRate: number | null;
  maxHeartRate: number | null;
  // Meus Tenis (04/10/2026) — presente so' quando o include da query trouxe shoeUsage junto.
  shoeUsage?: { shoeId: string } | null;
}

// Sessoes COM registro do aluno, em ordem cronologica: a lista de que sai recordedSessions (e a proveniencia, pelos mesmos indices).
function recordedSessionsOf<S extends { scheduledDate: Date; completion: unknown }>(plan: { sessions: S[] }) {
  return plan.sessions
    .filter((session): session is S & { completion: NonNullable<S['completion']> } => session.completion !== null)
    .sort((a, b) => a.scheduledDate.getTime() - b.scheduledDate.getTime());
}

// Selects das sessoes de recorde (maior longao e sessoes perto do recorde). Extraidos para constantes para a versao "neutralizada para IA" usar exatamente o mesmo formato.
const RECORD_RUN_SELECT = { scheduledDate: true, origin: true, structure: true, completion: { select: { status: true, distanceKm: true, durationMin: true, avgHeartRate: true, maxHeartRate: true, avgPaceSecondsKm: true, satisfaction: true, details: true } }, executionLinks: { where: { status: 'active' }, select: { activityLog: { select: { provider: true, startedAt: true, distanceMeters: true, durationSec: true, avgHeartRateBpm: true, maxHeartRateBpm: true } } } } } satisfies Prisma.TrainingSessionSelect;

// 08/11/2026 (caso Brenda): uma geracao dura de 30 s a 5 min e a tentativa e' contada ANTES da chamada da IA. Se o servidor reinicia no meio (deploy), a geracao morre sem erro, a tentativa fica gasta e a aluna
// chega a "tentativas esgotadas" sem ter tido uma tentativa de verdade. Ao subir, o servidor devolve a tentativa de quem estava gerando ha' menos desta janela e nao tem programa novo desde entao.
export const INTERRUPTED_ATTEMPT_WINDOW_MS = 8 * 60_000;

/** Quantas semanas para tras a aluna pode abrir pelo "Anterior" (30 anos; cobre o historico importado). */
const MAX_WEEKS_BACK = 1560;

@Injectable()
export class TrainingPlansService implements OnApplicationBootstrap {
  private readonly logger = new Logger(TrainingPlansService.name);

  async onApplicationBootstrap(): Promise<void> {
    try {
      const refunded = await this.refundInterruptedGenerationAttempts();
      if (refunded > 0) this.logger.warn(`Reinicio do servidor interrompeu a geracao de ${refunded} aluna(s): a tentativa foi devolvida.`);
    } catch (error) {
      this.logger.warn(`Nao consegui conferir geracoes interrompidas: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  // Devolve UMA tentativa (e zera o intervalo de espera) de quem comecou a gerar dentro da janela e nao tem programa criado depois do inicio. Idempotente: so' mexe se o contador e a hora ainda forem os lidos.
  async refundInterruptedGenerationAttempts(now: Date = new Date()): Promise<number> {
    const since = new Date(now.getTime() - INTERRUPTED_ATTEMPT_WINDOW_MS);
    const users = await this.prisma.user.findMany({
      where: { generationAttemptsUsed: { gte: 1 }, lastGenerationAttemptAt: { gte: since } },
      select: { id: true, generationAttemptsUsed: true, lastGenerationAttemptAt: true },
    });
    let refunded = 0;
    for (const user of users) {
      const startedAt = user.lastGenerationAttemptAt as Date;
      const created = await this.prisma.trainingPlan.findFirst({ where: { userId: user.id, createdAt: { gte: startedAt } }, select: { id: true } });
      if (created) continue; // a geracao terminou
      const result = await this.prisma.user.updateMany({
        where: { id: user.id, generationAttemptsUsed: user.generationAttemptsUsed, lastGenerationAttemptAt: startedAt },
        data: { generationAttemptsUsed: user.generationAttemptsUsed - 1, lastGenerationAttemptAt: null },
      });
      refunded += result.count;
    }
    return refunded;
  }

  private readonly recentAiFailures = new Map<string, number>();
  // Erros que o treinador JA recebeu por Telegram (falha da IA): generateWeek() nao avisa de novo.
  private readonly alertedFailures = new WeakSet<object>();
  private readonly recentPainAlerts = new Map<string, number>();
  // Trava contra disparo duplo do botao "Gerar treino da semana" (toque duplo, ou o app tentando
  // de novo apos uma conexao instavel) — guarda a Promise em andamento por aluna; uma segunda
  // chamada simultanea reaproveita a mesma Promise em vez de disparar uma segunda geracao. Mesmo
  // idioma de recentAiFailures/recentPainAlerts (em memoria, nao e lock distribuido de verdade —
  // nao sobrevive a mais de uma instancia da API, mas suficiente pro tamanho atual da operacao).
  private readonly currentWeekGenerationInFlight = new Map<string, Promise<{ generated: boolean; reason: string }>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly prescriptionAgent: PrescriptionAgentService,
    private readonly painReports: PainReportsService,
    private readonly targetRaces: TargetRacesService,
    private readonly telegram: TelegramService,
    private readonly studentProfile: StudentProfileService,
    private readonly notifications: NotificationsService,
    private readonly weeklyCheckIn: WeeklyCheckInService,
    private readonly menstrualCycle: MenstrualCycleService,
    private readonly athleteStateSnapshot: AthleteStateSnapshotService,
    private readonly reassessmentService: ReassessmentService,
    private readonly reportTimeline: ReportTimelineService,
    private readonly sessionExecutionLink: SessionExecutionLinkService,
    private readonly shoes: ShoesService,
    // Etapa 1.2a: rastreabilidade OBRIGATORIA (correcao pos-revisao do Astra, 10/10/2026). Sem ela o servico nem sobe (DI) e nenhuma chamada a IA
    // de prescricao e' feita (requireTrace()). Nao existe caminho para gerar prescricao sem trilha.
    private readonly trace: PrescriptionTraceService,
    // Etapa 2.1: analise de execucao. Opcional de proposito: o relatorio da semana anterior e' informacao adicional e nunca bloqueia a geracao.
    @Optional() private readonly executionAnalysis?: ExecutionAnalysisService,
    // Etapa 2.2: Analista de Treinos (deterministico, sem IA). Opcional de proposito: e' evidencia adicional e nunca bloqueia a geracao.
    @Optional() private readonly analyst?: TrainingAnalystService,
    // Governanca de dados para IA (Central Universal, Lote 1): define quais provedores NAO podem alimentar os agentes deste aluno. Opcional so' para os testes
    // que constroem o servico sem Nest; no app o modulo sempre injeta, e sem escopo as chamadas de IA com dado de dispositivo falham fechadas (AiEgressGuard).
    @Optional() private readonly aiEligibility?: AiDataEligibility,
    // Prova alvo no calendario (29/10/2026): depois de cada geracao, a prova entra/substitui a corrida do dia sem tocar nas outras modalidades. Opcional so' para testes sem Nest.
    @Optional() private readonly raceCalendar?: TargetRaceCalendarService,
    // Indicadores de saude autorizados alem das 5 variaveis do snapshot (29/10/2026): resumo seletivo no contexto da IA. Opcional: nunca bloqueia a geracao.
    @Optional() private readonly healthIndicators?: HealthIndicatorsService,
    // Referencia fisiologica operacional (Testes fisicos, 30/10/2026): leitura e ajustes. Opcional: aluno sem avaliacao ou falha na leitura nunca bloqueia a geracao.
    @Optional() private readonly operationalReference?: OperationalReferenceService,
    // E-mail ao aluno quando o programa da semana fica pronto (18/11/2026). Opcional: falha ou ausencia nunca bloqueia a geracao.
    @Optional() private readonly messaging?: MessagingService,
    // Resumo de todo o historico de corrida (16/12/2026): fatos com data, para o agente. Opcional: falha nunca bloqueia a geracao.
    @Optional() private readonly historySummary?: HistorySummaryService,
  ) {}

  private async runHistoryFor(userId: string, contextGaps: ContextGap[]): Promise<{ historicoDeCorrida: string | null; historicoDeCorridaProviders: string[] }> {
    const nothing = { historicoDeCorrida: null, historicoDeCorridaProviders: [] as string[] };
    if (!this.historySummary) return nothing;
    return this.historySummary.preview(userId).then((result) => ({ historicoDeCorrida: result.text as string | null, historicoDeCorridaProviders: result.providers })).catch((error) => {
      this.logger.warn(`Resumo do historico indisponivel para ${userId}: ${describeError(error)}`);
      contextGaps.push({ source: 'historico_semanal', severity: 'degradado', reason: describeError(error), effect: 'O resumo de todo o historico de corrida NAO pode ser lido; decida com os demais dados e nao presuma falta de historico.' });
      return nothing;
    });
  }

  // Referencia fisiologica operacional atual para os agentes de IA (null = aluno sem avaliacao). Nunca lanca: contexto adicional nao bloqueia a geracao.
  private async referenceForAgents(userId: string) {
    try {
      return (await this.operationalReference?.getAgentView(userId)) ?? null;
    } catch (error) {
      this.logger.warn(`Referencia fisiologica indisponivel para o aluno ${userId}: ${(error as Error).message}`);
      return null;
    }
  }

  // Aplica a proposta de ajuste da referencia feita pela IA de prescricao (depois de o programa estar salvo). Falha ou descarte nunca afetam o programa.
  private async applyReferenceAdjustment(userId: string, studentName: string, studentCode: number | null | undefined, proposal: { indicadores: Array<{ chave: string; novoValor: number }>; evidencias: Array<{ data: string; descricao: string }>; justificativa: string } | null | undefined) {
    if (!proposal || !this.operationalReference) return;
    try {
      const result = await this.operationalReference.proposeAdjustment(userId, { ...proposal, proposedBy: 'prescription_agent' });
      const who = `${studentName} (Cod. ${formatStudentCode(studentCode ?? null)})`;
      if (result.accepted) {
        await this.telegram.notifyCoach(`🎯 A IA ajustou a referencia fisiologica de um aluno com base nos treinos.\nAluno: ${who}\nJustificativa: ${proposal.justificativa}\nOs resultados originais dos testes foram preservados.`);
      } else {
        this.logger.warn(`Proposta de ajuste de referencia descartada (aluno ${userId}): ${result.reasons.join('; ')}`);
        await this.telegram.notifyCoach(`ℹ️ A IA propos ajustar a referencia fisiologica de um aluno, mas a proposta foi descartada pelas salvaguardas.\nAluno: ${who}\nMotivo: ${result.reasons.join('; ')}\nNada foi alterado.`);
      }
    } catch (error) {
      this.logger.warn(`Falha ao registrar ajuste de referencia (aluno ${userId}): ${(error as Error).message}`);
    }
  }

  // Executa `fn` dentro do escopo de IA deste aluno: leitores que alimentam prompts passam a tratar como inexistentes os dados dos provedores nao autorizados.
  private async withAiScope<T>(userId: string, fn: () => Promise<T>): Promise<T> {
    if (!this.aiEligibility) return fn();
    const scope = await this.aiEligibility.scopeFor(userId, 'external_ai');
    return runWithAiScope(scope, fn);
  }

  // Corridas REALIZADAS prescritas/registradas, da maior para a menor distancia, pela regra unica (relogio vinculado; senao o informado em feito/ajustado). Base do maior longao
  // e das sessoes perto dele. Passa pelo filtro de consentimento de IA ANTES (valor de provedor bloqueado nunca vira recorde). 03/12/2026: antes so' o valor gravado no registro
  // contava (corrida so' no relogio sumia; numero copiado do programa virava recorde).
  private async realizedRunSessions(userId: string) {
    const rows = await this.prisma.trainingSession.findMany({
      where: {
        userId,
        modality: { in: ['corrida', 'esteira'] },
        OR: [{ completion: { status: { in: ['done', 'adjusted'] }, distanceKm: { not: null } } }, { executionLinks: { some: { status: 'active' } } }],
      },
      select: RECORD_RUN_SELECT,
    });
    return withEffectiveExecutionAll(neutralizeSessionsForAi(rows))
      .filter((s) => (s.completion?.status === 'done' || s.completion?.status === 'adjusted') && s.completion.distanceKm != null)
      .sort((a, b) => (b.completion!.distanceKm as number) - (a.completion!.distanceKm as number));
  }

  // Garante, ANTES de gastar uma chamada de IA, que o servico de rastreabilidade esta presente (protege tambem contra stubs/configuracao incompleta).
  private requireTrace(): PrescriptionTraceService {
    if (!this.trace || typeof this.trace.persistWeekly !== 'function' || typeof this.trace.persistDayRegeneration !== 'function' || typeof this.trace.collectProvenance !== 'function' || typeof this.trace.collectExecutionProvenance !== 'function') {
      this.logger.error('Servico de rastreabilidade indisponivel: geracao de prescricao recusada antes de chamar a IA.');
      throw new InternalServerErrorException('Rastreabilidade das prescricoes indisponivel. Nenhuma prescricao foi gerada.');
    }
    return this.trace;
  }

  // Etapa 1.1 (09/10/2026) — carrega, de forma EXPLICITA, todo o contexto textual do aluno que o Prescritor precisa:
  //  - prontuario (resumo condensado) + eventos ainda NAO condensados, em texto bruto, se a condensacao falhar;
  //  - relatos do aluno ja interpretados pelo Relator (persistentes/relevantes/resolvidos), em ordem cronologica;
  //  - relatos ainda SEM interpretacao (em andamento ou com falha), em texto bruto — nada se perde enquanto o
  //    processamento nao termina (nao se espera o Relator: o texto bruto vai junto e e marcado como tal);
  //  - lacunas: qualquer parte que nao pode ser recuperada vira um ContextGap (jamais um catch silencioso).
  // Nunca lanca: uma falha vira lacuna. Com refreshProfile=false (regeneracao de um dia) nenhuma IA e chamada.
  private async loadStudentInformationContext(userId: string, options: { refreshProfile: boolean }) {
    const gaps: ContextGap[] = [];
    let studentProfileSummary = '';
    let pendingProfileEvents: string[] = [];
    let studentReports: ReturnType<typeof selectRelevantReportEntries>['interpreted'] = [];
    let pendingStudentReports: ReturnType<typeof selectRelevantReportEntries>['pending'] = [];
    let interpretedReportIds: string[] = [];
    let pendingReportIds: string[] = [];
    let pendingProfileEventIds: string[] = [];
    let pendingProfileEventCodes: string[] = [];
    // O resumo condensado do prontuario pode ter absorvido o texto do relatorio de evolucao (evento REASSESSMENT_COMPLETED), escrito por IA a partir do
    // estado/volume do atleta: para a exclusao de dados de provedor ele e' tratado como narrativa derivada. Falha ao consultar => conservador (true).
    let profileNarrativeDerived = false;

    if (options.refreshProfile) {
      try {
        await this.reportTimeline.retryStalledAnalyses(userId);
      } catch (error) {
        gaps.push({ source: 'relatos_do_aluno', severity: 'informativo', reason: describeError(error), effect: 'O reprocessamento de relatos sem interpretacao nao rodou; eles seguem em texto bruto em relatosAindaNaoInterpretadosDoAluno.' });
      }
    }

    try {
      const profile = options.refreshProfile
        ? await this.studentProfile.refreshProfileDetailed(userId)
        : await this.studentProfile.loadProfileContext(userId);
      studentProfileSummary = profile.summary;
      pendingProfileEvents = profile.pendingEvents.map((event) => formatPendingProfileEvent(event));
      pendingProfileEventIds = profile.pendingEvents.map((event) => event.id);
      pendingProfileEventCodes = profile.pendingEvents.map((event) => event.code);
      if (profile.status === 'failed') {
        gaps.push({ source: 'prontuario', severity: 'informativo', reason: 'A condensacao do prontuario falhou nesta geracao.', effect: `${profile.pendingEvents.length} evento(s) recente(s) ainda nao estao no resumo do prontuario; foram entregues em texto bruto em eventosDoProntuarioAindaNaoCondensados.` });
      }
    } catch (error) {
      gaps.push({ source: 'prontuario', severity: 'degradado', reason: describeError(error), effect: 'O prontuario do aluno NAO pode ser recuperado; o historico condensado (inclusive restricoes persistentes) pode estar ausente deste contexto.' });
    }

    try {
      profileNarrativeDerived = ((await this.prisma.studentProfileEvent?.count?.({ where: { userId, code: { in: ['REASSESSMENT_COMPLETED', 'TRAINING_ANALYSIS_FINDINGS', 'EXECUTION_LINK_CORRECTED'] } } })) ?? 0) > 0;
    } catch {
      profileNarrativeDerived = true;
    }

    let deliveredReportCount = 0;
    try {
      const select = {
        id: true, sourceType: true, relatedLabel: true, originalText: true, occurredAt: true, analyzedAt: true, analysisError: true, createdAt: true,
        facts: true, perception: true, themes: true, temporality: true, longitudinalNote: true, hypotheses: true, relevance: true,
      } as const;
      // Duas leituras: (1) os persistentes de QUALQUER idade (restricao dita uma vez vale ate o aluno dizer o contrario — nao
      // pode sair do contexto por haver muitos relatos mais novos); (2) os relatos recentes/pendentes.
      const [persistentRows, recentRows] = await Promise.all([
        this.prisma.studentReportEntry.findMany({ where: { userId, temporality: 'PERSISTENTE_ATE_CONTRARIO' }, orderBy: { occurredAt: 'desc' }, take: 60, select }),
        this.prisma.studentReportEntry.findMany({ where: { userId }, orderBy: { occurredAt: 'desc' }, take: 300, select }),
      ]);
      const seen = new Set<string>();
      const rows = [...persistentRows, ...recentRows].filter((entry) => (seen.has(entry.id) ? false : (seen.add(entry.id), true)));
      const selected = selectRelevantReportEntries(rows);
      studentReports = selected.interpreted;
      pendingStudentReports = selected.pending;
      interpretedReportIds = selected.interpretedIds;
      pendingReportIds = selected.pendingIds;
      deliveredReportCount = selected.interpreted.length;
      if (selected.pending.length > 0) {
        gaps.push({ source: 'relatos_do_aluno', severity: 'informativo', reason: `${selected.pending.length} relato(s) do aluno ainda sem interpretacao (em andamento ou com falha).`, effect: 'O texto bruto foi entregue em relatosAindaNaoInterpretadosDoAluno; nada foi descartado.' });
      }
      if (selected.omittedForBudget > 0) {
        gaps.push({ source: 'relatos_do_aluno', severity: 'informativo', reason: `${selected.omittedForBudget} relato(s) mais antigos e nao persistentes ficaram fora por limite de tamanho.`, effect: 'Os relatos persistentes e os mais recentes foram preservados; o historico completo segue consultavel no sistema.' });
      }
    } catch (error) {
      gaps.push({ source: 'relatos_do_aluno', severity: 'degradado', reason: describeError(error), effect: 'Os relatos interpretados do aluno (restricoes, equipamento, dificuldades) NAO puderam ser recuperados.' });
    }

    return { studentProfileSummary, pendingProfileEvents, studentReports, pendingStudentReports, deliveredReportCount, gaps, interpretedReportIds, pendingReportIds, pendingProfileEventIds, pendingProfileEventCodes, profileNarrativeDerived };
  }

  // Falha de recuperacao de contexto nunca passa em silencio: log estruturado e aviso ao treinador. A geracao NAO e
  // bloqueada (o agente recebe as lacunas e e instruido a ser conservador), mas o treinador sabe que ela saiu incompleta.
  private async reportDegradedContext(userId: string, name: string | null | undefined, studentCode: number | null | undefined, gaps: ContextGap[]) {
    const degraded = gaps.filter((gap) => gap.severity === 'degradado');
    if (degraded.length === 0) return;
    this.logger.warn(`Contexto incompleto na geracao do programa de treino (userId=${userId}): ${degraded.map((gap) => `${gap.source}: ${gap.reason}`).join(' | ')}`);
    try {
      await this.telegram.notifyCoach(
        `⚠️ Programa de treino gerado com CONTEXTO INCOMPLETO.\nAluno: ${name ?? 'sem nome'} (Cod. ${formatStudentCode(studentCode ?? null)})\nNao recuperado: ${degraded.map((gap) => gap.source).join(', ')}\nO programa foi gerado mesmo assim e a IA foi avisada para ser conservadora; confira o aluno.`,
      );
    } catch {
      // aviso e melhor esforco; o log acima ja registrou
    }
  }

  // REGRA DURA (2026-07-28): current() e SO LEITURA — nunca chama generateWeek() nem mexe no
  // banco. E chamado toda vez que o aluno abre o app E toda vez que o treinador abre a pagina
  // do aluno no painel; antes disso tinha um "auto-heal" aqui que podia disparar uma geracao de
  // IA inteira so por alguem ter ABERTO uma tela pra olhar — isso gastava tokens sem necessidade
  // (as vezes repetidas vezes seguidas, cada reabertura de pagina) e, se a geracao falhasse,
  // podia derrubar a tela inteira. A logica de deteccao que existia aqui foi extraida para
  // checkPlanFreshness() — so LEITURA, nenhuma geracao — chamada pelo painel do treinador
  // (CoachService.student()) pra mostrar quando um aluno precisa de atualizacao. NENHUM cron
  // roda isso sozinho (pedido explicito do treinador: nada de rotina automatica gastando
  // recursos so pra "talvez" regenerar algo). Qualquer acao que realmente PRECISE gerar um
  // treino novo na hora (concluir entrevista, mudar rotina, sincronizar disponibilidade) chama
  // generateWeek() explicitamente no proprio ponto da acao — nunca depende deste metodo.
  async current(userId: string) {
    // Rolagem de domingo (01/11/2026, regra aprovada por Elton): de domingo 12h (Brasilia) em diante a "semana atual" da tela principal e' a SEMANA SEGUINTE — se ja foi gerada, ela;
    // se nao, "nao gerada" (e o app mostra so' o botao). A semana que acabou continua em "Anterior" (getWeekByOffset ja usava a mesma rolagem; esta metade faltava aqui e era
    // "emprestada" pelo app, que refazia a conta no aparelho e falhava no app nativo). Ver currentWeekWindow.
    const window = currentWeekWindow(new Date());
    const weekStart = window.weekStart;
    await this.fixStuckScheduledPlan(userId, weekStart);
    const [plan, latestTest, user, onboarding] = await Promise.all([
      // startDate: weekStart e essencial aqui (bug real 10/08 — aluna Eduarda): sem esse filtro,
      // um plano "active" da SEMANA PASSADA (que so fica active ate a propria aluna gerar a nova
      // semana pelo botao — nada mais o arquiva sozinho, ver comentario da geracao sob demanda)
      // era devolvido como se fosse a semana atual, escondendo pra sempre o botao "Gerar treino
      // da semana" (so aparece quando current() cai no ramo `!plan` abaixo). A semana antiga
      // continua acessivel normalmente por "Anterior" (getWeekByOffset com offset negativo, que
      // nao filtra por status).
      // BUG REAL CORRIGIDO (16/08 — varias alunas ao mesmo tempo, "gerei e nao aparece nada"):
      // startDate: weekStart sozinho nao bastava. generateWeek()/generateCurrentWeekOnDemand tem
      // logica de "rolar pra semana seguinte" (domingo apos WEEKLY_RELEASE_HOUR, ou sem nenhum dia
      // futuro sobrando na semana atual) — quando isso acontece, o plano novo e criado com
      // startDate = semana QUE VEM, mas current() continuava filtrando so pela semana de HOJE (sem
      // essa mesma logica de rolagem). Resultado: aluna gera domingo a tarde, o plano novo existe
      // e fica "active" de verdade, mas current() nunca o encontra ate o calendario virar
      // segunda-feira — parece que "nao gerou nada". Corrigido buscando active tanto na semana
      // atual quanto na semana seguinte (so pode existir UM active por vez, generateWeek() sempre
      // arquiva o anterior antes de criar o novo — entao nao ha risco de pegar o active errado).
      this.prisma.trainingPlan.findFirst({
        where: { userId, status: 'active', startDate: { in: window.searchStarts } },
        orderBy: { startDate: 'desc' },
        include: {
          sessions: {
            orderBy: { scheduledDate: 'asc' },
            include: { completion: { include: { shoeUsage: true } } },
          },
        },
      }),
      this.prisma.fitnessTest.findFirst({
        where: { userId, testType: '3km' },
        orderBy: LATEST_TEST_ORDER,
        select: { id: true },
      }),
      this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { subscriptionStatus: true } }),
      this.prisma.onboardingInterview.findUnique({ where: { userId }, select: { completedAt: true } }),
    ]);

    if (!onboarding?.completedAt) return onboardingRequiredPlan(hasSubscriptionAccess(user.subscriptionStatus));

    if (!plan) {
      // hasSubscriptionAccess precisa ir junto: sem isso o app nao tem como saber, quando ainda
      // nao existe programa (agora um estado normal com a geracao sob demanda), se a aluna ja
      // pagou e so precisa tocar "Gerar treino da semana", ou se ainda nem pagou. Faltando esse
      // campo, o app caia sempre na tela generica de "ative seu plano" — bug real, achado
      // 08/08 (aluna Carina, ja tinha pago e respondido tudo, via a tela de cobranca).
      // hasEverHadPlan tambem precisa ir junto (mesmo incidente, achado logo em seguida): sem
      // isso o app nao tem como saber se e uma aluna NOVA (primeira geracao, fluxo automatico
      // separado ao completar "Rotina de treinos") ou uma aluna com historico so aguardando
      // tocar o botao — mostrava o botao "Gerar treino da semana" pra aluna nova tambem, que
      // sempre falhava em silencio (generateCurrentWeekOnDemand recusa de proposito quando nao
      // existe nenhum plano anterior), deixando a aluna clicando sem nada acontecer.
      const anyPlanEver = await this.prisma.trainingPlan.findFirst({ where: { userId }, select: { id: true } });
      return {
        notGenerated: true,
        startDate: window.shownStart,
        endDate: addDays(window.shownStart, 6),
        hasSubscriptionAccess: hasSubscriptionAccess(user.subscriptionStatus),
        hasEverHadPlan: Boolean(anyPlanEver),
        // 01/12/2026: treino extra e atividade do relogio ja' registrados nesta semana APARECEM mesmo sem o programa da semana gerado.
        ...(await this.extrasOfWeekWithoutProgram(userId, window.shownStart, hasSubscriptionAccess(user.subscriptionStatus))),
      };
    }

    const reconciliation = await this.sessionExecutionLink.getWeekReconciliation(userId, plan.startDate, addDays(plan.startDate, 7));
    const planWeek = await this.withMovedInSessions(userId, plan);
    const shown = await this.withExecutionReports(userId, planWeek, this.presentPlan(planWeek, hasSubscriptionAccess(user.subscriptionStatus), Boolean(latestTest), reconciliation), reconciliation);
    // 12/12/2026: primeiro programa liberado antes do domingo porque nao havia mais dia de treino na semana — o aluno precisa saber.
    if (!window.rolledPastRelease && plan.startDate.getTime() === addDays(weekStart, 7).getTime()) {
      const earlier = await this.prisma.trainingPlan.findFirst({ where: { userId, startDate: { lt: plan.startDate } }, select: { id: true } });
      if (!earlier) return { ...shown, weekNotice: FIRST_PLAN_NEXT_WEEK_NOTICE };
    }
    return shown;
  }

  // Semana que a tela principal esta mostrando: a seguinte depois de domingo 12h, ou quando o programa dela ja foi liberado. "Anterior" e
  // "Proxima" contam a partir daqui (12/12/2026: contando pelo calendario, "Anterior" saltava a semana corrente).
  private async navigationReference(userId: string): Promise<Date> {
    const now = new Date();
    const window = currentWeekWindow(now);
    if (window.rolledPastRelease) return addDays(now, 7);
    const ahead = await this.prisma.trainingPlan.findFirst({ where: { userId, status: 'active', startDate: addDays(window.weekStart, 7) }, select: { id: true } });
    return ahead ? addDays(now, 7) : now;
  }

  // REPARO DE EMERGENCIA (03/08, manha): na noite de 02/08 o botao "Gerar semana seguinte para
  // todos" criou planos com um status intermediario "agendado" sem arquivar a semana anterior
  // (arquitetura errada, ja corrigida — geracao agora sempre vira "ativo" na hora). O codigo que
  // convertia esse "agendado" pra "ativo" foi removido ao consertar a arquitetura, e sem ele
  // esses planos ficaram presos: os alunos afetados voltaram a ver a semana antiga (ja passada)
  // como se fosse a atual. Este metodo so resolve esse estoque preso (nenhuma geracao nova cria
  // mais "agendado" daqui pra frente); fica como rede de seguranca permanente, sem custo — so
  // troca status no banco, nunca chama IA.
  private async fixStuckScheduledPlan(userId: string, weekStart: Date) {
    // Busca scheduled tanto na semana atual quanto na seguinte: current() já inclui ambas no
    // IN clause (ver comentario do bug de 16/08 acima), então fixStuckScheduledPlan precisa da
    // mesma janela para promover plans agendados para qualquer uma dessas datas.
    const stuckScheduled = await this.prisma.trainingPlan.findFirst({
      where: { userId, status: 'scheduled', startDate: { in: [weekStart, addDays(weekStart, 7)] } },
      orderBy: { startDate: 'desc' },
      select: { id: true },
    });
    if (!stuckScheduled) return;

    await this.prisma.$transaction([
      this.prisma.trainingPlan.updateMany({ where: { userId, status: 'active' }, data: { status: 'archived' } }),
      this.prisma.trainingPlan.update({ where: { id: stuckScheduled.id }, data: { status: 'active' } }),
    ]);
  }

  // Versao em lote do reparo acima, pra rodar de uma vez pelo painel do treinador (dashboard) em
  // vez de depender de cada aluno abrir o app primeiro.
  async fixAllStuckScheduledPlans() {
    const weekStart = startOfWeek(new Date());
    const stuck = await this.prisma.trainingPlan.findMany({
      where: { status: 'scheduled', startDate: { in: [weekStart, addDays(weekStart, 7)] } },
      select: { id: true, userId: true },
    });
    for (const plan of stuck) {
      await this.prisma.$transaction([
        this.prisma.trainingPlan.updateMany({ where: { userId: plan.userId, status: 'active' }, data: { status: 'archived' } }),
        this.prisma.trainingPlan.update({ where: { id: plan.id }, data: { status: 'active' } }),
      ]);
    }
    return { fixed: stuck.length };
  }

  // Deteccao pura (nenhuma escrita, nenhuma chamada de IA) — substitui o antigo auto-heal
  // automatico. O treinador pediu explicitamente para NAO ter uma rotina automatica regenerando
  // planos sozinha (mesmo so a cada X horas, ja seria um gasto de recursos sem necessidade real);
  // em vez disso, esta funcao so INFORMA se um aluno precisa de atualizacao, e quem decide gerar
  // e sempre uma acao explicita (o botao "Refazer nova semana" do treinador, ou um dos gatilhos
  // explicitos ja existentes: concluir entrevista, mudar rotina, sincronizar disponibilidade).
  // Chamada a partir de current() (leitura normal do aluno/painel) — como isso ja acontece toda
  // vez que alguem abre uma tela, nao precisa de nenhum cron rodando sozinho por tras.
  async checkPlanFreshness(userId: string): Promise<{ needsUpdate: boolean; reason: string | null }> {
    const weekStart = startOfWeek(new Date());
    const [plan, routine, latestTest, onboarding] = await Promise.all([
      this.prisma.trainingPlan.findFirst({
        where: { userId, status: 'active' },
        orderBy: { createdAt: 'desc' },
      }),
      readRoutineState(this.prisma, userId),
      this.prisma.fitnessTest.findFirst({
        where: { userId, testType: '3km' },
        orderBy: LATEST_TEST_ORDER,
        select: { id: true },
      }),
      this.prisma.onboardingInterview.findUnique({ where: { userId }, select: { completedAt: true } }),
    ]);

    if (!onboarding?.completedAt) return { needsUpdate: false, reason: null };
    if (!plan) return { needsUpdate: true, reason: 'Nenhum programa ativo para a semana atual.' };

    const currentPainSafety = await this.painReports.computeSafetyTier(userId);
    const painTierElevated = planPainTierIsStale(plan.inputSnapshot, currentPainSafety.tier);

    if (painTierElevated) {
      // Continua avisando o treinador na hora (por Telegram), mas so uma vez a cada 12h por
      // aluno — sem isso, toda vez que o aluno (ou o proprio treinador) abrisse a tela o alerta
      // repetiria, ja que a condicao persiste ate alguem clicar em regenerar.
      const lastAlertAt = this.recentPainAlerts.get(userId);
      if (!lastAlertAt || Date.now() - lastAlertAt > PAIN_ALERT_COOLDOWN_MS) {
        this.recentPainAlerts.set(userId, Date.now());
        this.logger.warn(`Nivel de cautela por dor elevado para o aluno ${userId}.`);
        const alertStudent = await this.prisma.user.findUnique({ where: { id: userId }, select: { name: true, studentCode: true } });
        await this.telegram.notifyCoach(
          `⚠️ Novo relato de dor no Panzeri Run elevou o nivel de cautela de um aluno.\nAluno: ${alertStudent?.name ?? 'desconhecido'} (Cod. ${alertStudent ? formatStudentCode(alertStudent.studentCode) : '?'})\nMotivo: ${currentPainSafety.reason ?? 'sem detalhe'}\nO programa desta semana precisa ser regenerado pelo painel para refletir isso.`,
        );
      }
      return { needsUpdate: true, reason: `Nivel de cautela por dor elevado: ${currentPainSafety.reason ?? 'sem detalhe'}` };
    }
    if (plan.generatedBy !== planEngineVersion) return { needsUpdate: true, reason: 'Programa gerado por uma versao antiga do motor de decisao.' };
    // Mesma correcao real de 16/08 aplicada em current() (ver comentario la): um plano gerado
    // domingo apos o horario de liberacao (ou sem dia futuro sobrando na rotina) legitimamente
    // rola pra semana seguinte — nao e "desatualizado", e o comportamento certo. Sem aceitar
    // tambem addDays(weekStart, 7) aqui, esse aviso acendia falso positivo no painel toda vez
    // que isso acontecia (visto ao vivo no caso da Roberta 16/08: plano certo, aviso errado).
    if (plan.startDate.getTime() !== weekStart.getTime() && plan.startDate.getTime() !== addDays(weekStart, 7).getTime()) {
      return { needsUpdate: true, reason: 'Programa ativo nao e da semana atual.' };
    }
    if (!planMatchesLatestTest(plan.inputSnapshot, latestTest?.id ?? null)) return { needsUpdate: true, reason: 'Ha um teste de 3km mais recente do que o usado no programa.' };
    // Lote 4: avaliacao fisica nova (qualquer metodo) depois do programa. So compara quando o programa ja registrou a versao usada (programas antigos nao disparam aviso em massa).
    const usedReference = (plan.inputSnapshot as { physiologicalReference?: { testsVersion?: number | null } | null } | null)?.physiologicalReference;
    if (usedReference !== undefined && this.operationalReference) {
      const current = await this.operationalReference.versions(userId).catch(() => null);
      if (current && (current.fromTests ?? null) !== (usedReference?.testsVersion ?? null)) return { needsUpdate: true, reason: 'Ha uma avaliacao fisica mais recente do que a usada no programa.' };
    }
    // (26/10/2026) Sem rotina cadastrada ou em pausa nao ha o que regenerar. Com rotina: compara a REVISAO usada na geracao (ou, em planos antigos sem revisao, a agenda).
    if (!routine.configured || routine.allRest) return { needsUpdate: false, reason: null };
    if (!planMatchesRoutine(plan.inputSnapshot, routine.revision, routine.activeDays)) return { needsUpdate: true, reason: 'A disponibilidade real do aluno mudou desde a ultima geracao.' };
    return { needsUpdate: false, reason: null };
  }

  // Navegacao Anterior/Proxima da aluna na tela de semana (pedido do treinador, espelhando o
  // Sisrun). offset 0 e sempre a semana atual (usa a mesma logica de current(), com geracao
  // sob demanda). offsets negativos sao semanas passadas — sempre existem no banco (nunca sao
  // apagadas, so viram "archived"), entao aqui e so leitura, sem gerar nada. offset +1 (unico
  // permitido pra frente) e a semana seguinte: so existe depois da pre-geracao de domingo 19h
  // (ver WeeklyPlanSchedulerService); antes disso retornamos notGenerated para o app mostrar a
  // mensagem de espera, sem inventar prazo fixo de "so aparece entre 19h e 00h" no cliente.
  async getWeekByOffset(userId: string, offset: number) {
    if (offset === 0) return this.current(userId);
    // 18/12/2026: o limite era de 52 semanas para tras e as semanas do historico importado (2022 em diante) davam "Semana invalida" no celular. Agora vai ate' 30 anos: so' recusa valor absurdo.
    if (!Number.isInteger(offset) || offset > 1 || offset < -MAX_WEEKS_BACK) {
      throw new BadRequestException('Semana invalida.');
    }

    // BUG REAL CORRIGIDO (16/08 — aluna Vanessa, "o da semana passada, que acabou hoje, tambem
    // nao aparece mais"): antes disso, negativo sempre contava a partir do calendario literal de
    // agora (startOfWeek(new Date())) — mas current() (offset 0) ja rola pra semana seguinte aos
    // domingos apos WEEKLY_RELEASE_HOUR (ver comentario em current()). Sem essa mesma rolagem
    // aqui, offset -1 (Anterior) nunca alcancava a semana que acabou de terminar (ela fica
    // arquivada assim que a semana seguinte e gerada, e so aparece pelo startDate exato aqui —
    // current() so devolve planos ativos). Usa a mesma referencia de "hoje" que current() usa
    // pra decidir a rolagem, garantindo que offset -1 sempre significa "a semana anterior a que
    // esta ativa agora", nunca uma semana perdida no meio do caminho.
    const reference = await this.navigationReference(userId);
    const targetWeekStart = startOfWeek(addDays(reference, offset * 7));
    // Para semanas futuras (offset > 0), so um plano "scheduled" (exatamente o que a
    // pre-geracao de domingo 19h cria) conta como a semana seguinte de verdade. Sem esse
    // filtro, um plano "archived" de testes antigos cuja data por coincidencia bate com a
    // semana seguinte de hoje seria mostrado como se fosse a pre-geracao real.
    const planStatusFilter = offset > 0 ? { status: 'scheduled' } : {};
    const [plan, latestTest, user, onboarding] = await Promise.all([
      this.prisma.trainingPlan.findFirst({
        where: { userId, startDate: targetWeekStart, ...planStatusFilter },
        orderBy: { createdAt: 'desc' },
        include: { sessions: { orderBy: { scheduledDate: 'asc' }, include: { completion: { include: { shoeUsage: true } } } } },
      }),
      this.prisma.fitnessTest.findFirst({ where: { userId, testType: '3km' }, orderBy: LATEST_TEST_ORDER, select: { id: true } }),
      this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { subscriptionStatus: true } }),
      this.prisma.onboardingInterview.findUnique({ where: { userId }, select: { completedAt: true } }),
    ]);

    if (!onboarding?.completedAt) return onboardingRequiredPlan(hasSubscriptionAccess(user.subscriptionStatus));
    if (!plan) {
      const anyPlanEver = await this.prisma.trainingPlan.findFirst({ where: { userId }, select: { id: true } });
      return {
        notGenerated: true,
        startDate: targetWeekStart,
        endDate: addDays(targetWeekStart, 6),
        hasSubscriptionAccess: hasSubscriptionAccess(user.subscriptionStatus),
        hasEverHadPlan: Boolean(anyPlanEver),
        // Semana anterior ao primeiro programa: o app nao deve dizer que o botao deixou de ser tocado.
        beforeFirstPlan: offset < 0 && !(await this.prisma.trainingPlan.findFirst({ where: { userId, startDate: { lte: targetWeekStart } }, select: { id: true } })),
        ...(await this.extrasOfWeekWithoutProgram(userId, targetWeekStart, hasSubscriptionAccess(user.subscriptionStatus))),
      };
    }

    const reconciliation = await this.sessionExecutionLink.getWeekReconciliation(userId, plan.startDate, addDays(plan.startDate, 7));
    const planWeek = await this.withMovedInSessions(userId, plan);
    return this.withExecutionReports(userId, planWeek, this.presentPlan(planWeek, hasSubscriptionAccess(user.subscriptionStatus), Boolean(latestTest), reconciliation), reconciliation);
  }

  // options.referenceDate/planStatus/archiveCurrentActive existem so para a pre-geracao da
  // semana SEGUINTE (ver generateNextWeekIfMissing) — a chamada normal (aluno abrindo o app,
  // treinador regenerando a semana atual) nunca passa isso, e o comportamento fica exatamente
  // igual ao de sempre. options.allowToday e diferente: e o treinador confirmando explicitamente
  // (pelo admin) que quer mesmo alterar o treino de HOJE ao regenerar a semana — sem isso, hoje
  // continua sempre preservado (comportamento padrao, nunca muda sozinho).
  //
  // REMOVIDO (08/08, bug real corrigido): existia aqui um "shouldDelayFirstGenerationToSunday"
  // que suspendia a primeira geracao quando era domingo antes do horario de liberacao e nao
  // sobrava dia disponivel nesta semana — a logica original contava com o job automatico de
  // domingo (WeeklyPlanSchedulerService) pra "terminar o servico de graca" poucas horas depois.
  // Isso ficou orfao quando a geracao em massa de domingo foi desativada (geracao virou sob
  // demanda, ver generateCurrentWeekOnDemand) — o adiamento continuava acontecendo, mas nada
  // mais existia pra de fato gerar depois, deixando a aluna PERMANENTEMENTE sem nenhum programa
  // ate uma intervencao manual do treinador (aconteceu de verdade com pelo menos duas alunas).
  // Nao precisa de substituto: generateWeek() ja rola sozinho pra semana seguinte quando nao
  // sobra dia disponivel nesta (ver hasFutureDayThisWeek/anyAvailableDayIsFuture abaixo) — ou
  // seja, chamar generateWeek direto, mesmo num domingo de manha, ja produz o resultado certo
  // (a semana seguinte), sem nenhum desperdicio a evitar.

  // Chamado pelo BillingService assim que um pagamento e confirmado (webhook, sincronizacao
  // manual/automatica com o Asaas, ou cupom de acesso), e tambem por qualquer rota que salva uma
  // rotina nova (updateAvailability, updateAnamnese, syncAvailabilityFromInterview) — nesses
  // casos serve como o proprio gate: so gera de verdade se for a primeira vez (nenhum
  // TrainingPlan ainda). Ordem explicita do treinador (03/08): uma MUDANCA de rotina de quem ja
  // tem plano NUNCA gera na hora — ela so vale a partir da proxima geracao automatica de domingo
  // (generateNextWeekIfMissing/WeeklyPlanSchedulerService), que ja le a rotina mais recente
  // salva no banco. Isso elimina o motivo de existir qualquer limite de frequencia pra alterar
  // rotina: mudar nao chama IA nenhuma, entao pode ser ilimitado — so a ULTIMA versao salva antes
  // de domingo e usada.
  // Leitura nunca bloqueia a geracao.
  private async scheduleContextFor(userId: string) {
    try {
      const row = await this.prisma.studentScheduleContext?.findUnique({ where: { userId } });
      return scheduleContextForPrompt(row?.data);
    } catch (error) {
      this.logger.warn(`Atividades por conta propria indisponiveis para ${userId}: ${describeError(error)}`);
      return null;
    }
  }

  async generateFirstWeekIfNeeded(userId: string, options?: { includeToday?: boolean }): Promise<void> {
    const [existingPlan, interview, routine, user] = await Promise.all([
      this.prisma.trainingPlan.findFirst({ where: { userId }, select: { id: true } }),
      this.prisma.onboardingInterview.findUnique({ where: { userId }, select: { completedAt: true } }),
      readRoutineState(this.prisma, userId),
      this.prisma.user.findUnique({ where: { id: userId }, select: { subscriptionStatus: true } }),
    ]);
    if (existingPlan || !interview?.completedAt) return;
    if (!user || !hasSubscriptionAccess(user.subscriptionStatus)) return;
    // A rotina (dias/modalidades/tempo) agora e coletada numa tela propria DEPOIS da confirmacao
    // do pagamento (menu Rotina de treinos), nao mais dentro da entrevista — se o pagamento
    // acabou de ser confirmado mas o aluno ainda nao passou por essa tela, nao ha rotina nenhuma
    // pra gerar em cima ainda. Quando ele completar a tela de rotina, este mesmo metodo (chamado
    // de novo dali) e quem dispara a geracao de verdade.
    // (26/10/2026) Primeira prescricao exige, de forma independente: entrevista concluida + rotina EFETIVAMENTE cadastrada (com ao menos um dia de treino) + acesso. Uma semana
    // inteira de descanso e' uma rotina valida, mas nao ha o que prescrever; nada e' inventado nem recuperado da entrevista.
    if (routine.activeDays.length === 0) return;

    // A geracao leva minutos: se a rotina for editada durante ela, a publicacao e' recusada (routine_changed_during_generation) e a gravacao nova nao consegue iniciar outra
    // (ja' ha uma em andamento). Por isso refazemos UMA vez aqui, lendo a rotina atual — sem isso o aluno ficaria sem programa e ninguem tentaria de novo.
    for (let attempt = 1; ; attempt += 1) {
      try {
        await this.generateWeek(userId, firstPlanGenerationOptions(new Date(), options?.includeToday));
        break;
      } catch (error) {
        const code = (error as { response?: { code?: string } }).response?.code;
        if (attempt >= 2 || code !== 'routine_changed_during_generation') throw error;
        this.logger.log(`Primeira geracao de ${userId}: a rotina mudou durante a geracao; refazendo uma vez com a rotina atual.`);
      }
    }
    // Rastreamento de funil (22/09, pedido do Leo/Intelligence): fecha o funil pos-pagamento. Disparado
    // aqui (servidor) e nao pelo cliente porque este metodo e' o unico gate real de "primeira semana" —
    // roda em varios gatilhos diferentes (pagamento confirmado, rotina configurada, anamnese) e so'
    // chega neste ponto quando generateWeek() realmente teve sucesso pela primeira vez. dedupeKey
    // protege contra o raro caso de dois gatilhos concorrentes chegarem aqui quase juntos.
    // sessionId/journeyId nao existem neste contexto (chamada server-side, sem requisicao HTTP do
    // cliente) — identidade e resolvida direto por userId em /leo/journey-events, sem precisar deles.
    await this.prisma.funnelEvent.create({
      data: { sessionId: `backend:${userId}`, userId, event: 'first_plan_generated', dedupeKey: `first_plan_generated:${userId}` },
    }).catch(() => undefined);
  }

  // Auditoria Astra (29/09/2026), itens 01+02. generateWeek() publico agora e' so' a trava de
  // concorrencia (banco, nao memoria) + delegacao pro corpo real (generateWeekLocked) — TODO
  // caminho que gera treino passa por aqui (rota on-demand, botao "Refazer" do treinador, scheduler
  // de domingo, e a rota antiga POST /training-plans/week que o app ainda usa de verdade pra
  // recalcular a semana depois de um teste de 3km — ver controller). Isso fecha o item 02 (duas
  // geracoes do MESMO aluno nunca rodam ao mesmo tempo, em nenhum caminho) sem precisar duplicar o
  // corpo gigante da funcao.
  async generateWeek(
    userId: string,
    options?: { referenceDate?: Date; planStatus?: string; archiveCurrentActive?: boolean; allowToday?: boolean; generateFrom?: string | null; includeTest?: boolean; firstPlan?: boolean; fromStudentButton?: boolean },
  ) {
    await this.acquireGenerationLock(userId);
    const startedAt = Date.now();
    this.logger.log(`Geracao de semana INICIADA para ${userId}.`);
    try {
      const generated = await this.withAiScope(userId, () => this.generateWeekLocked(userId, options));
      requestZeppWorkoutSync(userId, 'plan_generated'); // depois de gravar; disparo-e-esquece (so' age para quem autorizou o envio ao relogio)
      this.logger.log(`Geracao de semana CONCLUIDA para ${userId} em ${Math.round((Date.now() - startedAt) / 1000)}s.`);
      return generated;
    } catch (error) {
      await this.reportGenerationFailure(userId, error, Date.now() - startedAt);
      throw error;
    } finally {
      await this.prisma.trainingPlanGenerationLock.delete({ where: { userId } }).catch(() => undefined);
    }
  }

  // (16/11/2026, caso Roberta) Toda falha de geracao fica no log com o erro real e, quando o treinador ainda nao foi avisado (a falha da IA ja avisa por conta propria), ele recebe o motivo
  // por Telegram. Recusas de regra de negocio (HTTP 4xx: sem acesso, sem rotina...) so' vao para o log. Nunca lanca: registrar nao pode esconder o erro original.
  private async reportGenerationFailure(userId: string, error: unknown, elapsedMs: number): Promise<void> {
    try {
      const reason = describeError(error);
      this.logger.error(`Geracao de semana FALHOU para ${userId} apos ${Math.round(elapsedMs / 1000)}s: ${reason}`, error instanceof Error ? error.stack : undefined);
      if (typeof error === 'object' && error !== null && this.alertedFailures.has(error)) return;
      if (error instanceof HttpException && error.getStatus() < 500) return;
      const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { name: true, studentCode: true } });
      await this.telegram.notifyCoach(
        `⚠️ A geração do treino falhou depois de começar.\nAluno: ${user?.name ?? userId} (Cod. ${formatStudentCode(user?.studentCode ?? null)})\nO programa NAO foi atualizado.\nMotivo: ${reason}\nTempo até a falha: ${Math.round(elapsedMs / 1000)}s.`,
      ).catch(() => null);
    } catch (reportError) {
      this.logger.warn(`Nao consegui registrar a falha de geracao de ${userId}: ${describeError(reportError)}`);
    }
  }

  // A aluna esta com uma geracao em andamento? (trava no banco, ignorando trava presa de processo morto.) Usado para recusar troca de rotina no meio da geracao.
  async isGenerationInProgress(userId: string): Promise<boolean> {
    const lock = await this.prisma.trainingPlanGenerationLock.findUnique({ where: { userId } });
    return Boolean(lock && Date.now() - lock.startedAt.getTime() <= GENERATION_LOCK_STALE_AFTER_MS);
  }

  // Trava presa havia mais tempo que o teto real de uma geracao (ver TASK_TIMEOUT_MS em
  // ai-queue.service.ts, 10min) e' tratada como processo morto no meio — nunca bloqueia o aluno
  // pra sempre so' porque uma tentativa anterior travou sem liberar (deploy no meio, crash, etc).
  private async acquireGenerationLock(userId: string): Promise<void> {
    try {
      await this.prisma.trainingPlanGenerationLock.create({ data: { userId } });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
      const existing = await this.prisma.trainingPlanGenerationLock.findUnique({ where: { userId } });
      const staleMs = existing ? Date.now() - existing.startedAt.getTime() : Infinity;
      if (staleMs <= GENERATION_LOCK_STALE_AFTER_MS) {
        throw new BadRequestException('Ja existe uma geracao de treino em andamento para este aluno. Aguarde ela terminar antes de tentar de novo.');
      }
      // Trava presa (processo anterior nao chegou a liberar) — reclama pra esta tentativa.
      await this.prisma.trainingPlanGenerationLock.deleteMany({ where: { userId } });
      await this.prisma.trainingPlanGenerationLock.create({ data: { userId } });
    }
  }

  private async generateWeekLocked(
    userId: string,
    options?: { referenceDate?: Date; planStatus?: string; archiveCurrentActive?: boolean; allowToday?: boolean; generateFrom?: string | null; includeTest?: boolean; firstPlan?: boolean; fromStudentButton?: boolean },
  ) {
    // Rastreabilidade obrigatoria: antes de qualquer leitura, condensacao ou chamada de IA desta geracao.
    this.requireTrace();
    const referenceDate = options?.referenceDate ?? new Date();
    const planStatus = options?.planStatus ?? 'active';
    const archiveCurrentActive = options?.archiveCurrentActive ?? true;

    // Auditoria Astra (29/09/2026), item 01: generateWeek() e' chamado por mais de um caminho —
    // alem da geracao on-demand (que ja checa isso em doGenerateCurrentWeekOnDemand), a rota antiga
    // POST /training-plans/week e' usada de verdade pelo app (recalculo apos salvar teste de 3km, e
    // um fallback de primeiro carregamento) e o botao do treinador no Admin chama generateWeek()
    // direto — nenhum dos dois passava pelo gate de assinatura. Sem essa checagem aqui, uma conta
    // sem acesso pago podia gerar/substituir o plano ativo indefinidamente via chamada direta a
    // API. generateFirstWeekIfNeeded ja faz essa mesma checagem antes de chamar generateWeek, entao
    // repetir aqui e' seguro (idempotente) pra esse caminho.
    const accessUser = await this.prisma.user.findUnique({ where: { id: userId }, select: { subscriptionStatus: true, testRequestedAt: true } });
    if (!accessUser || !hasSubscriptionAccess(accessUser.subscriptionStatus)) {
      throw new BadRequestException('Este aluno nao tem acesso pago ativo no momento — nao e possivel gerar treino.');
    }

    // 08/11/2026 (caso Duane): a reavaliacao vencida (ciclo de 15 semanas) NAO bloqueia mais a geracao — so' avisa a aluna (ReassessmentService + notificacao da semana 14). Decisao do Elton.

    // Disjuntor: current() (chamado so por ABRIR a pagina do aluno, painel ou app) cai aqui
    // sempre que o plano nao bate com a disponibilidade/teste atual — se a ultima tentativa
    // falhou ha pouco tempo, nao tenta de novo automaticamente (custaria uma chamada cara ao
    // Opus a cada reabertura de pagina, sem nenhum progresso real ate o motivo da falha ser
    // corrigido). Vale tanto para a abertura passiva quanto para o botao explicito de regenerar
    // semana do treinador (os dois chamam generateWeek sem options) — evita tambem cliques
    // repetidos por frustracao durante uma instabilidade. So a pre-geracao automatica de domingo
    // 19h (que passa options.referenceDate) ignora este disjuntor, por rodar so uma vez por semana.
    const lastFailureAt = this.recentAiFailures.get(userId);
    if (lastFailureAt && Date.now() - lastFailureAt < AI_FAILURE_COOLDOWN_MS && !options?.referenceDate && !options?.fromStudentButton) {
      const minutesLeft = Math.ceil((AI_FAILURE_COOLDOWN_MS - (Date.now() - lastFailureAt)) / 60000);
      throw new InternalServerErrorException(
        `A ultima tentativa de gerar o treino deste aluno falhou ha pouco tempo. Para nao gastar chamadas de IA repetidas sem necessidade, aguarde cerca de ${minutesLeft} min antes de tentar de novo, ou peca para o treinador tentar manualmente pelo painel.`,
      );
    }

    // Dados do Strava NAO entram na geracao do treino nem em nenhum contexto de IA (politica Strava, 05/10/2026).
    const historyStart = addDays(startOfWeek(new Date()), -35);
    // Auditoria Astra (29/09/2026), item 06: previousPlans NAO pode mais vir daqui — precisa da
    // semana-ALVO da geracao (weekStart, so' calculada mais abaixo depois do rollover de domingo),
    // nunca da semana do relogio no momento da chamada. Movido pra logo apos weekStart existir
    // (ver comentario la). Ver PRONTUARIO.md pra causa raiz completa.
    const [user, latestTest, routineAtStart, onboarding, activePlanBeforeAdjustment, activeDirectives, painSafety, targetRaces, latestReassessment, activeObservations, runSessionsByDistance] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({
        where: { id: userId },
        include: {
          healthProfile: true,
          preferences: true,
        },
      }),
      this.prisma.fitnessTest.findFirst({
        where: { userId, testType: '3km' },
        orderBy: LATEST_TEST_ORDER,
      }),
      readRoutineState(this.prisma, userId),
      this.prisma.onboardingInterview.findUnique({ where: { userId }, select: { completedAt: true, answers: true } }),
      this.prisma.trainingPlan.findFirst({
        where: { userId, status: 'active' },
        orderBy: { createdAt: 'desc' },
        select: { id: true, startDate: true },
      }),
      this.prisma.studentDirective.findMany({
        where: { userId, active: true, OR: [{ expiresAt: null }, { expiresAt: { gte: new Date() } }] },
        orderBy: { createdAt: 'desc' },
        select: { id: true, content: true, createdAt: true },
      }),
      this.painReports.computeSafetyTier(userId),
      this.targetRaces.activeGoals(userId),
      this.prisma.reassessment.findFirst({ where: { userId, completedAt: { not: null } }, orderBy: { completedAt: 'desc' } }),
      this.prisma.studentObservation.findMany({ where: { userId, active: true }, orderBy: { createdAt: 'desc' } }),
      // Fato objetivo, calculado direto dos treinos realmente concluidos (nao um resumo em prosa
      // que outro agente escreveu) — "qual foi o maior longao que este aluno ja correu de verdade,
      // quando, e como ele avaliou aquele treino". previousPlans acima so cobre as ultimas 4
      // semanas, insuficiente para diretrizes de progressao que se estendem por meses/anos (ex:
      // preparacao de maratona). Sem cache_control possivel (varia por aluno), mas e so um lookup
      // determinístico — sem raciocinio de IA envolvido, entao nao pesa no "pensar" do agente.
      this.realizedRunSessions(userId),
    ]);

    // Central Universal (Lote 1): com provedor bloqueado para IA, o recorde e' reescolhido entre candidatos neutralizados.
    const longestRunSession = runSessionsByDistance.length > 0 ? runSessionsByDistance[0] : null;

    // Passo 3 (25/09/2026): ultimo Evolution Report VALIDO do aluno (nunca recalculado aqui — so'
    // le o que ReassessmentService.complete() ja persistiu). Null quando o aluno nunca fez
    // reavaliacao ou a ultima foi reaberta e ainda nao reconcluida.
    const latestEvolutionReport = await this.reassessmentService.getLatestValidEvolutionReport(userId);

    // 31/08: buscado DEPOIS do Promise.all (nao dentro), pra poder filtrar pelo id exato do plano
    // que esta encerrando (activePlanBeforeAdjustment) — achado por auto-revisao: sem esse filtro,
    // um check-in de semanas atras podia ser encontrado e apresentado a IA como se fosse da semana
    // que acabou de terminar, em qualquer chamada que nao passe pelo gate de
    // doGenerateCurrentWeekOnDemand (regeneracao manual do treinador, mudanca de rotina, cron
    // semanal) — mesma classe de bug ja corrigida antes (contexto desatualizado apresentado como
    // atual). Sem planId correspondente, fica null (a IA simplesmente nao recebe esse dado, em vez
    // de receber um dado errado).
    const latestWeeklyCheckIn = activePlanBeforeAdjustment
      ? await this.prisma.weeklyCheckIn.findFirst({
          where: { userId, planId: activePlanBeforeAdjustment.id },
          select: {
            id: true,
            // V1 campos (legado 31/08)
            elaborationSatisfaction: true, adherenceSatisfaction: true,
            // V2 Bloco 1
            prescriptionLiking: true, prescriptionSuitability: true, perceivedExecution: true,
            executionSatisfaction: true, postWeekMotivation: true,
            // V2 Bloco 2
            weeklySleep: true, currentPhysicalFatigue: true, weeklyStress: true,
            routineInterference: true, bodyResponseVsNormal: true,
            // Bloco 3 (nextWeekMotivation compartilhado v1/v2)
            nextWeekMotivation: true, nextWeekConfidence: true,
            expectedScheduleFeasibility: true, expectedPhysicalState: true,
            preferredNextWeekTraining: true,
            // V3 (24/09/2026)
            weekDemandVsNormal: true, expectedRoutineInterference: true, freeTextObservation: true,
            // Meta
            checkinVersion: true, checkinSkipped: true,
          },
          // Nota: sentinel de "pulou" = elaborationSatisfaction===0 (v1) ou checkinSkipped=true (v2)
        })
      : null;

    // Contexto do ciclo menstrual — apenas para alunas com ciclo ativo registrado (11/09).
    // 26/09/2026: trocado de getEstimatedPhaseContext (assumia 28 dias/ovulacao no dia 14 quando a
    // aluna nao declarava duracao) para getAgentContext, baseado inteiramente no historico real via
    // getCycleOverview (mesma Camada Matematica do resto da Training Intelligence). Retorna null
    // pra quem nao tem ciclo ativo ou ainda nao tem nenhum ciclo registrado. Falha aqui nunca
    // bloqueia a geracao — e dado de contexto, nao dado critico de prescricao.
    const contextGaps: ContextGap[] = [];
    const menstrualCycleContext = await this.menstrualCycle.getAgentContext(userId).catch((error) => {
      contextGaps.push({ source: 'ciclo_menstrual', severity: 'degradado', reason: describeError(error), effect: 'O contexto do ciclo menstrual nao pode ser recuperado; se a aluna tem ciclo ativo, a ausencia NAO significa que nao ha influencia.' });
      return null;
    });

    if (!onboarding?.completedAt) return onboardingRequiredPlan(hasSubscriptionAccess(user.subscriptionStatus));

    // (26/10/2026) A rotina e' um requisito INDEPENDENTE da entrevista: sem rotina cadastrada nao ha prescricao (nada de dias fixos de reserva, nada recuperado da entrevista),
    // e uma rotina de pausa (os 7 dias sem treino) tambem nao gera treino — e' uma decisao do aluno, nao uma lacuna a preencher.
    if (!routineAtStart.configured) {
      throw new BadRequestException({ code: ROUTINE_REQUIRED_CODE, message: 'A rotina de treinos ainda nao foi cadastrada. Cadastre a rotina para gerar o programa.' });
    }
    if (routineAtStart.activeDays.length === 0) {
      throw new BadRequestException({ code: ROUTINE_ALL_REST_CODE, message: 'A rotina atual esta sem dias de treino (pausa). Ajuste a rotina para gerar o programa.' });
    }
    const availability = routineAtStart.activeDays;

    // stripRoutineKeysFromAnswers: remove chaves {dia}_run_time, routine_modality_choice etc.
    // antes de montar o MethodologyInput — a IA recebe rotina exclusivamente via
    // diasDisponiveisParaCorrida/Forca (WA). ORDEM EXECUTIVA Dr. Vanzao, 09/09/2026.
    const answers = stripRoutineKeysFromAnswers(sanitizeInterviewAnswers(jsonObject(onboarding.answers)));
    const paceFallback = estimatePaceFromAnswers(answers);
    const physiologicalReference = await this.referenceForAgents(userId);
    const referenceVersions = await this.operationalReference?.versions(userId).catch(() => null);
    const paceSource: 'test' | 'self_report_5k' | 'qualitative' | 'default' = latestTest || physiologicalReference ? 'test' : paceFallback?.source ?? 'default';

    const initialWeekStart = startOfWeek(referenceDate);
    // (26/10/2026) A UNICA base da geracao e' a rotina vigente (WeeklyAvailability). Sem override enviado pelo cliente e sem dias fixos de reserva.
    const rawAvailableDays = availability;
    // Dor intensa relatada recentemente (tier remove_running): a corrida sai da semana mesmo
    // que o aluno tenha escolhido treinar so corrida — seguranca sobrepoe preferencia de
    // modalidade nesse caso. Aplicado AQUI, antes de montar o contexto da IA, para que tanto a
    // decisao de corrida quanto a de forca/fortalecimento que a IA recebe reflitam exatamente os
    // dias/modalidades que de fato serao gerados logo abaixo — nao faz sentido a IA decidir uma
    // corrida para um dia que sera descartado, nem deixar de decidir os exercicios de um dia que
    // so virou forca por causa dessa troca.
    let availableDays = rawAvailableDays;
    const painWalk = painSafety.tier === 'remove_running';
    const heldForPain: number[] = []; // dias em que a IA escreveu algo que nao e' caminhada: retidos para o treinador

    const today = todayInSaoPaulo();
    // BUG REAL CORRIGIDO (09/08 — Roberta, "semana atual continua aparecendo a antiga mesmo apos
    // domingo 12h"): esse rollover pra semana seguinte, quando nao sobra nenhum dia disponivel
    // "futuro" na semana atual, so se aplicava na PRIMEIRA geracao de um aluno
    // (!activePlanBeforeAdjustment). Pra qualquer aluno que JA tinha plano ativo — ou seja,
    // praticamente todo mundo, sempre — regenerar (seja pelo botao da propria aluna ou pelo
    // "Refazer nova semana de treinos" do treinador) ficava PRESO regenerando a mesma semana que
    // ja tinha acabado, indefinidamente, mesmo bem depois de domingo 12h — nunca avancava pra
    // semana seguinte sozinho.
    // A correcao NAO pode ser so "tirar a restricao": isso rolaria pra semana seguinte tambem no
    // meio de semana comum (ex: aluna que so treina Seg/Ter, treinador regenera na quinta pra
    // corrigir algo — nao sobra dia "futuro" na rotina dela, mas ainda estamos dentro da MESMA
    // semana de calendario, e a intencao e mexer nessa semana, nao pular pra frente). O limite
    // certo e o do calendario: so rola pra semana seguinte quando ja passou do horario oficial de
    // liberacao (domingo, WEEKLY_RELEASE_HOUR) — os mesmo criterio que a aluna ve no app — e nao
    // sobrar dia futuro na semana atual, para qualquer aluno, novo ou nao.
    // 12/12/2026 (aluno Dante): no primeiro programa, se hoje vai ser incluido, hoje conta como dia disponivel — antes so' dias depois de
    // hoje contavam, e quem entrava no ultimo dia da rotina pulava para a semana seguinte.
    const countToday = options?.firstPlan === true && options.allowToday === true;
    const hasFutureDayThisWeek = anyAvailableDayIsFuture(availableDays, initialWeekStart, countToday ? addDays(today, -1) : today);
    const { weekday: todayWeekday, hour: todayHour } = saoPauloWeekdayAndHour(new Date());
    const pastWeeklyRelease = todayWeekday === 0 && todayHour >= WEEKLY_RELEASE_HOUR;
    const shouldRollToNextWeek = computeShouldRollToNextWeek({
      hasFutureDayThisWeek,
      hasReferenceDateOverride: Boolean(options?.referenceDate),
      hasActivePlan: Boolean(activePlanBeforeAdjustment),
      isPastWeeklyRelease: pastWeeklyRelease,
    });
    const weekStart = shouldRollToNextWeek ? addDays(initialWeekStart, 7) : initialWeekStart;
    // Auditoria Astra (29/09/2026), item 06 — CAUSA RAIZ REAL: esta query vivia la em cima, ANTES
    // do rollover de domingo ser decidido, usando startOfWeek(new Date()) (a semana do RELOGIO no
    // momento da chamada) em vez da semana-ALVO (weekStart, so' definitiva agora). No domingo, ao
    // gerar a semana seguinte por antecipacao, startOfWeek(new Date()) ainda e' a semana que esta
    // TERMINANDO — o filtro "startDate < semana do relogio" excluia exatamente essa semana (ela
    // teria startDate IGUAL a semana do relogio, nunca menor), fazendo historicoSemanal chegar na
    // IA sem a semana que o aluno acabou de viver. Numa segunda-feira comum a mesma geracao teria
    // outro historico — nao deveria depender do dia em que a chamada acontece.
    // Etapa 1.1 (09/10/2026): busca margem de planos (uma semana regenerada tem varios) e o historico considera
    // SEMANAS, nao planos — ver selectHistoryWeeks.
    const previousPlansRaw = await this.prisma.trainingPlan.findMany({
      where: { userId, startDate: { lt: weekStart } },
      orderBy: [{ startDate: 'desc' }, { createdAt: 'desc' }],
      take: 24,
      include: { sessions: { include: { completion: { include: { shoeUsage: true } }, executionLinks: { where: { status: 'active' }, select: { activityLog: { select: { provider: true, startedAt: true, distanceMeters: true, durationSec: true, avgHeartRateBpm: true, maxHeartRateBpm: true } } } } } } },
    });
    // Central Universal (Lote 1): historico enviado a IA sem os dados de provedores nao autorizados (copias do relogio anuladas, extras do relogio removidos).
    const previousPlans = withEffectiveExecutionPlans(neutralizePlansForAi(previousPlansRaw));
    // Injeta o dia da prova (secao 5 do fechamento do Passo 2) — precisa vir DEPOIS do weekStart
    // final (inclusive do rollover acima) e ANTES de qualquer uso de availableDays dai pra frente
    // (trainingWeekdays, methodologyInput.availability, geracao das sessoes).
    availableDays = injectTargetRaceDays(availableDays, targetRaces, weekStart);
    // Conjunto de weekdays que o aluno realmente treina (noTraining=false vem filtrado do banco).
    // Usado para (1) enviar a IA somente os dias que fazem parte da rotina do aluno e (2) descartar
    // como erro qualquer sessao extra que a IA prescreva para um dia fora dessa rotina.
    // Incidente real 13/09/2026 — Tiago: IA recebia Dom em weekDates mesmo com Dom=NAO; prescreveu
    // 2 sessoes para Dom que apareceram no app como treinos indevidos.
    const trainingWeekdays = new Set(availableDays.map((d) => d.weekday));

    // CORRIGIDO NA ETAPA 1.1 (09/10/2026) — antes, o historico usava os ultimos 4 PLANOS e contava sessoes-fantasma de
    // planos regenerados (o aluno nunca as viu), inflando prescribedSessions/unregisteredSessions. Agora: UMA semana = o
    // plano mais recente daquela semana (autoritativo); planos anteriores da mesma semana so contribuem com sessoes COM
    // registro do aluno. Mesma regra de evolution-metric.service.ts (plano ativo OU sessao com registro).
    const historyWeeks = selectHistoryWeeks(previousPlans, 4);
    // Proveniencia de dispositivo dos VALORES DE EXECUCAO do historico: as MESMAS sessoes, na MESMA ordem das linhas enviadas a IA (recordedSessions).
    const executionWeeks: Array<{ weekStartDate: string; sessions: unknown[]; recorded: unknown[] }> = [];
    const methodologyHistory = historyWeeks.map((historyPlan) => {
      const runSessions = historyPlan.sessions.filter((session) => isRunningModality(session.modality));
      const completedRuns = runSessions.filter((session) => session.completion?.status === 'done' || session.completion?.status === 'adjusted');
      // O treino mais longo da semana (candidato mais provavel a ser uma prova/longao que a IA
      // queira citar em notes) — guardamos a data exata dele, nao so a duracao, pra IA nunca mais
      // ter que adivinhar "quando foi" (ver comentario em MethodologyHistoryWeek).
      const longestRun = completedRuns.reduce<(typeof completedRuns)[number] | null>((longest, session) => {
        const durationMin = session.completion?.durationMin ?? 0;
        const longestDurationMin = longest ? (longest.completion?.durationMin ?? 0) : -1;
        return durationMin > longestDurationMin ? session : longest;
      }, null);
      return {
        runMinutes: runSessions.reduce((total, session) => total + (session.durationMin ?? 0), 0),
        completedRunMinutes: completedRuns.reduce((total, session) => total + (session.completion?.durationMin ?? 0), 0),
        longestRunMinutes: Math.max(0, ...completedRuns.map((session) => session.completion?.durationMin ?? 0)),
        prescribedSessions: historyPlan.sessions.length,
        completedSessions: historyPlan.sessions.filter((session) => session.completion?.status === 'done' || session.completion?.status === 'adjusted').length,
        // 08/09: sessoes sem nenhuma interacao (completion===null) — aluno pode ter feito sem registrar.
        // prescribedSessions - completedSessions - unregisteredSessions = marcadas "nao feito" mesmo.
        unregisteredSessions: historyPlan.sessions.filter((session) => session.completion === null).length,
        weekStartDate: historyPlan.startDate.toISOString().slice(0, 10),
        longestRunDate: longestRun ? longestRun.scheduledDate.toISOString().slice(0, 10) : null,
        // 05/10/2026 (caso Eduarda): fatos sessao a sessao, so' das sessoes com registro do aluno (as sem
        // registro ja estao contadas em unregisteredSessions — ausencia de registro nao vira dado).
        recordedSessions: recordedSessionsOf(historyPlan).map((session) => formatRecordedSession(session)),
      };
    });
    for (const historyPlan of historyWeeks) {
      executionWeeks.push({ weekStartDate: historyPlan.startDate.toISOString().slice(0, 10), sessions: historyPlan.sessions, recorded: recordedSessionsOf(historyPlan) });
    }
    // Etapa 2.1 — relatorio de execucao da SEMANA ANTERIOR: consolida os treinos prescritos da semana anterior (indicadores deterministicos, sem IA) ANTES
    // de montar o contexto do Prescritor. Mesmo ponto e mesma chamada de sempre: nenhum agendamento paralelo, nenhuma segunda chamada ao Prescritor.
    // Falha ou ausencia de dados nunca bloqueia a geracao: vira lacuna informativa.
    let weeklyExecution: WeeklyReportDraft | null = null;
    const previousWeekStart = addDays(weekStart, -7);
    const previousWeekPlan = historyWeeks.find((plan) => plan.startDate.getTime() === previousWeekStart.getTime());
    if (this.executionAnalysis && previousWeekPlan) {
      try {
        weeklyExecution = await this.executionAnalysis.prepareWeeklyReport(userId, {
          startDate: previousWeekStart, planId: previousWeekPlan.planId,
          sessionIds: previousWeekPlan.sessions.filter((session) => !['device_extra', 'student_extra'].includes(session.origin ?? '') && ['corrida', 'esteira', 'forca', 'fortalecimento_corredores'].includes(session.modality)).map((session) => session.id),
        });
      } catch (error) {
        contextGaps.push({ source: 'execucao_da_semana', severity: 'informativo', reason: describeError(error), effect: 'O relatorio matematico da semana anterior NAO pode ser calculado; decida pelo historicoSemanal.' });
      }
    }
    // Etapa 2.2 — Analista de Treinos: interpreta os indicadores (2.1), o historico (21/60/200 d), os feedbacks e a intencao da prescricao (1.2b). Mesmo ponto do
    // fluxo, SEM chamada de IA e sem segunda chamada ao Prescritor; os achados selecionados viajam no proprio contexto da geracao.
    let analystDraft: AnalystDraft | null = null;
    if (this.analyst) {
      try {
        analystDraft = await this.analyst.buildForGeneration(userId, weekStart, previousWeekPlan
          ? { startDate: previousWeekStart, sessionIds: previousWeekPlan.sessions.filter((session) => !['device_extra', 'student_extra'].includes(session.origin ?? '') && ['corrida', 'esteira', 'forca', 'fortalecimento_corredores'].includes(session.modality)).map((session) => session.id), indicators: weeklyExecution?.aiIndicators ?? null, totals: weeklyExecution?.aiTotals ?? null }
          : null);
      } catch (error) {
        contextGaps.push({ source: 'analise_de_treinos', severity: 'informativo', reason: describeError(error), effect: 'A analise tecnica dos treinos NAO pode ser calculada; decida pelo historicoSemanal e pelos relatorios.' });
      }
    }
    // So chama a IA do prontuario se houver evento novo acumulado desde a ultima atualizacao —
    // ver StudentProfileService.refreshProfile. Falha aqui nunca bloqueia a geracao da semana.
    const informationContext = await this.loadStudentInformationContext(userId, { refreshProfile: true });
    contextGaps.push(...informationContext.gaps);
    // So busca quando o recorde historico for >=8km (pedido explicito do treinador 10/08) — abaixo
    // disso o "recorde quente vs frio" nao importa pra decisao. Nao calcula nem julga nada aqui —
    // so traz os treinos concluidos nas ultimas 10 semanas que chegaram perto (>=50%) do recorde,
    // pra IA fazer essa leitura sozinha (ver regra no prompt de sistema).
    const recordDistanceKm = longestRunSession?.completion?.distanceKm ?? null;
    const recentSessionsNearRecord = recordDistanceKm != null && recordDistanceKm >= 8
      ? runSessionsByDistance.filter((s) => (s.completion!.distanceKm as number) >= recordDistanceKm * 0.5 && s.scheduledDate >= addDays(startOfWeek(new Date()), -70)).slice(0, 5)
      : [];
    // Passo 2/6 da integracao Training Intelligence (25/09/2026, auditoria aprovada): Snapshot ->
    // Compact Agent Context -> prompt. REGRA DURA: falha aqui NUNCA pode bloquear a geracao semanal
    // (mesmo padrao ja usado pra studentProfileSummary logo acima) — o campo so fica null e o resto
    // do fluxo segue normalmente, exatamente como funcionava antes desta integracao existir.
    // Mesma lista, na mesma ordem, enviada a IA em sessoesRecentesPertoDoRecorde (a proveniencia usa os mesmos indices).
    const nearRecordSessions = recentSessionsNearRecord.filter((session): session is typeof session & { completion: { distanceKm: number; details: unknown } } => session.completion?.distanceKm != null);
    const athleteStateContextBase = await this.athleteStateSnapshot
      .getSnapshot(userId)
      .then((snapshot) => {
        // Teto de tamanho (22/10/2026): dados de relogio/integracoes saem por inteiro se o contexto estourar; o treino e' gerado com o resto e o treinador e' avisado (lacuna 'degradado' -> Telegram).
        const compact = buildCompactAgentContext(snapshot);
        const limited = limitCompactAgentContext(compact);
        if (limited.sizeChars > limited.maxChars) {
          this.logger.warn(`Tamanho do contexto da IA acima do teto (userId=${userId}): total=${limited.sizeChars} teto=${limited.maxChars}; ${describeContextSize(compact)}`);
        }
        if (limited.integrationDataOmitted) {
          contextGaps.push({ source: 'dados_das_integracoes', severity: 'degradado', reason: `contexto com ${limited.sizeChars} caracteres, acima do teto de ${limited.maxChars}`, effect: 'Os dados vindos de relogios e integracoes (sono, HRV, FC de repouso, atividade diaria medidos pelo aparelho) NAO foram lidos nesta geracao; decida com os demais dados (entrevista, historico, registros, check-in) e NAO cite nem suponha valores do aparelho.' });
        }
        return limited.context;
      })
      .catch((error) => {
        this.logger.warn(`Falha ao gerar Athlete State Snapshot para ${userId}, seguindo sem ele: ${error instanceof Error ? error.message : error}`);
        contextGaps.push({ source: 'estado_do_atleta', severity: 'degradado', reason: describeError(error), effect: 'O estado longitudinal do atleta (sono, fadiga, recuperacao, carga, dor) NAO pode ser recuperado; decida com cautela sobre a progressao.' });
        return null;
      });
    // menstrualCycleContext (calculado acima, ja com fallback null em falha) entra no MESMO objeto
    // compacto que chega ao agente — nunca um campo solto separado (secao 7 do pedido de 26/09).
    // Demais indicadores de saude/recuperacao/comportamento autorizados (VO2 max, composicao, SpO2, temperatura, respiracao, mobilidade, FC do dia, habitos, nutricao...): resumo seletivo, so do que
    // existe e foi autorizado; falha nunca bloqueia a geracao.
    const healthIndicatorsContext = this.healthIndicators ? await this.healthIndicators.summary(userId).catch((error) => {
      this.logger.warn(`Resumo de indicadores de saude indisponivel para ${userId}: ${error instanceof Error ? error.message.slice(0, 160) : 'erro'}`);
      return null;
    }) : null;
    const athleteStateContext = athleteStateContextBase
      ? { ...athleteStateContextBase, menstrualCycle: menstrualCycleContext ?? undefined, ...(healthIndicatorsContext ? { indicadoresDeSaudeAutorizados: healthIndicatorsContext } : {}) }
      : null;
    // Preferencia de divisao da musculacao (16/11/2026): so' vale a resposta da revisao de rotina desta geracao e so' para dias que ainda sao de musculacao. Leitura nunca bloqueia a geracao.
    const strengthSplitPreference = await this.prisma.weeklyRoutineState.findUnique({ where: { userId }, select: { strengthSplit: true } })
      .then((state) => strengthSplitForPrompt(parseStrengthSplitRecord(state?.strengthSplit), routineAtStart.revision, availability.filter((day) => day.modalities.includes('forca')).map((day) => day.weekday)))
      .catch((error) => { this.logger.warn(`Preferencia de divisao da musculacao indisponivel para ${userId}: ${describeError(error)}`); return null; });
    // 10/12/2026: teste de 3 km pedido pelo aluno (nesta geracao ou pela tela de testes). Nunca em semana de prova principal.
    const includeTest = Boolean(options?.includeTest || accessUser.testRequestedAt) && !(await hasMainRaceInWeek(this.prisma, userId, weekStart));
    const methodologyInput: MethodologyInput = {
      includeThreeKmTest: includeTest,
      goal: user.preferences?.mainGoal ?? 'Evoluir com consistencia',
      physiologicalReference,
      experience: user.preferences?.experienceLevel ?? '',
      answers,
      availability: availableDays.map((day) => ({
        weekday: day.weekday,
        modalities: day.modalities,
        availableMin: day.availableMin,
        raceDay: (day as { raceDay?: boolean }).raceDay === true,
        modalityDurations: normalizeModalityDurations('modalityDurations' in day ? day.modalityDurations : undefined),
      })),
      history: methodologyHistory,
      studentDirectives: activeDirectives.map(formatDirectiveForAgent),
      strengthSplitPreference: strengthSplitPreference,
      scheduleContext: await this.scheduleContextFor(userId),
      activeObservations: activeObservations.map(formatObservationForAgent),
      studentProfileSummary: informationContext.studentProfileSummary,
      studentReports: informationContext.studentReports,
      pendingStudentReports: informationContext.pendingStudentReports,
      pendingProfileEvents: informationContext.pendingProfileEvents,
      contextGaps,
      weeklyCheckIn: latestWeeklyCheckIn,
      weeklyExecutionReport: weeklyExecution?.promptIndicators ?? null,
      // Selecao enxuta priorizada pelo objetivo e pelas diretrizes (so' ordena o que o Analista ja calculou).
      trainingAnalysis: analystDraft ? toPrescriberEvidence(analystDraft, { goal: user.preferences?.mainGoal ?? null, directives: activeDirectives.map(formatDirectiveForAgent) }) : null,
      athleteStateContext,
      ...(await this.runHistoryFor(userId, contextGaps)),
      todayDate: todayInSaoPaulo().toISOString().slice(0, 10),
      // options.generateFrom: definido quando o aluno escolheu "Nao, a partir de amanha" no app
      // (doGenerateCurrentWeekOnDemand calcula e repassa via options) — instrui a IA a nao
      // prescrever treinos para dias anteriores a essa data. null/undefined = sem restricao.
      generateFrom: options?.generateFrom ?? null,
      // Envia a IA somente os dias da rotina do aluno (trainingWeekdays ja exclui noTraining=true).
      // Garantia: a IA nunca ve Dom como opcao quando Dom=NAO, e portanto nunca prescreve sessoes
      // para esse dia — evita o incidente de Tiago (13/09/2026) onde Dom aparecia em weekDates
      // como data futura e a IA prescrevia 2 sessoes indevidas para ele.
      weekDates: [0, 1, 2, 3, 4, 5, 6].filter((weekday) => trainingWeekdays.has(weekday)).map((weekday) => ({
        weekday,
        date: addDays(weekStart, weekdayOffsetFromMonday(weekday)).toISOString().slice(0, 10),
      })),
      recentReassessment: latestReassessment ? {
        completedAt: latestReassessment.completedAt!.toISOString(),
        answers: sanitizeInterviewAnswers(jsonObject(latestReassessment.answers)),
        evolutionSummary: latestReassessment.evolutionSummary,
        evolutionWins: Array.isArray(latestReassessment.evolutionWins) ? latestReassessment.evolutionWins as string[] : [],
        evolutionConcerns: Array.isArray(latestReassessment.evolutionConcerns) ? latestReassessment.evolutionConcerns as string[] : [],
      } : null,
      evolutionReport: latestEvolutionReport ? {
        generatedAt: latestEvolutionReport.createdAt.toISOString(),
        summary: latestEvolutionReport.summary,
        wins: Array.isArray(latestEvolutionReport.wins) ? latestEvolutionReport.wins as string[] : [],
        concerns: Array.isArray(latestEvolutionReport.concerns) ? latestEvolutionReport.concerns as string[] : [],
        domainObservations: latestEvolutionReport.domainObservations as Record<string, string> | null,
      } : null,
      painTier: painSafety.tier,
      painReason: painSafety.reason,
      // Array agora (correcao real 16/08 — antes so a prova mais proxima era visivel pra IA,
      // uma segunda meta simultanea ficava invisivel; ver comentario em
      // TargetRacesService.activeGoals). Tambem ja vem sem provas vencidas (arquivadas
      // automaticamente ali mesmo).
      targetRaces: targetRaces.map((race) => ({
        id: race.id,
        targetSeconds: race.targetSeconds ?? null,
        city: race.city ?? null,
        state: race.state ?? null,
        startTime: race.startTime ?? null,
        name: race.name,
        raceDate: race.raceDate.toISOString(),
        distanceKm: race.distanceKm,
        paceSecondsPerKm: race.paceSecondsPerKm,
        performanceIntent: race.performanceIntent,
        socialIntent: race.socialIntent,
        personalImportance: race.personalImportance,
        perceivedDifficulty: race.perceivedDifficulty,
        dedicationWillingness: race.dedicationWillingness,
        achievementSatisfaction: race.achievementSatisfaction,
        confidenceLevel: race.confidenceLevel,
        injuryConcern: race.injuryConcern,
        adjustmentOpenness: race.adjustmentOpenness,
        anxietyLevel: race.anxietyLevel,
        isFirstTimeAtDistance: race.isFirstTimeAtDistance,
      })),
      // 09/11/2026: relato de distancias da entrevista (3 maiores, ultimos 6 meses), SEM comprovacao — convive com longestRunEver (so' treinos registrados).
      selfReportedLongRuns: selfReportedRuns(answers).map((run) => ({ position: run.rank, distanceKm: run.distanceKm, distanceRaw: run.distanceRaw, timesRun: run.timesRun, timeSeconds: run.timeSeconds })),
      longestRunEver: longestRunSession?.completion?.distanceKm != null ? {
        distanceKm: longestRunSession.completion.distanceKm,
        date: longestRunSession.scheduledDate.toISOString().slice(0, 10),
        satisfaction: longestRunSession.completion.satisfaction,
        // "Correu" e diferente de "completou" a distancia (pode ter caminhado/parado em trechos) —
        // autorrelato direto do aluno no formulario pos-treino, ver [[correr_vs_completar_distancia]].
        // Null quando o aluno nao respondeu essa pergunta (registros antigos, antes dela existir).
        pacingMode: (() => {
          const value = jsonObject(longestRunSession.completion.details).pacingMode;
          return typeof value === 'string' ? value : null;
        })(),
      } : null,
      recentSessionsNearRecord: nearRecordSessions
        .map((session) => ({
          distanceKm: session.completion.distanceKm,
          date: session.scheduledDate.toISOString().slice(0, 10),
          pacingMode: (() => {
            const value = jsonObject(session.completion.details).pacingMode;
            return typeof value === 'string' ? value : null;
          })(),
        })),
    };
    const paceEvidence: PaceEvidence = {
      testPace: latestTest ? { secondsPerKm: latestTest.paceSecondsPerKm, daysAgo: Math.max(0, Math.floor((Date.now() - testDate(latestTest).getTime()) / 86400000)) } : null,
      selfReportedPace: paceFallback ? { secondsPerKm: paceFallback.paceSecondsPerKm, source: paceFallback.source } : null,
    };
    await this.reportDegradedContext(userId, user.name, user.studentCode, contextGaps);
    const agentTrace: AgentCallTrace[] = [];
    const aiFailure: AiFailureInfo = {};
    const aiDecision = await this.prescriptionAgent.proposeWeeklyDecision(methodologyInput, paceEvidence, agentTrace, aiFailure);
    if (!aiDecision) {
      const failureReason = aiFailure.reason ?? 'motivo nao identificado (sem detalhe retornado pelo agente)';
      // O treinador foi explicito: a prescricao TEM que vir de raciocinio real da IA, nunca de
      // um motor de regras fixas — o motor antigo nao lia diretiva nenhuma nem pace especifico e
      // sempre prescrevia quase a mesma coisa, o que ele classificou como inaceitavel para alunas
      // ativas. Por isso, se a IA falhar mesmo apos as tentativas internas, NAO geramos um plano
      // com regra fixa: preferimos deixar o plano atual intacto e alertar o treinador na hora,
      // para ele intervir manualmente, em vez de dar ao aluno um treino ruim silenciosamente.
      this.logger.error(`Falha ao gerar semana de treino com IA para o aluno ${userId} apos tentativas — nenhum plano de regra fixa sera usado no lugar. Motivo: ${failureReason}`);
      // Barrada antes de chamar a IA: nao ha gasto a evitar, entao sem pausa.
      if (!aiFailure.noAiCall) this.recentAiFailures.set(userId, Date.now());
      // Persistido (nao so em memoria) pra dar visibilidade permanente no painel do treinador (ver
      // statusFromSummary em coach.service.ts) — antes disso a falha so aparecia no Telegram na
      // hora e sumia; se o treinador nao visse a mensagem naquele momento, nunca mais ficava
      // sabendo que aquela aluna ficou sem semana gerada por causa disso.
      await this.prisma.user.update({ where: { id: userId }, data: { lastPlanGenerationFailedAt: new Date() } }).catch(() => null);
      await this.telegram.notifyCoach(
        `⚠️ Falha ao gerar treino com IA para um aluno.\nAluno: ${user.name} (Cod. ${formatStudentCode(user.studentCode)})\nO programa NAO foi atualizado.\nMotivo: ${failureReason}\n${aiFailure.noAiCall ? 'A IA nao foi chamada e a tentativa do aluno nao foi descontada.' : 'Gere novamente pelo painel depois da pausa. Novas tentativas automaticas para este aluno ficam pausadas por alguns minutos para nao gastar chamadas de IA repetidas.'}`,
      );
      const aiFailureError = new InternalServerErrorException('Nao foi possivel gerar o treino com o agente de IA no momento. O treinador ja foi avisado.');
      this.alertedFailures.add(aiFailureError);
      if (aiFailure.noAiCall) Object.assign(aiFailureError, { noAiCall: true });
      throw aiFailureError;
    }
    this.recentAiFailures.delete(userId);
    // Limpa a marca de falha permanente assim que uma geracao tiver sucesso (qualquer gatilho:
    // botao da aluna, botao do treinador, entrevista, mudanca de rotina) — o painel volta a
    // mostrar o status normal em vez de "falhou" assim que o problema se resolver sozinho.
    if (user.lastPlanGenerationFailedAt) {
      await this.prisma.user.update({ where: { id: userId }, data: { lastPlanGenerationFailedAt: null } }).catch(() => null);
    }
    const methodology = aiDecision;

    // Ordem explicita do treinador (02/08): quando a IA cobre menos/mais dias ou duracao
    // diferente da rotina cadastrada SEM nenhuma diretriz individual explicando o motivo, gera a
    // semana normalmente mesmo assim (nunca descarta por causa disso, ver validateSessions em
    // prescription-agent.service.ts) — so avisa o treinador que a rotina saiu diferente do
    // combinado. Com diretriz ativa, o desvio e esperado e nao precisa de aviso.
    if (methodology.routineMismatch && activeDirectives.length === 0) {
      // 07/09: mensagem reformatada — dia + data + modalidade + metodo + km em vez de "weekday N".
      const mismatchLines: string[] = [];
      // Sessoes que existem mas divergiram da rotina (duracao diferente ou dia fora do combinado)
      const mismatchedWeekdays = [...new Set(
        Object.keys(methodology.sessionMismatches ?? {})
          .filter((key) => key.endsWith(':corrida'))
          .map((key) => parseInt(key.split(':')[0], 10))
          .filter((wd) => !Number.isNaN(wd)),
      )];
      for (const wd of mismatchedWeekdays) {
        const aiSession = methodology.sessions.find((s) => s.weekday === wd);
        const date = addDays(weekStart, weekdayOffsetFromMonday(wd));
        // scheduledDate e weekStart sao armazenados como meia-noite UTC — usar UTC aqui evita
        // o deslocamento de -3h que fazia a data aparecer como o dia anterior no Telegram.
        const dateFmt = date.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', timeZone: 'UTC' });
        if (aiSession) {
          const totalKm = aiSession.parts.reduce((sum: number, p: SessionPartDecision) =>
            p.kind === 'continua' ? sum + p.distanceKm :
            p.kind === 'intervalada' ? sum + (p.stimulusStepKm + p.recoveryStepKm) * p.repeatCount : sum, 0);
          const hasInterval = aiSession.parts.some((p: SessionPartDecision) => p.kind === 'intervalada');
          const kmText = totalKm > 0 ? `${Number.isInteger(totalKm) ? totalKm : totalKm.toFixed(1)}km ` : '';
          mismatchLines.push(`• ${dateFmt} — corrida ${kmText}${hasInterval ? 'intervalado' : 'contínuo'}`);
        } else {
          mismatchLines.push(`• ${dateFmt}`);
        }
      }
      // Dias esperados mas sem cobertura pela IA
      for (const wd of (methodology.routineMismatchMissingRunWeekdays ?? [])) {
        const date = addDays(weekStart, weekdayOffsetFromMonday(wd));
        const dateFmt = date.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', timeZone: 'UTC' });
        mismatchLines.push(`• ${dateFmt} — sem cobertura pela IA`);
      }
      // Dia da prova alvo: a prova substitui a corrida (09/11/2026) — o aviso continua, com o nome certo.
      for (const wd of (methodology.routineMismatchRaceCoveredWeekdays ?? [])) {
        const date = addDays(weekStart, weekdayOffsetFromMonday(wd));
        const dateFmt = date.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', timeZone: 'UTC' });
        mismatchLines.push(`• ${dateFmt} — coberto por prescrição de prova alvo`);
      }
      const mismatchBody = mismatchLines.length ? mismatchLines.join('\n') : methodology.routineMismatch;
      await this.telegram.notifyCoach(
        `ℹ️ Treino gerado com rotina diferente do estipulado (sem diretriz).\nAluno: ${user.name} (Cod. ${formatStudentCode(user.studentCode)})\n${mismatchBody}`,
      ).catch(() => null);
    }

    // 28/12/2026 (ordem de Elton): o reparo de um dia de forca falhou, mas a semana boa foi mantida. Aviso de falha: vai sempre (nao depende de diretriz).
    if (methodology.missingStrengthDays?.length) {
      await this.telegram.notifyCoach(
        buildMissingStrengthNotice({
          studentName: user.name,
          studentCode: formatStudentCode(user.studentCode),
          days: methodology.missingStrengthDays.map((day) => ({
            dateLabel: addDays(weekStart, weekdayOffsetFromMonday(day.weekday)).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', timeZone: 'UTC' }),
            modality: day.modality,
            reason: day.reason,
          })),
        }),
      ).catch(() => null);
    }

    // Agrupado por weekday (nao um Map de 1 pra 1) porque uma diretriz individual pode pedir mais
    // de uma sessao de corrida no mesmo dia (ver buildSystemPromptStable) — o codigo nao valida
    // isso, so aceita o que a IA decidiu. .shift() consome a PRIMEIRA decisao daquele dia pro slot
    // normal de disponibilidade; qualquer sobra (segunda sessao no mesmo dia, ou um dia que nem
    // estava na disponibilidade normal) vira sessao extra depois do loop principal.
    // Etapa 1.2b: raciocinio declarado pela IA de cada rascunho de sessao (por identidade do objeto; depois ligado a sessao criada por declaredKey).
    const declaredByDraft = new WeakMap<object, DeclaredReasoning>();
    const runDecisionsByWeekday = new Map<number, RunSessionDecision[]>();
    for (const decision of methodology.sessions) {
      const list = runDecisionsByWeekday.get(decision.weekday) ?? [];
      list.push(decision);
      runDecisionsByWeekday.set(decision.weekday, list);
    }

    const runDrafts: Array<{ draft: { title: string; notes: unknown; structure: Prisma.InputJsonObject; durationMin: number | null; distanceKm: number | null; paceMinSec: string | null; scheduledDate: Date }; marked: boolean }> = [];
    const sessions = availableDays.slice(0, 7).flatMap((day) => {
      const scheduledDate = addDays(weekStart, weekdayOffsetFromMonday(day.weekday));
      const modalities = day.modalities.length ? day.modalities : ['corrida'];

      return modalities.flatMap((modality) => {
        const baseTemplate = this.templateForModality(modality, Boolean(latestTest));
        const runDecision = isRunningModality(modality) ? runDecisionsByWeekday.get(day.weekday)?.shift() : undefined;
        // A IA pode legitimamente nao cobrir todo dia da rotina agora (ver routineMismatch —
        // isso so avisa o treinador, nao descarta mais a semana inteira). Sem decisao nenhuma
        // pra este dia de corrida, nao ha o que montar — pula o dia (sem sessao), em vez de
        // tentar montar um treino vazio e travar (bug real 02/08, encontrado pelo treinador
        // logo apos essa mudanca: "Distancia/pace ausentes ao montar a sessao").
        if (isRunningModality(modality) && !runDecision) return [];
        if (painWalk && isRunningModality(modality) && isNotAWalk(runDecision?.parts)) { heldForPain.push(day.weekday); return []; }
        const strengthDecision = (modality === 'forca' || modality === 'fortalecimento_corredores')
          ? methodology.strengthSessions?.find((decision) => decision.weekday === day.weekday && decision.modality === modality)
          : undefined;
        const template = runDecision ? {
          ...baseTemplate,
          title: runDecision.title,
          sessionType: this.deriveSessionTypeLabel(runDecision),
          durationMin: runDecision.durationMin,
          notes: painWalk ? runDecision.notes : `${runDecision.notes} ${STANDARD_WARMUP_TEXT}`,
        } : baseTemplate;
        const modalityDurations = normalizeModalityDurations('modalityDurations' in day ? day.modalityDurations : undefined);
        const requestedDuration = modalityDurations?.[modality] ?? day.availableMin ?? template.durationMin;
        // O agente de IA (validateSessions em prescription-agent.service.ts) ja garante que
        // runDecision.durationMin so ultrapassa a disponibilidade normal do dia quando a propria
        // IA citou, para ESSE dia especifico, qual diretriz autoriza isso (durationJustification) —
        // entao aqui basta confiar no valor ja validado, sem checar de novo se existe "alguma"
        // diretriz ativa (checagem antiga que liberava o teto pra TODOS os dias so por existir
        // qualquer diretriz, mesmo sem relacao com aquele dia especifico — removida).
        // Forca/fortalecimento (22/11/2026): sem teto fixo. Vale a estimativa da IA (ja limitada ao tempo da rotina em validateStrengthSessions) ou, se ela nao declarou, o tempo reservado na rotina. Antes, Math.min com o modelo de 45 min cortava toda musculacao em 45.
        const durationMin = runDecision ? runDecision.durationMin : (strengthDecision ? (strengthDecision.durationMin ?? requestedDuration) : Math.min(requestedDuration, template.durationMin));
        const isStrength = modality === 'forca' || modality === 'fortalecimento_corredores';
        if (isStrength && !strengthDecision) {
          // 23/11/2026 (caso Mariana, gerou na segunda a tarde): o agente exige cobertura dos dias de
          // forca/fortalecimento, EXCETO os anteriores a "gerar a partir de" (requiredStrengthSlots,
          // 09/11) — esses dias nao tem decisao de proposito. Lancar erro aqui derrubava a semana
          // inteira; igual a corrida, o dia sem decisao e' simplesmente pulado. Dia exigido e
          // ausente ja foi reparado ou rejeitado dentro do agente, antes de chegar aqui.
          this.logger.warn(`Dia de forca sem decisao da IA (weekday ${day.weekday}, ${modality}) — pulado (dia anterior ao inicio da geracao).`);
          return [];
        }
        const prescription =
          strengthDecision
            ? this.strengthPrescription(durationMin, strengthDecision)
            // A sequencia de partes vem inteiramente da decisao da IA para ESTE dia (runDecision) —
            // nao existe mais nenhuma conta de codigo (duracao/pace fixo) decidindo isso.
            : this.runPrescription(durationMin, modality, { parts: runDecision?.parts ?? [] });

        const draft = {
          userId,
          scheduledDate,
          weekday: day.weekday,
          modality,
          title: painWalk && isRunningModality(modality) ? PAIN_WALK_TITLE : fixedModalityTitle(modality),
          sessionType: template.sessionType,
          locationSuggestion: 'Livre',
          // Usa a duracao calculada pela propria prescricao (que agora reflete o tempo REAL da
          // estrutura montada), nao o numero decidido antes de montar os blocos — pra corrida com
          // intervalos/caminhada, os dois podiam divergir (ver correcao em runPrescription acima).
          durationMin: prescription.durationMin ?? durationMin,
          distanceKm: prescription.distanceKm,
          // Zona (Base/Z2/Z4) nao e mais uma informacao que o aluno/treinador precisam ver — o
          // pace/distancia real de cada sessao ja veio da decisao contextual da IA, nao de um
          // rotulo de zona (ver [[no_math_rules_for_workout_calc]] atualizado).
          intensityZone: null,
          paceMinSec: !isStrength && prescription.representativePaceSecondsPerKm != null
            ? formatPace(prescription.representativePaceSecondsPerKm)
            : null,
          structure: prescription as unknown as Prisma.InputJsonObject,
          notes: isStrength ? (strengthDecision?.notes ?? template.notes) : template.notes,
          videoRefs: [],
          // So marca quando NAO ha diretriz ativa (com diretriz, o desvio e esperado — mesma
          // regra usada pro aviso de rotina agregado da semana, ver logo acima). Aviso fica na
          // sessao especifica, o aluno ve na tela do treino e conta no feedback pos-treino como
          // foi (WorkoutCompletionsService encaminha isso pro treinador via Telegram).
          routineMismatchNote: activeDirectives.length === 0
            ? methodology.sessionMismatches?.[mismatchKeyFor(day.weekday, modality)] ?? null
            : null,
          // Correcao definitiva do ciclo de vida da prescricao (25/09/2026) — origem real desta
          // sessao, sempre 'agent' aqui (gerada pelo prescription-agent).
          origin: 'agent',
        };
        const declared = strengthDecision ? strengthDecision.declared : runDecision?.declared;
        if (declared) declaredByDraft.set(draft, declared);
        if (!strengthDecision && runDecision) runDrafts.push({ draft, marked: Boolean(runDecision.title?.includes(TEST_MARKER)) });
        return [draft];
      });
    });

    // Sobras de runDecisionsByWeekday: segunda sessao de corrida no mesmo dia, ou um dia que a IA
    // adicionou fora da disponibilidade normal — so acontece quando uma diretriz individual pediu
    // isso explicitamente (ver buildSystemPromptStable). O loop principal acima so cobre 1 sessao
    // de corrida por (dia, modalidade) porque vem da disponibilidade cadastrada do aluno.
    // LIMITE DE BOM SENSO (incidente real 03/08 — Roberta): sem nenhum teto, um erro da IA
    // etiquetando varias sessoes com o weekday errado (ex: 6 sessoes todas marcadas "terca", zero
    // na segunda) empilhava tudo no mesmo dia sem nenhum aviso. Nenhuma diretriz de verdade pede
    // mais de uma sessao extra no mesmo dia — corta o excesso (mantem so a primeira sobra) e avisa
    // o treinador, em vez de aceitar cegamente qualquer quantidade.
    const MAX_EXTRA_SESSIONS_PER_WEEKDAY = 1;
    const extraRunSessions = [...runDecisionsByWeekday.entries()].flatMap(([weekday, leftover]) => {
      if (!leftover.length) return [];
      // Guarda de seguranca: descarta qualquer sessao que a IA tenha prescrito para um weekday que
      // nao existe na rotina do aluno. Nao deveria acontecer (weekDates ja filtra por trainingWeekdays),
      // mas protege contra casos onde a IA alucina um weekday nao enviado ou onde uma diretriz
      // historica causou reprocessamento inesperado.
      if (!trainingWeekdays.has(weekday)) {
        this.logger.warn(`IA prescreveu sessao de corrida extra para weekday ${weekday} que nao faz parte da rotina do aluno — descartado. (trainingWeekdays: [${[...trainingWeekdays].join(', ')}])`);
        return [];
      }
      // Restricao objetiva da rotina (auditoria 27/09/2026, item 8 do pedido) — ate aqui o dia em
      // si podia estar na rotina (ex: so' fortalecimento na segunda) mas CORRIDA especificamente
      // nao estava disponivel naquele dia; sem diretriz individual explicando o motivo, isso e'
      // exatamente o tipo de restricao objetiva que o sistema garante, nao o prompt da IA. Com
      // diretriz ativa, a excecao e' explicita e rastreavel (o proprio texto da diretriz) —
      // continua permitida, igual ja acontecia pra diretriz individual pedir dia fora da rotina.
      const dayAllowsCorrida = isModalityAllowedOnWeekday(availableDays, weekday, 'corrida');
      if (!dayAllowsCorrida && activeDirectives.length === 0) {
        this.logger.warn(`IA prescreveu sessao de corrida extra para weekday ${weekday}, mas corrida nao esta disponivel nesse dia pela rotina vigente (sem diretriz explicando a excecao) — descartado.`);
        return [];
      }
      if (leftover.length > MAX_EXTRA_SESSIONS_PER_WEEKDAY) {
        this.logger.warn(`Cortado excesso de sessoes de corrida no weekday ${weekday}: IA devolveu ${leftover.length + 1} sessoes pra esse dia, mantendo so ${MAX_EXTRA_SESSIONS_PER_WEEKDAY + 1} (provavel erro de numeracao de dias da IA, nao diretriz de verdade).`);
        leftover = leftover.slice(0, MAX_EXTRA_SESSIONS_PER_WEEKDAY);
      }
      const scheduledDate = addDays(weekStart, weekdayOffsetFromMonday(weekday));
      return leftover.map((runDecision) => {
        const durationMin = runDecision.durationMin;
        const prescription = this.runPrescription(durationMin, 'corrida', { parts: runDecision.parts });
        const extraDraft = {
          userId,
          scheduledDate,
          weekday,
          modality: 'corrida',
          title: fixedModalityTitle('corrida'),
          sessionType: this.deriveSessionTypeLabel(runDecision),
          locationSuggestion: 'Livre',
          durationMin: prescription.durationMin ?? durationMin,
          distanceKm: prescription.distanceKm,
          intensityZone: null,
          paceMinSec: prescription.representativePaceSecondsPerKm != null ? formatPace(prescription.representativePaceSecondsPerKm) : null,
          structure: prescription as unknown as Prisma.InputJsonObject,
          notes: `${runDecision.notes} ${STANDARD_WARMUP_TEXT}`,
          videoRefs: [],
          routineMismatchNote: activeDirectives.length === 0
            ? (methodology.sessionMismatches?.[mismatchKeyFor(weekday, 'corrida')] ?? 'Este treino foi gerado a mais, alem do combinado na sua rotina para este dia.')
            : null,
          origin: 'agent',
        };
        if (runDecision.declared) declaredByDraft.set(extraDraft, runDecision.declared);
        return extraDraft;
      });
    });
    // Com dor forte nao entra corrida a mais; em rotina sem corrida, so' se houver diretriz do treinador.
    const routineHasRun = availableDays.some((day) => day.modalities.some((modality) => isRunningModality(modality)));
    if (!painWalk && (routineHasRun || activeDirectives.length > 0)) sessions.push(...extraRunSessions);

    // 10/12/2026: o teste de 3 km aceito pelo aluno ocupa o lugar de UMA corrida futura (a que a IA marcou; sem marca, a primeira que ainda vai acontecer).
    if (includeTest && !painWalk) {
      const startFrom = todayInSaoPaulo().getTime() + (options?.allowToday ? 0 : 1);
      const future = runDrafts.filter((item) => item.draft.scheduledDate.getTime() >= startFrom);
      const chosen = future.find((item) => item.marked) ?? future[0];
      if (chosen) {
        const test = toThreeKmTest(chosen.draft.structure as unknown as Parameters<typeof toThreeKmTest>[0]);
        Object.assign(chosen.draft, { structure: test as unknown as Prisma.InputJsonObject, title: TEST_SESSION_TITLE, notes: TEST_SESSION_NOTES, durationMin: test.durationMin, distanceKm: test.distanceKm, paceMinSec: null, routineMismatchNote: null });
      }
    }

    // Correcao definitiva do ciclo de vida da prescricao (25/09/2026, fechamento do Passo 2) —
    // "hoje ja executado" protege aquela MODALIDADE especifica mesmo com allowToday=true (regra
    // explicita: execucao registrada nunca e' perguntada, so' protegida — allowToday so' decide se
    // as modalidades de HOJE AINDA NAO executadas entram na regeneracao). O bloco mais abaixo que
    // realoca sessoes passadas/de hoje do plano antigo pro plano novo (ja existente antes desta
    // correcao) e' ajustado pra respeitar essa mesma regra — ver comentario la.
    const todaySessionsOnActivePlan = activePlanBeforeAdjustment
      ? await this.prisma.trainingSession.findMany({
          where: { planId: activePlanBeforeAdjustment.id, scheduledDate: today },
          include: { completion: { select: { id: true } } },
        })
      : [];
    const todayModalitiesWithCompletion = new Set(
      todaySessionsOnActivePlan.filter((s) => s.completion !== null).map((s) => s.modality),
    );

    // REGRA EXPLICITA DO TREINADOR: nunca criar sessao com data de hoje ou de um dia que ja
    // passou — nem ao regenerar a semana de um aluno em andamento, nem na primeira geracao de
    // um aluno novo que se cadastrou no meio da semana (ex: entrevista concluida numa
    // quinta-feira, com dias disponiveis na segunda/terca). Antes, so filtravamos "so o futuro"
    // quando ja existia um plano ativo pra esta semana (regeneracao) — na primeira geracao esses
    // dias passados eram mantidos, o que criava sessoes "perdidas" antes mesmo do aluno existir
    // no sistema, aparecendo como baixa aderencia no painel do treinador sem o aluno ter culpa
    // nenhuma. O rollover para a semana seguinte (acima) ja cobre o caso de nao sobrar dia
    // nenhum nesta semana; aqui so filtramos os dias que ficaram no passado dentro da semana
    // escolhida.
    // TRAVA FINAL DE BOM SENSO (incidente real 09/08 — Roberta, 6 sessoes de corrida empilhadas no
    // mesmo dia; incidente real 10/08 — Lucelane, 2 sessoes de fortalecimento na segunda-feira,
    // uma delas com texto desatualizado de uma geracao/tentativa anterior): o teto de "sobras"
    // acima (MAX_EXTRA_SESSIONS_PER_WEEKDAY) so cobre o caso de a IA etiquetar mal o weekday
    // DENTRO desta mesma chamada — nao cobre outras fontes de duplicacao (ex: "Recuperar treinos
    // presos em programa antigo" reencaixando sessoes de tentativas antigas). Como ultima linha de
    // defesa, ANTES de gravar no banco, nunca deixa mais de 2 sessoes da MESMA modalidade sair na
    // mesma data exata — nenhum caso real de treino pede isso, e 2 ja cobre o unico cenario
    // legitimo (diretriz pedindo sessao extra no mesmo dia). Cobre TODAS as modalidades agora
    // (antes so cobria corrida — o buraco em forca/fortalecimento foi exatamente o que deixou a
    // duplicata da Lucelane passar batido).
    const MAX_SESSIONS_PER_EXACT_DATE_AND_MODALITY = 2;
    const sessionCountByDateAndModality = new Map<string, number>();
    const sessionsAfterDailyCap = sessions.filter((session) => {
      const key = `${session.scheduledDate.toISOString()}_${session.modality}`;
      const count = sessionCountByDateAndModality.get(key) ?? 0;
      if (count >= MAX_SESSIONS_PER_EXACT_DATE_AND_MODALITY) {
        this.logger.warn(`Cortado excesso de sessoes de ${session.modality} na data ${session.scheduledDate.toISOString()} para o aluno ${userId} (trava final, ja tinha ${count} sessoes nesse dia).`);
        return false;
      }
      sessionCountByDateAndModality.set(key, count + 1);
      return true;
    });

    const sessionsToCreate = sessionsAfterDailyCap.filter((session) => {
      if (session.scheduledDate.getTime() > today.getTime()) return true;
      if (session.scheduledDate.getTime() === today.getTime()) {
        // Execucao ja registrada hoje pra essa modalidade protege o dia mesmo com allowToday=true
        // (regra explicita: nunca reescreve um treino que o aluno ja fez, sem excecao).
        if (todayModalitiesWithCompletion.has(session.modality)) return false;
        return Boolean(options?.allowToday);
      }
      return false;
    });
    const declaredDrafts = sessionsToCreate.flatMap((draft) => {
      const declared = declaredByDraft.get(draft);
      return declared ? [{ key: declaredKey(draft), declared }] : [];
    });
    // Auditoria Astra (29/09/2026), item 02 — CAUSA RAIZ: arquivar o plano ativo, criar o novo (com
    // as sessoes) e migrar as sessoes preservadas do plano antigo eram 3 operacoes de banco
    // separadas. Uma falha entre elas (erro, restart do processo, timeout) podia deixar o aluno sem
    // NENHUM plano ativo, ou uma sessao ja executada presa apontando pro plano recem-arquivado —
    // mesma familia do bug real da Roberta (27/09), so' que por falha parcial em vez de janela de
    // data errada. Agora as 3 sao atomicas numa unica transacao: ou tudo commita, ou nada muda.
    // Chamadas de rede (Telegram/notificacoes) NUNCA entram aqui dentro — regra do projeto — foram
    // movidas pra depois da transacao commitar (ver bloco logo abaixo).
    const plan = await this.prisma.$transaction(async (tx) => {
      // (16/11/2026, ordem de Elton) A geracao NUNCA e' descartada por mudanca de rotina: uma chamada de IA concluida sempre e' publicada. Vale a rotina que existia quando a aluna pediu o
      // treino (routineAtStart, gravada em inputSnapshot.routineRevision); trocar a rotina durante a geracao e' recusado em RoutineService (generation_in_progress). Se mesmo assim a
      // rotina diferir depois, routineAlignment() marca o programa como desatualizado e oferece refazer.
      if (archiveCurrentActive) {
        await tx.trainingPlan.updateMany({
          where: { userId, status: 'active' },
          data: { status: 'archived' },
        });
      }
      if (includeTest && sessionsToCreate.some((item) => (item.structure as { physicalTest?: string } | undefined)?.physicalTest)) await tx.user.update({ where: { id: userId }, data: { testRequestedAt: null } });
      const createdPlan = await tx.trainingPlan.create({
        data: {
          userId,
          name: 'Programa semanal',
          goal: user.preferences?.mainGoal ?? 'Evoluir com consistencia',
          status: planStatus,
          startDate: weekStart,
          endDate: addDays(weekStart, 6),
          generatedBy: planEngineVersion,
          aiRecommendation: composeRecommendation(paceSource, methodology.recommendation, painWalk),
          inputSnapshot: toInputJson({
            user: {
              heightCm: user.heightCm,
              weightKg: user.weightKg,
              sleep: user.healthProfile?.averageSleep,
              stress: user.healthProfile?.stressLevel,
            },
            latestTestId: latestTest?.id,
            // Versao da referencia fisiologica usada (Lote 4): permite avisar o treinador quando uma avaliacao nova chegar depois deste programa.
            physiologicalReference: referenceVersions ? { version: referenceVersions.latest, testsVersion: referenceVersions.fromTests, source: referenceVersions.source } : null,
            paceSource,
            paceEvidence,
            painTier: painSafety.tier,
            painReason: painSafety.reason,
            targetRaces: methodologyInput.targetRaces,
            // Etapa 1.1: o que da informacao textual chegou ao Prescritor e o que NAO pode ser recuperado (nunca silencioso).
            informationContext: {
              reportEntriesDelivered: informationContext.deliveredReportCount,
              pendingReportsDelivered: informationContext.pendingStudentReports.length,
              pendingProfileEventsDelivered: informationContext.pendingProfileEvents.length,
              observationsDelivered: activeObservations.length,
              contextGaps,
            },
            methodology: {
              version: PANZERI_METHODOLOGY_VERSION,
              principles: PANZERI_PRESCRIPTION_PRINCIPLES,
              rationale: methodology.rationale,
              safetyAdjustment: methodology.safetyAdjustment,
              history: methodologyHistory,
              studentDirectives: activeDirectives.map(formatDirectiveForAgent),
              decisionDateTime: saoPauloDateTime(new Date()),
            },
            // Revisao da rotina usada nesta geracao: a verificacao de atualizacao compara com ela (nunca com um override).
            routineRevision: routineAtStart.revision,
            // Dias de corrida da rotina que a IA nao escreveu, mesmo depois de pedidos de novo (o painel destaca). Retirada por dor e dias anteriores ao inicio da geracao nao contam.
            uncoveredRunWeekdays: painSafety.tier === 'remove_running' ? [] : requiredStrengthSlots((methodology.routineMismatchMissingRunWeekdays ?? []).map((weekday) => ({ weekday })), methodologyInput.weekDates, methodologyInput.generateFrom).map((slot) => slot.weekday).filter((weekday) => addDays(weekStart, weekdayOffsetFromMonday(weekday)).getTime() >= todayInSaoPaulo().getTime()),
            availabilityDays: availableDays.map((day) => ({
              weekday: day.weekday,
              modalities: day.modalities,
              availableMin: day.availableMin,
              modalityDurations: normalizeModalityDurations('modalityDurations' in day ? day.modalityDurations : undefined),
            })),
          }),
          sessions: {
            create: sessionsToCreate,
          },
        },
        include: {
          sessions: {
            orderBy: { scheduledDate: 'asc' },
            include: { completion: { include: { shoeUsage: true } } },
          },
        },
      });

      // BUG REAL CORRIGIDO (27/09/2026 — caso Roberta Kemp): a migracao abaixo assume que "hoje"
      // (todayInSaoPaulo(), fixo pro dia de calendario real) esta DENTRO da semana sendo gerada.
      // Isso e' falso exatamente quando shouldRollToNextWeek=true (domingo apos WEEKLY_RELEASE_HOUR,
      // gerando a semana SEGUINTE por antecipacao) — nesse caso weekStart ja e' segunda-feira da
      // PROXIMA semana, mas "hoje" continua sendo o proprio domingo da semana que esta terminando.
      // A clausula OR do ramo allowToday (`{ scheduledDate: today, completion: { isNot: null } }`)
      // nao tinha NENHUM limite inferior — bastava a sessao de "hoje" ter completion pra ser
      // migrada pro plano novo, mesmo quando "hoje" e' o domingo da semana ANTERIOR. Resultado real:
      // o domingo 27/09 (corrida ja executada, 13.09km) foi reparentado pro plano 28/09-04/10,
      // contaminando prescribedSessions/completedKm/adherencePercent desse plano com uma execucao
      // que nao pertence a ele (weekStart <= sessionDate <= weekEnd deixou de ser uma invariante).
      // Correcao: a migracao de "sessoes de hoje/ja passadas" so faz sentido quando a semana sendo
      // gerada e' a que CONTEM hoje — nunca numa antecipacao pra semana seguinte, onde nao existe
      // nenhuma sessao "de hoje" pertencente a essa semana ainda (ela comeca no futuro).
      // Etapa 1.2a (09/10/2026): rastreabilidade gravada na MESMA transacao do plano — nenhuma prescricao nova existe sem trilha. So' as
      // sessoes CRIADAS agora (sessionsToCreate) viram decisoes; as migradas do plano anterior sao execucao real, nao decisao nova.
      const toTrace = (session: { id: string; weekday: number; modality: string; scheduledDate?: Date | null; title?: string | null; notes?: string | null; sessionType: string | null; durationMin: number | null; distanceKm: number | null; paceMinSec: string | null; structure: unknown }): SessionForTrace => ({
        id: session.id, weekday: session.weekday, modality: session.modality, scheduledDate: session.scheduledDate ?? null, title: session.title ?? null, notes: session.notes ?? null, sessionType: session.sessionType, durationMin: session.durationMin, distanceKm: session.distanceKm, paceMinSec: session.paceMinSec, structure: session.structure,
      });
      // Proveniencia dos agregados derivados de dispositivo enviados a IA (atividade objetiva e carga semanal), por provedor.
      const provenance = await this.trace.collectProvenance(tx, userId, weekStart);
      // O retrato do relatorio entregue com este programa e' gravado AQUI (mesma transacao): dados que chegarem depois atualizam os indicadores vivos, nunca este registro.
      if (weeklyExecution && this.executionAnalysis) await this.executionAnalysis.persistWeeklyReport(tx, userId, weeklyExecution, createdPlan.id);
      if (analystDraft && this.analyst) await this.analyst.persistSnapshots(tx, userId, analystDraft, createdPlan.id);
      const executionProvenanceBase = await this.trace.collectExecutionProvenance(
        tx, userId,
        {
          weeks: executionWeeks, longestRun: longestRunSession ?? null, nearRecord: nearRecordSessions,
          profile: { summaryMayCarryEvolutionNarrative: informationContext.profileNarrativeDerived, pendingEventCodes: informationContext.pendingProfileEventCodes },
        },
        provenance,
      );
      const executionProvenance = { ...executionProvenanceBase, weeklyExecutionReport: weeklyExecution?.promptProviders ?? [], trainingAnalysis: analystDraft?.providers ?? [] };
      const previousWeek = historyWeeks[0] ? { startDate: historyWeeks[0].startDate, sessions: historyWeeks[0].sessions.map(toTrace) } : null;
      await this.trace.persistWeekly(tx, {
        userId, planId: createdPlan.id, weekStart, methodologyVersion: PANZERI_METHODOLOGY_VERSION,
        createdSessions: createdPlan.sessions.map(toTrace),
        previousWeek,
        evidence: buildEvidenceIndex({
          input: methodologyInput,
          directives: activeDirectives.map((d) => ({ id: d.id, content: d.content, createdAt: d.createdAt })),
          observations: activeObservations.map((o) => ({ id: o.id, content: o.content, createdAt: o.createdAt })),
          interpretedReportIds: informationContext.interpretedReportIds,
          pendingReportIds: informationContext.pendingReportIds,
          pendingProfileEventIds: informationContext.pendingProfileEventIds,
          historyWeeks: historyWeeks.map((w) => ({ startDate: w.startDate, planId: w.planId })),
          checkIn: latestWeeklyCheckIn ? { id: latestWeeklyCheckIn.id } : null,
          targetRaces: targetRaces.map((race) => ({ id: race.id, name: race.name })),
          reassessment: latestReassessment ? { id: latestReassessment.id, completedAt: latestReassessment.completedAt } : null,
          evolutionReport: latestEvolutionReport ? { id: latestEvolutionReport.id, createdAt: latestEvolutionReport.createdAt } : null,
          interviewCompletedAt: onboarding?.completedAt ?? null,
          paceSource,
          contextGaps,
          provenance,
          executionProvenance,
        }),
        contextGaps,
        agentTrace,
        declared: declaredDrafts,
        sourceProviders: sourceProvidersOf(methodologyInput, provenance, executionProvenance),
        recommendation: methodology.recommendation,
        rationale: methodology.rationale,
        safetyAdjustment: methodology.safetyAdjustment,
        routineMismatch: methodology.routineMismatch ?? null,
      });

      if (activePlanBeforeAdjustment && shouldMigrateTodaySessionsToNewPlan({ hasActivePlan: true, shouldRollToNextWeek })) {
        // Hoje e os dias que ja passaram nunca podem ser reescritos ao gerar uma nova semana —
        // o que o aluno ja fez (ou nao fez) fica registrado no plano anterior, so migramos essas
        // sessoes (com seus registros de execucao) para o plano novo para que continuem
        // aparecendo normalmente na semana atual.
        // CORRECAO (25/09/2026): quando allowToday=true, a sessao de HOJE sem completion NAO e'
        // migrada — ela e' deliberadamente substituida pela nova sessao que sessionsToCreate ja
        // gerou pra esse dia (ver filtro acima), senao as duas coexistiriam na mesma modalidade/dia.
        // Hoje COM completion continua sempre migrada, mesmo com allowToday=true (execucao real
        // nunca e' descartada).
        await tx.trainingSession.updateMany({
          where: options?.allowToday
            ? {
                planId: activePlanBeforeAdjustment.id,
                OR: [
                  { scheduledDate: { gte: weekStart, lt: today } },
                  { scheduledDate: today, completion: { isNot: null } },
                ],
              }
            : {
                planId: activePlanBeforeAdjustment.id,
                scheduledDate: { gte: weekStart, lte: today },
              },
          data: { planId: createdPlan.id },
        });
        return tx.trainingPlan.findUniqueOrThrow({
          where: { id: createdPlan.id },
          include: { sessions: { orderBy: { scheduledDate: 'asc' }, include: { completion: { include: { shoeUsage: true } } } } },
        });
      }
      return createdPlan;
    });

    // Dor forte: a caminhada no lugar da corrida e' texto da IA, entao o treinador e' chamado para revisar (e sabe o que foi retido).
    if (painWalk) {
      await this.telegram.notifyCoach(
        `⚠️ Programa gerado com dor forte relatada: caminhada curta no lugar da corrida. Revise pelo painel.\nAluno: ${user.name} (Cod. ${formatStudentCode(user.studentCode)})${heldForPain.length ? `\nRetido(s) por nao ser caminhada: ${heldForPain.map((day) => weekdayLabel(day)).join(', ')}.` : ''}`,
      );
    }

    // 22/12/2026 (Elton): todo teste de 3 km colocado no programa avisa o treinador. Best-effort: falha do aviso nunca desfaz a semana gerada.
    const threeKmInPlan = includeTest ? sessionsToCreate.find((item) => (item.structure as { physicalTest?: string } | undefined)?.physicalTest) : undefined;
    if (threeKmInPlan) {
      const dayLabel = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', timeZone: 'UTC' }).format(threeKmInPlan.scheduledDate);
      await this.telegram
        .notifyCoach(threeKmInPlanTelegramText({ studentName: user.name, studentCode: formatStudentCode(user.studentCode), dayLabel, origin: accessUser.testRequestedAt ? 'pedido' : 'aceito' }))
        .catch(() => undefined);
    }

    // Prova alvo da semana: entra no calendario (substitui so' a corrida do dia) e nunca duplica em regeneracoes. Best-effort: falha aqui nao desfaz a semana gerada.
    await this.raceCalendar?.syncUser(userId);
    // Estrategia do dia da prova escrita pela IA (09/11/2026) vai para o cartao da prova; best-effort, nunca derruba a semana.
    if ((methodology.raceStrategies ?? []).length > 0) await this.raceCalendar?.applyRaceStrategies(userId, methodology.raceStrategies ?? []);

    // Copia em texto da prescricao numerica que acabou de ser decidida — puro codigo, sem custo
    // de IA (a criacao do texto em si nao chama nenhum modelo). Vira insumo pro agente do
    // prontuario condensar antes da PROXIMA geracao de semana. Usa sessionsToCreate (a entrada, nao
    // a linha do banco) de proposito — o conteudo e' o mesmo e assim nao depende de qual variante
    // de plan (com ou sem migracao) saiu da transacao acima.
    const weekSummaryForProfile = sessionsToCreate
      .map((session) => {
        const parts = [`${weekdayLabel(session.weekday)} ${session.modality}: ${session.title}`];
        // Forma da sessao (continuo/intervalado/misto + blocos) quando a estrutura gravada permite afirmar.
        const shape = describeSessionShape(session.sessionType, session.structure);
        if (shape) parts.push(shape);
        if (session.distanceKm) parts.push(`${session.distanceKm}km`);
        if (session.durationMin) parts.push(`${session.durationMin}min`);
        return parts.join(', ');
      })
      .join(' | ');
    void this.studentProfile
      .recordEvent(userId, ProfileEventCode.WEEK_GENERATED, `Semana de ${plan.startDate.toISOString().slice(0, 10)} gerada: ${weekSummaryForProfile}`)
      .catch(() => undefined);
    // Etapa 3: conhecimento longitudinal do Analista -> Prontuario (evento; condensado pelo fluxo existente na proxima geracao, sem chamada nova).
    if (analystDraft && this.analyst) {
      void this.analyst.prontuarioEvent(userId, analystDraft)
        .then((text) => (text ? this.studentProfile.recordEvent(userId, ProfileEventCode.TRAINING_ANALYSIS_FINDINGS, text) : undefined))
        .catch(() => undefined);
    }

    // Avisa o aluno so quando um plano de verdade vira a semana ATIVA dele (nunca na
    // pre-geracao "scheduled" de domingo, que ja tem seu proprio aviso — ver Sunday-19h
    // notice no app). E so um INSERT no banco, sem nenhuma chamada de IA — nao tem custo de
    // token nenhum gerar este aviso.
    // 09/09: texto adaptado ao histórico de registros da semana anterior — sem registro ≠ não feito;
    // mostrar o número cria consciência sobre o impacto na qualidade da prescrição.
    if (planStatus === 'active') {
      const prevPlan = historyWeeks[0] ?? null;
      const unregisteredCount = prevPlan
        ? prevPlan.sessions.filter((s) => s.completion === null).length
        : 0;
      let notifMessage: string;
      if (unregisteredCount === 0) {
        notifMessage =
          'Você registrou todos os treinos da semana passada, isso nos ajuda a prescrever treinos mais individualizados e personalizados para você. Continue assim. Parabéns!';
      } else if (unregisteredCount === 1) {
        notifMessage =
          '1 treino da semana passada ficou sem registro. Por segurança na prescrição, não podemos considerá-lo como feito sem confirmação. Registre o que você fez!';
      } else {
        notifMessage =
          `${unregisteredCount} treinos da semana passada ficaram sem registro. Por rigor na segurança da prescrição, não podemos considerá-los como feitos. Registre o que você fez para a IA ter seu histórico real.`;
      }
      // (16/11/2026, caso Volnei) Quem ja' enviou treinos ao Apple Watch: o envio so' acontece com o Panzeri Run aberto no iPhone, entao o aviso lembra de abrir.
      let usesAppleWatch = false;
      try {
        usesAppleWatch = Boolean(await this.prisma.workoutDelivery.findFirst({ where: { provider: 'apple_workoutkit', status: { in: ['sent', 'delivered_to_device'] }, trainingSession: { userId } }, select: { id: true } }));
      } catch {
        usesAppleWatch = false; // a consulta so' decide o texto do aviso: nunca derruba a geracao
      };
      const push = planGeneratedPush(notifMessage, usesAppleWatch);
      await this.notifications.notifyUser(userId, { title: push.title, message: push.message, type: 'info' });
      // 18/11/2026 (Elton): todo programa gerado tambem vai por e-mail, qualquer que seja a marca do relogio. Melhor esforco: falha do e-mail nunca derruba a geracao.
      // 22/11/2026 (Elton): e-mail rico (resumo da semana passada + o que vem, em cartoes e barras). Se os dados falharem, sai o texto simples de antes.
      const weekly = await collectWeeklyEmailData(this.prisma, { userId, weekStart, sessions: sessionsToCreate, goal: user.preferences?.mainGoal ?? null, appUrl: 'https://panzerirun.eltonpanzeripersonal.com.br', guidance: composeRecommendation(paceSource, methodology.recommendation, painWalk) });
      try {
        const email = planGeneratedEmail({ name: user.name, baseMessage: notifMessage, usesAppleWatch, weekly });
        await this.messaging?.sendEmail(userId, { trigger: 'plan_generated', subject: email.subject, content: email.content, ...(email.html ? { html: email.html } : {}) });
      } catch (error) {
        this.logger.warn(`E-mail de programa gerado nao enviado (${userId}): ${(error as Error).message}`);
      }
    }

    // 07/09: aviso pro treinador sempre que qualquer treino for gerado — antes so chegava mensagem
    // quando havia mismatch de rotina. Agora o treinador tem visibilidade de toda geracao.
    {
      // scheduledDate e weekStart sao meia-noite UTC. Usar 'UTC' evita o deslocamento de -3h
      // que fazia as datas aparecerem um dia antes no Telegram (bug reportado 09/09 com Daniele).
      const weekStartFmt = weekStart.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' });
      const weekEndFmt = addDays(weekStart, 6).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' });
      const sessionLines = sessionsToCreate
        .sort((a, b) => a.scheduledDate.getTime() - b.scheduledDate.getTime())
        .map((s) => {
          const dateFmt = s.scheduledDate.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: 'UTC' });
          // 08/09: esteira e' modalidade de corrida mas nao estava listada — caia no else e vinha
          // "musculacao Xkm" no Telegram (esteira tem distanceKm, musculacao nao). Agora mapeada
          // junto com corrida. forca -> musculacao ja era correto.
          const modalityFmt = s.modality === 'corrida' || s.modality === 'esteira' ? 'corrida' : s.modality === 'fortalecimento_corredores' ? 'fortalecimento' : 'musculacao';
          const detail = s.distanceKm ? `${s.distanceKm}km` : `${s.durationMin}min`;
          return `• ${dateFmt} — ${modalityFmt} ${detail}`;
        })
        .join('\n');
      await this.telegram.notifyCoach(
        `✅ Treino da semana gerado.\nAluno: ${user.name} (Cod. ${formatStudentCode(user.studentCode)})\nSemana: ${weekStartFmt} a ${weekEndFmt}\n${sessionLines}`,
      ).catch(() => null);
    }

    // Lote 4: proposta da IA de ajustar a referencia fisiologica, registrada SO depois de o programa estar salvo. Falha ou descarte nao afetam o programa.
    await this.applyReferenceAdjustment(userId, user.name, user.studentCode, aiDecision.physiologicalReferenceAdjustment);

    return this.withExecutionReports(userId, plan, this.presentPlan(plan, hasSubscriptionAccess(user.subscriptionStatus), Boolean(latestTest)), undefined);
  }

  // Chamado todo domingo 19h (ver WeeklyPlanSchedulerService). NAO existe pre-geracao nem status
  // intermediario — ordem explicita do treinador (02/08, revertendo um erro meu de arquitetura
  // na mesma noite): o robo de domingo GERA a semana seguinte e ela ja nasce como o plano ATIVO
  // na hora, exatamente como qualquer regeneracao normal (arquivando a semana que estava em
  // andamento). Nao ha "agendado" esperando ser promovido depois — o que a IA termina de gerar
  // ja e, no mesmo instante, o que aparece pro treinador e pro aluno.
  async generateNextWeekIfMissing(userId: string) {
    const nextWeekStart = startOfWeek(addDays(new Date(), 7));
    const [existing, anyPlanEver] = await Promise.all([
      this.prisma.trainingPlan.findFirst({
        where: { userId, startDate: nextWeekStart },
        select: { id: true },
      }),
      this.prisma.trainingPlan.findFirst({
        where: { userId },
        select: { id: true },
      }),
    ]);
    if (existing) return;
    // Aluna sem NENHUM plano ainda: a primeira geracao dela e sempre disparada pelo proprio
    // gatilho de onboarding (ver completeOnboarding em me.service.ts), nunca por este cron. Sem
    // esta checagem, uma aluna que completa a entrevista num domingo antes das 19h — e cuja
    // rotina ja rola direto pra semana seguinte por nao sobrar dia disponivel nesta semana (ver
    // hasFutureDayThisWeek acima) — pode ter a propria chamada de generateWeek() e esta do cron
    // mirando exatamente a mesma semana ao mesmo tempo, uma brigando com a outra pelos mesmos
    // dados. Pulando aqui, a primeira geracao fica sempre por conta exclusiva do gatilho dela.
    if (!anyPlanEver) return;

    await this.generateWeek(userId, {
      referenceDate: addDays(new Date(), 7),
    });
  }

  // Chamado SOMENTE pelo botao explicito "Gerar treino da semana" no app da aluna (ver
  // POST /training-plans/generate-current-week) — nunca por abrir nenhuma tela, nem no app da
  // aluna nem no painel do treinador. Substitui a geracao em massa que rodava sozinha todo
  // domingo 19h (ver WeeklyPlanSchedulerService): agora a autorizacao libera as
  // WEEKLY_RELEASE_HOUR de domingo, mas a geracao de verdade so acontece quando a propria aluna
  // toca o botao — a partir do dia do toque em diante, nunca retroativo, mesmo que ela fique
  // semanas sem abrir o app.
  // includeToday: true (ou undefined) = gerar a partir de hoje; false = pular hoje e comecar
  // amanha. Escolha feita pelo proprio aluno via dialogo no app ("Incluir treino de hoje?").
  // Nao afeta o calculo de qual semana gerar — so informa a IA para nao prescrever hoje.
  // 01/11/2026 (caso Duane, erro persistente #0012): useNewRoutine=true so' e' aceito quando a rotina mudou DEPOIS de o programa da semana-alvo ser gerado E a semana ainda nao comecou nem teve
  // nenhuma execucao (ver routineAlignment). Nesse caso a aluna pode refazer o programa sozinha com a rotina nova; em qualquer outro caso o programa existente fica como esta' ('ja_gerado' /
  // 'nao_pode_refazer'). Conta como uma das tentativas da semana e respeita todas as travas (reavaliacao, tentativas, intervalo). O check-in semanal nao e' pedido de novo: ja' foi feito
  // para gerar este mesmo programa.
  async generateCurrentWeekOnDemand(userId: string, includeToday?: boolean, useNewRoutine?: boolean, includeTest?: boolean): Promise<{ generated: boolean; reason: string; testIncluded?: boolean }> {
    const inFlight = this.currentWeekGenerationInFlight.get(userId);
    if (inFlight) return inFlight;

    const promise = this.doGenerateCurrentWeekOnDemand(userId, includeToday, useNewRoutine === true, includeTest === true).finally(() => {
      this.currentWeekGenerationInFlight.delete(userId);
    });
    this.currentWeekGenerationInFlight.set(userId, promise);
    return promise;
  }

  // Leitura pura (nenhuma escrita, nenhuma IA): o programa ativo da semana-alvo foi gerado com uma rotina DIFERENTE da atual (revisao)? E a aluna pode refaze-lo sozinha?
  // So' pode quando NENHUM treino do programa teve execucao/registro/atividade vinculada e NENHUM dia dele ja' passou. Qualquer outra situacao: o programa fica como esta' (regra de 10/10).
  // Quantos segundos faltam para o botao "Gerar treino da semana" voltar (0 = disponivel). Mesma conta que o servidor usa para recusar.
  async generationRetry(userId: string, now: number = Date.now()): Promise<{ retryInSeconds: number }> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { generationAttemptsUsed: true, lastGenerationAttemptAt: true } });
    if (!user?.lastGenerationAttemptAt || user.generationAttemptsUsed < 1) return { retryInSeconds: 0 };
    return { retryInSeconds: Math.max(0, Math.ceil((user.lastGenerationAttemptAt.getTime() + GENERATION_ATTEMPT_COOLDOWN_MS - now) / 1000)) };
  }

  async routineAlignment(userId: string): Promise<RoutineAlignment> {
    const routine = await readRoutineState(this.prisma, userId);
    if (!routine.configured || routine.allRest) return { status: 'sem_rotina', stale: false, canRegenerate: false, weekStart: null };
    const availability = routine.activeDays;
    const today = todayInSaoPaulo();
    const initialWeekStart = startOfWeek(new Date());
    // Mesma semana-alvo do botao "Gerar treino da semana" (doGenerateCurrentWeekOnDemand).
    const targetWeekStart = anyAvailableDayIsFuture(availability, initialWeekStart, today) ? initialWeekStart : addDays(initialWeekStart, 7);
    const weekStart = targetWeekStart.toISOString().slice(0, 10);
    const plan = await this.prisma.trainingPlan.findFirst({
      where: { userId, status: 'active', startDate: targetWeekStart },
      orderBy: { createdAt: 'desc' },
      select: { id: true, inputSnapshot: true },
    });
    if (!plan) return { status: 'sem_programa', stale: false, canRegenerate: false, weekStart };
    if (planMatchesRoutine(plan.inputSnapshot, routine.revision, availability)) return { status: 'alinhado', stale: false, canRegenerate: false, weekStart };
    const sessions = await this.prisma.trainingSession.findMany({
      where: { planId: plan.id },
      select: { scheduledDate: true, completion: { select: { id: true } }, executionLinks: { where: { status: 'active' }, select: { id: true } } },
    });
    if (sessions.some((session) => session.completion || session.executionLinks.length > 0)) return { status: 'ha_execucao', stale: true, canRegenerate: false, weekStart };
    if (sessions.some((session) => session.scheduledDate.getTime() < today.getTime())) return { status: 'semana_iniciada', stale: true, canRegenerate: false, weekStart };
    return { status: 'pode_refazer', stale: true, canRegenerate: true, weekStart };
  }

  private async doGenerateCurrentWeekOnDemand(userId: string, includeToday?: boolean, useNewRoutine = false, includeTest = false): Promise<{ generated: boolean; reason: string; testIncluded?: boolean }> {
    const [anyPlanEver, user, routine] = await Promise.all([
      this.prisma.trainingPlan.findFirst({ where: { userId }, select: { id: true } }),
      this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          subscriptionStatus: true,
          name: true,
          studentCode: true,
          generationWeekStart: true,
          generationAttemptsUsed: true,
          generationExtraAttempts: true,
          lastGenerationAttemptAt: true,
          generationExhaustedAlertSent: true,
        },
      }),
      readRoutineState(this.prisma, userId),
    ]);
    const availability = routine.activeDays;
    // Aluna sem nenhum plano ainda: fluxo separado (generateFirstWeekIfNeeded, disparado ao
    // concluir a entrevista/rotina) — este botao so existe pra quem ja tem historico.
    if (!anyPlanEver) return { generated: false, reason: 'sem_plano_anterior' };
    if (!user || !hasSubscriptionAccess(user.subscriptionStatus)) return { generated: false, reason: 'sem_acesso_pagamento' };
    if (!routine.configured) return { generated: false, reason: 'sem_rotina_cadastrada' };
    if (!availability.length) return { generated: false, reason: 'rotina_sem_dias_disponiveis' };

    const { weekday, hour } = saoPauloWeekdayAndHour(new Date());
    if (weekday === 0 && hour < WEEKLY_RELEASE_HOUR) {
      return { generated: false, reason: 'antes_do_horario_de_liberacao' };
    }

    const today = todayInSaoPaulo();
    const initialWeekStart = startOfWeek(new Date());
    const targetWeekStart = anyAvailableDayIsFuture(availability, initialWeekStart, today)
      ? initialWeekStart
      : addDays(initialWeekStart, 7);

    const existingPlanForWeek = await this.prisma.trainingPlan.findFirst({
      where: { userId, status: 'active', startDate: targetWeekStart },
      select: { id: true },
    });
    let regenerating = false;
    if (existingPlanForWeek) {
      if (!useNewRoutine) return { generated: false, reason: 'ja_gerado' };
      const alignment = await this.routineAlignment(userId);
      if (!alignment.canRegenerate) return { generated: false, reason: alignment.stale ? 'nao_pode_refazer' : 'ja_gerado' };
      regenerating = true; // generateWeek() arquiva o programa anterior; nada foi executado nele (conferido acima)
    }

    // 31/08: check-in obrigatorio antes de gerar (pedido explicito do treinador) — confirmacao de
    // registro da semana que esta terminando + 3 perguntas em escala. Checado ANTES de consumir
    // uma tentativa de proposito: um check-in pendente nao e' uma tentativa de geracao falhando,
    // e' so' o aluno ainda nao ter passado por essa etapa — nao deveria custar uma das tentativas
    // limitadas dele. Ver WeeklyCheckInService.
    if (!regenerating && !(await this.weeklyCheckIn.hasCheckedInForCurrentPlan(userId))) {
      return { generated: false, reason: 'checkin_pendente' };
    }

    // Controle de tentativas (pedido explicito do treinador 16/08, incidente real com um aluno
    // batendo timeout repetidas vezes) — reseta sozinho quando a semana-alvo muda de verdade,
    // nunca so por passar o tempo. isNewWeek cobre tanto "primeira vez vendo essa semana" quanto
    // "aluno nunca tentou gerar nada ainda" (generationWeekStart null).
    const isNewWeek = !user.generationWeekStart || user.generationWeekStart.getTime() !== targetWeekStart.getTime();
    let attemptsUsed = isNewWeek ? 0 : user.generationAttemptsUsed;
    const extraAttempts = isNewWeek ? 0 : user.generationExtraAttempts;
    const exhaustedAlertAlreadySent = isNewWeek ? false : user.generationExhaustedAlertSent;
    const allowedAttempts = BASE_GENERATION_ATTEMPTS + extraAttempts;

    if (isNewWeek) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { generationWeekStart: targetWeekStart, generationAttemptsUsed: 0, generationExtraAttempts: 0, generationExhaustedAlertSent: false },
      });
    }

    if (attemptsUsed >= allowedAttempts) {
      if (!exhaustedAlertAlreadySent) await this.alertCoachAttemptsExhausted(userId, user);
      return { generated: false, reason: 'tentativas_esgotadas' };
    }

    if (attemptsUsed >= 1 && user.lastGenerationAttemptAt && Date.now() - user.lastGenerationAttemptAt.getTime() < GENERATION_ATTEMPT_COOLDOWN_MS) {
      return { generated: false, reason: 'aguardar_intervalo' };
    }

    attemptsUsed += 1;
    await this.prisma.user.update({
      where: { id: userId },
      data: { generationAttemptsUsed: attemptsUsed, lastGenerationAttemptAt: new Date() },
    });

    // 23/11/2026 (ordem de Elton): o sistema NUNCA decide por horario. O dia vale ate 23:59; quem decide e a pergunta "Incluir o treino de hoje?" — SIM cria o treino de hoje, NAO nao cria (includeToday=false). Antes havia um corte as 22h que excluia hoje sem perguntar.
    const allowToday = includeToday !== false;
    // includeToday=false: aluno escolheu "Nao, a partir de amanha" no dialogo do app — repassa
    // pra generateWeek, que injeta generateFrom no methodologyInput da IA. undefined/true = normal.
    const generateFrom = includeToday === false
      ? addDays(todayInSaoPaulo(), 1).toISOString().slice(0, 10)
      : null;
    try {
      // O botao do aluno ja' tem o proprio intervalo: a pausa apos falha (contada da falha) nao pode recusar o toque liberado e gastar a tentativa.
      await this.generateWeek(userId, { allowToday, generateFrom, fromStudentButton: true, ...(includeTest ? { includeTest: true } : {}) });
    } catch (error) {
      // generateWeek() ja alerta o treinador por Telegram a CADA falha individual (ver o throw la
      // dentro) — aqui so cuidamos do alerta ADICIONAL "esgotou as tentativas", um sinal diferente
      // (o aluno agora esta travado, sem chance de tentar de novo sozinho, precisa de voce).
      if ((error as { noAiCall?: boolean } | null)?.noAiCall) {
        await this.prisma.user.update({ where: { id: userId }, data: { generationAttemptsUsed: attemptsUsed - 1, lastGenerationAttemptAt: null } });
        return { generated: false, reason: 'falha_pode_tentar_de_novo' };
      }
      const nowExhausted = attemptsUsed >= allowedAttempts;
      if (nowExhausted) await this.alertCoachAttemptsExhausted(userId, user);
      return { generated: false, reason: nowExhausted ? 'tentativas_esgotadas' : 'falha_pode_tentar_de_novo' };
    }

    const diasDeAtraso = Math.max(0, Math.round((today.getTime() - targetWeekStart.getTime()) / 86400000));
    void this.studentProfile
      .recordEvent(
        userId,
        ProfileEventCode.WEEK_GENERATED,
        regenerating
          ? `Semana de ${targetWeekStart.toISOString().slice(0, 10)} refeita pela aluna com a rotina nova (botao "Gerar de novo com a minha rotina nova"); o programa anterior nao tinha nenhuma execucao.`
          : diasDeAtraso > 0
          ? `Semana de ${targetWeekStart.toISOString().slice(0, 10)} gerada sob demanda pela aluna (botao "Gerar treino da semana"), ${diasDeAtraso} dia(s) apos a liberacao.`
          : `Semana de ${targetWeekStart.toISOString().slice(0, 10)} gerada sob demanda pela aluna (botao "Gerar treino da semana"), no dia da liberacao.`,
      )
      .catch(() => undefined);

    if (!includeTest) return { generated: true, reason: 'ok' };
    const testSession = await this.prisma.trainingSession.findFirst({
      where: { userId, plan: { status: 'active', startDate: targetWeekStart }, structure: { path: ['physicalTest'], equals: '3km' } },
      select: { id: true },
    });
    return { generated: true, reason: 'ok', testIncluded: Boolean(testSession) };
  }

  // 10/12/2026: o app pergunta antes de gerar se o aluno quer o teste de 3 km na semana. So' leitura.
  async testOffer(userId: string): Promise<{ ask: boolean; reason: 'sem_teste' | 'vencido' | null; lastTestDate: string | null }> {
    const routine = await readRoutineState(this.prisma, userId);
    const last = await lastTestDate(this.prisma, userId);
    const none = { ask: false, reason: null, lastTestDate: last ? last.toISOString().slice(0, 10) : null };
    if (!testIsStale(last, new Date()) || !routine.configured || !routine.activeDays.some((day) => day.modalities.some(isRunModality))) return none;
    const initial = startOfWeek(new Date());
    const weekStart = anyAvailableDayIsFuture(routine.activeDays, initial, todayInSaoPaulo()) ? initial : addDays(initial, 7);
    if (await hasMainRaceInWeek(this.prisma, userId, weekStart)) return none;
    return { ...none, ask: true, reason: last ? 'vencido' : 'sem_teste' };
  }

  // 10/12/2026: o aluno cancela o teste (dor, indisposicao). So' um treino de teste ainda sem registro e sem atividade vinculada.
  async cancelTestSession(userId: string, sessionId: string) {
    const session = await this.prisma.trainingSession.findFirst({
      where: { id: sessionId, userId },
      select: { id: true, structure: true, completion: { select: { id: true } }, executionLinks: { where: { status: 'active' }, select: { id: true } } },
    });
    if (!session || !(session.structure as { physicalTest?: string } | null)?.physicalTest) throw new NotFoundException('Teste nao encontrado.');
    if (session.completion || session.executionLinks.length) throw new BadRequestException('Este teste ja foi registrado e nao pode ser cancelado.');
    await this.prisma.$transaction(async (tx) => {
      await tx.workoutDelivery.deleteMany({ where: { trainingSessionId: sessionId } });
      await tx.sessionExecutionLink.deleteMany({ where: { trainingSessionId: sessionId } }); // so ha vinculos desfeitos aqui (ativo bloqueia acima)
      await tx.trainingSession.delete({ where: { id: sessionId } });
    });
    requestZeppWorkoutSync(userId, 'session_removed');
    return { cancelled: true };
  }

  // Chamado pelo botao "Liberar mais uma tentativa" no painel (pedido explicito do treinador
  // 16/08) — libera +1 tentativa de "Gerar treino da semana" pro aluno, pra ele testar de novo
  // sem esperar o treinador gerar manualmente. Zera o intervalo de espera (o aluno pode tentar na
  // hora, nao precisa aguardar os 130s) e reabre o alerta de esgotado (se essa tentativa extra
  // tambem falhar, o treinador e avisado de novo, nao fica em silencio).
  async grantExtraGenerationAttempt(userId: string) {
    await this.prisma.user.update({
      where: { id: userId },
      data: { generationExtraAttempts: { increment: 1 }, lastGenerationAttemptAt: null, generationExhaustedAlertSent: false },
    });
    return { granted: true };
  }

  private async alertCoachAttemptsExhausted(userId: string, user: { name: string; studentCode: number | null }) {
    await this.prisma.user.update({ where: { id: userId }, data: { generationExhaustedAlertSent: true } }).catch(() => undefined);
    await this.telegram.notifyCoach(
      `🚫 Aluno esgotou as tentativas de gerar o treino da semana sozinho.\nAluno: ${user.name} (Cod. ${formatStudentCode(user.studentCode)})\nEle recebeu uma mensagem pedindo pra falar com voce. Gere manualmente pelo painel ou libere mais uma tentativa pra ele.`,
    ).catch(() => undefined);
  }

  // Corrige alunos afetados pelo bug antigo de regeneracao de semana: antes da correcao, gerar
  // um novo treino sem usar o ajuste de rotina (ex: o botao do treinador) arquivava o plano
  // anterior sem migrar os dias ja passados daquela semana, fazendo treinos ja feitos (com
  // registro de execucao) sumirem da visao atual. Este metodo procura essas sessoes presas em
  // planos arquivados e as devolve ao plano ativo atual, sem duplicar nada.
  async recoverOrphanedSessions(userId: string) {
    const activePlan = await this.prisma.trainingPlan.findFirst({
      where: { userId, status: 'active' },
      orderBy: { createdAt: 'desc' },
    });
    if (!activePlan) {
      throw new BadRequestException('Aluno nao tem programa ativo no momento.');
    }

    const today = todayInSaoPaulo();
    const existingSessions = await this.prisma.trainingSession.findMany({
      where: { planId: activePlan.id },
      select: { scheduledDate: true, modality: true },
    });
    // Chave por DIA calendario (nao timestamp exato) — tentativas de geracao diferentes no mesmo
    // dia podem produzir scheduledDate com milissegundos/horario ligeiramente diferentes mesmo
    // sendo "o mesmo dia", o que deixava a comparacao por timestamp exato passar batido e
    // duplicar sessoes no mesmo dia (incidente real 09/08 — Roberta, corrida; incidente real
    // 10/08 — Lucelane, fortalecimento — o teto abaixo so cobria corrida ate entao).
    const dateKeyOf = (date: Date) => date.toISOString().slice(0, 10);
    const existingKeys = new Set(existingSessions.map((session) => `${dateKeyOf(session.scheduledDate)}_${session.modality}`));
    const existingCountByDateAndModality = new Map<string, number>();
    for (const session of existingSessions) {
      const key = `${dateKeyOf(session.scheduledDate)}_${session.modality}`;
      existingCountByDateAndModality.set(key, (existingCountByDateAndModality.get(key) ?? 0) + 1);
    }

    const orphanedSessions = await this.prisma.trainingSession.findMany({
      where: {
        plan: { userId, status: 'archived' },
        scheduledDate: { gte: activePlan.startDate, lt: today },
      },
      include: { completion: { include: { shoeUsage: true } } },
    });

    // Teto por (data exata, modalidade) — cobre qualquer modalidade agora, nao so corrida.
    const MAX_SESSIONS_PER_EXACT_DATE_AND_MODALITY = 2;
    const toRecover = orphanedSessions.filter((session) => {
      const key = `${dateKeyOf(session.scheduledDate)}_${session.modality}`;
      if (existingKeys.has(key)) return false;
      const count = existingCountByDateAndModality.get(key) ?? 0;
      if (count >= MAX_SESSIONS_PER_EXACT_DATE_AND_MODALITY) {
        this.logger.warn(`Recuperacao de treinos presos: ignorada sessao extra de ${session.modality} em ${dateKeyOf(session.scheduledDate)} para o aluno ${userId} (ja tinha ${count} nesse dia).`);
        return false;
      }
      existingCountByDateAndModality.set(key, count + 1);
      existingKeys.add(key);
      return true;
    });

    if (!toRecover.length) {
      return { recovered: 0 };
    }

    await this.prisma.trainingSession.updateMany({
      where: { id: { in: toRecover.map((session) => session.id) } },
      data: { planId: activePlan.id },
    });

    return { recovered: toRecover.length };
  }

  // Chamado pelo botao "Reagendar" da propria aluna (app) — move um treino ja gerado pra outro
  // dia da MESMA semana, sem gerar nada novo com IA (custo zero, so troca a data). Pedido antigo
  // do treinador ("o aluno precisa ter essa flexibilidade, pois isso ja gera uma independencia
  // dele da gente"). Substitui o "moveSession" antigo do app, que so mudava visualmente no
  // celular e nunca persistia nada de verdade.
  async rescheduleSession(userId: string, sessionId: string, targetWeekday: number) {
    if (!Number.isInteger(targetWeekday) || targetWeekday < 0 || targetWeekday > 6) {
      throw new BadRequestException('Dia da semana invalido.');
    }
    const session = await this.prisma.trainingSession.findFirst({
      where: { id: sessionId, userId },
      include: { plan: { select: { startDate: true } }, completion: { select: { id: true, status: true } }, executionLinks: { where: { status: 'active' }, select: { id: true } } },
    });
    if (!session) {
      throw new NotFoundException('Treino nao encontrado.');
    }
    if (session.origin === 'device_extra' || session.origin === 'student_extra') {
      throw new BadRequestException('Treino extra fica no dia em que foi feito.');
    }
    if (session.completion?.status === 'missed') {
      throw new BadRequestException('Esse treino esta marcado como nao feito. Altere o feedback antes de mudar o dia.');
    }
    // 04/12/2026 (ordem de Elton): o treino fica no dia em que a aluna diz que fez, inclusive um dia que ja passou.
    const done = Boolean(session.completion) || (session.executionLinks?.length ?? 0) > 0;

    const newDate = addDays(session.plan.startDate, weekdayOffsetFromMonday(targetWeekday));
    const today = todayInSaoPaulo();
    if (done && newDate.getTime() > today.getTime()) {
      throw new BadRequestException('Um treino ja realizado nao pode ir para um dia futuro.');
    }

    // Dois treinos ja feitos podem ficar no mesmo dia; para treino ainda por fazer continua valendo um por modalidade.
    const collision = done ? null : await this.prisma.trainingSession.findFirst({
      where: { planId: session.planId, weekday: targetWeekday, modality: session.modality, id: { not: session.id } },
      select: { id: true },
    });
    if (collision) {
      throw new BadRequestException(`Ja existe um treino de ${session.modality} nesse dia.`);
    }

    // Dia prescrito: guardado so' quando um treino ja feito muda de dia; voltar a ele limpa o aviso.
    const original = session.prescribedDate ?? (done ? session.scheduledDate : null);
    await this.prisma.trainingSession.update({
      where: { id: session.id },
      data: {
        scheduledDate: newDate,
        weekday: targetWeekday,
        prescribedDate: original && original.getTime() !== newDate.getTime() ? original : null,
        // 14/12/2026: toda mudanca de dia fica registrada, inclusive de treino ainda nao feito.
        ...(newDate.getTime() === session.scheduledDate.getTime() ? {} : { dateChanges: appendDateChange(session.dateChanges, { from: session.scheduledDate.toISOString().slice(0, 10), to: newDate.toISOString().slice(0, 10), by: 'student' }, session.prescribedDate) as unknown as Prisma.InputJsonValue }),
      },
    });
    if (done) {
      await keepLinksAsStudentDecision(this.prisma, session.id);
      if (session.completion) await this.prisma.workoutCompletion.update({ where: { id: session.completion.id }, data: { completedAt: new Date(newDate.getTime() + 12 * 3_600_000) } });
    }
    requestZeppWorkoutSync(session.userId, 'session_rescheduled');
    return { rescheduled: true };
  }

  // 26/11/2026 (ordem de Elton): regenerar um dia de corrida recebe as MESMAS informacoes da geracao da semana (provas alvo, historico semanal, estado do atleta, recorde, relatorio da
  // semana anterior...), restritas a este dia. As leituras abaixo repetem as da geracao semanal (mesmas funcoes, mesmo escopo de IA); falha de qualquer uma vira lacuna informativa e nunca bloqueia.
  private async loadDayWeeklyContext(userId: string, session: { id: string; planId: string; weekday: number; modality: string; scheduledDate: Date; durationMin: number | null }, answers: Record<string, unknown>) {
    const contextGaps: ContextGap[] = [];
    const weekStart = startOfWeek(session.scheduledDate);
    const [targetRaces, runSessionsByDistance, routine, previousPlansRaw, weekSessions] = await Promise.all([
      this.targetRaces.activeGoals(userId),
      this.realizedRunSessions(userId),
      readRoutineState(this.prisma, userId),
      this.prisma.trainingPlan.findMany({
        where: { userId, startDate: { lt: weekStart } },
        orderBy: [{ startDate: 'desc' }, { createdAt: 'desc' }],
        take: 24,
        include: { sessions: { include: { completion: { include: { shoeUsage: true } }, executionLinks: { where: { status: 'active' }, select: { activityLog: { select: { provider: true, startedAt: true, distanceMeters: true, durationSec: true, avgHeartRateBpm: true, maxHeartRateBpm: true } } } } } } },
      }),
      this.prisma.trainingSession.findMany({
        where: { planId: session.planId, id: { not: session.id } },
        orderBy: [{ scheduledDate: 'asc' }],
        select: { weekday: true, modality: true, durationMin: true, distanceKm: true, completion: { select: { id: true } } },
      }),
    ]);
    const longestRunSession = runSessionsByDistance.length > 0 ? runSessionsByDistance[0] : null;
    const previousPlans = withEffectiveExecutionPlans(neutralizePlansForAi(previousPlansRaw));
    const historyWeeks = selectHistoryWeeks(previousPlans, 4);
    const history = historyWeeks.map((historyPlan) => {
      const runSessions = historyPlan.sessions.filter((s) => isRunningModality(s.modality));
      const completedRuns = runSessions.filter((s) => s.completion?.status === 'done' || s.completion?.status === 'adjusted');
      const longestRun = completedRuns.reduce<(typeof completedRuns)[number] | null>((longest, s) => {
        const durationMin = s.completion?.durationMin ?? 0;
        const longestDurationMin = longest ? (longest.completion?.durationMin ?? 0) : -1;
        return durationMin > longestDurationMin ? s : longest;
      }, null);
      return {
        runMinutes: runSessions.reduce((total, s) => total + (s.durationMin ?? 0), 0),
        completedRunMinutes: completedRuns.reduce((total, s) => total + (s.completion?.durationMin ?? 0), 0),
        longestRunMinutes: Math.max(0, ...completedRuns.map((s) => s.completion?.durationMin ?? 0)),
        prescribedSessions: historyPlan.sessions.length,
        completedSessions: historyPlan.sessions.filter((s) => s.completion?.status === 'done' || s.completion?.status === 'adjusted').length,
        unregisteredSessions: historyPlan.sessions.filter((s) => s.completion === null).length,
        weekStartDate: historyPlan.startDate.toISOString().slice(0, 10),
        longestRunDate: longestRun ? longestRun.scheduledDate.toISOString().slice(0, 10) : null,
        recordedSessions: recordedSessionsOf(historyPlan).map((s) => formatRecordedSession(s)),
      };
    });
    // Relatorio de execucao da semana anterior (indicadores deterministicos, sem IA) — mesma chamada da geracao semanal.
    let weeklyExecution: WeeklyReportDraft | null = null;
    const previousWeekStart = addDays(weekStart, -7);
    const previousWeekPlan = historyWeeks.find((plan) => plan.startDate.getTime() === previousWeekStart.getTime());
    if (this.executionAnalysis && previousWeekPlan) {
      try {
        weeklyExecution = await this.executionAnalysis.prepareWeeklyReport(userId, {
          startDate: previousWeekStart, planId: previousWeekPlan.planId,
          sessionIds: previousWeekPlan.sessions.filter((s) => !['device_extra', 'student_extra'].includes(s.origin ?? '') && ['corrida', 'esteira', 'forca', 'fortalecimento_corredores'].includes(s.modality)).map((s) => s.id),
        });
      } catch (error) {
        contextGaps.push({ source: 'execucao_da_semana', severity: 'informativo', reason: describeError(error), effect: 'O relatorio matematico da semana anterior NAO pode ser calculado; decida pelo historicoSemanal.' });
      }
    }
    const recordDistanceKm = longestRunSession?.completion?.distanceKm ?? null;
    const recentSessionsNearRecord = recordDistanceKm != null && recordDistanceKm >= 8
      ? runSessionsByDistance.filter((s) => (s.completion!.distanceKm as number) >= recordDistanceKm * 0.5 && s.scheduledDate >= addDays(startOfWeek(new Date()), -70)).slice(0, 5)
      : [];
    const nearRecordSessions = recentSessionsNearRecord.filter((s): s is typeof s & { completion: { distanceKm: number; details: unknown } } => s.completion?.distanceKm != null);
    const menstrualCycleContext = await this.menstrualCycle.getAgentContext(userId).catch(() => null);
    const athleteStateContextBase = await this.athleteStateSnapshot
      .getSnapshot(userId)
      .then((snapshot) => {
        const limited = limitCompactAgentContext(buildCompactAgentContext(snapshot));
        if (limited.integrationDataOmitted) {
          contextGaps.push({ source: 'dados_das_integracoes', severity: 'degradado', reason: `contexto com ${limited.sizeChars} caracteres, acima do teto de ${limited.maxChars}`, effect: 'Os dados vindos de relogios e integracoes (sono, HRV, FC de repouso, atividade diaria medidos pelo aparelho) NAO foram lidos nesta geracao; decida com os demais dados (entrevista, historico, registros, check-in) e NAO cite nem suponha valores do aparelho.' });
        }
        return limited.context;
      })
      .catch((error) => {
        this.logger.warn(`Falha ao gerar Athlete State Snapshot (dia) para ${userId}, seguindo sem ele: ${error instanceof Error ? error.message : error}`);
        contextGaps.push({ source: 'estado_do_atleta', severity: 'degradado', reason: describeError(error), effect: 'O estado longitudinal do atleta (sono, fadiga, recuperacao, carga, dor) NAO pode ser recuperado; decida com cautela sobre a progressao.' });
        return null;
      });
    const healthIndicatorsContext = this.healthIndicators ? await this.healthIndicators.summary(userId).catch(() => null) : null;
    const athleteStateContext = athleteStateContextBase
      ? { ...athleteStateContextBase, menstrualCycle: menstrualCycleContext ?? undefined, ...(healthIndicatorsContext ? { indicadoresDeSaudeAutorizados: healthIndicatorsContext } : {}) }
      : null;

    const routineDay = routine.activeDays.find((day) => day.weekday === session.weekday);
    const availability: MethodologyAvailability[] = [{
      weekday: session.weekday,
      modalities: [session.modality],
      availableMin: routineDay?.availableMin ?? session.durationMin,
      modalityDurations: normalizeModalityDurations(routineDay?.modalityDurations),
    }];
    return {
      contextGaps,
      availability,
      history,
      weeklyExecutionReport: weeklyExecution?.promptIndicators ?? null,
      athleteStateContext,
      ...(await this.runHistoryFor(userId, contextGaps)),
      weekDates: [{ weekday: session.weekday, date: session.scheduledDate.toISOString().slice(0, 10) }],
      singleDayRegeneration: {
        weekday: session.weekday,
        modality: session.modality,
        otherSessionsThisWeek: weekSessions.map((s) => ({ weekday: s.weekday, modality: s.modality, durationMin: s.durationMin, distanceKm: s.distanceKm, status: s.completion ? 'executada' as const : 'prescrita' as const })),
      },
      targetRaces: targetRaces.map((race) => ({
        id: race.id, targetSeconds: race.targetSeconds ?? null, city: race.city ?? null, state: race.state ?? null, startTime: race.startTime ?? null,
        name: race.name, raceDate: race.raceDate.toISOString(), distanceKm: race.distanceKm, paceSecondsPerKm: race.paceSecondsPerKm,
        performanceIntent: race.performanceIntent, socialIntent: race.socialIntent, personalImportance: race.personalImportance, perceivedDifficulty: race.perceivedDifficulty,
        dedicationWillingness: race.dedicationWillingness, achievementSatisfaction: race.achievementSatisfaction, confidenceLevel: race.confidenceLevel,
        injuryConcern: race.injuryConcern, adjustmentOpenness: race.adjustmentOpenness, anxietyLevel: race.anxietyLevel, isFirstTimeAtDistance: race.isFirstTimeAtDistance,
      })),
      selfReportedLongRuns: selfReportedRuns(answers).map((run) => ({ position: run.rank, distanceKm: run.distanceKm, distanceRaw: run.distanceRaw, timesRun: run.timesRun, timeSeconds: run.timeSeconds })),
      longestRunEver: longestRunSession?.completion?.distanceKm != null ? {
        distanceKm: longestRunSession.completion.distanceKm,
        date: longestRunSession.scheduledDate.toISOString().slice(0, 10),
        satisfaction: longestRunSession.completion.satisfaction,
        pacingMode: (() => { const value = jsonObject(longestRunSession.completion.details).pacingMode; return typeof value === 'string' ? value : null; })(),
      } : null,
      traceInputs: {
        executionWeeks: historyWeeks.map((historyPlan) => ({ weekStartDate: historyPlan.startDate.toISOString().slice(0, 10), sessions: historyPlan.sessions as unknown[], recorded: recordedSessionsOf(historyPlan) as unknown[] })),
        longestRun: longestRunSession ?? null,
        nearRecord: nearRecordSessions,
        historyWeeks: historyWeeks.map((w) => ({ startDate: w.startDate, planId: w.planId })),
        weeklyExecutionProviders: weeklyExecution?.promptProviders ?? [],
        targetRaceRefs: targetRaces.map((race) => ({ id: race.id, name: race.name })),
      },
      recentSessionsNearRecord: nearRecordSessions.map((s) => ({
        distanceKm: s.completion.distanceKm,
        date: s.scheduledDate.toISOString().slice(0, 10),
        pacingMode: (() => { const value = jsonObject(s.completion.details).pacingMode; return typeof value === 'string' ? value : null; })(),
      })),
    };
  }

  async regenerateSession(userId: string, sessionId: string, options?: { allowToday?: boolean }) {
    const regenerated = await this.withAiScope(userId, () => this.regenerateSessionInner(userId, sessionId, options));
    requestZeppWorkoutSync(userId, 'session_regenerated');
    return regenerated;
  }

  private async regenerateSessionInner(userId: string, sessionId: string, options?: { allowToday?: boolean }) {
    const session = await this.prisma.trainingSession.findFirst({
      where: { id: sessionId, userId },
      include: { completion: { select: { id: true } } },
    });
    if (!session) {
      throw new BadRequestException('Treino nao encontrado para este aluno.');
    }
    // Correcao definitiva do ciclo de vida da prescricao (25/09/2026): treino ja executado nunca e'
    // elegivel para regeneracao, independente da data — execucao registrada e' o fato mais forte
    // que existe, nenhuma regeneracao (nem com allowToday) pode sobrescrever a prescricao por tras
    // dela silenciosamente. Isso fecha a lacuna que o diagnostico do Passo 2 encontrou (este metodo
    // nao verificava completion nenhuma).
    if (session.completion) {
      throw new BadRequestException({
        message: 'Esse treino ja foi registrado pelo aluno — nao e possivel gerar um novo treino no lugar dele. Se precisar corrigir algo, edite o registro em vez de regenerar.',
        code: 'session_already_completed',
      });
    }
    const today = todayInSaoPaulo();
    // Dia que ja passou nunca pode ser reescrito, sem excecao. O dia de hoje e diferente: o
    // treinador pode precisar mudar o treino de hoje mesmo (ex: aluno avisou que nao pode fazer o
    // que estava prescrito) — nesse caso o admin pede uma segunda confirmacao explicita e manda
    // allowToday=true, ja que o aluno pode ja estar vendo ou ter comecado o treino atual.
    if (session.scheduledDate.getTime() < today.getTime()) {
      throw new BadRequestException('Nao e possivel gerar um novo treino para um dia que ja passou.');
    }
    if (session.scheduledDate.getTime() === today.getTime() && !options?.allowToday) {
      throw new BadRequestException({
        message: 'Este e o treino de hoje — o aluno pode ja estar vendo ou ate ja ter comecado esse treino. Confirme novamente se quiser mesmo alterar o treino de hoje.',
        code: 'today_session_locked',
      });
    }

    // (26/10/2026) Refazer o CONTEUDO de um treino mantem o dia; nao adapta a programacao a uma rotina nova. (26/11/2026: a DURACAO do dia de corrida agora e' decidida pelo agente, dentro do tempo da rotina.) Se a rotina mudou e este dia/modalidade
    // nao esta mais disponivel (e nenhuma diretriz ativa autoriza explicitamente), regenerar so' perpetuaria o dia antigo: o caminho certo e' "Refazer nova semana".
    // Treinos que o proprio aluno/dispositivo/treinador criou fora da prescricao (origin diferente de 'agent') nao dependem da rotina.
    if (session.origin === 'agent' || session.origin == null) {
      const routineForSession = await readRoutineState(this.prisma, userId);
      if (routineForSession.configured) {
        if (!sessionStillInRoutine(routineForSession.activeDays, session)) {
          const authorizing = await this.prisma.studentDirective.count({ where: { userId, active: true, OR: [{ expiresAt: null }, { expiresAt: { gte: new Date() } }] } });
          if (authorizing === 0) {
            throw new BadRequestException({
              code: 'session_outside_routine',
              message: 'Este treino esta em um dia (ou modalidade) que nao faz mais parte da rotina atual do aluno. Refazer o treino so refaz o conteudo e manteria o dia antigo; use "Refazer nova semana de treinos" para adaptar a programacao a rotina nova.',
            });
          }
        }
      }
    }

    // Rastreabilidade obrigatoria: verificada antes de qualquer leitura cara ou chamada de IA.
    const trace = this.requireTrace();
    const latestEvolutionReport = await this.reassessmentService.getLatestValidEvolutionReport(userId);

    const [user, latestTest, onboarding, activeDirectives, activeObservations, latestReassessment] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { preferences: true } }),
      this.prisma.fitnessTest.findFirst({ where: { userId, testType: '3km' }, orderBy: LATEST_TEST_ORDER }),
      this.prisma.onboardingInterview.findUnique({ where: { userId }, select: { answers: true } }),
      this.prisma.studentDirective.findMany({
        where: { userId, active: true, OR: [{ expiresAt: null }, { expiresAt: { gte: new Date() } }] },
        orderBy: { createdAt: 'desc' },
        select: { id: true, content: true, createdAt: true },
      }),
      this.prisma.studentObservation.findMany({ where: { userId, active: true }, orderBy: { createdAt: 'desc' } }),
      this.prisma.reassessment.findFirst({ where: { userId, completedAt: { not: null } }, orderBy: { completedAt: 'desc' } }),
    ]);
    // Etapa 1.1: a regeneracao de um dia recebe o MESMO contexto textual da semana (prontuario, relatos, pendencias) —
    // sem chamada de IA (so leitura): a condensacao do prontuario so roda na geracao semanal.
    const dayInformationContext = await this.loadStudentInformationContext(userId, { refreshProfile: false });
    // Etapa 3 (ajuste 1): mesmo retrato do Analista entregue com o programa deste dia (somente leitura; falha nao bloqueia).
    let dayAnalysis: { promptEvidence: Record<string, unknown> | null; providers: string[]; correction: AnalysisCorrectionRecord | null } | null = null;
    if (this.analyst && !(session.modality === 'forca' || session.modality === 'fortalecimento_corredores')) {
      const shape = JSON.stringify(session.structure ?? {});
      const sessionKind = /repeatCount|intervalad/i.test(shape) ? 'intervalado' as const : /longo|long/i.test(session.title ?? '') ? 'continuo' as const : null;
      dayAnalysis = await this.analyst
        .forDayRegeneration(userId, session.planId, { goal: user.preferences?.mainGoal ?? null, directives: activeDirectives.map(formatDirectiveForAgent), sessionKind })
        .catch((error) => { this.logger.warn(`Analista (dia): leitura do retrato falhou: ${describeError(error)}`); return null; });
    }

    // stripRoutineKeysFromAnswers: idem ao generateWeek() — rotina via WA, nao via answers.
    const answers = stripRoutineKeysFromAnswers(sanitizeInterviewAnswers(jsonObject(onboarding?.answers)));
    const painSafety = await this.painReports.computeSafetyTier(userId);
    const safetyAdjustment = painSafety.tier !== 'normal';
    const paceFallback = estimatePaceFromAnswers(answers);

    const isStrength = session.modality === 'forca' || session.modality === 'fortalecimento_corredores';
    const durationMin = session.durationMin ?? 45;

    // notes escrito pela IA para este dia de forca/fortalecimento especifico — antes deste fix
    // (2026-07-31) o update() abaixo nunca gravava esse campo, entao "Refazer" um dia avulso de
    // forca atualizava so exercicios/series/reps e deixava o texto antigo (ou o generico) parado
    // na tela. O titulo NAO e mais atualizado aqui: e sempre o nome fixo da modalidade
    // (fixedModalityTitle), decidido na criacao da sessao e nunca reescrito pela IA (pedido
    // explicito do treinador 03/08 — sem titulos "criativos").
    let strengthNotesUpdate: string | undefined;
    let dayDeclared: DeclaredReasoning | null | undefined;
    let runUpdate: { durationMin: number; sessionType: string | null; notes: string; title?: string } | null = null;
    let dayWeeklyInput: MethodologyInput | null = null;
    let dayTraceInputs: Awaited<ReturnType<TrainingPlansService['loadDayWeeklyContext']>>['traceInputs'] | null = null;
    const dayAgentTrace: AgentCallTrace[] = [];

    // 26/11/2026 (ordem de Elton): o dia segue a MESMA logica da semana — mesmo agente, mesmas informacoes, e a duracao e' decidida por ele (o tempo da rotina e' so' o limite).
    // Falha ao ler o contexto da semana NUNCA bloqueia a regeneracao: vira lacuna "degradado" explicita (o agente decide com cautela) — mesma regra da geracao semanal.
    const dayContext = await this.loadDayWeeklyContext(userId, session, answers).catch((error) => {
      this.logger.warn(`Contexto da semana indisponivel para regenerar o dia (${sessionId}): ${describeError(error)}`);
      return {
        contextGaps: [{ source: 'historico_semanal' as const, severity: 'degradado' as const, reason: describeError(error), effect: 'As informacoes da semana (provas alvo, historico semanal, estado do atleta, recorde) NAO puderam ser lidas para este dia; decida com cautela e NAO presuma que nao existem.' }] as ContextGap[],
        availability: [{ weekday: session.weekday, modalities: [session.modality], availableMin: session.durationMin }] as MethodologyAvailability[],
        history: [] as MethodologyInput['history'],
        weeklyExecutionReport: null as MethodologyInput['weeklyExecutionReport'],
        athleteStateContext: null as MethodologyInput['athleteStateContext'],
        historicoDeCorrida: null as string | null,
        historicoDeCorridaProviders: [] as string[],
        weekDates: [{ weekday: session.weekday, date: session.scheduledDate.toISOString().slice(0, 10) }],
        singleDayRegeneration: { weekday: session.weekday, otherSessionsThisWeek: [] },
        targetRaces: [] as NonNullable<MethodologyInput['targetRaces']>,
        selfReportedLongRuns: [] as NonNullable<MethodologyInput['selfReportedLongRuns']>,
        longestRunEver: null as MethodologyInput['longestRunEver'],
        recentSessionsNearRecord: [] as NonNullable<MethodologyInput['recentSessionsNearRecord']>,
        traceInputs: { executionWeeks: [] as Array<{ weekStartDate: string; sessions: unknown[]; recorded: unknown[] }>, longestRun: null, nearRecord: [], historyWeeks: [] as Array<{ startDate: Date; planId: string }>, weeklyExecutionProviders: [] as string[], targetRaceRefs: [] as Array<{ id: string; name: string }> },
      };
    });
    const weeklyInput: MethodologyInput = {
      goal: user.preferences?.mainGoal ?? 'Evoluir com consistencia',
      physiologicalReference: await this.referenceForAgents(userId),
      experience: user.preferences?.experienceLevel ?? '',
      answers,
      availability: dayContext.availability,
      history: dayContext.history,
      studentDirectives: activeDirectives.map(formatDirectiveForAgent),
      activeObservations: activeObservations.map(formatObservationForAgent),
      studentProfileSummary: dayInformationContext.studentProfileSummary,
      studentReports: dayInformationContext.studentReports,
      pendingStudentReports: dayInformationContext.pendingStudentReports,
      pendingProfileEvents: dayInformationContext.pendingProfileEvents,
      contextGaps: [...dayInformationContext.gaps, ...dayContext.contextGaps],
      weeklyExecutionReport: dayContext.weeklyExecutionReport,
      trainingAnalysis: dayAnalysis?.promptEvidence ?? null,
      athleteStateContext: dayContext.athleteStateContext,
      historicoDeCorrida: dayContext.historicoDeCorrida,
      historicoDeCorridaProviders: dayContext.historicoDeCorridaProviders,
      todayDate: todayInSaoPaulo().toISOString().slice(0, 10),
      weekDates: dayContext.weekDates,
      singleDayRegeneration: dayContext.singleDayRegeneration,
      recentReassessment: latestReassessment ? {
        completedAt: latestReassessment.completedAt!.toISOString(),
        answers: sanitizeInterviewAnswers(jsonObject(latestReassessment.answers)),
        evolutionSummary: latestReassessment.evolutionSummary,
        evolutionWins: Array.isArray(latestReassessment.evolutionWins) ? latestReassessment.evolutionWins as string[] : [],
        evolutionConcerns: Array.isArray(latestReassessment.evolutionConcerns) ? latestReassessment.evolutionConcerns as string[] : [],
      } : null,
      evolutionReport: latestEvolutionReport ? {
        generatedAt: latestEvolutionReport.createdAt.toISOString(),
        summary: latestEvolutionReport.summary,
        wins: Array.isArray(latestEvolutionReport.wins) ? latestEvolutionReport.wins as string[] : [],
        concerns: Array.isArray(latestEvolutionReport.concerns) ? latestEvolutionReport.concerns as string[] : [],
        domainObservations: latestEvolutionReport.domainObservations as Record<string, string> | null,
      } : null,
      painTier: painSafety.tier,
      painReason: painSafety.reason,
      targetRaces: dayContext.targetRaces,
      selfReportedLongRuns: dayContext.selfReportedLongRuns,
      longestRunEver: dayContext.longestRunEver,
      recentSessionsNearRecord: dayContext.recentSessionsNearRecord,
    };
    dayWeeklyInput = weeklyInput;
    dayTraceInputs = dayContext.traceInputs;
    let prescription;
    if (isStrength) {
      // Preferencia de divisao da musculacao (16/11/2026): mesma regra da semana inteira (so' a resposta da rotina atual; leitura nunca bloqueia).
      const routineForSplit = await readRoutineState(this.prisma, userId).catch(() => null);
      const strengthSplitPreference = routineForSplit
        ? await this.prisma.weeklyRoutineState.findUnique({ where: { userId }, select: { strengthSplit: true } })
          .then((state) => strengthSplitForPrompt(parseStrengthSplitRecord(state?.strengthSplit), routineForSplit.revision, routineForSplit.activeDays.filter((day) => day.modalities.includes('forca')).map((day) => day.weekday)))
          .catch(() => null)
        : null;
      // 26/11/2026 (ordem de Elton): musculacao e fortalecimento tambem seguem a logica da semana — mesmas informacoes (provas, historico, estado do atleta...) e o mesmo agente.
      const methodologyInput: MethodologyInput = { ...weeklyInput, strengthSplitPreference };
      methodologyInput.scheduleContext = await this.scheduleContextFor(userId);
      // Limite = tempo que a aluna reservou na rotina para este dia/modalidade (22/11/2026); sem rotina legivel, o tempo que a sessao ja tinha.
      const routineDay = routineForSplit?.activeDays.find((day) => day.weekday === session.weekday);
      const routineLimit = normalizeModalityDurations(routineDay?.modalityDurations)?.[session.modality] ?? routineDay?.availableMin ?? durationMin;
      const strengthDecision = await this.prescriptionAgent.proposeStrengthSession(methodologyInput, {
        weekday: session.weekday,
        modality: session.modality as 'forca' | 'fortalecimento_corredores',
        durationMin: routineLimit,
      }, dayAgentTrace);
      if (!strengthDecision) {
        this.logger.error(`Falha ao gerar decisao de forca avulsa com IA para o aluno ${userId}, sessao ${sessionId} — treino nao foi alterado.`);
        await this.telegram.notifyCoach(
          `⚠️ Falha ao gerar treino de forca avulso com IA.\nAluno: ${user.name} (Cod. ${formatStudentCode(user.studentCode)})\nO treino NAO foi atualizado — verifique a chave da IA e tente novamente pelo painel.`,
        );
        throw new InternalServerErrorException('Nao foi possivel gerar o treino com o agente de IA no momento. O treinador ja foi avisado.');
      }
      prescription = this.strengthPrescription(strengthDecision.durationMin ?? routineLimit, strengthDecision);
      strengthNotesUpdate = strengthDecision.notes;
      dayDeclared = strengthDecision.declared;
    } else {
      const paceEvidence: PaceEvidence = {
        testPace: latestTest ? { secondsPerKm: latestTest.paceSecondsPerKm, daysAgo: Math.max(0, Math.floor((Date.now() - testDate(latestTest).getTime()) / 86400000)) } : null,
        selfReportedPace: paceFallback ? { secondsPerKm: paceFallback.paceSecondsPerKm, source: paceFallback.source } : null,
      };
      // Decide TUDO deste dia numa unica chamada (distancia, pace, estrutura) — nunca reaproveita
      // um pace guardado de outro dia nem calcula distancia por formula (ver proposeRunSession).
      // Nao ha mais categoria pre-definida (sessionType) pra informar — a IA decide a forma do
      // treino do zero, olhando o contexto real deste dia.
      const runDecision = await this.prescriptionAgent.proposeRunSession({
        durationMin,
        evidence: paceEvidence,
        physiologicalReference: weeklyInput.physiologicalReference,
        studentDirectives: activeDirectives.map(formatDirectiveForAgent),
        activeObservations: activeObservations.map(formatObservationForAgent),
        painTier: painSafety.tier,
        painReason: painSafety.reason,
        answers,
        studentProfileSummary: dayInformationContext.studentProfileSummary,
        studentReports: dayInformationContext.studentReports,
        pendingStudentReports: dayInformationContext.pendingStudentReports,
        pendingProfileEvents: dayInformationContext.pendingProfileEvents,
        contextGaps: dayInformationContext.gaps,
        trainingAnalysis: dayAnalysis?.promptEvidence ?? null,
        weeklyInput,
        weekday: session.weekday,
      }, dayAgentTrace);
      if (!runDecision) {
        this.logger.error(`Falha ao gerar treino de corrida avulso com IA para o aluno ${userId}, sessao ${sessionId} — treino nao foi alterado.`);
        await this.telegram.notifyCoach(
          `⚠️ Falha ao gerar treino avulso com IA.
Aluno: ${user.name} (Cod. ${formatStudentCode(user.studentCode)})
O treino NAO foi atualizado — verifique a chave da IA e tente novamente pelo painel.`,
        );
        throw new InternalServerErrorException('Nao foi possivel gerar o treino com o agente de IA no momento. O treinador ja foi avisado.');
      }
      // Dor forte: no dia avulso tambem so' entra caminhada; se a IA escrever outra coisa, o treino fica como estava.
      const dayPainWalk = painSafety.tier === 'remove_running';
      if (dayPainWalk && isNotAWalk(runDecision.parts)) {
        await this.telegram.notifyCoach(`⚠️ Treino avulso nao alterado.\nAluno: ${user.name} (Cod. ${formatStudentCode(user.studentCode)})\nHa dor forte relatada e a IA escreveu algo que nao e' caminhada. Revise pelo painel.`);
        throw new BadRequestException('Há dor forte relatada e o treino gerado não era uma caminhada. O treino não foi alterado.');
      }
      const decidedDurationMin = runDecision.decision?.durationMin ?? durationMin;
      prescription = this.runPrescription(decidedDurationMin, session.modality, runDecision);
      dayDeclared = runDecision.declared;
      // Duracao, texto da aluna e rotulo do treino passam a ser atualizados junto (antes ficavam os da sessao antiga e o cartao mostrava tempo e texto desatualizados).
      if (runDecision.decision) {
        runUpdate = {
          durationMin: prescription.durationMin ?? decidedDurationMin,
          sessionType: this.deriveSessionTypeLabel(runDecision.decision),
          notes: dayPainWalk ? runDecision.decision.notes : `${runDecision.decision.notes} ${STANDARD_WARMUP_TEXT}`,
          ...(dayPainWalk ? { title: PAIN_WALK_TITLE } : {}),
        };
      }
    }

    const updateArgs = {
      where: { id: sessionId },
      data: {
        distanceKm: prescription.distanceKm,
        paceMinSec: !isStrength && prescription.representativePaceSecondsPerKm != null
          ? formatPace(prescription.representativePaceSecondsPerKm)
          : null,
        structure: prescription as unknown as Prisma.InputJsonObject,
        ...(strengthNotesUpdate ? { notes: strengthNotesUpdate } : {}),
        // Forca: o tempo estimado pela IA (22/11/2026) tambem vai para a coluna, para o card/e-mail/resumos nao mostrarem o valor antigo.
        ...(isStrength && prescription.durationMin ? { durationMin: prescription.durationMin } : {}),
        ...(runUpdate ? { durationMin: runUpdate.durationMin, notes: runUpdate.notes, sessionType: runUpdate.sessionType } : {}),
        origin: 'agent',
      },
    } as const;
    // Etapa 1.2a: trilha da regeneracao de UM dia, gravada na mesma transacao que reescreve o treino (nunca um sem o outro).
    const toTraceSession = (row: { id: string; weekday: number; modality: string; title: string; notes: string | null; sessionType: string | null; durationMin: number | null; distanceKm: number | null; paceMinSec: string | null; structure: unknown }): SessionForTrace => ({
      id: row.id, weekday: row.weekday, modality: row.modality, title: row.title, notes: row.notes, sessionType: row.sessionType, durationMin: row.durationMin,
      distanceKm: row.distanceKm, paceMinSec: row.paceMinSec, structure: row.structure,
    });
    const dayEvidenceInput: MethodologyInput = dayWeeklyInput ?? {
      goal: user.preferences?.mainGoal ?? 'Evoluir com consistencia', experience: '', answers, availability: [], history: [],
      studentDirectives: activeDirectives.map(formatDirectiveForAgent), activeObservations: activeObservations.map(formatObservationForAgent),
      studentProfileSummary: dayInformationContext.studentProfileSummary, studentReports: dayInformationContext.studentReports,
      pendingStudentReports: dayInformationContext.pendingStudentReports, pendingProfileEvents: dayInformationContext.pendingProfileEvents,
      contextGaps: dayInformationContext.gaps, painTier: painSafety.tier, painReason: painSafety.reason,
      trainingAnalysis: dayAnalysis?.promptEvidence ?? null,
    };
    return this.prisma.$transaction(async (tx) => {
      // Prescricao ANTERIOR lida na MESMA transacao que a reescreve (preservada por inteiro na trilha). Se o aluno registrou o treino entre a
      // verificacao inicial e este ponto, nada e' alterado: a execucao nunca e' atribuida a uma prescricao que ele nao viu.
      await tx.$queryRaw`SELECT "id" FROM "TrainingSession" WHERE "id" = ${sessionId} FOR UPDATE`;
      const before = await tx.trainingSession.findFirst({ where: { id: sessionId, userId }, include: { completion: { select: { id: true } } } });
      if (!before) throw new BadRequestException('Treino nao encontrado para este aluno.');
      if (before.completion) {
        throw new BadRequestException({ message: 'Esse treino ja foi registrado pelo aluno — nao e possivel gerar um novo treino no lugar dele.', code: 'session_already_completed' });
      }
      const updated = await tx.trainingSession.update(updateArgs);
      // Proveniencia de dispositivo dos agregados e das narrativas que o prompt do dia carrega (prontuario e eventos). O prompt do dia nao leva historico,
      // recorde nem relatorio de evolucao: essas listas ficam vazias.
      const dayProvenance = await trace.collectProvenance(tx, userId, session.scheduledDate);
      const dayExecution = {
        ...(await trace.collectExecutionProvenance(
          tx, userId,
          { weeks: dayTraceInputs?.executionWeeks ?? [], longestRun: dayTraceInputs?.longestRun ?? null, nearRecord: dayTraceInputs?.nearRecord ?? [], profile: { summaryMayCarryEvolutionNarrative: dayInformationContext.profileNarrativeDerived, pendingEventCodes: dayInformationContext.pendingProfileEventCodes } },
          dayProvenance,
        )),
        evolutionReport: [] as string[],
        reassessmentEvolution: [] as string[],
        trainingAnalysis: dayAnalysis?.providers ?? [],
        weeklyExecutionReport: dayTraceInputs?.weeklyExecutionProviders ?? [],
      };
      await trace.persistDayRegeneration(tx, {
        userId, planId: updated.planId, methodologyVersion: PANZERI_METHODOLOGY_VERSION,
        session: toTraceSession(updated),
        previous: toTraceSession(before),
        evidence: buildEvidenceIndex({
          input: dayEvidenceInput,
          directives: activeDirectives.map((d) => ({ id: d.id, content: d.content, createdAt: d.createdAt })),
          observations: activeObservations.map((o) => ({ id: o.id, content: o.content, createdAt: o.createdAt })),
          interpretedReportIds: dayInformationContext.interpretedReportIds,
          pendingReportIds: dayInformationContext.pendingReportIds,
          pendingProfileEventIds: dayInformationContext.pendingProfileEventIds,
          historyWeeks: dayTraceInputs?.historyWeeks ?? [], checkIn: null, targetRaces: dayTraceInputs?.targetRaceRefs ?? [],
          reassessment: latestReassessment ? { id: latestReassessment.id, completedAt: latestReassessment.completedAt } : null,
          evolutionReport: latestEvolutionReport ? { id: latestEvolutionReport.id, createdAt: latestEvolutionReport.createdAt } : null,
          interviewCompletedAt: null, paceSource: null, contextGaps: dayInformationContext.gaps,
          provenance: dayProvenance, executionProvenance: dayExecution,
          analysisCorrection: dayAnalysis?.correction ?? null,
        }),
        contextGaps: dayInformationContext.gaps,
        agentTrace: dayAgentTrace,
        sourceProviders: sourceProvidersOf(dayEvidenceInput, dayProvenance, dayExecution),
        declared: dayDeclared,
      });
      return updated;
    });
  }

  // Treino adicionado manualmente pelo treinador num dia especifico (ex: depois de uma conversa
  // pessoal com o aluno) — pedido explicito do treinador, 2026-08-01. Cria so o "casco" vazio da
  // sessao (sem IA, zero custo); o preenchimento de verdade acontece depois, na mesma tela de
  // edicao ja usada pra qualquer treino: o treinador digita na mao, ou clica em "Gerar novo
  // treino" (regenerateSession) pra pedir pra IA.
  async createManualSession(userId: string, input: { scheduledDate: string; modality: string }) {
    const [year, month, day] = input.scheduledDate.split('-').map(Number);
    const scheduledDate = new Date(Date.UTC(year, month - 1, day));
    if (Number.isNaN(scheduledDate.getTime())) {
      throw new BadRequestException('Data invalida.');
    }
    const today = todayInSaoPaulo();
    if (scheduledDate.getTime() < today.getTime()) {
      throw new BadRequestException('Nao e possivel adicionar um treino num dia que ja passou.');
    }

    const activePlan = await this.prisma.trainingPlan.findFirst({
      where: { userId, status: 'active' },
      orderBy: { createdAt: 'desc' },
    });
    if (!activePlan) {
      throw new BadRequestException('Este aluno ainda nao tem um programa ativo — gere a semana antes de adicionar um treino avulso.');
    }

    // 08/09: filtro planId obrigatorio — sem ele buscava em todos os planos (inclusive arquivados)
    // e rejeitava a adicao com "ja existe" quando o plano anterior tinha esse treino mesmo o plano
    // ativo nao tendo nada naquele dia (caso real: Luiza em 08/09, arquivo com corrida na terca
    // impedindo adicao manual que o admin mostrava como "sem treino").
    const existing = await this.prisma.trainingSession.findFirst({
      where: { planId: activePlan.id, scheduledDate, modality: input.modality },
      select: { id: true },
    });
    if (existing) {
      throw new BadRequestException('Ja existe um treino dessa modalidade cadastrado para esse dia.');
    }

    const isStrength = input.modality === 'forca' || input.modality === 'fortalecimento_corredores';
    const title = fixedModalityTitle(input.modality);
    const structure: Prisma.InputJsonObject = isStrength
      ? { type: 'strength', category: title, exercises: [] }
      : { type: 'run', blocks: [] };

    const session = await this.prisma.trainingSession.create({
      data: {
        planId: activePlan.id,
        userId,
        scheduledDate,
        weekday: scheduledDate.getUTCDay(),
        modality: input.modality,
        title,
        locationSuggestion: 'Livre',
        structure,
        // Correcao definitiva do ciclo de vida da prescricao (25/09/2026) — origem real: criada
        // diretamente pelo treinador, sem passar pelo agente de prescricao.
        origin: 'coach_manual',
      },
    });

    await this.notifications.notifyUser(userId, {
      title: 'Novo treino adicionado',
      message: 'O seu treinador adicionou um treino extra na sua semana.',
      type: 'info',
    });

    void this.studentProfile.recordEvent(
      userId,
      ProfileEventCode.DIRECTIVE_ADDED,
      `Treinador adicionou manualmente um treino de ${title} para o dia ${input.scheduledDate}.`,
    ).catch(() => undefined);

    return session;
  }

  // Registro de treino extra iniciado pelo proprio aluno (nao pelo treinador). Cria a sessao
  // E o completion atomicamente — o treino ja foi realizado, o aluno esta registrando depois.
  // Diferente de createManualSession (coach only, data futura), aqui:
  //   • Somente o proprio aluno pode chamar
  //   • Aceita qualquer data passada (sem limite de lookback)
  //   • Bloqueia apenas datas futuras
  //   • Cria completion imediatamente com status 'done'
  // Treino de corrida MONTADO PELA PROPRIA ALUNA para hoje ou os proximos 7 dias (01/12/2026, "Estruturar treino extra"). Fica como treino EXTRA dela (origem student_extra, estrutura marcada source=student), entra na semana
  // e segue para o relogio pelos mesmos caminhos dos treinos da semana (COROS, Garmin, Zepp, Apple Watch, Wear OS). So' exige programa ATIVO para ter onde morar; nao altera o programa nem a geracao. Sem limite de volume ou intensidade.
  async createStructuredExtraSession(userId: string, input: { date: string; title?: string | null; structure: unknown }): Promise<{ sessionId: string; isoDate: string; distanceKm: number }> {
    const parsed = sanitizeStructuredExtra(input.structure);
    if (!parsed.ok) throw new BadRequestException(parsed.message);
    if (typeof input.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(input.date)) throw new BadRequestException('Data invalida.');
    const [year, month, day] = input.date.split('-').map(Number);
    const scheduledDate = new Date(Date.UTC(year, month - 1, day));
    if (Number.isNaN(scheduledDate.getTime())) throw new BadRequestException('Data invalida.');
    const today = todayInSaoPaulo();
    const last = new Date(today);
    last.setUTCDate(last.getUTCDate() + 6);
    if (scheduledDate.getTime() < today.getTime() || scheduledDate.getTime() > last.getTime()) throw new BadRequestException('Escolha uma data de hoje até os próximos 7 dias.');
    const activePlan = await this.prisma.trainingPlan.findFirst({ where: { userId, status: 'active' }, orderBy: { createdAt: 'desc' } });
    if (!activePlan) throw new BadRequestException('Gere o treino da semana antes de agendar um treino estruturado. Você ainda pode iniciá-lo agora, sem enviar ao relógio.');
    const title = (typeof input.title === 'string' && input.title.trim() ? input.title.trim() : 'Treino extra estruturado').slice(0, 60);
    const session = await this.prisma.trainingSession.create({
      data: {
        planId: activePlan.id, userId, scheduledDate, weekday: scheduledDate.getUTCDay(), modality: 'corrida', title, distanceKm: parsed.distanceKm,
        locationSuggestion: 'Livre', structure: parsed.structure as unknown as Prisma.InputJsonObject, origin: 'student_extra',
        notes: 'Treino montado por você. Não foi gerado pelos nossos treinadores de IA; a execução dele será considerada no seu histórico.',
      },
    });
    requestZeppWorkoutSync(userId, 'session_edited'); // COROS, Garmin e Zepp verificam o que enviar; o Apple Watch envia quando a aluna abre o Panzeri Run
    return { sessionId: session.id, isoDate: input.date, distanceKm: parsed.distanceKm };
  }

  async addStudentExtraSession(
    userId: string,
    input: {
      date: string;
      modality: string;
      reason?: string | null;
      distanceKm?: number | null;
      durationMin?: number | null;
      notes?: string | null;
      perceivedEffort?: number | null;
      preSleepQuality?: number | null;
      prePhysicalFatigue?: number | null;
      preStressLevel?: number | null;
      preMotivation?: number | null;
      satisfactionElaboracao?: string | null;
      satisfactionCapacidade?: string | null;
      postWorkoutFeeling?: number | null;
      postWorkoutMood?: number | null;
      painFlag?: string | null;
      painIntensity?: number | null;
      painTiming?: string | null;
      // Feedback v2 (24/09/2026)
      sleepDurationCategory?: string | null;
      sleepScheduleIrregularity?: number | null;
      sleepInterruption?: number | null;
      sleepDifficulty?: number | null;
      preMentalFatigue?: number | null;
      executionVsPrescribed?: number | null;
      postPhysicalFatigue?: number | null;
      postMentalFatigue?: number | null;
      emotionalExperienceDuring?: number | null;
      mentalStateChangePrePost?: number | null;
      // Meus Tenis (04/10/2026) — so' valido quando a modalidade for corrida/esteira (ver isRun
      // abaixo), mesma regra do formulario principal.
      shoeId?: string | null;
    },
  ): Promise<{ sessionId: string; weekOffset: number }> {
    const [year, month, day] = input.date.split('-').map(Number);
    const scheduledDate = new Date(Date.UTC(year, month - 1, day));
    if (Number.isNaN(scheduledDate.getTime())) {
      throw new BadRequestException('Data invalida.');
    }

    const today = todayInSaoPaulo();
    const tomorrow = new Date(today);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    if (scheduledDate >= tomorrow) {
      throw new BadRequestException('Treinos extras so podem ser registrados para hoje ou datas passadas.');
    }
    // 30/12/2026: sem validação, 3.280 km e 2.201 min entraram (era 3,28 km em 22:01). Mesmos limites do feedback comum.
    const measureError = extraSessionMeasureError(input.distanceKm, input.durationMin);
    if (measureError) throw new BadRequestException(measureError);

    // 01/12/2026: sem programa ATIVO (semana ainda nao gerada), o treino extra fica ligado ao programa mais recente — o programa e' so' o dono da linha; a tela mostra o extra pela DATA. Sem nenhum programa na vida: mensagem clara.
    const activePlan = (await this.prisma.trainingPlan.findFirst({ where: { userId, status: 'active' }, orderBy: { createdAt: 'desc' } }))
      ?? (await this.prisma.trainingPlan.findFirst({ where: { userId }, orderBy: { createdAt: 'desc' } }));
    if (!activePlan) {
      throw new BadRequestException('Voce ainda nao tem nenhum programa. Complete a rotina de treinos para montarmos o primeiro.');
    }

    const isRun = input.modality === 'corrida' || input.modality === 'esteira';
    if (input.shoeId && !isRun) {
      throw new BadRequestException('Selecao de tenis so e valida para corrida.');
    }
    const title = `${fixedModalityTitle(input.modality)} (extra)`;
    const structure = isRun
      ? { type: 'extra', source: 'student', modality: input.modality, reason: input.reason ?? null }
      : { type: 'extra', source: 'student', modality: input.modality, category: fixedModalityTitle(input.modality), reason: input.reason ?? null };

    const session = await this.prisma.trainingSession.create({
      data: {
        planId: activePlan.id,
        userId,
        scheduledDate,
        weekday: scheduledDate.getUTCDay(),
        modality: input.modality,
        title,
        locationSuggestion: 'Livre',
        structure,
        // Correcao definitiva do ciclo de vida da prescricao (25/09/2026) — origem real: treino
        // extra registrado pelo proprio aluno (ja existia via structure.source/type; agora tambem
        // marcado na coluna estruturada da propria sessao).
        origin: 'student_extra',
      },
    });

    // completedAt em UTC ao meio-dia para evitar deslocamento de fuso: meia-noite UTC = 21h BRT
    // do dia anterior, o que faria isoDateToInputValue() exibir a data errada no app.
    const completedAtNoon = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
    // Escala unica de dor (28/11/2026): nota 1-10 deriva o painFlag; cliente antigo manda so o painFlag.
    const manualPain = normalizePain(input);
    if (manualPain.error) throw new BadRequestException(manualPain.error);
    const extraCompletion = await this.prisma.workoutCompletion.create({
      data: {
        sessionId: session.id,
        userId,
        status: 'done',
        completedAt: completedAtNoon,
        distanceKm: input.distanceKm ?? null,
        durationMin: input.durationMin ?? null,
        perceivedEffort: input.perceivedEffort ?? null,
        notes: input.notes ?? null,
        preSleepQuality: input.preSleepQuality ?? null,
        prePhysicalFatigue: input.prePhysicalFatigue ?? null,
        preStressLevel: input.preStressLevel ?? null,
        preMotivation: input.preMotivation ?? null,
        satisfactionElaboracao: input.satisfactionElaboracao ?? null,
        satisfactionCapacidade: input.satisfactionCapacidade ?? null,
        postWorkoutFeeling: input.postWorkoutFeeling ?? null,
        painFlag: manualPain.painFlag,
        painIntensity: manualPain.painIntensity,
        painTiming: input.painTiming ?? null,
        sleepDurationCategory: input.sleepDurationCategory ?? null,
        sleepDurationHoursEstimate: sleepDurationHoursEstimate(input.sleepDurationCategory ?? undefined) ?? null,
        sleepScheduleIrregularity: input.sleepScheduleIrregularity ?? null,
        sleepInterruption: input.sleepInterruption ?? null,
        sleepDifficulty: input.sleepDifficulty ?? null,
        preMentalFatigue: input.preMentalFatigue ?? null,
        executionVsPrescribed: input.executionVsPrescribed ?? null,
        postPhysicalFatigue: input.postPhysicalFatigue ?? null,
        postMentalFatigue: input.postMentalFatigue ?? null,
        emotionalExperienceDuring: input.emotionalExperienceDuring ?? null,
        mentalStateChangePrePost: input.mentalStateChangePrePost ?? null,
        details: input.postWorkoutMood != null ? { postWorkoutMood: input.postWorkoutMood } : undefined,
        feedbackVersion: isExtraSessionV2(input) ? 2 : 1,
        source: 'student_extra',
      },
    });

    if ((manualPain.painIntensity ?? 0) > SEVERE_PAIN_ABOVE) {
      void severePainAlert(this.prisma, userId, completedAtNoon).then((text) => (text ? this.telegram.notifyCoach(text) : undefined)).catch(() => undefined);
    }

    if (input.shoeId) {
      await this.shoes.setUsage(userId, extraCompletion.id, input.shoeId);
    }

    void this.reportTimeline.record({
      userId,
      sourceType: STUDENT_REPORT_SOURCE_TYPES.WORKOUT_FEEDBACK_NOTES,
      sourceId: session.id,
      promptQuestion: 'Nota (opcional)',
      relatedLabel: `${title} (extra) - ${input.date}`,
      originalText: input.notes,
      occurredAt: completedAtNoon,
    });

    // Calcula o weekOffset para o mobile saber para qual semana navegar
    const sessionDay = input.date; // 'YYYY-MM-DD'
    const weekOffset = computeWeekOffset(sessionDay, await this.navigationReference(userId));

    return { sessionId: session.id, weekOffset };
  }

  // Retorna as ultimas N semanas com resumo de sessoes para o calendario historico.
  // Filtro identico ao da evolucao: plano ativo OU sessoes completadas de plano arquivado.
  async getStudentHistory(userId: string, weeks = 20): Promise<HistoryWeek[]> {
    const sessions = await this.prisma.trainingSession.findMany({
      where: { userId },
      include: {
        completion: { include: { shoeUsage: true } },
        plan: { select: { status: true } },
      },
      orderBy: { scheduledDate: 'desc' },
    });

    // Execucao objetiva (Bloco 1, 04/10/2026): ActivityLog + SessionExecutionLink ATIVO prova que o
    // treino aconteceu, com ou sem WorkoutCompletion (feedback). Antes, so' o feedback contava —
    // corrida de 30 km vinculada, sem feedback, aparecia como "Sem registro" e fora do volume.
    const activeLinks = await this.prisma.sessionExecutionLink.findMany({
      where: { status: 'active', trainingSession: { userId } },
      include: { activityLog: true },
    });
    // 3C.2: um evento fisico = uma execucao. O dado exibido de uma sessao vinculada e' o da observacao CANONICA do evento (3A); todas as
    // observacoes do evento contam como "ja' vinculadas" (nao reaparecem como atividade alternativa).
    // ai-scope: nao-ia (historico mostrado ao proprio aluno em GET /me/history — nunca enviado a IA; a IA usa previousPlans, neutralizado acima)
    const linkedPicks = await pickCanonicalPerEvent(
      activeLinks.map((l) => l.activityLog),
      (ids) => this.prisma.activityLog.findMany({ where: { userId, id: { in: ids } } }),
    );
    const canonicalByReadId = new Map<string, (typeof activeLinks)[number]['activityLog']>();
    for (const pick of linkedPicks) for (const member of pick.members) canonicalByReadId.set(member.id, pick.row);
    const activityBySessionId = new Map(activeLinks.map((l) => [l.trainingSessionId, canonicalByReadId.get(l.activityLogId) ?? l.activityLog]));
    const linkedActivityIds = new Set([...activeLinks.map((l) => l.activityLogId), ...linkedPicks.flatMap((p) => [p.row.id, ...p.members.map((m) => m.id)])]);

    // Atividades 'alternative' sem sessao sintetica: tambem foram realizadas e entram no historico
    // (card proprio), mas nunca como cumprimento de uma prescricao. As ja materializadas aparecem
    // pela propria sessao 'device_extra' (com completion sintetica) — nao entram de novo aqui.
    // ai-scope: nao-ia (atividades alternativas exibidas ao proprio aluno no historico; a IA le as extras pelo Analista de Treinos, sob escopo)
    const alternativeLogs = await this.prisma.activityLog.findMany({
      where: { userId, executionClassification: 'alternative' },
    });
    const materializedActivityIds = new Set(
      sessions
        .filter((s) => s.origin === 'device_extra')
        .map((s) => (s.structure as { activityLogId?: string } | null)?.activityLogId)
        .filter((id): id is string => Boolean(id)),
    );

    const relevant = sessions.filter(
      (s) => (s.plan as { status: string }).status === 'active' || s.completion !== null || activityBySessionId.has(s.id),
    );

    const byWeek = new Map<string, HistoryWeek>();
    const weekFor = (ws: string): HistoryWeek => {
      if (!byWeek.has(ws)) byWeek.set(ws, { weekStart: ws, weekLabel: formatWeekLabel(ws), totalKmDone: 0, sessions: [] });
      return byWeek.get(ws)!;
    };

    // Atividade alternativa: um cartao por EVENTO (observacao canonica), com a modalidade pela representacao canonica.
    // ai-scope: nao-ia (mesmo historico do aluno acima)
    const alternativePicks = await pickCanonicalPerEvent(alternativeLogs, (ids) => this.prisma.activityLog.findMany({ where: { userId, id: { in: ids } } }));
    for (const { row: log, members } of alternativePicks) {
      if (members.some((m) => linkedActivityIds.has(m.id) || materializedActivityIds.has(m.id)) || linkedActivityIds.has(log.id) || materializedActivityIds.has(log.id)) continue;
      const modality = canonicalModality(log.sport) ?? log.sport;
      const isoDate = localCalendarDate(log.startedAt, log.utcOffsetMinutes);
      const day = new Date(`${isoDate}T00:00:00.000Z`);
      const distanceKm = log.distanceMeters != null ? Math.round((log.distanceMeters / 1000) * 100) / 100 : null;
      const week = weekFor(getWeekStartFromDate(day));
      week.totalKmDone += distanceKm ?? 0; // calendario conta TODAS as modalidades (16/12/2026, ordem de Elton)
      week.sessions.push({
        id: `activity:${log.id}`,
        date: isoDate,
        weekday: day.getUTCDay(),
        modality: modality ?? 'outra',
        title: `${modality ?? 'Atividade'} (${log.provider})`,
        completionStatus: null,
        completedDistanceKm: distanceKm,
        isExtra: true,
        executionStatus: 'realized',
        feedbackPending: false,
        isAlternativeActivity: true,
      });
    }

    for (const s of relevant) {
      const week = weekFor(getWeekStartFromDate(s.scheduledDate)); // a grade mostra a sessao na semana PROGRAMADA
      const linkedActivity = activityBySessionId.get(s.id) ?? null;
      const completionStatus = (s.completion?.status ?? null) as 'done' | 'adjusted' | 'missed' | null;
      // Execucao objetiva prevalece sobre o feedback para distancia; sem vinculo, comportamento legado.
      const completedDistanceKm = linkedActivity?.distanceMeters != null
        ? Math.round((linkedActivity.distanceMeters / 1000) * 100) / 100
        : (s.completion?.distanceKm ?? null);
      const structureObj = s.structure as Record<string, unknown> | null;
      // isExtra = "nao e' prescricao normal do treinador" — cobre tanto 'student_extra'
      // (structure.source='student', treino extra digitado pelo aluno) quanto 'device_extra'
      // (structure.source='device', sessao sintetica materializada por
      // SessionExecutionLinkService.materializeExtraActivity a partir de uma atividade
      // 'alternative' do Motor de Reconciliacao). Corrigido 02/10/2026: antes so' reconhecia
      // 'student', entao uma sessao 'device_extra' aparecia no calendario como se fosse prescricao
      // real do treinador — mesma sessao que presentPlan() ja exclui corretamente de `sessions`.
      const isExtra = structureObj?.['type'] === 'extra';
      // Dois estados independentes: execucao (vinculo ativo = realizada) e feedback (completion
      // sem esforco percebido = pendente). Feedback pendente nunca vira "nao realizado".
      const executionRealized = linkedActivity != null;
      if (executionRealized || completionStatus === 'done' || completionStatus === 'adjusted') {
        // Regra unica de volume (igual a' Evolucao): o km conta na semana do DIA LOCAL DA EXECUCAO quando ha' atividade importada vinculada; sem atividade, na semana programada.
        const kmWeek = linkedActivity?.startedAt
          ? weekFor(executionWeekStart(localCalendarDate(linkedActivity.startedAt, linkedActivity.utcOffsetMinutes ?? null), s.scheduledDate.toISOString().slice(0, 10)))
          : week;
        kmWeek.totalKmDone += completedDistanceKm ?? 0;
      }
      week.sessions.push({
        id: s.id,
        date: s.scheduledDate.toISOString().slice(0, 10),
        weekday: s.scheduledDate.getUTCDay(),
        modality: s.modality,
        title: s.title,
        completionStatus,
        completedDistanceKm,
        isExtra,
        executionStatus: executionRealized ? 'realized' : null,
        feedbackPending: executionRealized && (s.completion == null || (s.completion.perceivedEffort == null && s.completion.feedbackSkippedAt == null)),
        isAlternativeActivity: false,
      });
    }

    // 16/12/2026: corrida "a confirmar" tambem aconteceu (mesma conta da Evolucao); fica de fora so' a que ja' esta' no registro de um treino.
    // ai-scope: nao-ia (historico mostrado ao proprio aluno; nunca enviado a IA)
    const pendingLogs = (await this.prisma.activityLog.findMany({ where: { userId, executionClassification: 'ambiguous', physicalIdentityStatus: { in: ['unique', 'matched'] } } }))
      .filter((log) => !linkedActivityIds.has(log.id) && !materializedActivityIds.has(log.id));
    if (pendingLogs.length > 0) {
      // ai-scope: nao-ia (mesmo historico do aluno acima)
      const pendingPicks = await pickCanonicalPerEvent(pendingLogs, (ids) => this.prisma.activityLog.findMany({ where: { userId, id: { in: ids } } }));
      const pending = pendingPicks.map(({ row }) => ({ id: row.id, isoDate: localCalendarDate(row.startedAt, row.utcOffsetMinutes), sport: row.sport, distanceKm: row.distanceMeters != null ? row.distanceMeters / 1000 : null }));
      const paired = new Set(pairPendingWithFeedback(
        relevant.filter((s) => !activityBySessionId.has(s.id) && (s.completion?.status === 'done' || s.completion?.status === 'adjusted'))
          .map((s) => ({ id: s.id, isoDate: s.scheduledDate.toISOString().slice(0, 10), modality: s.modality, distanceKm: s.completion?.distanceKm ?? null })),
        pending,
      ).values());
      for (const activity of pending) {
        if (paired.has(activity.id) || activity.distanceKm == null) continue;
        weekFor(getWeekStartFromDate(new Date(`${activity.isoDate}T00:00:00.000Z`))).totalKmDone += activity.distanceKm;
      }
    }

    return [...byWeek.entries()]
      .sort(([a], [b]) => b.localeCompare(a)) // decrescente (semana mais recente primeiro)
      .slice(0, weeks)
      .map(([, week]) => ({
        ...week,
        totalKmDone: Math.round(week.totalKmDone * 10) / 10,
        sessions: week.sessions.sort((a, b) => a.weekday - b.weekday),
      }));
  }

  // Rotulo puramente cosmetico, guardado so pra referencia futura do treinador no admin — nunca
  // lido de volta por nenhuma logica (a IA nao declara mais uma categoria, ver AiSessionSchema em
  // prescription-agent.service.ts). Derivado do que a propria IA preencheu pra aquele dia.
  private deriveSessionTypeLabel(decision: { parts?: SessionPartDecision[] } | undefined): string {
    if (!decision?.parts?.length) return 'corrida';
    if (decision.parts.length > 1) return 'misto';
    return decision.parts[0].kind === 'intervalada' ? 'intervalado' : 'continuo';
  }

  private templateForModality(modality: string, hasTest: boolean): SessionTemplate {
    if (modality === 'fortalecimento_corredores') {
      return {
        title: 'Fortalecimento para corredores',
        modality,
        sessionType: 'strength',
        zone: 'Base',
        durationMin: 45,
        notes: 'Fortalecimento especifico para corredores com videos de execucao cadastrados.',
      };
    }

    if (modality === 'forca') {
      return {
        title: 'Musculacao',
        modality,
        sessionType: 'strength',
        zone: 'Base',
        durationMin: 45,
        notes: 'Treino de musculacao geral. Registrar carga, controle de execucao e pausas.',
      };
    }

    return {
      title: 'Corrida leve',
      modality: 'corrida',
      sessionType: 'continuo',
      zone: 'Z2',
      durationMin: 50,
      notes: hasTest ? 'Manter ritmo confortavel dentro da zona indicada.' : 'Manter conforto respiratorio.',
    };
  }

  // Nao existe mais categoria (sessionType) escolhida de antemao pela IA — ela descreve o treino
  // como uma sequencia ordenada de "parts" (ver AiSessionSchema em prescription-agent.service.ts),
  // normalmente 1 so, mas pode ser varias quando o treino for misto (ex: caminhada, depois um
  // bloco intervalado, depois mais caminhada — pedido explicito do treinador 10/08). Aqui so
  // montamos um bloco de exibicao por parte e somamos os totais — nao ha julgamento de conteudo
  // aqui, so formatacao do que a IA ja decidiu.
  private runPrescription(durationMin: number, modality: string, decision: { parts: SessionPartDecision[] }) {
    if (!decision.parts.length) {
      throw new InternalServerErrorException(`Nenhuma parte preenchida ao montar a sessao (durationMin=${durationMin}) — bug de sincronizacao entre a decisao da IA e a montagem da sessao.`);
    }
    // O aquecimento nao e' parte do treino (ver STANDARD_WARMUP_TEXT): tudo o que esta em parts conta na distancia e na duracao.
    const multiPart = decision.parts.length > 1;
    const blocks: RunBlock[] = decision.parts.map((part, index) => this.blockForPart(part, multiPart ? `Parte ${index + 1}` : null));

    const intervalPart = decision.parts.find((part): part is Extract<SessionPartDecision, { kind: 'intervalada' }> => part.kind === 'intervalada');
    // Parte "representativa" pra exibir um pace/velocidade unico no resumo do dia: prefere a
    // parte intervalada (o estimulo principal), senao a maior parte continua (o trecho mais
    // significativo do dia) — mesma logica de sempre, so adaptada pra uma lista de partes.
    const representativePaceSecondsPerKm = intervalPart
      ? intervalPart.stimulusPaceSecondsPerKm
      : (() => {
          const continuousParts = decision.parts.filter((part): part is Extract<SessionPartDecision, { kind: 'continua' }> => part.kind === 'continua');
          const mainPart = [...continuousParts].sort((left, right) => right.distanceKm - left.distanceKm)[0];
          return Math.round((mainPart.paceSecondsPerKmMin + mainPart.paceSecondsPerKmMax) / 2);
        })();

    return {
      type: 'run',
      modality,
      distanceKm: this.totalBlockDistance(blocks),
      durationMin: this.midpointDuration(blocks),
      durationRange: this.totalDurationRange(blocks),
      speedKmh: Number((3600 / representativePaceSecondsPerKm).toFixed(1)),
      representativePaceSecondsPerKm,
      blocks,
      reportFields: ['distanceKm', 'durationMin', 'pace', 'speedKmh', 'heartRate', 'rpe', 'notes'],
    };
  }

  private blockForPart(part: SessionPartDecision, forcedLabel: string | null): RunBlock {
    if (part.kind === 'intervalada') {
      return {
        label: forcedLabel ?? 'Serie intervalada',
        repeatCount: part.repeatCount,
        steps: [
          this.intervalStep(part.stimulusLabel, part.stimulusStepKm, part.stimulusPaceSecondsPerKm, 20, part.stimulusPaceSecondsPerKmMin, part.stimulusPaceSecondsPerKmMax),
          this.intervalStep(part.recoveryLabel, part.recoveryStepKm, part.recoveryPaceSecondsPerKm, 20, part.recoveryPaceSecondsPerKmMin, part.recoveryPaceSecondsPerKmMax),
        ],
      };
    }
    return this.runDistanceBlock(forcedLabel ?? 'Principal', part.distanceKm, part.paceSecondsPerKmMin, part.paceSecondsPerKmMax);
  }

  private runDistanceBlock(label: string, distanceKm: number, paceSecondsPerKmMin: number, paceSecondsPerKmMax: number, guidance?: string) {
    const fast = Math.min(paceSecondsPerKmMin, paceSecondsPerKmMax);
    const slow = Math.max(paceSecondsPerKmMin, paceSecondsPerKmMax);
    const minimumSeconds = Math.round(distanceKm * fast);
    const maximumSeconds = Math.round(distanceKm * slow);

    return {
      label,
      durationMin: Math.round(((minimumSeconds + maximumSeconds) / 2) / 60),
      durationMinLower: minimumSeconds,
      durationMinUpper: maximumSeconds,
      durationRange: formatElapsedRange(minimumSeconds, maximumSeconds),
      durationType: 'distance',
      distanceValue: distanceKm,
      distanceUnit: 'km',
      paceRange: `${formatPace(fast)} a ${formatPace(slow)}`,
      speedRange: `${(3600 / slow).toFixed(1)} a ${(3600 / fast).toFixed(1)} km/h`,
      guidance,
    };
  }

  private blockDistance(block: RunBlock): number {
    if (block.repeatCount && block.steps) {
      return block.repeatCount * block.steps.reduce((total, step) => total + step.distanceValue, 0);
    }
    return block.distanceValue ?? 0;
  }

  private blockDurationBounds(block: RunBlock): { lower: number; upper: number } {
    if (block.repeatCount && block.steps) {
      return {
        lower: block.repeatCount * block.steps.reduce((total, step) => total + step.durationMinLower, 0),
        upper: block.repeatCount * block.steps.reduce((total, step) => total + step.durationMinUpper, 0),
      };
    }
    return { lower: block.durationMinLower ?? 0, upper: block.durationMinUpper ?? 0 };
  }

  private totalBlockDistance(blocks: RunBlock[]) {
    return Number(blocks.reduce((total, block) => total + this.blockDistance(block), 0).toFixed(1));
  }

  private totalDurationRange(blocks: RunBlock[]) {
    const lower = blocks.reduce((total, block) => total + this.blockDurationBounds(block).lower, 0);
    const upper = blocks.reduce((total, block) => total + this.blockDurationBounds(block).upper, 0);
    return formatElapsedRange(lower, upper);
  }

  private midpointDuration(blocks: RunBlock[]) {
    const lower = blocks.reduce((total, block) => total + this.blockDurationBounds(block).lower, 0);
    const upper = blocks.reduce((total, block) => total + this.blockDurationBounds(block).upper, 0);
    return Math.round(((lower + upper) / 2) / 60);
  }

  // Faixa de ritmo do trecho: a que a IA prescreveu (min < max; 18/11/2026) ou, em decisao sem faixa, a banda de +-toleranceSeconds ao redor do ponto central (comportamento anterior).
  private intervalStep(label: string, distanceKm: number, paceSecondsCenter: number, toleranceSeconds = 20, paceSecondsMin?: number, paceSecondsMax?: number) {
    const hasRange = typeof paceSecondsMin === 'number' && typeof paceSecondsMax === 'number' && paceSecondsMin > 0 && paceSecondsMax > 0 && paceSecondsMin !== paceSecondsMax;
    const fast = hasRange ? Math.min(paceSecondsMin as number, paceSecondsMax as number) : Math.max(paceSecondsCenter - toleranceSeconds, 60);
    const slow = hasRange ? Math.max(paceSecondsMin as number, paceSecondsMax as number) : paceSecondsCenter + toleranceSeconds;
    const minimumSeconds = Math.round(distanceKm * fast);
    const maximumSeconds = Math.round(distanceKm * slow);
    return {
      label: shortStepLabel(label),
      durationMin: Math.round(((minimumSeconds + maximumSeconds) / 2) / 60),
      durationMinLower: minimumSeconds,
      durationMinUpper: maximumSeconds,
      durationRange: formatElapsedRange(minimumSeconds, maximumSeconds),
      durationType: 'distance',
      distanceValue: distanceKm,
      distanceUnit: 'km',
      paceRange: `${formatPace(fast)} a ${formatPace(slow)}`,
      speedRange: `${(3600 / slow).toFixed(2)} a ${(3600 / fast).toFixed(2)} km/h`,
    };
  }

  // Os exercicios, o foco muscular do dia, sets/reps/descanso/intensidade sao TODOS decisao real
  // da IA (ver StrengthSessionDecision e validateStrengthSessions em prescription-agent.service.ts)
  // — esta funcao so resolve os ids escolhidos contra o catalogo aprovado e monta a estrutura de
  // exibicao, sem nenhuma escolha propria de treino.
  private strengthPrescription(durationMin: number, decision: StrengthSessionDecision) {
    const isRunnerStrength = decision.modality === 'fortalecimento_corredores';
    const category = isRunnerStrength ? 'Fortalecimento para corredores' : 'Musculacao';
    const catalog = isRunnerStrength ? runnerStrengthExercises : gymExerciseLibrary;
    // Normalmente todo exerciseId vem do catalogo curado (com video/descricao). Um id fora do
    // catalogo so acontece quando uma diretriz individual do treinador pediu um exercicio
    // especifico por nome (ver validateStrengthSessions em prescription-agent.service.ts) — nesse
    // caso mostra o texto literal que a IA escreveu, sem video/descricao, em vez de descartar o
    // exercicio da sessao silenciosamente.
    const exercises = decision.exerciseIds.map(
      (id) => catalog.find((item) => item.id === id) ?? { id, name: id, description: null as string | null },
    );

    return {
      type: 'strength',
      category,
      durationMin,
      distanceKm: null,
      representativePaceSecondsPerKm: null as number | null,
      exercises: exercises.map((exercise, index) => ({
        id: exercise.id,
        category,
        name: exercise.name,
        description: exercise.description,
        videoUrl: 'videoUrl' in exercise ? exercise.videoUrl : null,
        sets: decision.exercisePlan?.[index]?.sets ?? decision.sets,
        reps: decision.exercisePlan?.[index]?.reps ?? decision.reps,
        intensity: decision.intensity,
        restSeconds: decision.exercisePlan?.[index]?.restSeconds ?? decision.restSeconds,
        // 22/11/2026, ordem do treinador: a Panzeri Run nao prescreve cadencia (fica livre). Campo mantido (null) por compatibilidade com treinos antigos e com a edicao manual no painel.
        cadence: null,
        loadField: !isRunnerStrength && 'group' in exercise && exercise.group !== 'core',
      })),
      reportFields: isRunnerStrength
        ? ['exercise', 'sets', 'reps', 'load', 'rpe', 'completed', 'notes', 'videoUrl']
        : ['exercise', 'sets', 'reps', 'load', 'rpe', 'completed', 'notes'],
    };
  }

  // Serializacao do WorkoutCompletion reusada tanto por `sessions[].completion` (prescricao
  // normal) quanto por `alternativeActivities[].completion` (sessao sintetica 'device_extra' —
  // Feedback de Atividade Alternativa, 02/10/2026) — o MESMO formato, porque e' literalmente o
  // mesmo model/fluxo, so' a TrainingSession por tras e' sintetica em vez de prescrita. Extraido
  // pra nao duplicar os ~25 campos duas vezes.
  private mapCompletion(completion: RawWorkoutCompletion | null | undefined) {
    if (!completion) return null;
    return {
      status: completion.status,
      completedAt: completion.completedAt,
      durationMin: completion.durationMin,
      distanceKm: completion.distanceKm,
      avgPaceSecondsKm: completion.avgPaceSecondsKm,
      perceivedEffort: completion.perceivedEffort,
      satisfaction: completion.satisfaction,
      satisfactionElaboracao: completion.satisfactionElaboracao,
      satisfactionCapacidade: completion.satisfactionCapacidade,
      satisfactionCarga: completion.satisfactionCarga,
      painFlag: completion.painFlag,
      painTiming: completion.painTiming,
      notes: completion.notes,
      details: completion.details,
      preSleepQuality: completion.preSleepQuality,
      prePhysicalFatigue: completion.prePhysicalFatigue,
      preStressLevel: completion.preStressLevel,
      preMotivation: completion.preMotivation,
      postWorkoutFeeling: completion.postWorkoutFeeling,
      sleepDurationCategory: completion.sleepDurationCategory,
      sleepScheduleIrregularity: completion.sleepScheduleIrregularity,
      sleepInterruption: completion.sleepInterruption,
      sleepDifficulty: completion.sleepDifficulty,
      preMentalFatigue: completion.preMentalFatigue,
      executionVsPrescribed: completion.executionVsPrescribed,
      executionBehavior: completion.executionBehavior,
      postPhysicalFatigue: completion.postPhysicalFatigue,
      postMentalFatigue: completion.postMentalFatigue,
      emotionalExperienceDuring: completion.emotionalExperienceDuring,
      mentalStateChangePrePost: completion.mentalStateChangePrePost,
      feedbackVersion: completion.feedbackVersion,
      feedbackSkippedAt: completion.feedbackSkippedAt ?? null,
      avgHeartRate: completion.avgHeartRate,
      maxHeartRate: completion.maxHeartRate,
      shoeId: completion.shoeUsage?.shoeId ?? null,
    };
  }

  // Etapa 2.1: acrescenta a apresentacao o relatorio da semana anterior (entregue com ESTE programa) e o relatorio curto de cada treino ja registrado.
  // So' leitura/recalculo de indicadores; falha aqui nunca derruba a tela.
  private async withExecutionReports<T extends object>(
    userId: string,
    plan: { id: string; sessions: Array<{ id: string; modality: string; origin: string | null; completion?: unknown | null }> },
    presented: T,
    reconciliation?: WeekReconciliation,
  ): Promise<T & { weeklyExecutionReport?: unknown; sessionReports?: unknown; sessionReportsUpdating?: string[]; recordingChoices?: Record<string, RecordingChoice> }> {
    // Escolha da aluna entre a gravacao do Panzeri Run e a do relogio (21/11/2026): so' aparece quando o treino tem as duas. Falha aqui nunca derruba o programa.
    const recordingChoices = await this.recordingChoicesFor(userId, presented);
    if (recordingChoices) presented = { ...presented, recordingChoices } as T;
    if (!this.executionAnalysis || !('sessions' in presented)) return presented;
    try {
      const analyzable = new Set(['corrida', 'esteira', 'forca', 'fortalecimento_corredores']);
      const candidates = plan.sessions
        .filter((session) => analyzable.has(session.modality) && !['device_extra', 'student_extra'].includes(session.origin ?? '') && (session.completion || reconciliation?.activeLinkBySessionId.has(session.id)))
        .map((session) => session.id);
      const extra = await this.executionAnalysis.presentationFor(userId, plan.id, plan.sessions.map((session) => session.id), candidates);
      // Relatorio de treino em atualizacao (correcao de atividade ainda sendo processada): o app marca como provisorio em vez de mostrar dado antigo como definitivo.
      const pending = await readPending(this.prisma, userId).catch(() => null);
      const pendingIds = new Set(pending?.analysisSessionIds ?? []);
      const updating = [...new Set([...(extra.staleSessionIds ?? []), ...plan.sessions.map((session) => session.id).filter((id) => pendingIds.has(id))])];
      return { ...presented, weeklyExecutionReport: extra.weeklyReport, sessionReports: extra.sessionReports, sessionReportsUpdating: updating };
    } catch (error) {
      this.logger.warn(`Relatorios de execucao indisponiveis para o programa ${plan.id}: ${error instanceof Error ? error.message : error}`);
      return presented;
    }
  }

  private async recordingChoicesFor(userId: string, presented: object): Promise<Record<string, RecordingChoice> | null> {
    try {
      const sessions = (presented as { sessions?: Array<{ realized?: { activityLogId?: string } | null }> }).sessions ?? [];
      const realizedIds = sessions.map((session) => session.realized?.activityLogId).filter((id): id is string => typeof id === 'string');
      if (realizedIds.length === 0) return null;
      // ai-scope: nao-ia (escolha de gravacao mostrada so' a propria aluna na tela do treino; nunca enviada a IA)
      const shown = await this.prisma.activityLog.findMany({ where: { userId, id: { in: realizedIds }, physicalIdentityStatus: 'matched' }, select: { physicalEventId: true } });
      const eventIds = [...new Set(shown.map((row) => row.physicalEventId).filter((id): id is string => id !== null))];
      if (eventIds.length === 0) return null;
      // ai-scope: nao-ia (mesma escolha de gravacao mostrada so' a aluna)
      const members = await this.prisma.activityLog.findMany({
        where: { userId, physicalEventId: { in: eventIds } },
        select: { id: true, provider: true, physicalEventId: true, physicalIdentityStatus: true, physicalCanonicalActivityLogId: true, studentCanonicalChoiceAt: true, durationSec: true, distanceMeters: true, avgHeartRateBpm: true, maxHeartRateBpm: true, cadenceAvg: true, caloriesKcal: true, powerAvgWatts: true, elevationGainMeters: true, hasRoute: true, providerMetrics: true },
      });
      const choices = buildRecordingChoices(realizedIds, members);
      return Object.keys(choices).length > 0 ? choices : null;
    } catch (error) {
      this.logger.warn(`Escolha de gravacao indisponivel: ${error instanceof Error ? error.message : error}`);
      return null;
    }
  }

  // Semana SEM programa gerado (01/12/2026, pedido de Elton): o que a aluna ja' registrou por conta propria (treino extra, atividade do relogio) continua aparecendo no dia certo. Usa o mesmo desenho de
  // presentPlan sobre um programa "virtual" so' com os extras da semana; nao cria programa, nao altera nada no banco e nunca bloqueia a resposta (falha = listas vazias).
  /** 18/12/2026: o card de um treino prescrito vai para a semana em que foi FEITO, mesmo que o programa dele seja de outra semana. Junta, ao programa da semana, os treinos movidos para ela. Falha nunca derruba a semana. */
  private async withMovedInSessions<T extends { id: string; startDate: Date; sessions: unknown[] }>(userId: string, plan: T): Promise<T> {
    try {
      const moved = await this.prisma.trainingSession.findMany({
        where: {
          userId, planId: { not: plan.id }, prescribedDate: { not: null },
          scheduledDate: { gte: plan.startDate, lt: addDays(plan.startDate, 7) },
          NOT: { origin: { in: ['student_extra', 'device_extra'] } },
        },
        include: { completion: { include: { shoeUsage: true } } },
      });
      if (moved.length === 0) return plan;
      const sessions = ([...plan.sessions, ...moved] as Array<{ scheduledDate: Date }>).sort((a, b) => a.scheduledDate.getTime() - b.scheduledDate.getTime());
      return { ...plan, sessions } as T;
    } catch (error) {
      this.logger.warn(`Treinos movidos para a semana indisponiveis para ${userId}: ${error instanceof Error ? error.message.slice(0, 160) : 'erro'}`);
      return plan;
    }
  }

  private async extrasOfWeekWithoutProgram(userId: string, weekStart: Date, unlocked: boolean) {
    const empty = { sessions: [] as unknown[], alternativeActivities: [] as unknown[], pendingActivities: [] as unknown[] };
    if (!unlocked) return empty;
    try {
      const end = addDays(weekStart, 7);
      const [sessions, reconciliation] = await Promise.all([
        this.prisma.trainingSession.findMany({
          // 18/12/2026: alem dos extras, o treino PRESCRITO que a aluna fez nesta semana (card movido para o dia feito; `prescribedDate` preenchido) aparece mesmo sem programa da semana.
          where: { userId, scheduledDate: { gte: weekStart, lt: end }, OR: [{ origin: { in: ['student_extra', 'device_extra'] } }, { prescribedDate: { not: null } }] },
          orderBy: { scheduledDate: 'asc' },
          include: { completion: { include: { shoeUsage: true } } },
        }),
        this.sessionExecutionLink.getWeekReconciliation(userId, weekStart, end),
      ]);
      const presented = this.presentPlan({ id: 'week-without-program', planCode: 0, name: '', goal: '', startDate: weekStart, endDate: addDays(weekStart, 6), createdAt: new Date(), aiRecommendation: null, sessions }, true, false, reconciliation);
      return { sessions: presented.sessions as unknown[], alternativeActivities: presented.alternativeActivities as unknown[], pendingActivities: presented.pendingActivities as unknown[] };
    } catch (error) {
      this.logger.warn(`Extras da semana sem programa indisponiveis para ${userId}: ${error instanceof Error ? error.message.slice(0, 160) : 'erro'}`);
      return empty;
    }
  }

  private presentPlan(plan: {
    id: string;
    planCode: number;
    name: string;
    goal: string;
    startDate: Date;
    endDate: Date | null;
    createdAt: Date;
    aiRecommendation: string | null;
    sessions: Array<{
      id: string;
      scheduledDate: Date;
      weekday: number;
      modality: string;
      title: string;
      durationMin: number | null;
      intensityZone: string | null;
      paceMinSec: string | null;
      distanceKm: number | null;
      structure: unknown;
      notes: string | null;
      recommendations: string | null;
      routineMismatchNote: string | null;
      origin: string | null;
      prescribedDate?: Date | null;
      dateChanges?: unknown;
      completion?: RawWorkoutCompletion | null;
    }>;
  }, unlocked = true, hasTest = true, reconciliation: WeekReconciliation = { activeLinkBySessionId: new Map(), alternativeActivities: [], pendingActivities: [] }) {
    if (!unlocked) {
      return {
        id: plan.id,
        name: plan.name,
        goal: plan.goal,
        startDate: plan.startDate,
        endDate: plan.endDate,
        recommendation: null,
        locked: true,
        requiresTest: false,
        billingProvider: 'asaas',
        priceLabel: 'R$ 19,90 por mes',
        sessions: [],
        alternativeActivities: [],
        pendingActivities: [],
      };
    }
    // Atividades ja' vinculadas (ATIVO) a uma prescricao real nesta janela — usado so' pra' excluir
    // uma sessao sintetica 'device_extra' orfa da lista de alternativas quando a MESMA atividade
    // foi corrigida/reconciliada como 'corresponding' em outro lugar (cenario K).
    const linkedActivityIds = new Set([...reconciliation.activeLinkBySessionId.values()].map((l) => l.activityLog.id));
    return {
      id: plan.id,
      // Codigo de rastreio (pedido do treinador 16/08) — numero de controle sequencial pra
      // referenciar esta prescricao especifica em conversa/suporte, sem ambiguidade.
      planCode: plan.planCode,
      name: plan.name,
      goal: plan.goal,
      requiresTest: !hasTest,
      startDate: plan.startDate,
      endDate: plan.endDate,
      generatedAt: plan.createdAt,
      recommendation: plan.aiRecommendation,
      locked: false,
      // Incluso explicitamente para que o app mobile possa distinguir "plano existe mas nao
      // exibivel (isDetailedPlan=false)" de "aluno nao tem assinatura" — sem esse campo o
      // mobile nao tinha como saber o status de acesso quando o plano e retornado desbloqueado.
      hasSubscriptionAccess: unlocked,
      // 02/10/2026 — Prescrito x Realizado: uma TrainingSession 'device_extra' NAO e' uma
      // prescricao real (e' a materializacao de uma atividade 'alternative' do motor de
      // reconciliacao, criada so' pra' o aluno poder dar feedback subjetivo sobre ela — ver
      // SessionExecutionLinkService.materializeExtraActivity). Ela NUNCA entra em `sessions`
      // (nao e' algo que o treinador prescreveu); aparece em `alternativeActivities`, igual a
      // qualquer outra atividade alternativa, pra' nao criar uma "prescricao falsa".
      sessions: plan.sessions
        .filter((session) => session.origin !== 'device_extra')
        // 18/12/2026: treino que a aluna fez em OUTRA semana (card movido; programa de origem mantido) nao aparece na semana prescrita, so' na semana feita.
        .filter((session) => {
          if (!session.prescribedDate) return true;
          const offset = session.scheduledDate.getTime() - plan.startDate.getTime();
          return offset > -86_400_000 && offset < 7 * 86_400_000;
        })
        .map((session) => {
          const linked = reconciliation.activeLinkBySessionId.get(session.id);
          return {
            id: session.id,
            day: dayNames[session.weekday] ?? 'Dia',
            date: formatDate(session.scheduledDate),
            isoDate: session.scheduledDate.toISOString().slice(0, 10),
            // 22/11/2026: dia em que a IA prescreveu, so' quando a data realizada o moveu (o cartao mostra "prescrito para DD/MM")
            prescribedIsoDate: session.prescribedDate ? session.prescribedDate.toISOString().slice(0, 10) : null,
            movedFrom: movedInfo(session.dateChanges, session.scheduledDate.toISOString().slice(0, 10)),
            title: session.title,
            detail: [structureDurationLabel(session.structure, session.durationMin), session.intensityZone, runPaceHeaderLabel(session.structure, session.paceMinSec)]
              .filter(Boolean)
              .join(' - '),
            modality: session.modality,
            zone: session.intensityZone ?? '',
            durationMin: session.durationMin,
            distanceKm: session.distanceKm,
            structure: session.structure,
            // 10/12/2026: tempo estimado do treino de forca montado (null quando nao da' para contar).
            estimatedStrengthMin: estimateStrengthMinutes((session.structure as { type?: string; exercises?: unknown } | null)?.type === 'strength' ? (session.structure as { exercises?: unknown }).exercises : null),
            // Campo unico de texto explicativo — antes existia "recommendations" separado, removido
            // em 07/08. Sessoes antigas que ainda tem algo la (dado historico, nao apagado do banco)
            // continuam aparecendo, so que juntas com notes num unico texto pro aluno.
            notes: [session.notes, session.recommendations].filter(Boolean).join(' '),
            routineMismatchNote: session.routineMismatchNote,
            // Atividade objetiva (ActivityLog, via SessionExecutionLink ATIVO) correspondente a
            // esta prescricao — null quando ainda nao ha' correspondencia identificada. NUNCA
            // confundir com `completion` (feedback subjetivo/manual, fonte separada por design —
            // ver cabecalho de session-execution-link.service.ts). Correspondencia nao exige
            // execucao perfeita: distancia/duracao podem diferir da prescricao sem que isso
            // signifique "nao aderiu" — a UI deve mostrar prescrito x realizado, nunca um veredito.
            realized: linked
              ? {
                  activityLogId: linked.activityLog.id,
                  provider: linked.activityLog.provider,
                  startedAt: linked.activityLog.startedAt,
                  distanceKm: linked.activityLog.distanceMeters != null ? linked.activityLog.distanceMeters / 1000 : null,
                  durationMin: linked.activityLog.durationSec != null ? linked.activityLog.durationSec / 60 : null,
                  avgPaceSecondsKm: linked.activityLog.avgPaceSecondsKm,
                  avgHeartRateBpm: linked.activityLog.avgHeartRateBpm,
                  maxHeartRateBpm: linked.activityLog.maxHeartRateBpm,
                  cadenceAvg: linked.activityLog.cadenceAvg,
                }
              : null,
            completion: this.mapCompletion(session.completion),
          };
        }),
      // Atividades 'alternative' (nao correspondem a nenhuma prescricao) — tanto as ja'
      // materializadas como TrainingSession sintetica 'device_extra' (reaproveita os dados ja'
      // copiados pro completion na materializacao) quanto as ainda nao materializadas (lidas
      // direto do ActivityLog pelo motor de reconciliacao). Nunca desaparecem so' por nao terem
      // prescricao correspondente — aparecem como card independente.
      //
      // Feedback de Atividade Alternativa (02/10/2026): reusa INTEGRALMENTE o mesmo
      // WorkoutCompletion/endpoint/formulario V3 das sessoes normais — a sessao sintetica
      // 'device_extra' E' uma TrainingSession de verdade (so' nao e' prescricao real), entao seu
      // `completion` sai no MESMO formato de `sessions[].completion` (ver mapCompletion). sessionId
      // e' o que o mobile usa em POST /workout-completions pra salvar/reabrir o feedback;
      // hasFeedback distingue "so' tem o completion-stub criado na materializacao" (perceivedEffort
      // ainda null) de "aluno ja' respondeu de verdade".
      alternativeActivities: [
        ...plan.sessions
          .filter((session) => {
            if (session.origin !== 'device_extra') return false;
            // 16/12/2026: atividade antiga presa a este programa (ex.: maratona de junho) so' aparece na semana dela.
            if (!belongsToPlanWeek(session, plan.startDate)) return false;
            // Dedup (cenario K): se esta MESMA atividade foi posteriormente vinculada (ATIVA) a
            // uma prescricao real, ela agora e' 'corresponding' em outro lugar — a sessao sintetica
            // orfa nunca mais e' mostrada como alternativa (evita duas entradas contraditorias pra
            // mesma ActivityLog). O dado/feedback em si NAO e' apagado nem migrado automaticamente
            // aqui — fica preservado no banco, so' deixa de aparecer nesta lista. Migrar de fato
            // pra' dentro da sessao corresponding exigiria mexer no Motor de Reconciliacao,
            // deliberadamente fora do escopo desta tarefa.
            const structureObj = session.structure as { activityLogId?: string } | null;
            return !structureObj?.activityLogId || !linkedActivityIds.has(structureObj.activityLogId);
          })
          .map((session) => {
            const structureObj = session.structure as { provider?: string; activityLogId?: string } | null;
            const distanceKm = session.completion?.distanceKm ?? null;
            const durationMin = session.completion?.durationMin ?? null;
            return {
              activityLogId: structureObj?.activityLogId ?? null,
              provider: structureObj?.provider ?? null,
              bikeKind: (structureObj?.activityLogId ? reconciliation.bikeKindByActivityId?.[structureObj.activityLogId] : null) ?? null,
              beachTennis: Boolean(structureObj?.activityLogId && reconciliation.beachTennisActivityIds?.includes(structureObj.activityLogId)),
              sport: (structureObj?.activityLogId ? reconciliation.sportByActivityId?.[structureObj.activityLogId] : null) ?? null,
              modality: session.modality,
              // scheduledDate ja' e' o dia local correto (startOfLocalDay na materializacao).
              isoDate: session.scheduledDate.toISOString().slice(0, 10),
              startedAt: session.completion?.completedAt ?? session.scheduledDate,
              distanceKm,
              durationMin,
              avgPaceSecondsKm: session.completion?.avgPaceSecondsKm ?? (distanceKm && distanceKm > 0 && durationMin != null ? Math.round((durationMin * 60) / distanceKm) : null),
              avgHeartRateBpm: session.completion?.avgHeartRate ?? null,
              maxHeartRateBpm: session.completion?.maxHeartRate ?? null,
              ...((structureObj?.activityLogId && reconciliation.metricsByActivityId?.[structureObj.activityLogId]) || {}),
              sessionId: session.id,
              hasFeedback: session.completion?.perceivedEffort != null || session.completion?.feedbackSkippedAt != null,
              completion: this.mapCompletion(session.completion),
            };
          }),
        ...reconciliation.alternativeActivities.map((activity) => ({
          activityLogId: activity.id,
          provider: activity.provider,
          bikeKind: reconciliation.bikeKindByActivityId?.[activity.id] ?? null,
          beachTennis: Boolean(reconciliation.beachTennisActivityIds?.includes(activity.id)),
          sport: reconciliation.sportByActivityId?.[activity.id] ?? null,
          modality: null,
          isoDate: activity.isoDate,
          startedAt: activity.startedAt,
          distanceKm: activity.distanceMeters != null ? activity.distanceMeters / 1000 : null,
          durationMin: activity.durationSec != null ? activity.durationSec / 60 : null,
          avgPaceSecondsKm: activity.avgPaceSecondsKm,
          avgHeartRateBpm: activity.avgHeartRateBpm,
          maxHeartRateBpm: activity.maxHeartRateBpm,
          ...(reconciliation.metricsByActivityId?.[activity.id] ?? {}),
          // Ainda nao materializada — nenhum WorkoutCompletion existe pra ela ainda. O mobile usa
          // activityLogId pra chamar POST /me/activity-reconciliation/:activityLogId/materialize,
          // que cria a sessao sintetica (idempotente) e so' entao ela passa a sair no branch acima.
          sessionId: null,
          hasFeedback: false,
          completion: null,
        })),
      ],
      // Atividades 'ambiguous' com candidatos pendentes — motor ja' sabe quais prescricoes sao
      // plausiveis, so' nao tem evidencia suficiente pra escolher sozinho (ver PASSO E/F do motor
      // de reconciliacao). linkId e' o que o aluno usa em POST /me/activity-reconciliation/:linkId/confirm.
      pendingActivities: reconciliation.pendingActivities.map(({ activityLog, candidates }) => ({
        activityLogId: activityLog.id,
        provider: activityLog.provider,
        isoDate: activityLog.isoDate,
        startedAt: activityLog.startedAt,
        distanceKm: activityLog.distanceMeters != null ? activityLog.distanceMeters / 1000 : null,
        durationMin: activityLog.durationSec != null ? activityLog.durationSec / 60 : null,
        candidates: [
          ...candidates.map((c) => ({
            linkId: c.linkId,
            trainingSessionId: c.trainingSessionId,
            sessionTitle: c.sessionTitle,
            sessionModality: c.sessionModality,
            sessionDate: c.sessionDate,
          })),
          // Resposta NAO como ultima opcao do MESMO cartao: o app antigo a mostra como "Foi este: nenhum destes — foi um treino extra" e a envia ao mesmo endpoint de confirmacao.
          { linkId: `${EXTRA_ANSWER_LINK_PREFIX}${activityLog.id}`, trainingSessionId: '', sessionTitle: 'nenhum destes — foi um treino extra', sessionModality: 'extra', sessionDate: activityLog.isoDate },
        ],
      })),
    };
  }
}

export function hasSubscriptionAccess(status: string) {
  return status === 'active' || status === 'manual_active' || status === 'grace';
}

// 24/09: mesmo criterio de deteccao de cliente v2 usado em workout-completions.service.ts
// (isV2Client) — reconhece pela presenca de qualquer campo que so existe no questionario novo.
function isExtraSessionV2(input: {
  sleepDurationCategory?: string | null;
  sleepScheduleIrregularity?: number | null;
  sleepInterruption?: number | null;
  sleepDifficulty?: number | null;
  preMentalFatigue?: number | null;
  executionVsPrescribed?: number | null;
  postPhysicalFatigue?: number | null;
  postMentalFatigue?: number | null;
  emotionalExperienceDuring?: number | null;
  mentalStateChangePrePost?: number | null;
}): boolean {
  return (
    input.sleepDurationCategory != null ||
    input.sleepScheduleIrregularity != null ||
    input.sleepInterruption != null ||
    input.sleepDifficulty != null ||
    input.preMentalFatigue != null ||
    input.executionVsPrescribed != null ||
    input.postPhysicalFatigue != null ||
    input.postMentalFatigue != null ||
    input.emotionalExperienceDuring != null ||
    input.mentalStateChangePrePost != null
  );
}

// hasSubscriptionAccess precisa ser passado explicitamente por quem chama (nao calculado aqui)
// porque um aluno que JA pagou pode ter a entrevista reaberta (auto-correcao do proprio aluno,
// ou reabertura pelo treinador) sem deixar de ser assinante — sem esse dado, o app mostrava o
// cartao de "Ativar assinatura" pra ela de novo, incondicionalmente, mesmo ja sendo assinante
// ativa. Isso ja causou um relato real de aluna dizendo que o app "mostra que ela nao pagou".
function onboardingRequiredPlan(hasSubscriptionAccess: boolean) {
  return {
    id: 'onboarding-required',
    name: 'Entrevista inicial',
    goal: '',
    startDate: startOfWeek(new Date()),
    endDate: addDays(startOfWeek(new Date()), 6),
    recommendation: null,
    requiresOnboarding: true,
    requiresTest: false,
    locked: false,
    hasSubscriptionAccess,
    sessions: [],
  };
}

const DEFAULT_PACE_SECONDS_PER_KM = 420;

const QUALITATIVE_PACE_SECONDS: Record<string, number> = {
  muito_leve: 450,
  leve: 420,
  moderado: 390,
  forte: 360,
  muito_forte: 330,
};

function numericAnswer(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value > 0 ? value : null;
  if (typeof value === 'string') {
    const normalized = Number(value.replace(',', '.'));
    if (Number.isFinite(normalized) && normalized > 0) return normalized;
  }
  return null;
}

// A entrevista pergunta a maior distancia recente em faixas (opcao de marcar, nao numero
// digitado). Para o calculo de equivalencia de pace ainda precisamos de um km representativo,
// entao usamos o meio de cada faixa como estimativa.
const DISTANCE_BUCKET_MIDPOINT_KM: Record<string, number> = {
  '1_3': 2, '3_5': 4, '5_8': 6.5, '8_10': 9, '10_15': 12.5, '15_21': 18, '21_30': 25.5, '30_42': 36, '42_plus': 45,
};

function distanceBucketToKm(value: unknown): number | null {
  if (typeof value === 'string' && value in DISTANCE_BUCKET_MIDPOINT_KM) return DISTANCE_BUCKET_MIDPOINT_KM[value];
  return numericAnswer(value);
}

function estimatePaceFromAnswers(answers: Record<string, unknown>): { paceSecondsPerKm: number; source: 'self_report_5k' | 'qualitative' } | null {
  if (isCurrentlyRunning(answers)) {
    const distanceKm = distanceBucketToKm(answers.longest_distance);
    const distanceSeconds = parseMmSsToSeconds(answers.longest_distance_recent_time);
    if (distanceKm && distanceSeconds) {
      const threeKmEquivalentSeconds = distanceSeconds * Math.pow(3 / distanceKm, 1.06);
      return { paceSecondsPerKm: Math.round(threeKmEquivalentSeconds / 3), source: 'self_report_5k' };
    }
  }

  const rating = typeof answers.fitness_self_rating === 'string' ? answers.fitness_self_rating : null;
  if (rating && rating in QUALITATIVE_PACE_SECONDS) {
    return { paceSecondsPerKm: QUALITATIVE_PACE_SECONDS[rating], source: 'qualitative' };
  }

  return null;
}

function composeRecommendation(paceSource: 'test' | 'self_report_5k' | 'qualitative' | 'default', recommendation: string, runningRemovedForPain = false) {
  // 08/09: teste de 3km suspenso pelo treinador — as mensagens que pediam o teste ao aluno
  // foram removidas daqui. Nenhum texto visivel ao aluno deve mencionar o teste de 3km.
  // (Ordem original de suspensao: 2026-07-28; reconfirmada 09/08 e 08/09.)
  const note: string | null = null;
  void paceSource; // usado apenas internamente pelo chamador para logar a fonte de pace

  const painNote = runningRemovedForPain ? PAIN_WALK_STUDENT_NOTE : null;

  return [painNote, note, recommendation].filter(Boolean).join('\n\n');
}

function pickModality(modalities: string[], fallback: string) {
  if (modalities.includes(fallback)) {
    return fallback;
  }

  return modalities[0] ?? fallback;
}

export function startOfWeek(date: Date) {
  const parts = saoPauloDateParts(date);
  const start = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  const day = start.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  start.setUTCDate(start.getUTCDate() + diff);
  return start;
}

export function todayInSaoPaulo() {
  const parts = saoPauloDateParts(new Date());
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
}

export const FIRST_PLAN_NEXT_WEEK_NOTICE = 'Nesta semana não há mais dias de treino na sua rotina. Já liberamos os treinos da próxima semana.';

/**
 * Opcoes da PRIMEIRA prescricao (regra de Elton, 12/12/2026). Hoje entra, salvo se o aluno respondeu que nao. De domingo 12h em diante vale a regra de
 * sempre (semana seguinte). Sem mais dia de treino na semana, a geracao pula sozinha para a seguinte — unica excecao a liberacao de domingo.
 */
export function firstPlanGenerationOptions(now: Date, includeToday?: boolean) {
  const { weekday, hour } = saoPauloWeekdayAndHour(now);
  if (weekday === 0 && hour >= WEEKLY_RELEASE_HOUR) return { firstPlan: true, allowToday: false, generateFrom: null };
  const allowToday = includeToday !== false;
  const today = new Date(now.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }));
  return { firstPlan: true, allowToday, generateFrom: addDays(today, allowToday ? 0 : 1).toISOString().slice(0, 10) };
}

/**
 * Janela da "semana atual" da tela principal (regra aprovada por Elton em 01/11/2026). Funcao pura, sempre no horario de Brasilia (America/Sao_Paulo):
 *  - de segunda 00h ate domingo 11h59: a semana do calendario (ou a seguinte, se ja foi gerada antes da hora);
 *  - de DOMINGO 12h (WEEKLY_RELEASE_HOUR) em diante: so' a SEMANA SEGUINTE (gerada, ou "nao gerada" -> o app mostra o botao). A semana que acabou fica em "Anterior".
 * `getWeekByOffset` ja usava a mesma rolagem para os outros deslocamentos; assim o deslocamento 0 e os demais ficam na mesma numeracao (Anterior = semana que acabou, 0 = seguinte, +1 = a depois).
 */
export function currentWeekWindow(now: Date) {
  const { weekday, hour } = saoPauloWeekdayAndHour(now);
  const weekStart = startOfWeek(now);
  const nextWeekStart = addDays(weekStart, 7);
  const rolledPastRelease = weekday === 0 && hour >= WEEKLY_RELEASE_HOUR;
  return {
    weekStart,
    rolledPastRelease,
    searchStarts: rolledPastRelease ? [nextWeekStart] : [weekStart, nextWeekStart],
    shownStart: rolledPastRelease ? nextWeekStart : weekStart,
  };
}

function saoPauloDateParts(date: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return { year: value('year'), month: value('month'), day: value('day') };
}

export function saoPauloWeekdayAndHour(date: Date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo', weekday: 'short', hour: '2-digit', hour12: false,
  }).formatToParts(date);
  const weekdayShort = parts.find((part) => part.type === 'weekday')?.value ?? '';
  const hour = Number(parts.find((part) => part.type === 'hour')?.value ?? '0') % 24;
  const weekdayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return { weekday: weekdayMap[weekdayShort] ?? -1, hour };
}

function saoPauloDateTime(date: Date) {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'medium', hour12: false,
  }).format(date);
}

export function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

/**
 * Regra canonica do rollover de semana (auditoria 27/09/2026, caso Roberta Kemp). Sao 4 sinais
 * independentes que decidem "a proxima geracao e' a semana QUE VEM, nao a atual":
 * - hasFutureDayThisWeek: ainda sobra dia de rotina no futuro dentro da semana atual (se sim,
 *   NUNCA rola — ainda faz sentido mexer nesta semana).
 * - hasReferenceDateOverride: chamada explicita com uma semana-alvo especifica (cron de domingo
 *   19h, "gerar semana seguinte") — nunca recalcula rollover, a semana ja foi escolhida por quem
 *   chamou.
 * - hasActivePlan: aluno sem nenhum plano ativo (primeira geracao) sempre rola pra frente quando
 *   nao sobra dia futuro, independente do dia da semana.
 * - isPastWeeklyRelease: domingo (weekday=0) as WEEKLY_RELEASE_HOUR (meio-dia) ou depois, no fuso
 *   de Sao Paulo — o UNICO gatilho de rollover pra quem JA TEM plano ativo.
 * Retorna true SOMENTE quando a semana sendo gerada e' a SEGUINTE a semana que contem "hoje" — a
 * partir dai, weekStart = addDays(initialWeekStart, 7) e QUALQUER logica que dependa de "hoje"
 * pertencer a essa semana (ex: migrar sessao de hoje ja executada) deixa de se aplicar.
 */
export function computeShouldRollToNextWeek(params: {
  hasFutureDayThisWeek: boolean;
  hasReferenceDateOverride: boolean;
  hasActivePlan: boolean;
  isPastWeeklyRelease: boolean;
}): boolean {
  return (
    !params.hasFutureDayThisWeek &&
    !params.hasReferenceDateOverride &&
    (!params.hasActivePlan || params.isPastWeeklyRelease)
  );
}

/**
 * "Hoje pertence a semana que esta sendo gerada?" (auditoria 27/09/2026). Quando NAO pertence
 * (rollover de antecipacao pra semana seguinte), nenhuma sessao "de hoje/ja passada" pode ser
 * migrada do plano antigo pro novo — nao existe nenhuma sessao de hoje pertencente a uma semana
 * que ainda nem comecou. BUG REAL CORRIGIDO aqui: a migracao de sessoes rodava mesmo durante o
 * rollover, reparentando pro plano novo uma sessao (ex: domingo ja executado) que pertencia
 * inteiramente a semana anterior — violando a invariante weekStart <= sessionDate <= weekEnd.
 */
export function shouldMigrateTodaySessionsToNewPlan(params: { hasActivePlan: boolean; shouldRollToNextWeek: boolean }): boolean {
  return params.hasActivePlan && !params.shouldRollToNextWeek;
}

/**
 * Restrição objetiva da rotina (auditoria 27/09/2026, item 8 do pedido): a modalidade dada está
 * disponível NAQUELE dia específico, segundo a rotina vigente? A IA decide O QUE prescrever
 * dentro do que é possível; esta função é o que garante a possibilidade em si, de forma
 * determinística — nunca depende só do prompt lembrar da regra.
 */
// A sessao prescrita ainda cabe na rotina vigente? Mesmo dia da semana e modalidade disponivel (qualquer modalidade de corrida vale para sessao de corrida).
export function sessionStillInRoutine(activeDays: Array<{ weekday: number; modalities: string[] }>, session: { weekday: number; modality: string }): boolean {
  const runLike = isRunningModality(session.modality);
  return activeDays.some((day) => day.weekday === session.weekday && (runLike ? day.modalities.some((modality) => isRunningModality(modality)) : day.modalities.includes(session.modality)));
}

export function isModalityAllowedOnWeekday(
  availableDays: Array<{ weekday: number; modalities: string[] }>,
  weekday: number,
  modality: string,
): boolean {
  return availableDays.some((d) => d.weekday === weekday && d.modalities.includes(modality));
}

export function weekdayOffsetFromMonday(weekday: number) {
  return weekday === 0 ? 6 : weekday - 1;
}

// Extraido de generateWeek/shouldDelayFirstGenerationToSunday (antes duplicado) — usado tambem
// por generateCurrentWeekOnDemand: verdadeiro se algum dia disponivel da semana (a partir de
// weekStart) ainda esta no futuro em relacao a hoje. Quando falso, quem chama deve rolar pra
// semana seguinte em vez de gerar a atual (ex: domingo, quando nenhum dia desta semana resta).
export function anyAvailableDayIsFuture(availableDays: Array<{ weekday: number }>, weekStart: Date, today: Date): boolean {
  return availableDays.some((day) => addDays(weekStart, weekdayOffsetFromMonday(day.weekday)).getTime() > today.getTime());
}

// Correcao definitiva do ciclo de vida da prescricao (25/09/2026, secao 5 do fechamento do Passo
// 2): prova/evento cadastrado e' uma excecao explicita a indisponibilidade habitual daquele dia —
// "Elton nao treina domingo, mas se tem prova cadastrada nesse domingo especifico, o dia precisa
// ficar disponivel pra IA prescrever a sessao da prova". So' injeta o weekday quando ele NAO ja
// esta na rotina (rotina normal sempre tem prioridade sobre esta injecao); nunca remove nem
// modifica um dia que ja existia. So' vale pra semana que contem a data da prova — na semana
// seguinte, sem prova, o dia volta a nao ser elegivel automaticamente (nada fica "lembrado").
export function injectTargetRaceDays<T extends { weekday: number; modalities: string[]; availableMin?: number | null; noTraining?: boolean }>(
  availableDays: T[],
  targetRaces: Array<{ raceDate: Date }>,
  weekStart: Date,
): T[] {
  const existingWeekdays = new Set(availableDays.map((d) => d.weekday));
  const weekEnd = addDays(weekStart, 6);
  const injected: T[] = [];
  for (const race of targetRaces) {
    const weekday = race.raceDate.getUTCDay();
    if (existingWeekdays.has(weekday)) continue; // rotina ja cobre esse dia — nada a injetar
    if (race.raceDate.getTime() < weekStart.getTime() || race.raceDate.getTime() > weekEnd.getTime()) continue;
    existingWeekdays.add(weekday); // evita duplicar se 2 provas caissem no mesmo weekday (raro)
    // 19/11/2026 (Elton): o dia da prova NAO tem limite de tempo da rotina (antes: 180 min fixos; uma ultra passava disso). Tempo e ritmo vem da propria prova (pace alvo do aluno); o dia fica marcado como raceDay e nao entra nos dias de corrida oferecidos a IA.
    injected.push({ weekday, modalities: ['corrida'], availableMin: null, noTraining: false, raceDay: true } as unknown as T);
  }
  return injected.length ? [...availableDays, ...injected] : availableDays;
}

const WEEKDAY_LABELS = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
function weekdayLabel(weekday: number) {
  return WEEKDAY_LABELS[weekday] ?? String(weekday);
}

function isRunningModality(modality: string) {
  return modality === 'corrida' || modality === 'esteira';
}

// Titulo da sessao passa a ser SEMPRE o nome fixo da modalidade — nao e mais texto livre da IA
// (pedido explicito do treinador 03/08: nada de titulos "criativos" tipo "treino de forca de
// tornozelo", so os 3 nomes abaixo, sempre). A IA pode ate continuar escrevendo um titulo no
// campo bruto da decisao, mas ele e sempre substituido por este valor fixo ao montar a sessao.
function fixedModalityTitle(modality: string): string {
  if (modality === 'fortalecimento_corredores') return 'Fortalecimento para corredores';
  if (modality === 'forca') return 'Musculação';
  return 'Corrida';
}

// Mesma chave usada em WeeklyMethodologyDecision.sessionMismatches (ver prescription-agent.service.ts
// validateSessions/validateStrengthSessions) — qualquer sessao de corrida (corrida ou esteira) usa
// a chave fixa "weekday:corrida", forca/fortalecimento usam "weekday:modalidade real".
function mismatchKeyFor(weekday: number, modality: string): string {
  return isRunningModality(modality) ? `${weekday}:corrida` : `${weekday}:${modality}`;
}

interface AvailableDay {
  weekday: number;
  modalities: string[];
  availableMin?: number | null;
  modalityDurations?: unknown;
}

function jsonObject(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function structureDurationLabel(structure: unknown, durationMin: number | null) {
  const value = jsonObject(structure).durationRange;
  if (typeof value === 'string' && value) return `Tempo ${collapseEqualRange(value)}`;
  return durationMin ? `${durationMin} min` : null;
}

function toInputJson(value: unknown) {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

function numericValue(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function nullableNumericValue(value: unknown) {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}
function normalizeModalityDurations(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return undefined;
  }

  return Object.entries(value).sort(([left], [right]) => left.localeCompare(right)).reduce<Record<string, number>>((acc, [key, duration]) => {
    const parsedDuration = Number(duration);
    if (Number.isFinite(parsedDuration) && parsedDuration > 0) {
      acc[key] = parsedDuration;
    }
    return acc;
  }, {});
}

export function planMatchesRoutine(inputSnapshot: unknown, revision: number, availability: Array<{ weekday: number; modalities: string[]; availableMin: number | null; modalityDurations: unknown }>) {
  // Plano gerado com revisao registrada: vale a comparacao de revisao (qualquer gravacao posterior da rotina a incrementa).
  const snapshotRevision = inputSnapshot && typeof inputSnapshot === 'object' ? (inputSnapshot as { routineRevision?: unknown }).routineRevision : undefined;
  if (typeof snapshotRevision === 'number') return snapshotRevision === revision;

  // Plano antigo (sem revisao): compara a agenda. NAO existe mais excecao para planos gerados com override de cliente — o override deixou de existir.
  const snapshotAvailability = readSnapshotAvailability(inputSnapshot);
  if (!snapshotAvailability) {
    return false;
  }

  return JSON.stringify(snapshotAvailability) === JSON.stringify(availabilitySignature(availability));
}

const PAIN_TIER_SEVERITY: Record<string, number> = { normal: 0, reduced: 1, remove_running: 2 };

// So considera "piorou" (nunca "melhorou") de proposito: uma dor que sumiu nao justifica
// interromper o aluno no meio da semana com um treino recalculado, mas uma dor nova/pior sim.
function planPainTierIsStale(inputSnapshot: unknown, currentTier: string): boolean {
  const snapshotTier =
    inputSnapshot && typeof inputSnapshot === 'object' && typeof (inputSnapshot as { painTier?: unknown }).painTier === 'string'
      ? ((inputSnapshot as { painTier: string }).painTier)
      : 'normal';
  return (PAIN_TIER_SEVERITY[currentTier] ?? 0) > (PAIN_TIER_SEVERITY[snapshotTier] ?? 0);
}

function planMatchesLatestTest(inputSnapshot: unknown, latestTestId: string | null) {
  if (!inputSnapshot || typeof inputSnapshot !== 'object') {
    return latestTestId === null;
  }

  const snapshotTestId = (inputSnapshot as { latestTestId?: unknown }).latestTestId;
  return (typeof snapshotTestId === 'string' ? snapshotTestId : null) === latestTestId;
}

function readSnapshotAvailability(inputSnapshot: unknown) {
  if (!inputSnapshot || typeof inputSnapshot !== 'object' || !('availabilityDays' in inputSnapshot)) {
    return null;
  }

  const availabilityDays = (inputSnapshot as { availabilityDays?: unknown }).availabilityDays;
  if (!Array.isArray(availabilityDays)) {
    return null;
  }

  return availabilityDays
    .map((day) => {
      if (!day || typeof day !== 'object') {
        return null;
      }
      const item = day as { weekday?: unknown; modalities?: unknown; availableMin?: unknown; modalityDurations?: unknown };
      return {
        weekday: Number(item.weekday),
        modalities: Array.isArray(item.modalities) ? [...item.modalities].map(String).sort() : [],
        availableMin: Number(item.availableMin ?? 0),
        modalityDurations: normalizeModalityDurations(item.modalityDurations) ?? {},
      };
    })
    .filter((day): day is { weekday: number; modalities: string[]; availableMin: number; modalityDurations: Record<string, number> } => Boolean(day))
    .sort((left, right) => left.weekday - right.weekday);
}

function availabilitySignature(availability: Array<{ weekday: number; modalities: string[]; availableMin: number | null; modalityDurations: unknown }>) {
  return availability
    .map((day) => ({
      weekday: day.weekday,
      modalities: [...day.modalities].sort(),
      availableMin: day.availableMin ?? 0,
      modalityDurations: normalizeModalityDurations(day.modalityDurations) ?? {},
    }))
    .sort((left, right) => left.weekday - right.weekday);
}

function formatDate(date: Date) {
  return `${date.getUTCDate().toString().padStart(2, '0')}/${(date.getUTCMonth() + 1).toString().padStart(2, '0')}`;
}

function formatPace(secondsPerKm: number) {
  const minutes = Math.floor(secondsPerKm / 60);
  const seconds = secondsPerKm % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}/km`;
}

function roundDistance(value: number) {
  return Number((Math.round(value * 10) / 10).toFixed(1));
}

function formatElapsedRange(minimumSeconds: number, maximumSeconds: number) {
  return `${formatElapsed(minimumSeconds)} a ${formatElapsed(maximumSeconds)}`;
}

function formatElapsed(totalSeconds: number) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
    : `${minutes}:${String(seconds).padStart(2, '0')}`;
}

// ---------------------------------------------------------------------------
// Helpers para addStudentExtraSession / getStudentHistory
// ---------------------------------------------------------------------------

export interface HistorySessionSummary {
  id: string;
  date: string;       // 'YYYY-MM-DD'
  weekday: number;    // 0=Dom … 6=Sab
  modality: string;
  title: string;
  completionStatus: 'done' | 'adjusted' | 'missed' | null;
  completedDistanceKm: number | null;
  isExtra: boolean;
  // Execucao objetiva (ActivityLog + vinculo ativo, ou atividade alternativa) — independe do feedback.
  executionStatus: 'realized' | null;
  feedbackPending: boolean;
  // Atividade realizada sem prescricao correspondente: existe no historico, nao cumpre prescricao.
  isAlternativeActivity: boolean;
}

export interface HistoryWeek {
  weekStart: string;  // 'YYYY-MM-DD' (segunda-feira)
  weekLabel: string;  // ex: '31 ago.–6 set.'
  totalKmDone: number;
  sessions: HistorySessionSummary[];
}

// getWeekStartFromDate: regra unica de semana em common/weekly-volume.ts.

/** Formata o label da semana em PT-BR (ex: '31 ago.–6 set.') */
function formatWeekLabel(weekStart: string): string {
  const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const start = new Date(weekStart + 'T12:00:00Z');
  const end = new Date(weekStart + 'T12:00:00Z');
  end.setUTCDate(end.getUTCDate() + 6);
  const sd = start.getUTCDate();
  const ed = end.getUTCDate();
  const sm = MONTHS[start.getUTCMonth()];
  const em = MONTHS[end.getUTCMonth()];
  // Ano so' quando nao e' o atual: com o historico importado ha' varias semanas "6-12 jul.".
  const year = start.getUTCFullYear() === new Date().getUTCFullYear() ? '' : ` ${start.getUTCFullYear()}`;
  return start.getUTCMonth() === end.getUTCMonth()
    ? `${sd}–${ed} ${em}.${year}`
    : `${sd} ${sm}.–${ed} ${em}.${year}`;
}

/**
 * Calcula o weekOffset de uma data relativa a hoje (BR).
 * Negativo = semana passada, 0 = semana atual.
 */
function computeWeekOffset(dateStr: string, today: Date): number {
  const currentWS = new Date(getWeekStartFromDate(today));
  const targetWS = new Date(getWeekStartFromDate(new Date(dateStr + 'T12:00:00Z')));
  const diffMs = targetWS.getTime() - currentWS.getTime();
  return Math.round(diffMs / (7 * 24 * 60 * 60 * 1000));
}

