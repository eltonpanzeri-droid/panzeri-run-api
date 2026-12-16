// CompactAgentContext — Passo 2/6 (25/09/2026, auditoria aprovada) + CORRECAO DE FECHAMENTO
// (25/09/2026, correcao 1): representacao derivada do Athlete State Snapshot especificamente para
// consumo pelo prescription-agent.
//
// Fluxo: RAW DATA -> OBSERVATIONS -> MATH LAYER -> LONGITUDINAL DYNAMICS -> ATHLETE STATE SNAPSHOT
//        -> COMPACT AGENT CONTEXT -> PRESCRIPTION AGENT.
//
// Este arquivo NAO calcula nada. E' uma funcao pura de selecao/reformatacao sobre o Snapshot ja
// pronto (AthleteStateSnapshotV1) — nenhum campo aqui e' um numero novo, todos vem de
// TrainingIntelligenceQueryService/LongitudinalDynamicsService, ja calculados.
//
// Principio central (Elton, 25/09/2026): a matematica CARACTERIZA o sistema; o agente INTERPRETA.
// Por isso este arquivo:
// - nunca reduz nada a um score (sem "readiness", sem "confidence: 83%", sem "bom/ruim/pronto");
// - preserva as dimensoes SEPARADAS (sono, fadiga fisica, fadiga mental, estresse, motivacao,
//   resposta ao treino, dor... nunca combinadas);
// - preserva o par (nivel atual, trajetoria) por variavel, nao so o valor atual — o mesmo valor
//   atual pode ser uma excursao aguda ou o padrao habitual dependendo da trajetoria;
// - preserva a semantica original de cada variavel (constructLabel/direction/scale do
//   VariableRegistry — nunca inverte escala pra "5=bom");
// - preserva os componentes objetivos de evidencia (n, span, recencia, versao, janela parcial,
//   incompatibilidade) sem colapsar em um "confidence score" unico.
//
// CORRECAO 1 (compressao estrutural, 25/09/2026) — o Compact Agent Context real media 27-30KB por
// aluno. Auditoria encontrou DUAS redundancias estruturais reais (nao de conteudo, de FORMA):
// (a) semantica (constructLabel/scale/direction) repetida em CADA aparicao da variavel — como
//     algumas variaveis aparecem em 2 dominios (ex: postPhysicalFatigue em physicalState E
//     trainingResponse, ver athlete-state-snapshot.service.ts), essa semantica estatica era
//     serializada duas vezes. Corrigido: extraida pra `variableLegend`, uma entrada por variableId,
//     nunca repetida — os dominios agora so' referenciam `variableIds: string[]`.
// (b) o objeto inteiro da variavel (trend/baseline/deviation/variability/habitualRange/excursion)
//     era JSON-serializado duas vezes pela mesma razao de overlap entre dominios (JSON nao tem
//     referencia/ponteiro — a MESMA referencia de objeto em JS vira dois blocos de texto identicos
//     no JSON). Corrigido: pool unico `variables: Record<variableId, CompactVariableState>` no topo,
//     cada variavel calculada e serializada uma unica vez, dominios so' guardam os ids.
// (c) variaveis sem NENHUMA observacao (n=0) carregavam uma dezena de campos explicitamente null
//     (trend/baseline/deviation/variability/habitualRange/excursion) — informacao zero, so' ruido.
//     Corrigido: quando evidence.n===0, a entrada fica so' `{ evidence }` (omite os demais campos
//     via undefined, que JSON.stringify remove) — nenhuma informacao e' perdida porque null-em-tudo
//     e ausencia-de-dado sao exatamente a mesma coisa; so' deixamos de escrever isso por extenso.
// Nenhuma variavel foi removida do envio, nenhuma selecao "clinica" de relevancia foi feita — a
// compressao e' inteiramente estrutural/sintatica.

