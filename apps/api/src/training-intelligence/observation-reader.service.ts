import { missingWeekStarts } from './zero-weeks';
import { pairPendingWithFeedback } from '../activity-execution/session-validity';
import { activityLocalDate } from '../common/local-date';
// ObservationReaderService — le as tabelas ja existentes (WorkoutCompletion, WeeklyCheckIn) e as
// apresenta como uma representacao UNIFORME de observacao, sem criar tabela nova nem copiar dado
// bruto pra outro lugar (ver auditoria aprovada, itens "NAO FAZER AGORA").
//
// Regras que este arquivo tem que respeitar (ver CAMADA_MATEMATICA_LONGITUDINAL.md e a auditoria):
// - Missing nunca vira zero: um campo null simplesmente nao gera Observation.
// - Sessao-fantasma (sessao de plano arquivado sem completion) e' excluida com a MESMA regra ja
//   usada em evolution/evolution-metric.service.ts — nao inventa uma segunda interpretacao.
// - Sessao extra (criada pelo proprio aluno) so' e' excluida quando VariableDefinition.excludeExtraSessions
//   diz que deve ser (ver variable-registry.ts) — nao exclui por padrao.
// - Nunca mistura silenciosamente duas versoes de instrumento semanticamente diferentes: toda
//   observacao carrega instrumentVersion, e o consumidor (endpoint) decide o que fazer com isso.
// - Sempre e' possivel voltar ao registro original (sessionId/checkinId ficam no context).

import { aiActivityWhere, aiBlockedProviders, isHealthBlockedForAi } from '../ai-governance/ai-scope';
import { resolveExplicitOverride } from '../activity-execution/athlete-primary-source';
import { sleepSessionRoles, sourceKeyOf } from './wearable-source';
import { shiftScoreOf, sleepClockDeviations } from './sleep-clock';
import { pickCanonicalPerEvent } from '../activity-execution/canonical-observation';
import { canonicalModality, isRunModality } from '../activity-execution/canonical-modality';

// Modalidade para agrupar/exibir observacoes: sempre o vocabulario canonico (nunca o enum bruto do provedor).
export function modalityForDisplay(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  return canonicalModality(raw) ?? 'outra';
}
import { findStaleAnalysisRowIds } from '../activity-execution/analysis-validity';
import { scheduleStaleHeal } from '../activity-execution/analysis-recompute';
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TRAINING_INTELLIGENCE_DATA_CUTOFF } from '../common/training-history-policy';
import { SATISFACTION_SCORE } from '../workout-completions/workout-completions.service';
import { EvolutionMetricService } from '../evolution/evolution-metric.service';
import type { EvolutionSeries } from '../evolution/evolution.types';
import { MathLayerService, SeriesPoint } from './math-layer.service';
import { getVariableDefinition, InstrumentVersionSpec, VariableDefinition, VariableSource } from './variable-registry';
import { EXECUTION_ANALYSIS_VERSION, intensityBasisOf, RunExecutionAnalysis } from '../activity-execution/execution-analysis';
import { loadInputRows } from '../coach/training-load-rows';
import { LOAD_GROUPS, classifySessions, modalityGroup, weekStartOf } from '../coach/training-load';
import { SESSION_DURATION_VARIABLE_ID, WEEKLY_INTERNAL_LOAD_VARIABLE_ID } from './internal-load';
import { MONOTONY_VARIABLE_ID, STRAIN_VARIABLE_ID, weeklyMonotony } from './monotony-strain';
import { HR_DECOUPLING_CATEGORIES, HR_DECOUPLING_REASON_TEXT, HrDecouplingCategory, HrDecouplingExclusionReason, hrDecouplingVariableId } from './hr-decoupling';
import { ensureHrDecouplings } from './hr-decoupling-store';

export interface HrDecouplingAuditEntry {
  activityLogId: string; startedAt: string; provider: string; sport: string | null; durationSec: number | null; distanceMeters: number | null;
  eligible: boolean; category: HrDecouplingCategory | null; exclusionReason: HrDecouplingExclusionReason | null; exclusionText: string | null;
  decouplingPct: number | null; speedCvPct: number | null; halfDiffPct: number | null;
  meanSpeed1: number | null; meanSpeed2: number | null; meanHr1: number | null; meanHr2: number | null; movingSec: number | null;
  coverageHr1: number | null; coverageHr2: number | null; coverageSpeed1: number | null; coverageSpeed2: number | null;
  validHrSamples: number; validSpeedSamples: number; discardedHrSamples: number; discardedSpeedSamples: number; gapCount: number;
  // Algoritmo versao 2: qualidade (valid / valid_with_caveats / inconclusive) e auditoria dos eventos transitorios de velocidade.
  qualityStatus: string | null; transientEventCount: number | null; transientEventSec: number | null; excludedSec: number | null; excludedPct: number | null; sustainedEventCount: number | null;
}

export interface Observation {
  athleteId: string;
  variableId: string;
  // Auditoria Astra (29/09/2026), item 17: categorica (ex: workout.painFlag) preserva a categoria
  // como string — nunca inventa um mapeamento categoria->numero. So variaveis ordinal_scale/
  // numeric_continuous chegam aqui como number (ver toObservationValue).
  value: number | string;
  timestamp: Date;
  source: VariableSource;
  instrumentVersion: number;
  context: {
    sessionId?: string;
    workoutCompletionId?: string;
    checkinId?: string;
    // 01/10/2026 — presentes quando a observacao vem de um registro compartilhado entre sessoes
    // (ver VariableDefinition.relatedTable), nao de uma sessao/completion especifica.
    nightlySleepLogId?: string;
    stressCheckinId?: string;
    modality?: string;
    scheduledDate?: string;
    isExtra?: boolean;
    flowIntensity?: string;
    // Volume/Aderência/ACWR (26/09/2026) — rastreabilidade de proporções e razões, nunca uma % ou
    // razão sozinha escondendo o tamanho da amostra por trás (itens 9/18 do pedido).
    numerator?: number;
    denominator?: number;
    coveragePercent?: number;
    isPartialWeek?: boolean;
    // Metrica objetiva por atividade (04/10/2026) — rastro ate o ActivityLog de origem.
    activityLogId?: string;
    provider?: string;
    // Saude e recuperacao medidas por relogio (21/10/2026): rastro ate o resumo de origem (sono/HRV/diario) e o dia local que ele informou.
    wearableRecordId?: string;
    calendarDate?: string;
    // 22/10/2026: fonte da medicao (provedor; no Health Connect, tambem o app de origem) e, so' no sono, o papel da sessao dentro da fonte/dia (ver wearable-source.ts).
    sourceKey?: string;
    sessionRole?: 'principal' | 'additional';
    // Carga interna percebida (01/11/2026): os insumos originais ficam em cada observação (PSE, minutos usados, de onde veio a duração e a data).
    rpe?: number;
    minutes?: number;
    durationSource?: string;
    dateSource?: string;
    acuteValue?: number;
    chronicValue?: number;
    acuteWindowDays?: number;
    chronicWindowDays?: number;
    acuteWeeksUsed?: number;
    chronicWeeksUsed?: number;
  };
}

// 01/10/2026 — versao de instrumento reportada para observacoes lidas de um registro compartilhado
// (NightlySleepLog/StressCheckin), nunca de completion.feedbackVersion (que nao existe nesse
// caminho). Deliberadamente distinta de 1/2 — e' um modelo de coleta diferente (por noite/janela,
// nao por sessao), nao so' uma redacao nova da mesma pergunta.
const SHARED_RECORD_INSTRUMENT_VERSION = 3;