import type {
  AthleteStateSnapshotV1,
  VariableStateEntry,
  VariableBasedDomainState,
  TrainingDomainState,
  PainHealthDomainState,
  PerformanceCapacityDomainState,
  BehaviorDomainState,
  LifeContextDomainState,
  SystemDynamicsDomainState,
  DomainAvailability,
} from './athlete-state-snapshot.service';
import type { VariableSnapshotResponse } from './training-intelligence-query.service';
import { evidenceKindOf, getVariableDefinition, type EvidenceKind } from './variable-registry';
import type { PairedEvidence } from './paired-evidence';
import type { InternalLoadContext } from './internal-load-context';
import type { AcuteChronicContext, HrDecouplingContext } from './ai-recent-trend-context';
import { withoutIntegrationIndicators, type DomainOverviewContext } from './domain-overview';

export interface CompactExcursionSummary {
  direction: 'above' | 'below';
  startTimestamp: string;
  durationDays: number;
  observationCount: number;
  magnitude: number;
  ongoing: boolean;
  returned: boolean | null;
  levelRecovered: boolean | null;
  variabilityRecovered: boolean | null;
  overshootOccurred: boolean | null;
}

/** Tipo de mudanca em relacao ao proprio historico do aluno (nao e' melhora/piora; e' descricao). Ver ChangePattern. */
export interface CompactChangePattern {
  kind: string;
  side: 'above' | 'below' | null;
  referenceBasis: string;
  runDays: number | null;
  windowDays: number;
}

export function compactPattern(pattern: { kind: string; side: 'above' | 'below' | null; referenceBasis: string; run: { days: number } | null; windowDays: number } | null | undefined): CompactChangePattern | null {
  if (!pattern) return null;
  return { kind: pattern.kind, side: pattern.side, referenceBasis: pattern.referenceBasis, runDays: pattern.run?.days ?? null, windowDays: pattern.windowDays };
}

/**
 * Estado compacto de UMA variavel. Quando evidence.n===0, so' `evidence` e' preenchido — os demais
 * campos ficam ausentes (nao "null" escrito por extenso) porque nao ha absolutamente nada a
 * descrever sobre nivel/trajetoria/variabilidade de uma variavel sem nenhuma observacao.
 */
export interface CompactVariableState {
  current?: number | null;
  trend?: { recent: string; mediumTerm: string; recentPattern?: CompactChangePattern | null; mediumTermPattern?: CompactChangePattern | null };
  baseline?: number | null;
  deviationFromBaseline?: { absolute: number | null; relative: number | null };
  variability?: { recent: number | null; habitual: number | null; change: string };
  habitualRange?: { lower: number | null; upper: number | null } | null;
  currentlyOutsideHabitualRange?: boolean | null;
  /** Excursao mais recente (em curso ou ja concluida) — nao a lista inteira. */
  mostRecentExcursion?: CompactExcursionSummary | null;
  totalExcursionsObserved?: number;
  /**
   * Auditoria Astra (29/09/2026), item 20 — CAUSA RAIZ: o prompt do Treinador ja instruia
   * explicitamente a IA a considerar se a semana mais recente esta parcial (ex: aderencia de uma
   * semana que so' tem 3 de 7 dias passados nao e' comparavel a uma semana completa), mas essa
   * informacao nunca chegava ate aqui — so existia no context de cada Observation (numerator/
   * denominator/coveragePercent/isPartialWeek), descartado antes de virar CompactVariableState.
   * Presente so' pra variaveis de training_load (ver observation-reader.service.ts); ausente pra
   * qualquer outra variavel. Distinto de evidence.isPartialWindow (JANELA HISTORICA de media/
   * tendencia) — currentWeek descreve a propria semana mais recente, nao a janela de calculo.
   */
  currentWeek?: {
    isPartialWeek: boolean;
    numerator: number | null;
    denominator: number | null;
    coveragePercent: number | null;
  } | null;
  evidence: {
    n: number;
    observedSpan: { from: string | null; to: string | null };
    lastObservationAt: string | null;
    instrumentVersions: number[];
    comparabilityWarning: string | null;
    isPartialWindow: boolean;
  };
  /**
   * Quebra por modalidade (25/09/2026) — so' presente quando a variavel depende de modalidade E
   * existe evidencia real (n>0) especificamente naquela modalidade (nunca uma serie vazia so' pra
   * "completar" a lista). Cada valor tem exatamente a MESMA forma deste objeto (recursivo), MENOS
   * este proprio campo (modalidade nao se subdivide de novo) — filtrar->calcular->comprimir, uma
   * unica vez por modalidade, nunca uma segunda matematica.
   */
  byModality?: Record<string, Omit<CompactVariableState, 'byModality'>>;
  /** Modalidades cuja ficha e' IGUAL a esta ficha geral (so' elas tem dados do indicador): a copia identica nao e' repetida em byModality. */
  identicoAModalidade?: string[];
  /**
   * 22/10/2026 — presentes SO' quando ha mais de uma fonte de aparelho com dado nesta variavel (dados de relogio/Health Connect). As estatisticas deste objeto sao SOMENTE da
   * `mainSource`; `otherSources` traz cada outra fonte com a sua propria estatistica. Fontes diferentes usam metodos de medicao diferentes e NUNCA sao misturadas nem comparadas:
   * diferenca entre fontes nao e' mudanca fisiologica.
   */
  mainSource?: string;
  otherSources?: Record<string, Omit<CompactVariableState, 'byModality' | 'otherSources' | 'mainSource' | 'omittedOtherSources'>>;
  /** Fontes secundarias que existem mas ficaram sem estatistica no contexto (teto de fontes). Ausente = nenhuma. */
  omittedOtherSources?: number;
}

/** Semantica ESTATICA da variavel (nunca muda por observacao) — uma entrada por variableId, nunca repetida por dominio. */
export interface VariableLegendEntry {
  constructLabel?: string;
  scale?: { min: number; max: number; unit?: string };
  direction: string;
  /** Natureza da evidencia: percepcao do aluno | medicao do aparelho | estimativa do aparelho | pontuacao do fabricante | calculo do sistema (nunca tratar como o mesmo tipo de fato). */
  evidenceKind: EvidenceKind;
}

export interface CompactVariableDomainRef {
  availability: DomainAvailability;
  variableIds: string[];
}