type StructureShape = { source?: unknown; type?: unknown };

function isExtraSession(structure: unknown): boolean {
  const obj = typeof structure === 'object' && structure !== null ? (structure as StructureShape) : {};
  return obj.source === 'student' && obj.type === 'extra';
}

/** Extrai o valor bruto de uma observacao a partir da spec de uma versao de instrumento. */
function extractRawValue(
  spec: InstrumentVersionSpec,
  completionRow: Record<string, unknown>,
  detailsJson: Record<string, unknown>,
): unknown {
  if (spec.storageLocation === 'details_json' && spec.detailsKey) {
    return detailsJson[spec.detailsKey];
  }
  if (spec.field) {
    return completionRow[spec.field];
  }
  return undefined;
}

/**
 * Modalidade reservada pro total GLOBAL recombinado de training_load (27/09/2026 — ver
 * training-intelligence-query.service.ts, hasExplicitGlobalTag). NUNCA usar como nome de modalidade
 * real em nenhum outro lugar do sistema.
 */
const TRAINING_LOAD_GLOBAL_TAG = 'global';

/**
 * Semana em andamento (item 27 do pedido de 26/09) — não comparar silenciosamente uma semana
 * completa com uma semana ainda no meio. weekStart é sempre segunda-feira (convenção já usada em
 * EvolutionMetricService); "em andamento" = hoje cai dentro dos 7 dias daquela semana.
 */
function isCurrentPartialWeek(weekStartISO: string): boolean {
  const start = new Date(weekStartISO + 'T00:00:00Z');
  const end = new Date(start.getTime() + 7 * 86400000);
  const now = new Date();
  return now >= start && now < end;
}

function makeTrainingLoadObs(
  athleteId: string,
  variableId: string,
  value: number,
  timestamp: Date,
  context: Observation['context'],
): Observation {
  return { athleteId, variableId, value, timestamp, source: 'weekly_training_load', instrumentVersion: 1, context };
}

/**
 * Converte o valor bruto pro tipo de Observation.value — nao e' mais so "numerico": variavel
 * categorica (ex: workout.painFlag, dataType==='categorical' no VariableRegistry) preserva a
 * categoria como string, sem tentar Number(raw) nela.
 *
 * Auditoria Astra (29/09/2026), item 17 — CAUSA RAIZ do bug real: antes, toNumericValue() fazia
 * Number(raw) pra QUALQUER string, sem olhar dataType. Number("moderado") = NaN, entao
 * Number.isFinite(NaN) e' false e a funcao retornava undefined pra toda categoria de dor que nao
 * fosse dirigida ao caminho de satisfactionElaboracao — o chamador (readWorkoutVariable) trata
 * undefined como "ausencia" (`if (value === undefined) continue`) e simplesmente NAO CRIA a
 * Observation. Resultado: nenhum relato de dor ("leve"/"moderado"/"forte") jamais chegava na
 * Training Intelligence, silenciosamente, sem erro nenhum — nao era so um valor errado, era o
 * dado inteiro desaparecendo antes de qualquer calculo ou contexto pro Treinador.
 * Correcao: olhar definition.dataType ANTES de tentar converter. Categorica preserva a string
 * (nunca vira 0/1/2/3 — isso seria inventar uma escala que o VariableRegistry explicitamente NAO
 * declara pra esta variavel, violando o mesmo principio de "nao usar formula generica no lugar
 * da semantica real do dado"). O consumidor (training-intelligence-query.service.ts) ja tratava
 * categorica como mathApplicable=false e so' usa o valor pra exibicao/rastreabilidade — nunca
 * pra MathLayer — entao string ali e' seguro.
 */
function toObservationValue(definition: VariableDefinition, raw: unknown): number | string | undefined {
  if (raw == null) return undefined; // ausencia — nunca vira zero
  if (definition.dataType === 'categorical') {
    return typeof raw === 'string' && raw.length > 0 ? raw : undefined;
  }
  if (typeof raw === 'number') return raw;
  if (typeof raw === 'string') {
    if (definition.variableId === 'workout.satisfactionElaboracao' && raw in SATISFACTION_SCORE) {
      return SATISFACTION_SCORE[raw];
    }
    const asNumber = Number(raw);
    return Number.isFinite(asNumber) ? asNumber : undefined;
  }
  return undefined;
}