export interface CompactAgentContext {
  athleteId: string;
  generatedAt: string;
  /** Semantica de cada variavel citada em qualquer dominio abaixo — consulte por variableId. */
  variableLegend: Record<string, VariableLegendEntry>;
  /** Estado calculado de cada variavel, uma unica vez — os dominios abaixo so' referenciam o id. */
  variables: Record<string, CompactVariableState>;
  /** Resumo leve (26/09/2026) — a trajetória detalhada de volume/aderência/ACWR está em trainingLoad. */
  training: {
    availability: DomainAvailability;
    dataAvailableSince: string | null;
    totalWeeksWithPlan: number;
    adherence: TrainingDomainState['adherence'];
    consistency: TrainingDomainState['consistency'];
  };
  /** Volume, aderência semanal e ACWR — domínio do Variable Registry (26/09/2026), mesma matemática/mesmo byModality de qualquer outra variável. */
  trainingLoad: CompactVariableDomainRef;
  sleepRecovery: CompactVariableDomainRef;
  physicalState: CompactVariableDomainRef;
  psychologicalState: CompactVariableDomainRef;
  trainingResponse: CompactVariableDomainRef;
  painHealth: PainHealthDomainState;
  performanceCapacity: PerformanceCapacityDomainState;
  behavior: Omit<BehaviorDomainState, 'variables'> & CompactVariableDomainRef;
  lifeContext: LifeContextDomainState;
  systemDynamics: SystemDynamicsDomainState;
  /** Relato do aluno x medicao do aparelho no MESMO dia (esforco percebido x FC/ritmo/potencia; sono percebido x sono do relogio). Ver paired-evidence.ts. Ausente quando nao ha nenhum par. */
  pairedEvidence?: PairedEvidence;
  /** Carga interna percebida (PSE x minutos) por modalidade: ultima sessao comparada so' com o historico ANTERIOR + carga acumulada de 7 e 28 dias (01/11/2026). Ausente quando nao ha sessao elegivel. Nao e' dado de relogio: nunca sai pelo teto de integracoes. */
  cargaInternaPercebida?: InternalLoadContext;
  /** Desacoplamento da FC por faixa de duracao nas corridas dos ULTIMOS 7 DIAS, ja comparado pelo servidor com as corridas anteriores da mesma faixa (03/11/2026). Ausente quando nao houve corrida elegivel na semana. Ver ai-recent-trend-context.ts. */
  desacoplamentoFC?: HrDecouplingContext;
  /** Curto (3 em 7 dias) x medio (7 em 21 dias) dos indicadores que mudaram de lado, ja calculada pelo servidor (03/11/2026). Ausente quando nenhum indicador tem 28 registros com diferenca. Indicadores de relogio saem junto com os demais dados de integracao se o teto de tamanho estourar. */
  agudaCronica3x7?: AcuteChronicContext;
  /** Fotografia global por dominio (nivel + tendencia + contagem descritiva, SEM nota), ja calculada pelo servidor (03/11/2026). Indicadores de relogio/atividade saem do bloco se o teto de tamanho estourar. */
  visaoGlobalPorDominio?: DomainOverviewContext;
  evidenceQuality: {
    variablesWithData: number;
    variablesWithoutData: number;
    mostRecentObservationAt: string | null;
    variablesWithComparabilityWarning: string[];
  };
  /**
   * Ciclo menstrual (26/09/2026) — anexado por training-plans.service.ts a partir de
   * MenstrualCycleService.getAgentContext(), NUNCA calculado aqui (evita dependencia circular entre
   * training-intelligence e menstrual-cycle: este modulo ja importa training-intelligence pra
   * matematica/dinamica longitudinal). Ausente quando a aluna nao tem ciclo ativo declarado ou ainda
   * nao tem nenhum ciclo registrado — nunca um objeto com tudo null pra "completar o formato".
   */
  menstrualCycle?: import('../menstrual-cycle/menstrual-cycle.service').AgentMenstrualCycleContext;
}

export type CompactableSnapshot = Omit<VariableSnapshotResponse, 'observations'> & {
  byModality?: Record<string, Omit<VariableSnapshotResponse, 'observations'>>;
  bySource?: Record<string, Omit<VariableSnapshotResponse, 'observations'>>;
  omittedSecondarySources?: number;
};

export function compactVariable(entry: CompactableSnapshot): CompactVariableState {
  // Quebra por modalidade: cada uma passa pela MESMA funcao (recursivo), nunca uma segunda
  // matematica ou compressao diferente. So' existe quando o Snapshot ja filtrou por evidencia real.
  const byModality = entry.byModality
    ? Object.fromEntries(Object.entries(entry.byModality).map(([modality, snap]) => [modality, compactVariable(snap)]))
    : undefined;

  if (entry.evidence.n === 0) {
    // Sem nenhuma observacao: nivel/trajetoria/variabilidade/excursao nao existem pra descrever —
    // manter os campos ausentes (em vez de "null" repetido) preserva a MESMA informacao (ausencia)
    // com muito menos texto.
    return {
      evidence: {
        n: 0,
        observedSpan: entry.evidence.observedSpan,
        lastObservationAt: entry.evidence.lastObservationAt,
        instrumentVersions: entry.evidence.instrumentVersions,
        comparabilityWarning: entry.evidence.comparabilityWarning,
        isPartialWindow: true,
      },
      ...(byModality ? { byModality } : {}),
    };
  }

  const currentWeek = entry.currentWeekContext ?? undefined;

  const excursions = entry.excursions ?? [];
  const last = excursions[excursions.length - 1] ?? null;
  const mostRecentExcursion: CompactExcursionSummary | null = last
    ? {
        direction: last.direction,
        startTimestamp: last.startTimestamp,
        durationDays: last.durationDays,
        observationCount: last.observationCount,
        magnitude: last.magnitude,
        ongoing: last.ongoing,
        returned: last.returnDynamics?.returned ?? null,
        levelRecovered: last.returnDynamics?.levelRecovery.recovered ?? null,
        variabilityRecovered: last.returnDynamics?.variabilityRecovery.recovered ?? null,
        overshootOccurred: last.returnDynamics?.overshoot?.occurred ?? null,
      }
    : null;

  const anyPartialWindow = Boolean(
    entry.baseline?.isPartialWindow || Object.values(entry.movingAverages ?? {}).some((m) => m.isPartialWindow),
  );

  const otherSources = entry.bySource && Object.keys(entry.bySource).length > 0
    ? Object.fromEntries(Object.entries(entry.bySource).map(([source, snap]) => [source, compactVariable(snap)]))
    : undefined;

  return dropModalitiesEqualToGeneral({
    current: entry.current,
    trend: {
      recent: entry.trend?.short_21d?.direction ?? 'insufficient_data',
      mediumTerm: entry.trend?.medium_60d?.direction ?? 'insufficient_data',
      recentPattern: compactPattern(entry.trend?.short_21d?.pattern),
      mediumTermPattern: compactPattern(entry.trend?.medium_60d?.pattern),
    },
    baseline: entry.baseline?.value ?? null,
    deviationFromBaseline: {
      absolute: entry.deviation?.absoluteDeviation ?? null,
      relative: entry.deviation?.relativeDeviation ?? null,
    },
    variability: {
      recent: entry.variabilityChange?.recent.mad ?? null,
      habitual: entry.variabilityChange?.habitual.mad ?? null,
      change: entry.variabilityChange?.direction ?? 'insufficient_data',
    },
    habitualRange: entry.habitualRange ? { lower: entry.habitualRange.lower, upper: entry.habitualRange.upper } : null,
    currentlyOutsideHabitualRange: entry.persistence?.currentlyOutsideHabitualRange ?? null,
    mostRecentExcursion,
    totalExcursionsObserved: excursions.length,
    ...(currentWeek ? { currentWeek } : {}),
    evidence: {
      n: entry.evidence.n,
      observedSpan: entry.evidence.observedSpan,
      lastObservationAt: entry.evidence.lastObservationAt,
      instrumentVersions: entry.evidence.instrumentVersions,
      comparabilityWarning: entry.evidence.comparabilityWarning,
      isPartialWindow: anyPartialWindow,
    },
    ...(byModality ? { byModality } : {}),
    ...(otherSources ? { mainSource: entry.selectedSource ?? undefined, otherSources, ...(entry.omittedSecondarySources ? { omittedOtherSources: entry.omittedSecondarySources } : {}) } : {}),
  });
}

/**
 * 03/11/2026 (pedido de Elton): quando so UMA modalidade tem dados do indicador (ex.: volume em km da aluna que so corre; sessao de fortalecimento nao tem km), a ficha dessa modalidade e' IDENTICA a
 * ficha geral e era enviada duas vezes. Aqui a copia identica sai e fica so' o nome da modalidade em `identicoAModalidade` (nenhuma informacao se perde: os numeros sao os mesmos). Modalidade com
 * qualquer diferenca (n, tendencia, faixa...) continua em byModality — a comparacao e' pelo JSON completo da MESMA funcao compactVariable, nunca uma segunda matematica.
 */