@Injectable()
export class ObservationReaderService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly evolutionMetric: EvolutionMetricService,
    private readonly mathLayer: MathLayerService,
  ) {}

  // Ordem total e deterministica: data e, no mesmo instante (ex.: duas sessoes no mesmo dia), o id do registro de origem. Sem isso o "ultimo"
  // valor de um dia com duas sessoes dependia da ordem devolvida pelo banco.
  // Preferencia EXPLICITA de fonte da aluna (AthletePrimarySource), se houver — usada so' para escolher a serie principal de dados de relogio (ver wearable-source.ts). Falha = sem preferencia.
  async preferredSourceProvider(athleteId: string): Promise<string | null> {
    try {
      return await resolveExplicitOverride(this.prisma as never, athleteId, new Date());
    } catch (error) {
      // Sem preferencia explicita a principal e' escolhida so' por atualidade/cobertura; registrar para nao mudar a serie em silencio.
      console.warn(`Preferencia de fonte indisponivel (athleteId=${athleteId}): ${error instanceof Error ? error.message : error}`);
      return null;
    }
  }

  async getObservations(athleteId: string, variableId: string): Promise<Observation[]> {
    const observations = await this.readObservations(athleteId, variableId);
    const tieBreak = (o: Observation) => o.context.sessionId ?? o.context.workoutCompletionId ?? o.context.checkinId ?? o.context.nightlySleepLogId ?? o.context.stressCheckinId ?? o.context.activityLogId ?? o.context.wearableRecordId ?? '';
    return [...observations].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime() || (tieBreak(a) < tieBreak(b) ? -1 : tieBreak(a) > tieBreak(b) ? 1 : 0));
  }

  private async readObservations(athleteId: string, variableId: string): Promise<Observation[]> {
    const definition = getVariableDefinition(variableId);
    if (!definition) {
      throw new NotFoundException(`Variavel desconhecida no VariableRegistry: ${variableId}`);
    }

    // student_feedback_shared_record (01/10/2026): sono/estresse, que agora podem viver num registro
    // compartilhado entre sessoes — readWorkoutVariable() trata os dois casos (ver relatedTable).
    if (definition.source === 'student_feedback_per_workout' || definition.source === 'student_feedback_shared_record') {
      return this.readWorkoutVariable(athleteId, definition);
    }
    if (definition.source === 'student_menstrual_daily_log') {
      return this.readMenstrualDailyVariable(athleteId, definition);
    }
    if (definition.source === 'student_menstrual_cycle_log') {
      return this.readMenstrualCycleVariable(athleteId, definition);
    }
    if (definition.source === 'weekly_training_load') {
      return this.readTrainingLoadVariable(athleteId, definition);
    }
    if (definition.source === 'internal_load_session') {
      return this.readInternalLoadVariable(athleteId, definition);
    }
    if (definition.source === 'internal_load_weekly' && definition.variableId === WEEKLY_INTERNAL_LOAD_VARIABLE_ID) {
      return this.readWeeklyInternalLoad(athleteId, definition);
    }
    if (definition.source === 'internal_load_weekly' && (definition.variableId === MONOTONY_VARIABLE_ID || definition.variableId === STRAIN_VARIABLE_ID)) {
      return this.readWeeklyMonotony(athleteId, definition);
    }
    if (definition.source === 'session_execution_analysis') {
      return this.readExecutionAnalysisVariable(athleteId, definition);
    }
    if (definition.source === 'activity_objective') {
      return this.readActivityObjectiveVariable(athleteId, definition);
    }
    if (definition.source === 'wearable_health') {
      return this.readWearableHealthVariable(athleteId, definition);
    }
    return this.readCheckinVariable(athleteId, definition);
  }

  // -----------------------------------------------------------------------------------------
  // Feedback por treino (WorkoutCompletion)
  // -----------------------------------------------------------------------------------------

  // 01/10/2026: sono (nightly_sleep_log) e estresse (stress_checkin) deixaram de ser "por sessao" —
  // ver VariableDefinition.relatedTable. Quando a variavel tem relatedTable, a fonte de verdade e'
  // essa tabela compartilhada (uma linha = uma observacao, por construcao — nunca duplica entre
  // sessoes do mesmo dia/janela); so' entram observacoes LEGADAS (completions anteriores a essa
  // migration, sem vinculo com a tabela nova) complementando o historico, nunca os dois pra o MESMO
  // completion. Variaveis sem relatedTable continuam 100% no caminho antigo, inalterado.
  private async readWorkoutVariable(athleteId: string, definition: VariableDefinition): Promise<Observation[]> {
    const observations: Observation[] = [];

    if (definition.relatedTable?.table === 'nightly_sleep_log') {
      const nights = await this.prisma.nightlySleepLog.findMany({
        where: { userId: athleteId },
        orderBy: { nightDate: 'asc' },
      });
      for (const night of nights) {
        const raw = (night as unknown as Record<string, unknown>)[definition.relatedTable.field];
        // Relato de horario de dormir/acordar em escala -3..+3 (derivado da mesma coluna categorica; 15/11/2026).
        const value = definition.variableId === 'workout.bedtimeShiftScore' || definition.variableId === 'workout.wakeTimeShiftScore' ? shiftScoreOf(raw) : toObservationValue(definition, raw);
        if (value === undefined) continue;
        observations.push({
          athleteId,
          variableId: definition.variableId,
          value,
          timestamp: night.nightDate,
          source: definition.source,
          instrumentVersion: SHARED_RECORD_INSTRUMENT_VERSION,
          context: { scheduledDate: night.nightDate.toISOString().slice(0, 10), nightlySleepLogId: night.id },
        });
      }
    } else if (definition.relatedTable?.table === 'stress_checkin') {
      const checkins = await this.prisma.stressCheckin.findMany({
        where: { userId: athleteId },
        orderBy: { respondedAt: 'asc' },
      });
      for (const checkin of checkins) {
        const raw = (checkin as unknown as Record<string, unknown>)[definition.relatedTable.field];
        const value = toObservationValue(definition, raw);
        if (value === undefined) continue;
        observations.push({
          athleteId,
          variableId: definition.variableId,
          value,
          timestamp: checkin.respondedAt,
          source: definition.source,
          instrumentVersion: SHARED_RECORD_INSTRUMENT_VERSION,
          context: { stressCheckinId: checkin.id },
        });
      }
    }

    // Corte de historico contaminado por teste (25/09/2026, fechamento do Passo 2) — mesma fonte
    // que EvolutionMetricService usa (training-history-policy.ts), nunca uma segunda data
    // definida so' aqui. Nao apaga nada do banco, so' nao alimenta Training Intelligence.
    const sessions = await this.prisma.trainingSession.findMany({
      where: { userId: athleteId, scheduledDate: { gte: TRAINING_INTELLIGENCE_DATA_CUTOFF } },
      include: { completion: true, plan: { select: { status: true } } },
      orderBy: { scheduledDate: 'asc' },
    });

    // Mesma regra de sessao-fantasma de evolution-metric.service.ts: so conta sessao de plano
    // ativo, OU qualquer sessao (mesmo de plano ja arquivado) que tenha completion de verdade.
    const relevant = sessions.filter((s) => s.plan?.status === 'active' || s.completion !== null);

    for (const session of relevant) {
      const completion = session.completion;
      if (!completion) continue; // sem feedback registrado — ausencia, nao observacao

      // Este completion ja esta vinculado a um registro compartilhado (sono/estresse) — a
      // observacao de verdade ja foi emitida acima, uma por noite/checkin. Ler a coluna legada do
      // completion aqui duplicaria a MESMA noite/janela.
      if (definition.relatedTable?.table === 'nightly_sleep_log' && completion.nightlySleepLogId) continue;
      if (definition.relatedTable?.table === 'stress_checkin' && completion.stressCheckinId) continue;

      const extra = isExtraSession(session.structure);
      if (definition.excludeExtraSessions && extra) continue;

      const version = completion.feedbackVersion;
      const spec = definition.versions.find((v) => v.version === version);
      if (!spec) continue; // esta variavel nao e' coletada nesta versao de instrumento (ou nao tem equivalente legado)

      const detailsJson =
        typeof completion.details === 'object' && completion.details !== null
          ? (completion.details as Record<string, unknown>)
          : {};

      const raw = extractRawValue(spec, completion as unknown as Record<string, unknown>, detailsJson);
      const value = toObservationValue(definition, raw);
      if (value === undefined) continue; // ausencia — nunca vira zero

      observations.push({
        athleteId,
        variableId: definition.variableId,
        value,
        // 28/09/2026: era completion.completedAt (o instante real do envio do feedback) — inconsistente
        // com TODAS as outras fontes deste arquivo, que sempre ancoram timestamp no dia de calendario
        // a que o dado se refere (weekStartDate, log.date, weekStart+T12:00Z), nunca no momento em que
        // o formulario foi enviado. Aluno que treina num dia e so registra o feedback horas depois
        // (ou virando a noite) fazia o grafico mostrar o ponto no dia ERRADO — bug real reportado pelo
        // treinador (RPE aparecendo em 27/09 sem nenhum treino registrado naquele dia). scheduledDate
        // e' sempre meia-noite UTC representando o dia do treino, imune a fuso horario.
        timestamp: session.scheduledDate,
        source: 'student_feedback_per_workout',
        instrumentVersion: version,
        context: {
          sessionId: session.id,
          workoutCompletionId: completion.id,
          modality: modalityGroup(session.modality),
          scheduledDate: session.scheduledDate.toISOString().slice(0, 10),
          isExtra: extra,
        },
      });
    }

    return observations.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  }

  // -----------------------------------------------------------------------------------------
  // Ciclo menstrual — registro diario (MenstrualDailyLog), 25/09/2026. Sem dimensao de
  // modalidade/sessao (nao vem de treino) — context so carrega flowIntensity, quando presente.
  // -----------------------------------------------------------------------------------------

  private async readMenstrualDailyVariable(athleteId: string, definition: VariableDefinition): Promise<Observation[]> {
    const logs = await this.prisma.menstrualDailyLog.findMany({
      where: { userId: athleteId },
      orderBy: { date: 'asc' },
    });

    const observations: Observation[] = [];
    for (const log of logs) {
      const spec = definition.versions.find((v) => v.version === 1);
      if (!spec) continue;
      const raw = extractRawValue(spec, log as unknown as Record<string, unknown>, {});
      const value = toObservationValue(definition, raw);
      if (value === undefined) continue; // ausencia — nunca vira zero

      observations.push({
        athleteId,
        variableId: definition.variableId,
        value,
        timestamp: log.date,
        source: 'student_menstrual_daily_log',
        instrumentVersion: 1,
        context: { flowIntensity: log.flowIntensity ?? undefined },
      });
    }
    return observations;
  }

  // -----------------------------------------------------------------------------------------
  // Ciclo menstrual — duração de ciclo/menstruação (MenstrualCycleLog), 26/09/2026 (item 5 do
  // pedido). Cada "observação" descreve um INTERVALO, não um registro isolado — mesma matemática
  // simples já usada em MenstrualCycleService.getCycleOverview (uma subtração de datas), nunca uma
  // segunda fórmula. Sem dimensão de modalidade (não é por treino).
  // -----------------------------------------------------------------------------------------

  private async readMenstrualCycleVariable(athleteId: string, definition: VariableDefinition): Promise<Observation[]> {
    const logs = await this.prisma.menstrualCycleLog.findMany({
      where: { userId: athleteId },
      orderBy: { cycleStartDate: 'asc' },
    });

    const observations: Observation[] = [];

    if (definition.variableId === 'cycle.cycleLengthDays') {
      // Duração de CADA ciclo = intervalo até o início do PRÓXIMO — o último ciclo da lista nunca
      // gera observação porque essa duração ainda não é conhecida (mesma regra de getCycleOverview).
      for (let i = 0; i < logs.length - 1; i++) {
        const days = Math.round((logs[i + 1].cycleStartDate.getTime() - logs[i].cycleStartDate.getTime()) / 86400000);
        observations.push({
          athleteId,
          variableId: definition.variableId,
          value: days,
          timestamp: logs[i + 1].cycleStartDate,
          source: 'student_menstrual_cycle_log',
          instrumentVersion: 1,
          context: {},
        });
      }
    } else if (definition.variableId === 'cycle.periodLengthDays') {
      for (const log of logs) {
        if (!log.cycleEndDate) continue; // fim nao informado — ausencia, nunca inventa
        const days = Math.round((log.cycleEndDate.getTime() - log.cycleStartDate.getTime()) / 86400000) + 1;
        observations.push({
          athleteId,
          variableId: definition.variableId,
          value: days,
          timestamp: log.cycleStartDate,
          source: 'student_menstrual_cycle_log',
          instrumentVersion: 1,
          context: { flowIntensity: log.flowIntensity ?? undefined },
        });
      }
    }

    return observations;
  }

  // -----------------------------------------------------------------------------------------
  // Volume, aderência, carga semanal e ACWR (26/09/2026 — auditoria Volume/Aderência/ACWR).
  // Fonte real: EvolutionMetricService (getSeries/getSeriesByModality/getDistinctModalities) —
  // NENHUM cálculo de aderência/volume/km é refeito aqui, só selecionado e reformatado como
  // Observation. GLOBAL (sem modalidade) + uma série por modalidade REALMENTE existente no
  // histórico do aluno (nunca uma lista fixa hardcoded — ver getDistinctModalities). ACWR é
  // deliberadamente só GLOBAL nesta rodada (carga recente/histórica combinando todas as
  // modalidades é o que faz sentido pra essa razão especificamente).
  // -----------------------------------------------------------------------------------------

  // Metricas objetivas por atividade (04/10/2026). Fonte canonica: ActivityLog ja classificado como
  // corresponding/alternative (ambiguous fica fora ate' decisao humana). Nunca depende de feedback.
  // 3C.1: UMA observacao por PhysicalEvent (a canonica da 3A) — Polar + Apple do mesmo evento geram uma unica observacao, com os valores da
  // canonica (nada das outras observacoes entra). Modalidade pela representacao canonica ('RUNNING' legado == 'corrida').
  // Etapa 2.1: indicadores derivados da analise de execucao (uma linha por sessao com atividade do relogio, versao atual do algoritmo). Pode haver linhas
  // atualizadas depois de uma sincronizacao tardia: a leitura sempre usa a linha mais recente (a mesma por sessao). Sem valor => ausencia, nunca zero.
  private async readExecutionAnalysisVariable(athleteId: string, definition: VariableDefinition): Promise<Observation[]> {
    const rows = await this.prisma.sessionExecutionAnalysis.findMany({
      where: {
        userId: athleteId, algorithmVersion: EXECUTION_ANALYSIS_VERSION, activityLogId: { not: null }, status: { in: ['analyzed', 'summary_only'] },
        ...(aiBlockedProviders().length > 0 ? { OR: [{ provider: null }, { provider: { notIn: [...aiBlockedProviders()] } }] } : {}),
      },
      orderBy: { scheduledDate: 'asc' },
    });
    // Defesa de leitura (15/10/2026): linha calculada com um vinculo que foi corrigido depois (e ainda nao recalculada) NAO e' evidencia atual.
    const stale = await findStaleAnalysisRowIds(this.prisma, rows.map((row) => ({ id: row.id, trainingSessionId: row.trainingSessionId, activityLogId: row.activityLogId })));
    // Linha obsoleta nao fica assim para sempre: a leitura dispara (em segundo plano, com intervalo minimo por aluno) o recalculo das sessoes que ainda tem fonte.
    if (stale.size > 0) scheduleStaleHeal(this.prisma, athleteId, rows.filter((row) => stale.has(row.id)).map((row) => row.trainingSessionId));
    const observations: Observation[] = [];
    for (const row of rows) {
      if (stale.has(row.id)) continue;
      const analysis = row.indicators as unknown as RunExecutionAnalysis;
      if (analysis?.kind !== 'run') continue;
      let value: number | null = null;
      switch (definition.variableId) {
        case 'execution.distanceCompletionRatio': value = analysis.totals.completionRatio; break;
        case 'execution.timeInBandPct': value = analysis.dataLevel === 'series' && analysis.intensity.status !== 'indeterminado' ? intensityBasisOf(analysis)?.inPct ?? null : null; break;
        case 'execution.intervalStructureMatch':
          value = analysis.structure.prescribed === 'intervalado' && analysis.structure.scenario && analysis.structure.scenario !== 'F' ? (['A', 'E'].includes(analysis.structure.scenario) ? 1 : 0) : null;
          break;
        case 'execution.avgHeartRateInBandBpm': value = analysis.avgHeartRateInBandBpm; break;
      }
      if (value == null) continue; // ausencia — nunca vira zero
      observations.push({
        athleteId, variableId: definition.variableId, value, timestamp: row.scheduledDate, source: 'session_execution_analysis', instrumentVersion: row.algorithmVersion,
        context: { sessionId: row.trainingSessionId, modality: modalityGroup(row.modality), activityLogId: row.activityLogId ?? undefined, provider: row.provider ?? undefined },
      });
    }
    return observations;
  }

  // Saude e recuperacao medidas por relogio (21/10/2026). UMA observacao por resumo e por campo que a Zepp realmente informou — campo ausente nao gera observacao (nunca zero, nunca
  // estimativa). Dentro de um escopo de IA, so' entra o que o aluno autorizou na categoria correspondente (sono / saude diaria / HRV) e na finalidade do Atlas; o resto e' tratado como inexistente.
  private async readWearableHealthVariable(athleteId: string, definition: VariableDefinition): Promise<Observation[]> {
    const SEC_TO_MIN = 1 / 60;
    type Spec = { table: 'sleep' | 'daily' | 'hrv'; category: string; pick: (row: any) => number | null | undefined };
    // Horario de dormir/acordar: desvio do padrao da propria aluna, calculado depois que as noites sao lidas (ver sleep-clock.ts).
    let clock = new Map<string, { bedtimeMin: number | null; wakeMin: number | null }>();
    const specs: Record<string, Spec> = {
      'wearable.bedtimeDeviationMin': { table: 'sleep', category: 'sleep', pick: (r) => clock.get(r.id)?.bedtimeMin ?? null },
      'wearable.wakeDeviationMin': { table: 'sleep', category: 'sleep', pick: (r) => clock.get(r.id)?.wakeMin ?? null },
      'wearable.dailyDistanceKm': { table: 'daily', category: 'daily_activity', pick: (r) => (r.distanceMeters != null ? r.distanceMeters / 1000 : null) },
      'wearable.sleepDurationMin': { table: 'sleep', category: 'sleep', pick: (r) => (r.durationSec != null ? r.durationSec * SEC_TO_MIN : null) },
      'wearable.sleepDeepMin': { table: 'sleep', category: 'sleep', pick: (r) => (r.deepSleepSec != null ? r.deepSleepSec * SEC_TO_MIN : null) },
      'wearable.sleepLightMin': { table: 'sleep', category: 'sleep', pick: (r) => (r.lightSleepSec != null ? r.lightSleepSec * SEC_TO_MIN : null) },
      'wearable.sleepRemMin': { table: 'sleep', category: 'sleep', pick: (r) => (r.remSleepSec != null ? r.remSleepSec * SEC_TO_MIN : null) },
      'wearable.sleepAwakeMin': { table: 'sleep', category: 'sleep', pick: (r) => (r.awakeSec != null ? r.awakeSec * SEC_TO_MIN : null) },
      'wearable.napTotalMin': { table: 'sleep', category: 'sleep', pick: (r) => (r.napTotalSec != null ? r.napTotalSec * SEC_TO_MIN : null) },
      'wearable.sleepScore': { table: 'sleep', category: 'sleep', pick: (r) => r.scoreValue },
      'wearable.hrvLastNightAvg': { table: 'hrv', category: 'hrv', pick: (r) => r.lastNightAvg },
      'wearable.restingHeartRateBpm': { table: 'daily', category: 'resting_heart_rate', pick: (r) => r.restingHeartRateBpm },
      'wearable.dailySteps': { table: 'daily', category: 'daily_activity', pick: (r) => r.steps },
      'wearable.dailyActiveKcal': { table: 'daily', category: 'daily_activity', pick: (r) => r.activeKilocalories },
    };
    const spec = specs[definition.variableId];
    if (!spec) return [];
    const where = { userId: athleteId };
    const orderBy = { startTimeSec: 'asc' as const };
    const rows: any[] = spec.table === 'sleep'
      ? await this.prisma.wearableSleepSummary.findMany({ where, orderBy })
      : spec.table === 'hrv'
        ? await this.prisma.wearableHrvSummary.findMany({ where, orderBy })
        : await this.prisma.wearableDailySummary.findMany({ where, orderBy });
    const allowedRows = rows.filter((row) => !isHealthBlockedForAi(row.provider, spec.category));
    const roles = spec.table === 'sleep'
      ? sleepSessionRoles(allowedRows.map((row) => ({ id: row.id, sourceKey: sourceKeyOf(row.provider, row.providerSummaryId), calendarDate: row.calendarDate, durationSec: row.durationSec ?? null, startTimeSec: row.startTimeSec })))
      : null;
    if (definition.variableId === 'wearable.bedtimeDeviationMin' || definition.variableId === 'wearable.wakeDeviationMin') {
      clock = sleepClockDeviations(allowedRows.map((row) => ({ id: row.id, sourceKey: sourceKeyOf(row.provider, row.providerSummaryId), role: roles?.get(row.id), startTimeSec: row.startTimeSec, startOffsetSec: row.startOffsetSec ?? 0, endTimeSec: row.endTimeSec ?? null })));
    }
    const observations: Observation[] = [];
    for (const row of allowedRows) {
      const value = spec.pick(row);
      if (value == null || !Number.isFinite(value)) continue; // ausencia — nunca vira zero
      observations.push({
        athleteId,
        variableId: definition.variableId,
        value,
        timestamp: new Date(row.startTimeSec * 1000),
        source: 'wearable_health',
        instrumentVersion: 1,
        context: {
          provider: row.provider,
          wearableRecordId: row.id,
          calendarDate: row.calendarDate,
          sourceKey: sourceKeyOf(row.provider, row.providerSummaryId),
          ...(roles ? { sessionRole: roles.get(row.id) } : {}),
        },
      });
    }
    return observations;
  }

  // Atividades validas para as medidas objetivas (mesma selecao para as variaveis de atividade e para a auditoria do desacoplamento): uma por evento fisico, so' do que a analise pode usar.
  private async objectiveActivityLogs(athleteId: string, allSports: boolean) {
    const rows = await this.prisma.activityLog.findMany({
      // 'ambiguous' (aguardando a resposta do aluno) tambem: as medidas objetivas (ritmo, cadencia, potencia, elevacao) nao dependem de a atividade ser prescrita ou extra.
      where: { userId: athleteId, executionClassification: { in: ['corresponding', 'alternative', 'ambiguous'] }, ...aiActivityWhere() },
      orderBy: { startedAt: 'asc' },
    });
    const picks = await pickCanonicalPerEvent(rows.filter((row) => row.executionClassification !== 'ambiguous' || row.physicalIdentityStatus === 'unique' || row.physicalIdentityStatus === 'matched'), (ids) => this.prisma.activityLog.findMany({ where: { userId: athleteId, id: { in: ids }, ...aiActivityWhere() } }));
    return picks.map((pick) => pick.row).filter((log) => allSports || canonicalModality(log.sport) === 'corrida').sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime());
  }

  private async readActivityObjectiveVariable(athleteId: string, definition: VariableDefinition): Promise<Observation[]> {
    // FC media (02/11/2026): vale para qualquer modalidade; ritmo, cadencia, potencia e elevacao continuam so' de corrida.
    const logs = await this.objectiveActivityLogs(athleteId, definition.variableId === 'activity.avgHeartRateBpm');
    if (definition.variableId === 'activity.weeklyAvgPaceSecondsKm') return this.weeklyPaceObservations(athleteId, definition, logs);
    const decouplingCategory = HR_DECOUPLING_CATEGORIES.find((category) => hrDecouplingVariableId(category) === definition.variableId);
    if (decouplingCategory) return this.hrDecouplingObservations(athleteId, definition, decouplingCategory, logs);
    // 16/12/2026 (ordem de Elton): atividade VINCULADA a um treino do programa vale pela modalidade do treino (o titulo que demos), nao pelo nome que o relogio usa
    // ("treino de forca", "treino com pesos"...). So' vinculo ativo; sem vinculo segue a modalidade da atividade.
    const links = logs.length === 0 ? [] : await this.prisma.sessionExecutionLink.findMany({
      where: { userId: athleteId, status: 'active', activityLogId: { in: logs.map((log) => log.id) } },
      select: { activityLogId: true, trainingSession: { select: { modality: true } } },
    });
    const linkedModality = new Map(links.map((link) => [link.activityLogId, link.trainingSession?.modality ?? null]));
    const observations: Observation[] = [];
    for (const log of logs) {
      let value: number | null = null;
      if (definition.variableId === 'activity.avgHeartRateBpm') {
        if (log.avgHeartRateBpm != null && log.avgHeartRateBpm > 0) value = log.avgHeartRateBpm;
      } else if (definition.variableId === 'activity.avgPaceSecondsKm') {
        if (log.distanceMeters != null && log.distanceMeters > 0 && log.durationSec != null && log.durationSec > 0) {
          value = Math.round(log.durationSec / (log.distanceMeters / 1000));
        }
      } else if (definition.variableId === 'activity.cadenceAvg') {
        if (log.cadenceAvg != null && log.cadenceAvg > 0) value = log.cadenceAvg;
      } else if (definition.variableId === 'activity.powerAvgWatts') {
        if (log.powerAvgWatts != null && log.powerAvgWatts > 0) value = log.powerAvgWatts;
      } else if (definition.variableId === 'activity.elevationGainMeters') {
        if (log.elevationGainMeters != null && log.elevationGainMeters >= 0) value = log.elevationGainMeters;
      }
      if (value == null) continue; // ausencia — nunca vira zero
      observations.push({
        athleteId,
        variableId: definition.variableId,
        value,
        timestamp: log.startedAt,
        source: 'activity_objective',
        instrumentVersion: 1,
        // 26/11/2026: modalidade CANONICA (ActivityLog legado guarda o enum bruto do provedor, ex.: 'RUNNING'/'OTHER', e isso virava botoes duplicados e em ingles na Evolucao). Valor nao reconhecido vira 'outra'; sem modalidade informada segue sem modalidade.
        context: { modality: modalityGroup(linkedModality.get(log.id) ?? log.sport), activityLogId: log.id, provider: log.provider },
      });
    }
    return observations;
  }

  // Ritmo dos treinos PREENCHIDOS pela aluna (14/11/2026): corrida feita e informada à mão (distância e tempo), sem atividade do relógio vinculada (com vínculo a atividade já é a do relógio). Só alimenta a leitura
  // da Evolução; NÃO entra em getObservations de activity.avgPaceSecondsKm, que continua só do relógio e é o que a IA lê. Valores impossíveis são devolvidos (o leitor da Evolução os conta e descarta).
  async getManualPaceObservations(athleteId: string): Promise<Observation[]> {
    const rows = await this.prisma.workoutCompletion.findMany({
      where: { userId: athleteId, status: { in: ['done', 'adjusted'] }, source: 'manual', distanceKm: { gt: 0 }, durationMin: { gt: 0 }, session: { executionLinks: { none: { status: 'active' } } } },
      select: { id: true, distanceKm: true, durationMin: true, session: { select: { id: true, modality: true, scheduledDate: true } } },
    });
    // 16/12/2026: registro do aluno que e' a mesma corrida de uma atividade ainda "a confirmar" entra so' uma vez (pela atividade).
    const pending = (await this.prisma.activityLog?.findMany({ where: { userId: athleteId, executionClassification: 'ambiguous', physicalIdentityStatus: { in: ['unique', 'matched'] }, ...aiActivityWhere() } })) ?? [];
    const paired = pairPendingWithFeedback(
      rows.filter((row) => row.session).map((row) => ({ id: row.session!.id, isoDate: row.session!.scheduledDate.toISOString().slice(0, 10), modality: row.session!.modality, distanceKm: row.distanceKm })),
      pending.map((log) => ({ id: log.id, isoDate: activityLocalDate(log.startedAt, log.utcOffsetMinutes), sport: log.sport, distanceKm: log.distanceMeters != null ? log.distanceMeters / 1000 : null })),
    );
    const observations: Observation[] = [];
    for (const row of rows) {
      if (row.session && paired.has(row.session.id)) continue;
      if (!row.session || !isRunModality(row.session.modality) || row.distanceKm == null || row.durationMin == null) continue;
      observations.push({
        athleteId,
        variableId: 'activity.avgPaceSecondsKm',
        value: Math.round((row.durationMin * 60) / row.distanceKm),
        timestamp: row.session.scheduledDate,
        source: 'activity_objective',
        instrumentVersion: 1,
        context: { modality: 'corrida' },
      });
    }
    return observations.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  }

  // Auditoria do desacoplamento da FC (03/11/2026): TODAS as corridas consideradas, elegiveis ou nao, com o motivo da exclusao e os dados que sustentam o calculo (painel do treinador e Evolucao da aluna).
  async getHrDecouplingAudit(athleteId: string): Promise<HrDecouplingAuditEntry[]> {
    const logs = await this.objectiveActivityLogs(athleteId, false);
    const rows = await ensureHrDecouplings(this.prisma, logs.map((log) => log.id));
    return logs.map((log): HrDecouplingAuditEntry => {
      const row = rows.get(log.id);
      return {
        activityLogId: log.id,
        startedAt: log.startedAt.toISOString(),
        provider: log.provider,
        sport: log.sport,
        durationSec: log.durationSec,
        distanceMeters: log.distanceMeters,
        eligible: row?.eligible ?? false,
        category: row?.category ?? null,
        exclusionReason: row?.exclusionReason ?? null,
        exclusionText: row?.exclusionReason ? HR_DECOUPLING_REASON_TEXT[row.exclusionReason] : null,
        decouplingPct: row?.decouplingPct ?? null,
        speedCvPct: row?.speedCvPct ?? null,
        halfDiffPct: row?.halfDiffPct ?? null,
        meanSpeed1: row?.meanSpeed1 ?? null, meanSpeed2: row?.meanSpeed2 ?? null, meanHr1: row?.meanHr1 ?? null, meanHr2: row?.meanHr2 ?? null,
        movingSec: row?.movingSec ?? null,
        coverageHr1: row?.coverageHr1 ?? null, coverageHr2: row?.coverageHr2 ?? null, coverageSpeed1: row?.coverageSpeed1 ?? null, coverageSpeed2: row?.coverageSpeed2 ?? null,
        validHrSamples: row?.validHrSamples ?? 0, validSpeedSamples: row?.validSpeedSamples ?? 0, discardedHrSamples: row?.discardedHrSamples ?? 0, discardedSpeedSamples: row?.discardedSpeedSamples ?? 0,
        gapCount: row?.gapCount ?? 0,
        qualityStatus: row?.qualityStatus ?? null, transientEventCount: row?.transientEventCount ?? null, transientEventSec: row?.transientEventSec ?? null,
        excludedSec: row?.excludedSec ?? null, excludedPct: row?.excludedPct ?? null, sustainedEventCount: row?.sustainedEventCount ?? null,
      };
    }).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  }

  // Desacoplamento da FC (03/11/2026): uma observacao por corrida ELEGIVEL da faixa de duracao pedida (resultado guardado em ActivityHrDecoupling, calculado da serie segundo a segundo).
  // Corrida sem serie, nao elegivel ou de outra faixa nao gera observacao (nunca zero). O timestamp e' o inicio da atividade.
  private async hrDecouplingObservations(athleteId: string, definition: VariableDefinition, category: HrDecouplingCategory, logs: Array<{ id: string; startedAt: Date; provider: string; sport: string | null }>): Promise<Observation[]> {
    const rows = await ensureHrDecouplings(this.prisma, logs.map((log) => log.id));
    const observations: Observation[] = [];
    for (const log of logs) {
      const row = rows.get(log.id);
      if (!row || !row.eligible || row.category !== category || row.decouplingPct == null) continue;
      observations.push({
        athleteId,
        variableId: definition.variableId,
        value: row.decouplingPct,
        timestamp: log.startedAt,
        source: 'activity_objective',
        instrumentVersion: 1,
        // Modalidade fixa 'corrida' (a Evolucao nao oferece seletor); o nome bruto do provedor ('RUNNING', 'run'...) nao vira botao.
        context: { modality: 'corrida', activityLogId: log.id, provider: log.provider },
      });
    }
    return observations;
  }

  // Ritmo medio SEMANAL (02/11/2026): soma do tempo ÷ soma da distancia das corridas validas da semana (segunda a domingo, data do relogio em Sao Paulo). Semana sem corrida valida nao tem observacao.
  private weeklyPaceObservations(athleteId: string, definition: VariableDefinition, logs: Array<{ startedAt: Date; distanceMeters: number | null; durationSec: number | null }>): Observation[] {
    const weeks = new Map<string, { durationSec: number; distanceMeters: number; count: number }>();
    for (const log of logs) {
      if (!(log.distanceMeters != null && log.distanceMeters > 0 && log.durationSec != null && log.durationSec > 0)) continue;
      const weekStart = weekStartOf(new Date(log.startedAt.getTime() - 3 * 3600 * 1000).toISOString().slice(0, 10));
      const entry = weeks.get(weekStart) ?? { durationSec: 0, distanceMeters: 0, count: 0 };
      entry.durationSec += log.durationSec;
      entry.distanceMeters += log.distanceMeters;
      entry.count += 1;
      weeks.set(weekStart, entry);
    }
    return [...weeks.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([weekStart, w]): Observation => ({
        athleteId,
        variableId: definition.variableId,
        value: Math.round(w.durationSec / (w.distanceMeters / 1000)),
        timestamp: new Date(`${weekStart}T12:00:00.000Z`),
        source: 'activity_objective',
        instrumentVersion: 1,
        context: { modality: TRAINING_LOAD_GLOBAL_TAG, isPartialWeek: isCurrentPartialWeek(weekStart), numerator: w.count },
      }));
  }

  // Carga interna percebida (01/11/2026): UMA observação por sessão ELEGÍVEL (feita/ajustada, PSE 1–10 e duração utilizável), pela MESMA fonte única do painel (coach/training-load-rows.ts + classifySessions).
  // Nunca estima PSE nem duração. Dentro de escopo de IA, atividade de provedor sem consentimento é tratada como inexistente (a duração volta à informada pela aluna). Mesmo corte de histórico dos demais
  // leitores. O timestamp é o dia a que o treino se refere (data real da atividade vinculada ou, na falta, a programada), ao meio-dia UTC, imune a fuso — igual às outras fontes deste arquivo.
  private async readInternalLoadVariable(athleteId: string, definition: VariableDefinition): Promise<Observation[]> {
    const cutoff = TRAINING_INTELLIGENCE_DATA_CUTOFF.toISOString().slice(0, 10);
    const { sessions } = classifySessions(await loadInputRows(this.prisma, athleteId));
    return sessions
      .filter((s) => s.date >= cutoff)
      .map((s): Observation => ({
        athleteId,
        variableId: definition.variableId,
        value: definition.variableId === SESSION_DURATION_VARIABLE_ID ? s.minutes : s.load,
        timestamp: new Date(`${s.date}T12:00:00.000Z`),
        source: 'internal_load_session',
        instrumentVersion: 1,
        context: {
          sessionId: s.sessionId ?? undefined,
          workoutCompletionId: s.id,
          activityLogId: s.activityLogId ?? undefined,
          provider: s.durationProvider ?? undefined,
          modality: modalityGroup(s.modality),
          scheduledDate: s.date,
          isExtra: s.isExtra,
          rpe: s.rpe,
          minutes: s.minutes,
          durationSource: s.durationSource,
          dateSource: s.dateSource,
        },
      }))
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  }

  // Carga SEMANAL (02/11/2026): soma, por semana (segunda a domingo), das cargas das sessoes elegiveis — a MESMA classificacao do painel e da carga por sessao (classifySessions). Semana sem sessao
  // elegivel nao gera observacao (nunca zero). Uma serie GLOBAL (modalidade reservada 'global', como as demais variaveis semanais) e uma por grupo de modalidade (corrida, forca, outras).
  private async readWeeklyInternalLoad(athleteId: string, definition: VariableDefinition): Promise<Observation[]> {
    const cutoff = TRAINING_INTELLIGENCE_DATA_CUTOFF.toISOString().slice(0, 10);
    const { sessions } = classifySessions(await loadInputRows(this.prisma, athleteId));
    const totals = new Map<string, { scope: string; weekStart: string; load: number; count: number }>();
    for (const s of sessions) {
      if (s.date < cutoff) continue;
      const weekStart = weekStartOf(s.date);
      for (const scope of [TRAINING_LOAD_GLOBAL_TAG, modalityGroup(s.modality)]) {
        const key = `${scope}|${weekStart}`;
        const entry = totals.get(key) ?? { scope, weekStart, load: 0, count: 0 };
        entry.load += s.load;
        entry.count += 1;
        totals.set(key, entry);
      }
    }
    return [...totals.values()]
      .map((t): Observation => ({
        athleteId,
        variableId: definition.variableId,
        value: Math.round(t.load * 10) / 10,
        timestamp: new Date(`${t.weekStart}T12:00:00.000Z`),
        source: 'internal_load_weekly',
        instrumentVersion: 1,
        context: { modality: t.scope, isPartialWeek: isCurrentPartialWeek(t.weekStart), numerator: t.count },
      }))
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime() || String(a.context.modality).localeCompare(String(b.context.modality)));
  }

  // Monotonia e strain (16/12/2026): todas as modalidades juntas, so' semanas completas (a semana em andamento teria dias futuros contados como descanso).
  private async readWeeklyMonotony(athleteId: string, definition: VariableDefinition): Promise<Observation[]> {
    const cutoff = TRAINING_INTELLIGENCE_DATA_CUTOFF.toISOString().slice(0, 10);
    const { sessions } = classifySessions(await loadInputRows(this.prisma, athleteId));
    const eligible = sessions.filter((s) => s.date >= cutoff);
    // Agregado ('global') e um recorte por grupo de modalidade (a monotonia de cada tipo de treino considera so' as cargas daquele grupo).
    const scopes: Array<[string, typeof eligible]> = [[TRAINING_LOAD_GLOBAL_TAG, eligible], ...LOAD_GROUPS.map((group): [string, typeof eligible] => [group, eligible.filter((s) => modalityGroup(s.modality) === group)])];
    return scopes
      .flatMap(([scope, list]) => weeklyMonotony(list, weekStartOf).filter((w) => !isCurrentPartialWeek(w.weekStart)).map((w): Observation => ({
        athleteId,
        variableId: definition.variableId,
        value: definition.variableId === MONOTONY_VARIABLE_ID ? w.monotony : w.strain,
        timestamp: new Date(`${w.weekStart}T12:00:00.000Z`),
        source: 'internal_load_weekly',
        instrumentVersion: 1,
        context: { modality: scope, isPartialWeek: false, numerator: w.daysTrained },
      })))
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime() || String(a.context.modality).localeCompare(String(b.context.modality)));
  }

  private async readTrainingLoadVariable(athleteId: string, definition: VariableDefinition): Promise<Observation[]> {
    const id = definition.variableId;

    if (id === 'training.acwr') {
      return this.readAcwr(athleteId);
    }

    const modalities = [...new Set((await this.evolutionMetric.getDistinctModalities(athleteId)).map((m) => modalityGroup(m)))];
    // Bug real achado em 27/09/2026 validando com aluna real: a entrada GLOBAL precisa ser um
    // total genuinamente RECOMBINADO (ex: aderência de uma semana somando corrida+força juntas),
    // diferente de qualquer modalidade isolada — não é "a mesma coisa sem filtro". Por isso ela é
    // marcada com a modalidade reservada 'global' (ver TRAINING_LOAD_GLOBAL_TAG), nunca com
    // modality ausente — do contrário training-intelligence-query.service.ts, ao NÃO filtrar por
    // modalidade, devolveria a MISTURA de todas as variantes (global + cada modalidade) no mesmo
    // pool, inflando n e podendo pegar o valor de uma modalidade errada como "atual" do Global.
    const variants: Array<{ modality?: string; series: EvolutionSeries }> = [
      { modality: TRAINING_LOAD_GLOBAL_TAG, series: await this.evolutionMetric.getSeries(athleteId) },
    ];
    for (const modality of modalities) {
      variants.push({ modality, series: await this.evolutionMetric.getSeriesByModality(athleteId, modality) });
    }

    const observations: Observation[] = [];
    for (const { modality, series } of variants) {
      // 16/12/2026 (relato de Elton): a primeira semana do programa e' incompleta (o aluno entra no meio dela e o realizado conta a semana toda),
      // por isso ficava em 300%. Ela nao entra na comparacao realizado x prescrito.
      const firstProgramWeek = series.weeks.filter((w) => w.kmPrescritos != null && w.kmPrescritos > 0).map((w) => w.weekStart).sort()[0];
      // "Extra" e "so' do programa" so' existem depois que o aluno entrou: antes do primeiro programa nada e' extra (16/12/2026).
      const inProgram = (weekStart: string) => firstProgramWeek != null && weekStart >= firstProgramWeek;
      for (const w of series.weeks) {
        const timestamp = new Date(w.weekStart + 'T12:00:00Z');
        const isPartialWeek = isCurrentPartialWeek(w.weekStart);

        if (id === 'training.volumePrescribedKm' && w.kmPrescritos != null) {
          observations.push(makeTrainingLoadObs(athleteId, id, w.kmPrescritos, timestamp, { modality, isPartialWeek }));
        } else if (id === 'training.volumeCompletedTotalKm' && w.kmPercorridos != null) {
          observations.push(makeTrainingLoadObs(athleteId, id, w.kmPercorridos, timestamp, { modality, isPartialWeek }));
        } else if (id === 'training.volumeExtraKm' && w.kmExtras != null && inProgram(w.weekStart)) {
          observations.push(makeTrainingLoadObs(athleteId, id, w.kmExtras, timestamp, { modality, isPartialWeek }));
        } else if (id === 'training.volumeCompletedPrescribedOnlyKm' && w.kmPercorridos != null && inProgram(w.weekStart)) {
          observations.push(makeTrainingLoadObs(athleteId, id, w.kmPercorridos - (w.kmExtras ?? 0), timestamp, { modality, isPartialWeek }));
        } else if (id === 'training.volumeDiffAbsoluteKm' && w.kmPercorridos != null && w.kmPrescritos != null && w.weekStart !== firstProgramWeek) {
          observations.push(makeTrainingLoadObs(athleteId, id, w.kmPercorridos - w.kmPrescritos, timestamp, { modality, isPartialWeek }));
        } else if (id === 'training.volumeRatioCompletedPrescribed' && w.kmPercorridos != null && w.kmPrescritos != null && w.kmPrescritos > 0 && w.weekStart !== firstProgramWeek) {
          observations.push(makeTrainingLoadObs(athleteId, id, w.kmPercorridos / w.kmPrescritos, timestamp, { modality, isPartialWeek }));
        } else if (id === 'training.adherencePercent' && w.adherencePercent != null) {
          observations.push(makeTrainingLoadObs(athleteId, id, w.adherencePercent, timestamp, {
            modality, isPartialWeek,
            numerator: w.sessoesFeitas,
            denominator: w.sessoesFeitas + w.sessoesNaoFeitas,
            coveragePercent: w.coveragePercent,
          }));
        }
      }
    }
    // 18/12/2026 (regra de Elton): semana sem registro de corrida e' semana de ZERO km no volume realizado (global e por grupo). So' o realizado: o que depende de programa
    // (prescrito, diferenca, razao, aderencia) continua sem valor em semana sem programa. Medalhas e ACWR leem as series por conta propria e nao mudam.
    if (id === 'training.volumeCompletedTotalKm') {
      const firstWeek = variants[0].series.weeks.filter((w) => w.kmPercorridos != null).map((w) => w.weekStart).sort()[0];
      if (firstWeek) {
        for (const { modality } of variants) {
          // km so' se aplica a corrida (e ao total): musculacao, fortalecimento e outras nao tem km, entao nao ganham zero.
          if (modality !== TRAINING_LOAD_GLOBAL_TAG && modality !== 'corrida') continue;
          const present = observations.filter((o) => o.context.modality === modality).map((o) => o.timestamp.toISOString().slice(0, 10));
          for (const week of missingWeekStarts(present, firstWeek)) {
            observations.push(makeTrainingLoadObs(athleteId, id, 0, new Date(week + 'T12:00:00Z'), { modality, isPartialWeek: false }));
          }
        }
      }
    }
    return observations;
  }

  /**
   * ACWR — média móvel de 28 dias (aguda) ÷ 42 dias (crônica) sobre a MESMA série de
   * training.volumeCompletedTotalKm, usando MathLayerService.movingAverage com janela por
   * calendar_days (nunca por índice de array — bug real do gráfico antigo do Admin, que deslizava
   * a janela por posição na lista e quebrava se houvesse semana faltando no meio do histórico).
   * Só GLOBAL nesta rodada.
   */
  private async readAcwr(athleteId: string): Promise<Observation[]> {
    const series = await this.evolutionMetric.getSeries(athleteId);
    const loadPoints: SeriesPoint[] = series.weeks
      .filter((w) => w.kmPercorridos != null)
      .map((w) => ({ value: w.kmPercorridos as number, timestamp: new Date(w.weekStart + 'T12:00:00Z') }));

    const observations: Observation[] = [];
    for (const w of series.weeks) {
      if (w.kmPercorridos == null) continue;
      const asOf = new Date(w.weekStart + 'T12:00:00Z');
      const acute = this.mathLayer.movingAverage(loadPoints, { kind: 'calendar_days', size: 28 }, asOf);
      const chronic = this.mathLayer.movingAverage(loadPoints, { kind: 'calendar_days', size: 42 }, asOf);
      if (acute.value == null || chronic.value == null || chronic.value === 0) continue; // sem referencia historica ainda — nunca inventa uma razao
      // 03/12/2026: enquanto a janela de 42 dias nao tiver nenhuma semana alem das de 28, as duas medias sao a mesma conta e a razao sai sempre 1,0 — nao e' informacao.
      if (chronic.n <= acute.n) continue;
      observations.push({
        athleteId,
        variableId: 'training.acwr',
        value: acute.value / chronic.value,
        timestamp: asOf,
        source: 'weekly_training_load',
        instrumentVersion: 1,
        context: {
          isPartialWeek: isCurrentPartialWeek(w.weekStart),
          acuteValue: acute.value,
          chronicValue: chronic.value,
          acuteWindowDays: 28,
          chronicWindowDays: 42,
          acuteWeeksUsed: acute.n,
          chronicWeeksUsed: chronic.n,
        },
      });
    }
    return observations;
  }

  // -----------------------------------------------------------------------------------------
  // Check-in semanal (WeeklyCheckIn)
  // -----------------------------------------------------------------------------------------

  private async readCheckinVariable(athleteId: string, definition: VariableDefinition): Promise<Observation[]> {
    const checkins = await this.prisma.weeklyCheckIn.findMany({
      where: { userId: athleteId, checkinSkipped: false },
      orderBy: { weekStartDate: 'asc' },
    });

    const observations: Observation[] = [];

    for (const checkin of checkins) {
      const version = checkin.checkinVersion;
      const spec = definition.versions.find((v) => v.version === version);
      if (!spec) continue;

      const raw = extractRawValue(spec, checkin as unknown as Record<string, unknown>, {});
      const value = toObservationValue(definition, raw);
      if (value === undefined) continue;

      observations.push({
        athleteId,
        variableId: definition.variableId,
        value,
        timestamp: checkin.weekStartDate,
        source: 'student_weekly_checkin',
        instrumentVersion: version,
        context: { checkinId: checkin.id },
      });
    }

    return observations;
  }
}