function dropModalitiesEqualToGeneral(state: CompactVariableState): CompactVariableState {
  const { byModality, otherSources, mainSource, omittedOtherSources, ...own } = state;
  if (!byModality) return state;
  const ownJson = JSON.stringify(own);
  const equal = Object.entries(byModality).filter(([, modalityState]) => JSON.stringify(modalityState) === ownJson).map(([modality]) => modality);
  if (equal.length === 0) return state;
  const kept = Object.fromEntries(Object.entries(byModality).filter(([modality]) => !equal.includes(modality)));
  return {
    ...own,
    ...(Object.keys(kept).length > 0 ? { byModality: kept } : {}),
    identicoAModalidade: equal,
    ...(otherSources ? { mainSource, otherSources, ...(omittedOtherSources ? { omittedOtherSources } : {}) } : {}),
  } as CompactVariableState;
}

/**
 * Registra (id->estado, id->legenda) no pool compartilhado SE ainda nao estiver la — garante que
 * cada variavel e' calculada/serializada uma unica vez mesmo citada por varios dominios.
 */
function registerVariable(
  pool: Record<string, CompactVariableState>,
  legend: Record<string, VariableLegendEntry>,
  id: string,
  entry: VariableStateEntry,
): void {
  if (!(id in pool)) {
    pool[id] = compactVariable(entry);
    legend[id] = { constructLabel: entry.variable.constructLabel, scale: entry.variable.scale, direction: entry.variable.direction, evidenceKind: (() => { const definition = getVariableDefinition(id); return definition ? evidenceKindOf(definition) : 'self_report'; })() };
  }
}

function domainRef(
  pool: Record<string, CompactVariableState>,
  legend: Record<string, VariableLegendEntry>,
  domain: VariableBasedDomainState,
): CompactVariableDomainRef {
  const variableIds = Object.keys(domain.variables);
  for (const id of variableIds) {
    registerVariable(pool, legend, id, domain.variables[id]);
  }
  return { availability: domain.availability, variableIds };
}

/**
 * Deriva o Compact Agent Context a partir de um Athlete State Snapshot ja calculado. Funcao pura —
 * nao faz I/O, nao recalcula matematica, nao chama LLM. O chamador (training-plans.service.ts) e'
 * responsavel por buscar o Snapshot e tratar falha (nunca deve quebrar a geracao semanal).
 */
export function buildCompactAgentContext(snapshot: AthleteStateSnapshotV1): CompactAgentContext {
  const variables: Record<string, CompactVariableState> = {};
  const variableLegend: Record<string, VariableLegendEntry> = {};

  const sleepRecovery = domainRef(variables, variableLegend, snapshot.domains.sleepRecovery);
  const physicalState = domainRef(variables, variableLegend, snapshot.domains.physicalState);
  const psychologicalState = domainRef(variables, variableLegend, snapshot.domains.psychologicalState);
  const trainingResponse = domainRef(variables, variableLegend, snapshot.domains.trainingResponse);
  const behaviorRef = domainRef(variables, variableLegend, {
    availability: snapshot.domains.behavior.availability,
    variables: snapshot.domains.behavior.variables,
  });
  // 26/09/2026 (auditoria Volume/Aderência/ACWR, item 22 do pedido): trainingLoad é o novo domínio
  // baseado no Variable Registry (volume prescrito/realizado/extra/diferença/razão, aderência,
  // ACWR) — com trend/baseline/faixa habitual/excursão de verdade, calculado pela MESMA Camada
  // Matemática de qualquer outra variável.
  const trainingLoad = domainRef(variables, variableLegend, snapshot.domains.trainingLoad);

  return {
    athleteId: snapshot.athleteId,
    generatedAt: snapshot.generatedAt,
    variableLegend,
    variables,
    // Antes (achado da auditoria de 26/09/2026): este campo despejava snapshot.domains.training
    // INTEIRO, incluindo recentWeeks (até 12 semanas de km/sessões brutos) e modalityBreakdown
    // (all-time) — exatamente o "calendário bruto pro agente" que a arquitetura existe pra evitar.
    // Agora só os resumos leves (adesão por período, streak de consistência) passam — a trajetória
    // real de volume/aderência/ACWR vem do novo domínio trainingLoad acima, com matemática completa.
    training: {
      availability: snapshot.domains.training.availability,
      dataAvailableSince: snapshot.domains.training.dataAvailableSince,
      totalWeeksWithPlan: snapshot.domains.training.totalWeeksWithPlan,
      adherence: snapshot.domains.training.adherence,
      consistency: snapshot.domains.training.consistency,
    },
    trainingLoad,
    sleepRecovery,
    physicalState,
    psychologicalState,
    trainingResponse,
    painHealth: snapshot.domains.painHealth,
    performanceCapacity: snapshot.domains.performanceCapacity,
    behavior: {
      availability: behaviorRef.availability,
      variableIds: behaviorRef.variableIds,
      adherence: snapshot.domains.behavior.adherence,
      consistency: snapshot.domains.behavior.consistency,
      checkinsSubmittedAllTime: snapshot.domains.behavior.checkinsSubmittedAllTime,
      checkinsSkippedAllTime: snapshot.domains.behavior.checkinsSkippedAllTime,
    },
    lifeContext: snapshot.domains.lifeContext,
    systemDynamics: snapshot.domains.systemDynamics,
    ...(snapshot.pairedEvidence && (snapshot.pairedEvidence.effortVsDevice.length > 0 || snapshot.pairedEvidence.sleepPerceivedVsDevice.length > 0) ? { pairedEvidence: snapshot.pairedEvidence } : {}),
    ...(snapshot.internalLoad ? { cargaInternaPercebida: snapshot.internalLoad } : {}),
    ...(snapshot.hrDecoupling ? { desacoplamentoFC: snapshot.hrDecoupling } : {}),
    ...(snapshot.acuteChronicContext ? { agudaCronica3x7: snapshot.acuteChronicContext } : {}),
    ...(snapshot.domainOverview ? { visaoGlobalPorDominio: snapshot.domainOverview } : {}),
    evidenceQuality: snapshot.evidenceQuality.overall,
  };
}

// ── Teto de tamanho (22/10/2026) ─────────────────────────────────────────────────────────────────────────────────
// Os dados de relogio/integracoes (variaveis wearable.* e a evidencia pareada com o aparelho) COMPLEMENTAM o treino; nunca podem impedir que ele seja gerado nem afogar a IA
// em informacao. Se o contexto passar do teto, esses dados saem por inteiro (nada e' cortado pela metade, nada e' estimado) e quem chama registra a lacuna e avisa o treinador.
// Os demais dados (entrevista, historico, registros, check-in, dor) NUNCA sao removidos por este teto. Valor inicial: ~50% acima dos 27-30 KB medidos antes das integracoes;
// calibrar com o tamanho real das alunas com Health Connect (AI_CONTEXT_MAX_CHARS).
export const DEFAULT_AI_CONTEXT_MAX_CHARS = 45_000;

export function aiContextMaxChars(env: Record<string, string | undefined> = process.env): number {
  const parsed = Number(env.AI_CONTEXT_MAX_CHARS);
  return Number.isFinite(parsed) && parsed >= 5_000 ? Math.floor(parsed) : DEFAULT_AI_CONTEXT_MAX_CHARS;
}

const isIntegrationVariable = (id: string) => id.startsWith('wearable.');

export interface LimitedCompactContext {
  context: CompactAgentContext;
  /** true quando os dados de integracoes foram omitidos por exceder o teto. */
  integrationDataOmitted: boolean;
  sizeChars: number;
  maxChars: number;
}

const jsonSize = (value: unknown) => (value === undefined ? 0 : JSON.stringify(value).length);

/** Diagnostico (01/11/2026): de onde vem o tamanho do contexto. So' mede e descreve; nunca altera o contexto. */
export function describeContextSize(context: CompactAgentContext): string {
  const { variables, variableLegend, ...sections } = context;
  const entries = Object.entries(variables);
  const wearable = entries.filter(([id]) => isIntegrationVariable(id));
  const sum = (list: Array<[string, CompactVariableState]>) => list.reduce((total, [, state]) => total + jsonSize(state), 0);
  const bySection = Object.entries(sections).map(([key, value]) => [key, jsonSize(value)] as const).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([key, size]) => `${key}=${size}`);
  const biggest = entries
    .map(([id, state]) => ({ id, total: jsonSize(state), modalidades: jsonSize(state.byModality), fontes: jsonSize(state.otherSources), modalidadesN: Object.keys(state.byModality ?? {}).length, fontesN: Object.keys(state.otherSources ?? {}).length }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5)
    .map((v) => `${v.id}=${v.total}(modalidades ${v.modalidades}/${v.modalidadesN}, fontes ${v.fontes}/${v.fontesN})`);
  return `variaveis=${jsonSize(variables)} (relogio ${sum(wearable)} em ${wearable.length}, demais ${sum(entries.filter(([id]) => !isIntegrationVariable(id)))} em ${entries.length - wearable.length}); legenda=${jsonSize(variableLegend)}; pareada=${jsonSize(context.pairedEvidence)}; maiores secoes: ${bySection.join(', ')}; maiores variaveis: ${biggest.join('; ')}`;
}

export function limitCompactAgentContext(context: CompactAgentContext, maxChars: number = aiContextMaxChars()): LimitedCompactContext {
  const sizeChars = JSON.stringify(context).length;
  if (sizeChars <= maxChars) return { context, integrationDataOmitted: false, sizeChars, maxChars };
  const hasIntegrationData = Object.keys(context.variables).some(isIntegrationVariable) || context.pairedEvidence !== undefined || context.desacoplamentoFC !== undefined;
  if (!hasIntegrationData) return { context, integrationDataOmitted: false, sizeChars, maxChars }; // grande por outro motivo: nada de integracao para tirar
  const variables = Object.fromEntries(Object.entries(context.variables).filter(([id]) => !isIntegrationVariable(id)));
  const variableLegend = Object.fromEntries(Object.entries(context.variableLegend).filter(([id]) => !isIntegrationVariable(id)));
  const ref = <T extends { variableIds: string[] }>(domain: T): T => ({ ...domain, variableIds: domain.variableIds.filter((id) => !isIntegrationVariable(id)) });
  const rest = { ...context };
  delete rest.pairedEvidence;
  delete rest.desacoplamentoFC; // calculado da serie segundo a segundo do relogio: dado de integracao
  // A aguda x cronica de indicadores de relogio e' dado de integracao: sai junto com os demais; os indicadores do proprio aluno ficam.
  if (rest.agudaCronica3x7) {
    const indicadores = rest.agudaCronica3x7.indicadores.filter((item) => !isIntegrationVariable(String(item.id)));
    if (indicadores.length > 0) rest.agudaCronica3x7 = { ...rest.agudaCronica3x7, indicadores };
    else delete rest.agudaCronica3x7;
  }
  if (rest.visaoGlobalPorDominio) {
    const visao = withoutIntegrationIndicators(rest.visaoGlobalPorDominio);
    if (visao) rest.visaoGlobalPorDominio = visao;
    else delete rest.visaoGlobalPorDominio;
  }
  const limited: CompactAgentContext = {
    ...rest,
    variables,
    variableLegend,
    trainingLoad: ref(context.trainingLoad),
    sleepRecovery: ref(context.sleepRecovery),
    physicalState: ref(context.physicalState),
    psychologicalState: ref(context.psychologicalState),
    trainingResponse: ref(context.trainingResponse),
    behavior: ref(context.behavior),
  };
  return { context: limited, integrationDataOmitted: true, sizeChars, maxChars };
}
