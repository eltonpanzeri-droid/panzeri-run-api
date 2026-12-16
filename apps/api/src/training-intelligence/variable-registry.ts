import { HR_DECOUPLING_CATEGORIES, HR_DECOUPLING_CATEGORY_LABELS, hrDecouplingVariableId } from './hr-decoupling';

// VariableRegistry — fonte canonica da semantica das variaveis longitudinais do Panzeri Run.
//
// Por que isso existe (ver DIRETRIZ_MESTRA_TRAINING_INTELLIGENCE.md e
// CAMADA_MATEMATICA_LONGITUDINAL.md, secao 42): sem um registro central, cada consumidor (Admin,
// agente de IA, um endpoint novo) reinterpreta o significado de um campo do banco por conta propria
// — e e' exatamente assim que nascem duas formulas calculando a mesma coisa, ou uma calculando algo
// diferente do que o nome sugere. Este arquivo e' a UNICA fonte de verdade sobre: o que uma
// variavel significa, em que escala/direcao, de onde ela vem, e se duas versoes de instrumento que
// usam a mesma coluna do banco podem ser comparadas na mesma serie ou nao.
//
// Regra canonica das escalas 1-5 (ver GLOSSARIO_METRICAS.md): 5 = MAIOR intensidade/quantidade da
// variavel perguntada (o "constructLabel" abaixo), nunca "5 = sempre bom". RPE e' 1-10, nao 1-5.
//
// Nao e' um ORM nem um sistema de configuracao generico — e' deliberadamente simples: o suficiente
// pra impedir que uma formula generica (media, tendencia) seja aplicada numa variavel categorica,
// ou que duas versoes de instrumento com semantica diferente sejam misturadas silenciosamente numa
// mesma serie sem ninguem perceber.

export type VariableDomain =
  | 'sleep'
  | 'physical_state'
  | 'psychological_state'
  | 'training_response'
  | 'pain_health'
  | 'menstrual_cycle'
  | 'training_load';

export type VariableDataType = 'ordinal_scale' | 'categorical' | 'numeric_continuous';

/**
 * Direcao semantica. Deliberadamente NAO existe 'higher_is_better' — ver regra canonica no topo
 * do arquivo. constructLabel (no VariableDefinition) diz o que especificamente aumenta com o valor.
 */
export type SemanticDirection = 'higher_is_more_of_construct' | 'not_directional';

export type VariableSource =
  | 'student_feedback_per_workout'
  // 01/10/2026 — variavel coletada no formulario de feedback do treino, mas pertence a um registro
  // COMPARTILHADO entre sessoes (sono = uma noite, NightlySleepLog; estresse = janela movel de 24h,
  // StressCheckin), nunca a uma sessao especifica. Ver VariableDefinition.relatedTable.
  | 'student_feedback_shared_record'
  | 'student_weekly_checkin'
  | 'student_menstrual_daily_log'
  | 'student_menstrual_cycle_log'
  | 'weekly_training_load'
  // 04/10/2026 — metrica OBJETIVA de uma atividade executada (ActivityLog, qualquer provedor). Nao
  // depende de feedback; uma linha de ActivityLog = uma observacao.
  | 'activity_objective'
  // 11/10/2026 (Etapa 2.1) — indicador DERIVADO da analise deterministica de execucao (SessionExecutionAnalysis): uma linha por sessao analisada, com
  // atividade do relogio. Nunca depende de feedback do aluno; a fonte e' a comparacao prescrito x serie temporal.
  | 'session_execution_analysis'
  // 21/10/2026 — resumo de SAUDE/RECUPERACAO medido por relogio e entregue pelo provedor (sono, HRV, FC de repouso, diario): WearableSleepSummary/WearableHrvSummary/WearableDailySummary.
  // Nunca estimado nem preenchido pelo Panzeri Run; uma linha = uma observacao; so' entra na IA quando a categoria foi autorizada (ver isHealthBlockedForAi).
  | 'wearable_health'
  // 01/11/2026 — carga interna percebida da sessão (PSE × minutos) e duração usada no cálculo: derivadas do feedback da aluna (PSE, duração) e da atividade importada vinculada (duração real),
  // pela MESMA fonte única do painel (coach/training-load-rows.ts). Uma linha = uma sessão elegível. Ver internal-load.ts.
  | 'internal_load_session'
  // 02/11/2026 — carga interna percebida SEMANAL (soma das sessoes elegiveis da semana), derivada da mesma fonte unica da carga por sessao. Uma linha = uma semana com ao menos uma sessao elegivel.
  | 'internal_load_weekly';

export type MathStrategy = 'ordinal_or_continuous_stats' | 'categorical_frequency';

// NATUREZA da evidencia (21/10/2026): a IA precisa distinguir o que o aluno PERCEBE do que o aparelho MEDE ou ESTIMA e do que o sistema CALCULA — nunca tratar tudo como o mesmo tipo de fato.
//  self_report          percepcao ou relato do aluno (questionarios: esforco percebido, sono percebido, estresse, dor, fadiga...)
//  device_measurement   medicao do sensor do aparelho (FC, cadencia, potencia, elevacao, HRV, FC de repouso, passos)
//  device_estimate      estimativa do algoritmo do aparelho (etapas e duracao do sono, calorias ativas)
//  manufacturer_score   pontuacao calculada pelo fabricante (ex.: pontuacao de sono)
//  system_calculation   derivado deterministico do Panzeri Run a partir de prescricao/execucao (volume, aderencia, analise de execucao)
export type EvidenceKind = 'self_report' | 'device_measurement' | 'device_estimate' | 'manufacturer_score' | 'system_calculation';

/**
 * Onde e como um dado instrumento (versao de questionario) coleta esta variavel.
 * `field` quando e' uma coluna do Prisma; `storageLocation: 'details_json'` + `detailsKey` quando
 * o valor vive dentro do campo JSON `details` (caso de dados antigos gravados antes de existir
 * coluna propria — ex: postWorkoutMood do feedbackVersion 1).
 */
export interface InstrumentVersionSpec {
  version: number;
  field?: string;
  storageLocation?: 'column' | 'details_json';
  detailsKey?: string;
}

export interface VariableDefinition {
  variableId: string;
  domain: VariableDomain;
  dataType: VariableDataType;
  /** Rotulo do que "mais" significa nesta variavel (obrigatorio quando direction = higher_is_more_of_construct). */
  constructLabel?: string;
  scale?: { min: number; max: number; unit?: string };
  direction: SemanticDirection;
  source: VariableSource;
  // 'per_night' (01/10/2026): uma observacao por noite de sono, nao por sessao/treino — distinto de
  // 'per_day', que aqui descreve estresse (janela movel de 24h, nao uma noite fixa).
  expectedFrequency: 'per_workout' | 'per_week' | 'per_day' | 'per_night' | 'per_cycle';
  /** Estrategias matematicas permitidas — o MathLayer recusa aplicar uma estrategia fora desta lista. */
  allowedMathStrategy: MathStrategy;
  /**
   * Missing nunca e' zero (ver CAMADA_MATEMATICA_LONGITUDINAL.md). Nesta rodada so existe uma
   * politica real (nunca imputar); o campo existe para permitir politicas futuras sem redesenhar
   * a interface (ex: variaveis onde 0 e' um valor valido vs ausencia).
   */
  missingPolicy: 'never_impute';
  /** Uma entrada por versao de instrumento (feedbackVersion / checkinVersion) que coleta esta variavel. */
  // ATENCAO (14/10/2026): o leitor so' emite observacao de um completion se a versao dele estiver listada AQUI. O feedback V3 (01/10/2026) so' trocou a
  // pergunta 12 (executionVsPrescribed -> executionBehavior); TODAS as demais colunas continuam gravadas como no V2. Toda variavel do V2 que o V3 mantem
  // precisa listar a versao 3 — senao os registros V3 somem dos graficos/textos (foi o que aconteceu com cansaco e resposta pos-treino).
  versions: InstrumentVersionSpec[];
  /**
   * Se false, uma serie que misture observacoes de versoes diferentes carrega um aviso explicito
   * no `evidence` da resposta do endpoint (nunca mistura silenciosa — ver auditoria, secao B).
   */
  versionComparability: 'comparable_across_versions' | 'not_comparable_across_versions';
  /**
   * 22/10/2026 — comparabilidade ENTRE FONTES (relogios/apps diferentes medindo a mesma coisa por metodos diferentes). 'not_comparable': a Camada Matematica NUNCA mistura fontes numa
   * serie so' (media/linha de base/tendencia/faixa habitual/excursoes sao calculadas por fonte; ver TrainingIntelligenceQueryService e wearable-source.ts). Ausente = comparavel
   * (comportamento anterior). Toda variavel wearable.* e' 'not_comparable', sem excecao (decisao de Elton, 22/10/2026).
   */
  crossSourceComparability?: 'comparable' | 'not_comparable';
  /**
   * Quando true, sessoes extras (criadas pelo proprio aluno, structure.source==='student' &&
   * structure.type==='extra') sao excluidas da serie desta variavel — reservado para variaveis cujo
   * significado depende de haver uma prescricao de referencia (ex: executionVsPrescribed: nao ha
   * "prescrito" numa sessao extra). Reaproveita a MESMA deteccao de sessao extra ja usada em
   * evolution-metric.service.ts, nao cria uma segunda interpretacao do conceito.
   */
  excludeExtraSessions: boolean;
  /**
   * 01/10/2026 — quando a variavel passou a viver num registro COMPARTILHADO entre sessoes
   * (NightlySleepLog/StressCheckin), aponta pro campo que a alimenta a partir de agora: uma linha
   * da tabela relacionada = uma observacao, por construcao (nunca duplica entre sessoes do mesmo
   * dia/janela). `versions` acima continua existindo SO para o historico legado (completions
   * anteriores a esta migration, sem vinculo com a tabela nova) — ver observation-reader.service.ts,
   * readWorkoutVariable(). Variaveis sem equivalente legado (ex: as perguntas novas de horario de
   * dormir/acordar) tem `versions: []`.
   */
  relatedTable?: { table: 'nightly_sleep_log' | 'stress_checkin'; field: string };
  /** Natureza da evidencia (ver EvidenceKind). Ausente = derivada da fonte (evidenceKindOf). */
  evidenceKind?: EvidenceKind;
  notes?: string;
}

// Natureza efetiva de uma variavel: a declarada ou, na falta, a que a FONTE implica. Fonte de aluno = percepcao; leitura direta de atividade do aparelho = medicao do aparelho; analise e carga
// semanal = calculo do sistema.
export function evidenceKindOf(definition: VariableDefinition): EvidenceKind {
  if (definition.evidenceKind) return definition.evidenceKind;
  switch (definition.source) {
    case 'wearable_health':
    case 'activity_objective':
      return 'device_measurement';
    case 'session_execution_analysis':
    case 'weekly_training_load':
    case 'internal_load_session':
    case 'internal_load_weekly':
      return 'system_calculation';
    default:
      return 'self_report';
  }
}

export const VARIABLE_REGISTRY: Record<string, VariableDefinition> = {
  // ---------------------------------------------------------------------------------------------
  // Feedback por treino (WorkoutCompletion) — bloco Sono
  // ---------------------------------------------------------------------------------------------
  'workout.preSleepQuality': {
    variableId: 'workout.preSleepQuality',
    domain: 'sleep',
    dataType: 'ordinal_scale',
    constructLabel: 'qualidade do sono',
    scale: { min: 1, max: 5 },
    direction: 'higher_is_more_of_construct',
    source: 'student_feedback_shared_record',
    expectedFrequency: 'per_night',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    relatedTable: { table: 'nightly_sleep_log', field: 'sleepQuality' },
    versions: [
      { version: 1, field: 'preSleepQuality', storageLocation: 'column' },
      { version: 2, field: 'preSleepQuality', storageLocation: 'column' },
      { version: 3, field: 'preSleepQuality', storageLocation: 'column' },
    ],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes:
      'Pergunta 1 (v2) / bloco 1 (v1) — mesma semantica, sem mudanca de escala. A partir de ' +
      '01/10/2026 pertence a UMA NOITE (NightlySleepLog), nao mais a cada sessao — versions acima ' +
      'so cobre completions anteriores a essa data (sem nightlySleepLogId vinculado).',
  },
  'workout.sleepDurationHoursEstimate': {
    variableId: 'workout.sleepDurationHoursEstimate',
    domain: 'sleep',
    dataType: 'numeric_continuous',
    constructLabel: 'horas de sono estimadas',
    scale: { min: 0, max: 12, unit: 'horas' },
    direction: 'higher_is_more_of_construct',
    source: 'student_feedback_shared_record',
    expectedFrequency: 'per_night',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    relatedTable: { table: 'nightly_sleep_log', field: 'sleepDurationHoursEstimate' },
    versions: [{ version: 2, field: 'sleepDurationHoursEstimate', storageLocation: 'column' }, { version: 3, field: 'sleepDurationHoursEstimate', storageLocation: 'column' }],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes:
      'Transcricao numerica direta da categoria escolhida (ponto medio da faixa), sem formula nova ' +
      '— ver sleepDurationHoursEstimate() em workout-completions.service.ts. So existe a partir da v2. ' +
      'A partir de 01/10/2026 pertence a UMA NOITE (NightlySleepLog), ver nota em workout.preSleepQuality.',
  },
  // 01/10/2026: sleepScheduleIrregularity (pergunta 3, "irregularidade do horario") foi SUBSTITUIDA
  // por bedtimeShiftDirection (ver abaixo) — perdia a direcao do desvio. Esta variavel NAO tem
  // relatedTable: fica congelada lendo so o historico legado (versions), nunca mais ganha dado novo.
  'workout.sleepScheduleIrregularity': {
    variableId: 'workout.sleepScheduleIrregularity',
    domain: 'sleep',
    dataType: 'ordinal_scale',
    constructLabel: 'irregularidade do horario de dormir',
    scale: { min: 1, max: 5 },
    direction: 'higher_is_more_of_construct',
    source: 'student_feedback_per_workout',
    expectedFrequency: 'per_workout',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [{ version: 2, field: 'sleepScheduleIrregularity', storageLocation: 'column' }],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes: 'Substituida por workout.bedtimeShiftDirection em 01/10/2026 — historico preservado, sem dado novo a partir desta data.',
  },
  // 01/10/2026, NOVA — substitui workout.sleepScheduleIrregularity. Direcao+magnitude, nao escala
  // de intensidade: categorica por design (ver nota da proibicao de escala artificial no pedido).
  'workout.bedtimeShiftDirection': {
    variableId: 'workout.bedtimeShiftDirection',
    domain: 'sleep',
    dataType: 'categorical',
    direction: 'not_directional',
    source: 'student_feedback_shared_record',
    expectedFrequency: 'per_night',
    allowedMathStrategy: 'categorical_frequency',
    missingPolicy: 'never_impute',
    relatedTable: { table: 'nightly_sleep_log', field: 'bedtimeShiftDirection' },
    versions: [],
    versionComparability: 'not_comparable_across_versions',
    excludeExtraSessions: false,
    notes: 'Categorica com 7 niveis (much_earlier..much_later) — nunca forcar numa escala 1-5 artificial.',
  },
  // 01/10/2026, NOVA — mesma logica/categorias de bedtimeShiftDirection, para o horario de acordar.
  'workout.wakeTimeShiftDirection': {
    variableId: 'workout.wakeTimeShiftDirection',
    domain: 'sleep',
    dataType: 'categorical',
    direction: 'not_directional',
    source: 'student_feedback_shared_record',
    expectedFrequency: 'per_night',
    allowedMathStrategy: 'categorical_frequency',
    missingPolicy: 'never_impute',
    relatedTable: { table: 'nightly_sleep_log', field: 'wakeTimeShiftDirection' },
    versions: [],
    versionComparability: 'not_comparable_across_versions',
    excludeExtraSessions: false,
    notes: 'Categorica com 7 niveis (much_earlier..much_later) — nunca forcar numa escala 1-5 artificial.',
  },
  'workout.sleepInterruption': {
    variableId: 'workout.sleepInterruption',
    domain: 'sleep',
    dataType: 'ordinal_scale',
    constructLabel: 'interrupcao do sono durante a noite',
    scale: { min: 1, max: 5 },
    direction: 'higher_is_more_of_construct',
    source: 'student_feedback_shared_record',
    expectedFrequency: 'per_night',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    relatedTable: { table: 'nightly_sleep_log', field: 'sleepInterruption' },
    versions: [{ version: 2, field: 'sleepInterruption', storageLocation: 'column' }, { version: 3, field: 'sleepInterruption', storageLocation: 'column' }],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes: 'A partir de 01/10/2026 pertence a UMA NOITE (NightlySleepLog), ver nota em workout.preSleepQuality.',
  },
  'workout.sleepDifficulty': {
    variableId: 'workout.sleepDifficulty',
    domain: 'sleep',
    dataType: 'ordinal_scale',
    constructLabel: 'dificuldade para pegar no sono',
    scale: { min: 1, max: 5 },
    direction: 'higher_is_more_of_construct',
    source: 'student_feedback_shared_record',
    expectedFrequency: 'per_night',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    relatedTable: { table: 'nightly_sleep_log', field: 'sleepDifficulty' },
    versions: [{ version: 2, field: 'sleepDifficulty', storageLocation: 'column' }, { version: 3, field: 'sleepDifficulty', storageLocation: 'column' }],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes: 'A partir de 01/10/2026 pertence a UMA NOITE (NightlySleepLog), ver nota em workout.preSleepQuality.',
  },

  // ---------------------------------------------------------------------------------------------
  // Feedback por treino — bloco Estado antes do treino
  // ---------------------------------------------------------------------------------------------
  'workout.prePhysicalFatigue': {
    variableId: 'workout.prePhysicalFatigue',
    domain: 'physical_state',
    dataType: 'ordinal_scale',
    constructLabel: 'cansaco fisico antes do treino',
    scale: { min: 1, max: 5 },
    direction: 'higher_is_more_of_construct',
    source: 'student_feedback_per_workout',
    expectedFrequency: 'per_workout',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [
      { version: 1, field: 'prePhysicalFatigue', storageLocation: 'column' },
      { version: 2, field: 'prePhysicalFatigue', storageLocation: 'column' },
      { version: 3, field: 'prePhysicalFatigue', storageLocation: 'column' },
    ],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
  },
  'workout.preMentalFatigue': {
    variableId: 'workout.preMentalFatigue',
    domain: 'psychological_state',
    dataType: 'ordinal_scale',
    constructLabel: 'cansaco mental antes do treino',
    scale: { min: 1, max: 5 },
    direction: 'higher_is_more_of_construct',
    source: 'student_feedback_per_workout',
    expectedFrequency: 'per_workout',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [{ version: 2, field: 'preMentalFatigue', storageLocation: 'column' }, { version: 3, field: 'preMentalFatigue', storageLocation: 'column' }],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes: 'Pergunta nova a partir da v2 — sem equivalente na v1.',
  },
  'workout.preStressLevel': {
    variableId: 'workout.preStressLevel',
    domain: 'psychological_state',
    dataType: 'ordinal_scale',
    constructLabel: 'nivel de estresse',
    scale: { min: 1, max: 5 },
    direction: 'higher_is_more_of_construct',
    source: 'student_feedback_shared_record',
    expectedFrequency: 'per_day',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    relatedTable: { table: 'stress_checkin', field: 'stressLevel' },
    versions: [
      { version: 1, field: 'preStressLevel', storageLocation: 'column' },
      { version: 2, field: 'preStressLevel', storageLocation: 'column' },
      { version: 3, field: 'preStressLevel', storageLocation: 'column' },
    ],
    versionComparability: 'not_comparable_across_versions',
    excludeExtraSessions: false,
    notes:
      'MESMA coluna/escala, janela temporal mudou duas vezes: v1 media "no instante antes de ' +
      'comecar", v2 "no ultimo dia" (ainda por sessao). A partir de 01/10/2026 (StressCheckin) vira ' +
      '"ultimas 24h" com timestamp REAL da resposta (respondedAt), reaproveitado entre sessoes na ' +
      'mesma janela — nao e correto tratar como serie continua entre essas janelas sem aviso.',
  },
  // 01/10/2026, NOVA — "Nas ultimas 24 horas, com que frequencia voce passou por momentos que
  // aumentaram claramente seu estresse?" Distinta de preStressLevel (intensidade geral); mede
  // frequencia de eventos. Sem equivalente legado — versions: [].
  'workout.stressEventFrequency': {
    variableId: 'workout.stressEventFrequency',
    domain: 'psychological_state',
    dataType: 'ordinal_scale',
    constructLabel: 'frequencia de momentos de estresse nas ultimas 24h',
    scale: { min: 1, max: 5 },
    direction: 'higher_is_more_of_construct',
    source: 'student_feedback_shared_record',
    expectedFrequency: 'per_day',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    relatedTable: { table: 'stress_checkin', field: 'stressEventFrequency' },
    versions: [],
    versionComparability: 'not_comparable_across_versions',
    excludeExtraSessions: false,
  },
  'workout.preMotivation': {
    variableId: 'workout.preMotivation',
    domain: 'psychological_state',
    dataType: 'ordinal_scale',
    constructLabel: 'vontade de treinar',
    scale: { min: 1, max: 5 },
    direction: 'higher_is_more_of_construct',
    source: 'student_feedback_per_workout',
    expectedFrequency: 'per_workout',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [
      { version: 1, field: 'preMotivation', storageLocation: 'column' },
      { version: 2, field: 'preMotivation', storageLocation: 'column' },
      { version: 3, field: 'preMotivation', storageLocation: 'column' },
    ],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes: 'Redacao adaptada na v2 (mais concreta), mesma coluna e mesma variavel conceitual.',
  },

  // ---------------------------------------------------------------------------------------------
  // Feedback por treino — bloco Resposta ao treino
  // ---------------------------------------------------------------------------------------------
  'workout.perceivedEffort': {
    variableId: 'workout.perceivedEffort',
    domain: 'training_response',
    dataType: 'ordinal_scale',
    constructLabel: 'percepcao de esforco (RPE)',
    scale: { min: 1, max: 10 },
    direction: 'higher_is_more_of_construct',
    source: 'student_feedback_per_workout',
    expectedFrequency: 'per_workout',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [
      { version: 1, field: 'perceivedEffort', storageLocation: 'column' },
      { version: 2, field: 'perceivedEffort', storageLocation: 'column' },
      { version: 3, field: 'perceivedEffort', storageLocation: 'column' },
    ],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes: 'Escala 1-10 (RPE classico), nunca convertida para 1-5.',
  },
  'workout.satisfactionElaboracao': {
    variableId: 'workout.satisfactionElaboracao',
    domain: 'training_response',
    dataType: 'ordinal_scale',
    constructLabel: 'satisfacao com a elaboracao do treino',
    scale: { min: 1, max: 5 },
    direction: 'higher_is_more_of_construct',
    source: 'student_feedback_per_workout',
    expectedFrequency: 'per_workout',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [
      { version: 1, field: 'satisfactionElaboracao', storageLocation: 'column' },
      { version: 2, field: 'satisfactionElaboracao', storageLocation: 'column' },
      { version: 3, field: 'satisfactionElaboracao', storageLocation: 'column' },
    ],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes:
      'Gravada como categoria (amei..detestei); ObservationReader converte pra 1-5 usando o mesmo ' +
      'SATISFACTION_SCORE ja usado em workout-completions.service.ts (nao duplica a tabela de conversao).',
  },
  'workout.executionVsPrescribed': {
    variableId: 'workout.executionVsPrescribed',
    domain: 'training_response',
    dataType: 'ordinal_scale',
    constructLabel: 'desvio da execucao em relacao ao prescrito (1=bem menos, 3=como prescrito, 5=bem mais)',
    scale: { min: 1, max: 5 },
    direction: 'not_directional',
    source: 'student_feedback_per_workout',
    expectedFrequency: 'per_workout',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [{ version: 2, field: 'executionVsPrescribed', storageLocation: 'column' }],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: true,
    notes:
      'Substitui satisfactionCapacidade a partir da v2, mas NAO e comparavel a ela (escala com ' +
      'significado diferente — ver schema.prisma). Excluida em sessoes extra: nao ha "prescrito" ' +
      'de referencia numa sessao que o proprio aluno criou. CONGELADA em 01/10/2026: substituida ' +
      'por workout.executionBehavior (categorica/comportamental, nao ordinal) — esta variavel so ' +
      'ganha novas observacoes de completions antigos (feedbackVersion 2 sem executionBehavior); ' +
      'as duas NUNCA devem ser combinadas na mesma serie/media/baseline, sao semanticas diferentes.',
  },
  // 01/10/2026 — substitui workout.executionVsPrescribed. Mede o COMPORTAMENTO do aluno diante da
  // prescricao (seguiu / adaptou / mudou muito / trocou de treino / interrompeu), nunca
  // distancia/duracao/intensidade/ritmo/volume (isso fica com o dado objetivo de execucao,
  // incluindo integracoes de relogio). Categorica por design: as 5 alternativas NAO tem ordem nem
  // intensidade entre si — nunca calcular media/baseline/tendencia nem interpretar uma categoria
  // como "mais" ou "melhor" que outra. "Nao fiz o treino" nao e uma destas categorias (tem fluxo
  // proprio, status 'missed') — so se aplica quando houve inicio/execucao real.
  'workout.executionBehavior': {
    variableId: 'workout.executionBehavior',
    domain: 'training_response',
    dataType: 'categorical',
    direction: 'not_directional',
    source: 'student_feedback_per_workout',
    expectedFrequency: 'per_workout',
    allowedMathStrategy: 'categorical_frequency',
    missingPolicy: 'never_impute',
    versions: [{ version: 3, field: 'executionBehavior', storageLocation: 'column' }],
    versionComparability: 'not_comparable_across_versions',
    excludeExtraSessions: true,
    notes:
      'Substitui workout.executionVsPrescribed (01/10/2026) — serie SEPARADA e NAO comparavel ' +
      '(semantica quantitativa antiga vs. categorica/comportamental nova). Historico antigo ' +
      'preservado intacto em workout.executionVsPrescribed, nunca migrado nem reinterpretado.',
  },
  'workout.postPhysicalFatigue': {
    variableId: 'workout.postPhysicalFatigue',
    domain: 'training_response',
    dataType: 'ordinal_scale',
    constructLabel: 'cansaco fisico provocado pelo treino',
    scale: { min: 1, max: 5 },
    direction: 'higher_is_more_of_construct',
    source: 'student_feedback_per_workout',
    expectedFrequency: 'per_workout',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [{ version: 2, field: 'postPhysicalFatigue', storageLocation: 'column' }, { version: 3, field: 'postPhysicalFatigue', storageLocation: 'column' }],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes:
      'NAO e comparavel a postWorkoutFeeling (v1): direcao oposta (postWorkoutFeeling 1=mal/5=bem; ' +
      'esta e 1=pouco cansaco/5=muito cansaco). Por isso e uma variableId separada, nunca a mesma serie.',
  },
  'workout.postMentalFatigue': {
    variableId: 'workout.postMentalFatigue',
    domain: 'psychological_state',
    dataType: 'ordinal_scale',
    constructLabel: 'cansaco mental provocado pelo treino',
    scale: { min: 1, max: 5 },
    direction: 'higher_is_more_of_construct',
    source: 'student_feedback_per_workout',
    expectedFrequency: 'per_workout',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [{ version: 2, field: 'postMentalFatigue', storageLocation: 'column' }, { version: 3, field: 'postMentalFatigue', storageLocation: 'column' }],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes: 'Pergunta nova a partir da v2 — sem equivalente na v1.',
  },
  'workout.emotionalExperienceDuring': {
    variableId: 'workout.emotionalExperienceDuring',
    domain: 'psychological_state',
    dataType: 'ordinal_scale',
    constructLabel: 'experiencia emocional durante o treino',
    scale: { min: 1, max: 5 },
    direction: 'higher_is_more_of_construct',
    source: 'student_feedback_per_workout',
    expectedFrequency: 'per_workout',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [
      { version: 1, storageLocation: 'details_json', detailsKey: 'postWorkoutMood' },
      { version: 2, field: 'emotionalExperienceDuring', storageLocation: 'column' },
      { version: 3, field: 'emotionalExperienceDuring', storageLocation: 'column' },
    ],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes:
      'Mesma variavel conceitual em v1 (guardada em details.postWorkoutMood, sem coluna propria) e ' +
      'v2 (promovida a coluna). Nao e mudanca de semantica, so de local de armazenamento — ver ' +
      'schema.prisma. ObservationReader le dos dois lugares conforme feedbackVersion da sessao.',
  },
  'workout.mentalStateChangePrePost': {
    variableId: 'workout.mentalStateChangePrePost',
    domain: 'psychological_state',
    dataType: 'ordinal_scale',
    constructLabel: 'mudanca do estado mental comparando antes x depois do treino (1=muito pior, 5=muito melhor)',
    scale: { min: 1, max: 5 },
    direction: 'not_directional',
    source: 'student_feedback_per_workout',
    expectedFrequency: 'per_workout',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [{ version: 2, field: 'mentalStateChangePrePost', storageLocation: 'column' }, { version: 3, field: 'mentalStateChangePrePost', storageLocation: 'column' }],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes: 'Pergunta nova a partir da v2 — nao redundante com emotionalExperienceDuring (mede mudanca, nao experiencia durante).',
  },
  'workout.painFlag': {
    variableId: 'workout.painFlag',
    domain: 'pain_health',
    dataType: 'categorical',
    direction: 'not_directional',
    source: 'student_feedback_per_workout',
    expectedFrequency: 'per_workout',
    allowedMathStrategy: 'categorical_frequency',
    missingPolicy: 'never_impute',
    versions: [
      { version: 1, field: 'painFlag', storageLocation: 'column' },
      { version: 2, field: 'painFlag', storageLocation: 'column' },
      { version: 3, field: 'painFlag', storageLocation: 'column' },
    ],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes:
      'Categorica (none|leve|moderado|forte) — MathLayer desta rodada so opera sobre ordinal_scale/' +
      'numeric_continuous; incluida aqui pra provar que o registry nao presume que toda variavel e numerica.',
  },

  // ---------------------------------------------------------------------------------------------
  // Check-in semanal (WeeklyCheckIn) — colunas comparaveis v2/v3
  // ---------------------------------------------------------------------------------------------
  'checkin.prescriptionLiking': {
    variableId: 'checkin.prescriptionLiking',
    domain: 'training_response',
    dataType: 'ordinal_scale',
    constructLabel: 'quanto gostou dos treinos prescritos na semana',
    scale: { min: 1, max: 5 },
    direction: 'higher_is_more_of_construct',
    source: 'student_weekly_checkin',
    expectedFrequency: 'per_week',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [
      { version: 2, field: 'prescriptionLiking', storageLocation: 'column' },
      { version: 3, field: 'prescriptionLiking', storageLocation: 'column' },
    ],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes: 'Coluna reaproveitada identica entre v2 e v3 (weekly-checkin.service.ts).',
  },
  'checkin.prescriptionSuitability': {
    variableId: 'checkin.prescriptionSuitability',
    domain: 'training_response',
    dataType: 'ordinal_scale',
    constructLabel: 'adequacao percebida dos treinos prescritos',
    scale: { min: 1, max: 5 },
    direction: 'higher_is_more_of_construct',
    source: 'student_weekly_checkin',
    expectedFrequency: 'per_week',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [
      { version: 2, field: 'prescriptionSuitability', storageLocation: 'column' },
      { version: 3, field: 'prescriptionSuitability', storageLocation: 'column' },
    ],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
  },
  'checkin.executionSatisfaction': {
    variableId: 'checkin.executionSatisfaction',
    domain: 'training_response',
    dataType: 'ordinal_scale',
    constructLabel: 'satisfacao com a propria execucao na semana',
    scale: { min: 1, max: 5 },
    direction: 'higher_is_more_of_construct',
    source: 'student_weekly_checkin',
    expectedFrequency: 'per_week',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [
      { version: 2, field: 'executionSatisfaction', storageLocation: 'column' },
      { version: 3, field: 'executionSatisfaction', storageLocation: 'column' },
    ],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
  },
  'checkin.bodyResponseVsNormal': {
    variableId: 'checkin.bodyResponseVsNormal',
    domain: 'physical_state',
    dataType: 'ordinal_scale',
    constructLabel: 'resposta do corpo comparada ao normal do proprio aluno',
    scale: { min: 1, max: 5 },
    direction: 'not_directional',
    source: 'student_weekly_checkin',
    expectedFrequency: 'per_week',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [
      { version: 2, field: 'bodyResponseVsNormal', storageLocation: 'column' },
      { version: 3, field: 'bodyResponseVsNormal', storageLocation: 'column' },
    ],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
  },
  'checkin.postWeekMotivation': {
    variableId: 'checkin.postWeekMotivation',
    domain: 'psychological_state',
    dataType: 'ordinal_scale',
    constructLabel: 'motivacao ao final da semana',
    scale: { min: 1, max: 5 },
    direction: 'higher_is_more_of_construct',
    source: 'student_weekly_checkin',
    expectedFrequency: 'per_week',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [
      { version: 2, field: 'postWeekMotivation', storageLocation: 'column' },
      { version: 3, field: 'postWeekMotivation', storageLocation: 'column' },
    ],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
  },
  'checkin.weekDemandVsNormal': {
    variableId: 'checkin.weekDemandVsNormal',
    domain: 'training_response',
    dataType: 'ordinal_scale',
    constructLabel: 'exigencia da semana comparada ao normal do proprio aluno',
    scale: { min: 1, max: 5 },
    direction: 'higher_is_more_of_construct',
    source: 'student_weekly_checkin',
    expectedFrequency: 'per_week',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [{ version: 3, field: 'weekDemandVsNormal', storageLocation: 'column' }],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes: 'Variavel nova na v3, sem equivalente anterior.',
  },
  'checkin.expectedRoutineInterference': {
    variableId: 'checkin.expectedRoutineInterference',
    domain: 'training_response',
    dataType: 'ordinal_scale',
    constructLabel: 'interferencia esperada da rotina na proxima semana',
    scale: { min: 1, max: 5 },
    direction: 'higher_is_more_of_construct',
    source: 'student_weekly_checkin',
    expectedFrequency: 'per_week',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [{ version: 3, field: 'expectedRoutineInterference', storageLocation: 'column' }],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes:
      'Coluna NOVA na v3 (nao reaproveita routineInterference nem expectedScheduleFeasibility da v2, ' +
      'que tinham escala invertida e janela temporal diferente — ver schema.prisma).',
  },

  // ---------------------------------------------------------------------------------------------
  // Ciclo menstrual (MenstrualDailyLog) — evolucao do acompanhamento menstrual, 25/09/2026.
  // Registro diario opcional (upsert por data) — nao tem dimensao de modalidade (nao e' por treino).
  // ---------------------------------------------------------------------------------------------
  'cycle.crampsLevel': {
    variableId: 'cycle.crampsLevel',
    domain: 'menstrual_cycle',
    dataType: 'ordinal_scale',
    constructLabel: 'intensidade de cólica',
    scale: { min: 1, max: 5 },
    direction: 'higher_is_more_of_construct',
    source: 'student_menstrual_daily_log',
    expectedFrequency: 'per_day',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [{ version: 1, field: 'crampsLevel', storageLocation: 'column' }],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
  },
  'cycle.energyLevel': {
    variableId: 'cycle.energyLevel',
    domain: 'menstrual_cycle',
    dataType: 'ordinal_scale',
    constructLabel: 'energia',
    scale: { min: 1, max: 5 },
    direction: 'higher_is_more_of_construct',
    source: 'student_menstrual_daily_log',
    expectedFrequency: 'per_day',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [{ version: 1, field: 'energyLevel', storageLocation: 'column' }],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
  },
  'cycle.moodLevel': {
    variableId: 'cycle.moodLevel',
    domain: 'menstrual_cycle',
    dataType: 'ordinal_scale',
    constructLabel: 'estabilidade de humor',
    scale: { min: 1, max: 5 },
    direction: 'higher_is_more_of_construct',
    source: 'student_menstrual_daily_log',
    expectedFrequency: 'per_day',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [{ version: 1, field: 'moodLevel', storageLocation: 'column' }],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes: '1 = muito instável, 5 = muito estável (nunca "5 = feliz") — ver MenstrualDailyLog no schema.',
  },

  // ---------------------------------------------------------------------------------------------
  // Ciclo menstrual (MenstrualCycleLog) — item 5 do pedido de 26/09 (domínio na Exploração
  // Longitudinal do Admin). Uma "observação" aqui não é diária: cada uma representa um CICLO
  // inteiro, disponível só quando o intervalo se torna conhecido (ver ObservationReader). Isso
  // faz duração de ciclo/menstruação passarem pela MESMA matemática (tendência/baseline/faixa
  // habitual/excursão) de qualquer outra variável, sem nenhuma tela nova no Admin — a Exploração
  // Longitudinal já lista qualquer variável do domínio automaticamente.
  // ---------------------------------------------------------------------------------------------
  'cycle.cycleLengthDays': {
    variableId: 'cycle.cycleLengthDays',
    domain: 'menstrual_cycle',
    dataType: 'numeric_continuous',
    constructLabel: 'duração do ciclo em dias',
    scale: { min: 15, max: 60, unit: 'dias' },
    direction: 'not_directional',
    source: 'student_menstrual_cycle_log',
    expectedFrequency: 'per_cycle',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [{ version: 1, field: 'cycleStartDate', storageLocation: 'column' }],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes:
      'So existe UMA observação por INTERVALO entre dois inícios sucessivos (não por ciclo isolado) — ' +
      'o último ciclo registrado nunca gera observação porque a duração dele só é conhecida quando o ' +
      'PRÓXIMO começar (mesma regra de getCycleOverview em menstrual-cycle.service.ts, sem segunda ' +
      'matemática). Timestamp = data de início do ciclo seguinte (quando o valor passou a ser sabido).',
  },
  'cycle.periodLengthDays': {
    variableId: 'cycle.periodLengthDays',
    domain: 'menstrual_cycle',
    dataType: 'numeric_continuous',
    constructLabel: 'duração da menstruação em dias',
    scale: { min: 1, max: 15, unit: 'dias' },
    direction: 'not_directional',
    source: 'student_menstrual_cycle_log',
    expectedFrequency: 'per_cycle',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [{ version: 1, field: 'cycleEndDate', storageLocation: 'column' }],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes: 'So existe quando o FIM do sangramento foi informado — nunca inventa um fim. Timestamp = data de início daquele ciclo.',
  },

  // ---------------------------------------------------------------------------------------------
  // Volume, aderência e carga semanal (26/09/2026 — auditoria Volume/Aderência/ACWR). Fonte real:
  // EvolutionMetricService (evolution-metric.service.ts), NUNCA recalculado aqui — este arquivo só
  // registra a SEMÂNTICA de cada série já existente. Granularidade semanal real (expectedFrequency
  // 'per_week') — MM21/MM60/MM200 continuam significando 21/60/200 DIAS de calendário (a Camada
  // Matemática já trabalha por calendar_days, nunca por contagem de observações), então uma janela
  // de "MM21" aqui cobre ~3 semanas de dados, não 21 semanas — a UI mostra n/coverage reais, nunca
  // esconde a amostra pequena atrás de um rótulo enganoso.
  // ---------------------------------------------------------------------------------------------
  'training.volumePrescribedKm': {
    variableId: 'training.volumePrescribedKm',
    domain: 'training_load',
    dataType: 'numeric_continuous',
    constructLabel: 'volume prescrito',
    scale: { min: 0, max: 200, unit: 'km' },
    direction: 'not_directional',
    source: 'weekly_training_load',
    expectedFrequency: 'per_week',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [{ version: 1, field: 'kmPrescritos', storageLocation: 'column' }],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes: 'Soma de km planejados (TrainingSession.distanceKm) na semana — inclui apenas sessões com distância planejada preenchida. Ausente (nunca zero) quando nenhuma sessão da semana tinha km planejado.',
  },
  'training.volumeCompletedTotalKm': {
    variableId: 'training.volumeCompletedTotalKm',
    domain: 'training_load',
    dataType: 'numeric_continuous',
    constructLabel: 'volume total realizado',
    scale: { min: 0, max: 200, unit: 'km' },
    direction: 'not_directional',
    source: 'weekly_training_load',
    expectedFrequency: 'per_week',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [{ version: 1, field: 'kmPercorridos', storageLocation: 'column' }],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes: 'kmPercorridos de EvolutionMetricService — soma de km das sessões FEITAS (done/adjusted) na semana, JÁ INCLUINDO sessões extras (ver volumeCompletedPrescribedOnlyKm pra isolar só o prescrito). Esta é a série usada como "carga semanal" pro ACWR.',
  },
  'training.volumeCompletedPrescribedOnlyKm': {
    variableId: 'training.volumeCompletedPrescribedOnlyKm',
    domain: 'training_load',
    dataType: 'numeric_continuous',
    constructLabel: 'volume realizado (só sessões prescritas)',
    scale: { min: 0, max: 200, unit: 'km' },
    direction: 'not_directional',
    source: 'weekly_training_load',
    expectedFrequency: 'per_week',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [{ version: 1, field: 'kmPercorridos', storageLocation: 'column' }],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: true,
    notes: 'kmPercorridos MENOS kmExtras — isola o volume que veio da prescrição em si, sem o que o aluno fez por iniciativa própria. Item 2 do pedido: nunca fundir prescrito-executado com extra na mesma série.',
  },
  'training.volumeExtraKm': {
    variableId: 'training.volumeExtraKm',
    domain: 'training_load',
    dataType: 'numeric_continuous',
    constructLabel: 'volume extra (iniciativa própria)',
    scale: { min: 0, max: 100, unit: 'km' },
    direction: 'not_directional',
    source: 'weekly_training_load',
    expectedFrequency: 'per_week',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [{ version: 1, field: 'kmExtras', storageLocation: 'column' }],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes: 'kmExtras de EvolutionMetricService — km de sessões criadas pelo próprio aluno (structure.source=student, type=extra). Ausente (nunca zero) na semana em que não houve nenhuma sessão extra.',
  },
  'training.volumeDiffAbsoluteKm': {
    variableId: 'training.volumeDiffAbsoluteKm',
    domain: 'training_load',
    dataType: 'numeric_continuous',
    constructLabel: 'diferença realizado menos prescrito',
    scale: { min: -100, max: 100, unit: 'km' },
    direction: 'not_directional',
    source: 'weekly_training_load',
    expectedFrequency: 'per_week',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [{ version: 1, storageLocation: 'details_json', detailsKey: 'volumeDiffAbsoluteKm' }],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes: 'volumeCompletedTotalKm − volumePrescribedKm, calculado só quando AMBOS existem naquela semana (nunca inventa um dos dois pra completar a subtração — semana sem km prescrito não vira "diferença de -X").',
  },
  'training.volumeRatioCompletedPrescribed': {
    variableId: 'training.volumeRatioCompletedPrescribed',
    domain: 'training_load',
    dataType: 'numeric_continuous',
    constructLabel: 'razão realizado/prescrito',
    scale: { min: 0, max: 3 },
    direction: 'not_directional',
    source: 'weekly_training_load',
    expectedFrequency: 'per_week',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [{ version: 1, storageLocation: 'details_json', detailsKey: 'volumeRatioCompletedPrescribed' }],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes: 'volumeCompletedTotalKm ÷ volumePrescribedKm — só existe quando prescrito > 0 (item 3 do pedido: semana sem prescrição NUNCA vira 0% nem 100%, simplesmente não gera observação nessa semana).',
  },
  'training.adherencePercent': {
    variableId: 'training.adherencePercent',
    domain: 'training_load',
    dataType: 'numeric_continuous',
    constructLabel: 'aderência semanal',
    scale: { min: 0, max: 100, unit: '%' },
    direction: 'higher_is_more_of_construct',
    source: 'weekly_training_load',
    expectedFrequency: 'per_week',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [{ version: 1, field: 'adherencePercent', storageLocation: 'column' }],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes:
      'feitas ÷ (feitas + não-feitas) — sem registro NUNCA entra no denominador (mesma fórmula canônica de EvolutionMetricService/coach.service.ts). Ausente (nunca 0%) na semana em que feitas+naoFeitas=0. ' +
      'Numerador/denominador/coverage reais ficam no context de cada observação (context.numerator/denominator/coveragePercent) — a % nunca aparece sem o tamanho da amostra por trás.',
  },
  // ---------------------------------------------------------------------------------------------
  // Carga interna percebida (01/11/2026). Três variáveis DISTINTAS: PSE (workout.perceivedEffort, acima), duração usada e carga = PSE × minutos. A carga nunca substitui a PSE isolada.
  // Por sessão ELEGÍVEL (feita/ajustada, com PSE 1–10 e duração utilizável — nada é estimado), por modalidade (context.modality). Referências SEMPRE só com sessões anteriores (reference-series.ts).
  // Interpretação (obrigatória para a IA): PSE/carga alta NÃO é experiência emocional negativa, NÃO é recuperação insuficiente e NÃO é, sozinha, aumento comprovado de risco de lesão; carga baixa NÃO
  // significa prontidão para mais treino. Descreve a EXIGÊNCIA PERCEBIDA × EXPOSIÇÃO (duração); emoção, satisfação, fadiga e recuperação vêm de outras variáveis.
  // ---------------------------------------------------------------------------------------------
  'workout.sessionInternalLoad': {
    variableId: 'workout.sessionInternalLoad',
    domain: 'training_load',
    dataType: 'numeric_continuous',
    constructLabel: 'carga interna percebida da sessão (PSE × minutos)',
    scale: { min: 0, max: 8000, unit: 'UA' },
    direction: 'not_directional',
    source: 'internal_load_session',
    expectedFrequency: 'per_workout',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [{ version: 1, storageLocation: 'column' }],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes:
      'Carga = PSE da sessão (1 a 10, informada pela aluna) × duração efetiva em minutos, em UA (unidade arbitrária). Duração: a da atividade importada corretamente vinculada (relógio) quando existe; senão a informada pela aluna — nunca estimada. ' +
      'Sessões sem PSE ou sem duração utilizável NÃO geram observação (ficam fora, com motivo, no painel). Sessões extras entram. PSE e duração originais estão no context de cada observação (rpe, minutes, durationSource). ' +
      'Descreve exigência percebida × tempo de exposição: não mede risco, fadiga, prontidão nem experiência emocional.',
  },
  'workout.sessionDurationUsedMin': {
    variableId: 'workout.sessionDurationUsedMin',
    domain: 'training_load',
    dataType: 'numeric_continuous',
    constructLabel: 'duração da sessão usada no cálculo da carga',
    scale: { min: 0, max: 1440, unit: 'min' },
    direction: 'not_directional',
    source: 'internal_load_session',
    expectedFrequency: 'per_workout',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [{ version: 1, storageLocation: 'column' }],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes: 'Minutos efetivamente usados em PSE × minutos (atividade importada vinculada quando existe; senão a duração informada pela aluna). A origem (durationSource) está no context. Mesmas sessões elegíveis da carga.',
  },
  // 02/11/2026 — carga semanal de esforco (pedido de Elton: grafico semanal com faixa e media movel do servidor). Soma das cargas (PSE x minutos) das sessoes ELEGIVEIS da semana; semana sem nenhuma
  // sessao elegivel nao gera observacao (nunca zero: pode ser semana sem registro). GLOBAL (todas as modalidades, modalidade reservada 'global') + uma serie por grupo (corrida, forca, outras); a
  // semana em andamento vem marcada isPartialWeek. So' leitura da Evolucao e do Explorar: nao esta na lista de variaveis da IA.
  'workout.weeklyInternalLoad': {
    variableId: 'workout.weeklyInternalLoad',
    domain: 'training_load',
    dataType: 'numeric_continuous',
    constructLabel: 'carga interna percebida da semana (soma de PSE × minutos)',
    scale: { min: 0, max: 30000, unit: 'UA' },
    direction: 'not_directional',
    source: 'internal_load_weekly',
    expectedFrequency: 'per_week',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [{ version: 1, storageLocation: 'column' }],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes:
      'Soma, por semana (segunda a domingo), das cargas das sessoes elegiveis (feitas/ajustadas, com PSE 1-10 e duracao utilizavel — nada e estimado). Semana sem sessao elegivel NAO gera observacao. A visao GLOBAL soma cargas sRPE de modalidades diferentes (mesma UA, esforco nao equivalente): use as series por grupo para comparar. context.numerator = numero de sessoes da semana.',
  },
  'workout.weeklyMonotony': {
    variableId: 'workout.weeklyMonotony',
    domain: 'training_load',
    dataType: 'numeric_continuous',
    constructLabel: 'monotonia da semana (média ÷ desvio-padrão da carga diária)',
    scale: { min: 0, max: 20 },
    direction: 'not_directional',
    source: 'internal_load_weekly',
    expectedFrequency: 'per_week',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [{ version: 1, storageLocation: 'column' }],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes:
      'Foster: media da carga interna diaria (7 dias) dividida pelo desvio-padrao amostral. Dia sem sessao elegivel conta como zero (decisao de Elton, 16/12/2026), entao falta de registro altera o valor. So semanas completas, com alguma carga e variacao entre os dias. So leitura da Evolucao e do Explorar: nao esta na lista de variaveis da IA.',
  },
  'workout.weeklyStrain': {
    variableId: 'workout.weeklyStrain',
    domain: 'training_load',
    dataType: 'numeric_continuous',
    constructLabel: 'strain da semana (carga semanal × monotonia)',
    scale: { min: 0, max: 200000, unit: 'UA' },
    direction: 'not_directional',
    source: 'internal_load_weekly',
    expectedFrequency: 'per_week',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [{ version: 1, storageLocation: 'column' }],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes:
      'Foster: carga interna total da semana multiplicada pela monotonia. Mesmas regras e limites da monotonia. So leitura da Evolucao e do Explorar: nao esta na lista de variaveis da IA.',
  },
  'training.acwr': {
    variableId: 'training.acwr',
    domain: 'training_load',
    dataType: 'numeric_continuous',
    constructLabel: 'relação carga aguda:crônica (ACWR)',
    scale: { min: 0, max: 3 },
    direction: 'not_directional',
    source: 'weekly_training_load',
    expectedFrequency: 'per_week',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [{ version: 1, storageLocation: 'details_json', detailsKey: 'acwr' }],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes:
      'ATENÇÃO: esta razão é de VOLUME (km, 28 ÷ 42 dias) e NÃO é a razão aguda/crônica da carga interna percebida (PSE × minutos, 7 ÷ 28 dias), que vem no bloco cargaInternaPercebida. ' +
      'Média móvel de 28 dias (aguda) ÷ média móvel de 42 dias (crônica) de training.volumeCompletedTotalKm, calculadas com a MESMA MathLayerService.movingAverage do resto da Training Intelligence (calendar_days, nunca por índice de array). ' +
      'É uma RELAÇÃO descritiva — não representa segurança, risco, correção de treino nem suficiência de estímulo por si só. Composição completa (agudo/crônico/coverage) fica no context de cada observação.',
  },
};

// ---------------------------------------------------------------------------------------------
// Metricas objetivas por atividade (04/10/2026, Evolucao objetiva). Fonte: ActivityLog (corrida
// executada, classificada corresponding/alternative). Pace e' DERIVADO na leitura de duracao/
// distancia (nunca persistido); cadencia e' a media ja normalizada pela serie canonica
// (ActivityTimeSeriesService) — ausente (nunca zero) quando o dispositivo nao forneceu.
// ---------------------------------------------------------------------------------------------
VARIABLE_REGISTRY['activity.avgPaceSecondsKm'] = {
  variableId: 'activity.avgPaceSecondsKm',
  domain: 'training_load',
  dataType: 'numeric_continuous',
  constructLabel: 'ritmo medio da corrida (segundos por km — valor MAIOR = mais lento)',
  scale: { min: 120, max: 1200, unit: 's/km' },
  direction: 'not_directional',
  source: 'activity_objective',
  expectedFrequency: 'per_workout',
  allowedMathStrategy: 'ordinal_or_continuous_stats',
  missingPolicy: 'never_impute',
  versions: [{ version: 1, storageLocation: 'column', field: 'durationSec/distanceMeters' }],
  versionComparability: 'comparable_across_versions',
  excludeExtraSessions: false,
  notes:
    'duracao ÷ distancia da atividade (so corrida com distancia > 0). Contextos diferentes (treino leve, intervalado, longao) NAO sao misturados em um julgamento: o pace medio so descreve o que aconteceu naquela atividade. Observacao tem context.modality = ActivityLog.sport.',
};
// 02/11/2026 (pedido de Elton, "ritmo medio agregado"): ritmo da SEMANA = tempo total de corrida ÷ distancia total de corrida da semana (nao a media dos ritmos de cada corrida: uma corrida longa pesa mais que um tiro curto).
// Fonte: as mesmas corridas de activity.avgPaceSecondsKm (so entram as que tem distancia e duracao validas). Semana sem corrida valida nao gera observacao (nunca zero). Fora da lista de variaveis da IA.
VARIABLE_REGISTRY['activity.weeklyAvgPaceSecondsKm'] = {
  variableId: 'activity.weeklyAvgPaceSecondsKm',
  domain: 'training_load',
  dataType: 'numeric_continuous',
  constructLabel: 'ritmo medio da semana (segundos por km — valor MAIOR = mais lento)',
  scale: { min: 120, max: 1200, unit: 's/km' },
  direction: 'not_directional',
  source: 'activity_objective',
  expectedFrequency: 'per_week',
  allowedMathStrategy: 'ordinal_or_continuous_stats',
  missingPolicy: 'never_impute',
  versions: [{ version: 1, storageLocation: 'column', field: 'durationSec/distanceMeters' }],
  versionComparability: 'comparable_across_versions',
  excludeExtraSessions: false,
  notes:
    'Soma da duracao ÷ soma da distancia das corridas da semana (segunda a domingo), so corridas com distancia > 0 e duracao > 0. Mistura treinos leves, longoes e intervalados: descreve o ritmo da semana, nao julga a intencao de cada treino. context.numerator = numero de corridas somadas; context.isPartialWeek marca a semana em andamento.',
};
// 03/11/2026 (ordem de Elton, desacoplamento da frequencia cardiaca): UMA variavel por faixa de duracao em movimento, para que cada faixa tenha a propria media, faixa habitual e janelas e as faixas
// nunca se misturem (comparacoes so' dentro da mesma faixa). Valor = 100 × (1 − R2/R1), R = velocidade media ÷ FC media de cada metade da corrida (ver hr-decoupling.ts); positivo, negativo e zero
// sao preservados e NAO significam bom ou ruim. So' corridas elegiveis (CV da velocidade ate 10% e diferenca entre metades ate 5%) com serie segundo a segundo geram observacao. Calculado pelo
// servidor e guardado em ActivityHrDecoupling; a observacao carrega activityLogId (rastro) e nunca o valor de outra faixa.
for (const category of HR_DECOUPLING_CATEGORIES) {
  const variableId = hrDecouplingVariableId(category);
  VARIABLE_REGISTRY[variableId] = {
    variableId,
    domain: 'training_load',
    dataType: 'numeric_continuous',
    constructLabel: `desacoplamento da frequencia cardiaca em corridas de ${HR_DECOUPLING_CATEGORY_LABELS[category]} (%)`,
    scale: { min: -100, max: 100, unit: '%' },
    direction: 'not_directional',
    source: 'activity_objective',
    expectedFrequency: 'per_workout',
    allowedMathStrategy: 'ordinal_or_continuous_stats',
    missingPolicy: 'never_impute',
    versions: [{ version: 1, storageLocation: 'column', field: 'ActivityHrDecoupling.decouplingPct' }],
    versionComparability: 'comparable_across_versions',
    excludeExtraSessions: false,
    notes:
      'Desacoplamento da FC entre as duas metades (de igual duracao) da corrida, na faixa de duracao em movimento indicada. Evidencia adicional da resposta fisiologica; nao determina melhora ou piora de desempenho e o aluno e comparado so consigo mesmo, na mesma faixa de duracao.',
  };
}
VARIABLE_REGISTRY['activity.cadenceAvg'] = {
  variableId: 'activity.cadenceAvg',
  domain: 'training_load',
  dataType: 'numeric_continuous',
  constructLabel: 'cadencia media da corrida (passos por minuto)',
  scale: { min: 60, max: 260, unit: 'spm' },
  direction: 'not_directional',
  source: 'activity_objective',
  expectedFrequency: 'per_workout',
  allowedMathStrategy: 'ordinal_or_continuous_stats',
  missingPolicy: 'never_impute',
  versions: [{ version: 1, storageLocation: 'column', field: 'cadenceAvg' }],
  versionComparability: 'comparable_across_versions',
  excludeExtraSessions: false,
  notes:
    'ActivityLog.cadenceAvg (media da serie canonica, ignorando leituras 0 = sem sinal de movimento). So entram atividades de corrida com cadencia valida fornecida pelo dispositivo — sem cadencia, a atividade nao gera observacao.',
};

// 02/11/2026 (pedido de Elton, "frequencia cardiaca media total"): FC media de cada atividade com FC valida informada pelo dispositivo, de QUALQUER modalidade (a observacao carrega a modalidade e o
// provedor). So' LEITURA para a Evolucao da aluna: nao esta na lista de variaveis da IA (athlete-state-snapshot). O sensor ja' so' e' gravado em ActivityLog com o consentimento de sensores da fonte.
VARIABLE_REGISTRY['activity.avgHeartRateBpm'] = {
  variableId: 'activity.avgHeartRateBpm',
  domain: 'training_load',
  dataType: 'numeric_continuous',
  constructLabel: 'frequencia cardiaca media da atividade (bpm)',
  scale: { min: 30, max: 230, unit: 'bpm' },
  direction: 'not_directional',
  source: 'activity_objective',
  expectedFrequency: 'per_workout',
  allowedMathStrategy: 'ordinal_or_continuous_stats',
  missingPolicy: 'never_impute',
  versions: [{ version: 1, storageLocation: 'column', field: 'avgHeartRateBpm' }],
  versionComparability: 'comparable_across_versions',
  excludeExtraSessions: false,
  notes:
    'ActivityLog.avgHeartRateBpm (media informada pelo dispositivo; valor 0 ou ausente nao gera observacao, nunca imputado). Todas as modalidades: contextos diferentes (treino leve, intervalado, longao, forca) NAO sao misturados em um julgamento — descreve o que aconteceu naquela atividade. Sensores de marcas diferentes divergem: a observacao carrega o provedor.',
};
VARIABLE_REGISTRY['activity.powerAvgWatts'] = {
  variableId: 'activity.powerAvgWatts',
  domain: 'training_load',
  dataType: 'numeric_continuous',
  constructLabel: 'potencia media da corrida (watts)',
  scale: { min: 0, max: 2500, unit: 'W' },
  direction: 'not_directional',
  source: 'activity_objective',
  expectedFrequency: 'per_workout',
  allowedMathStrategy: 'ordinal_or_continuous_stats',
  missingPolicy: 'never_impute',
  versions: [{ version: 1, storageLocation: 'column', field: 'powerAvgWatts' }],
  versionComparability: 'comparable_across_versions',
  excludeExtraSessions: false,
  notes:
    'ActivityLog.powerAvgWatts (potencia media informada pelo dispositivo, ex.: FIT da Zepp com autorizacao de sensores). So entram atividades de corrida com potencia valida (> 0) — sem potencia, a atividade nao gera observacao. Potencia de relogios diferentes NAO e comparavel entre si: a observacao carrega o provedor.',
};
VARIABLE_REGISTRY['activity.elevationGainMeters'] = {
  variableId: 'activity.elevationGainMeters',
  domain: 'training_load',
  dataType: 'numeric_continuous',
  constructLabel: 'ganho de elevacao da corrida (metros acumulados de subida)',
  scale: { min: 0, max: 20000, unit: 'm' },
  direction: 'not_directional',
  source: 'activity_objective',
  expectedFrequency: 'per_workout',
  allowedMathStrategy: 'ordinal_or_continuous_stats',
  missingPolicy: 'never_impute',
  versions: [{ version: 1, storageLocation: 'column', field: 'elevationGainMeters' }],
  versionComparability: 'comparable_across_versions',
  excludeExtraSessions: false,
  notes:
    'ActivityLog.elevationGainMeters (subida acumulada informada pelo dispositivo). Zero e valor valido (percurso plano); ausente quando o dispositivo/aluno nao forneceu (nunca imputado). Altimetros diferentes divergem: a observacao carrega o provedor.',
};

// ---------------------------------------------------------------------------------------------
// Saude e recuperacao medidas por relogio (21/10/2026, Zepp/Amazfit). Fonte: WearableSleepSummary / WearableHrvSummary / WearableDailySummary (o que a Zepp mede e entrega; ausente = sem
// observacao, nunca zero). Sao indicadores DESCRITIVOS de recuperacao: nao sao diagnostico, nao sao comparaveis entre marcas de relogio (a observacao carrega o provedor) e so' alimentam a IA
// com a autorizacao da categoria (sono / saude diaria / HRV) E da finalidade do Atlas.
// ---------------------------------------------------------------------------------------------
const WEARABLE_COMMON = {
  dataType: 'numeric_continuous' as const,
  direction: 'not_directional' as const,
  source: 'wearable_health' as const,
  crossSourceComparability: 'not_comparable' as const,
  allowedMathStrategy: 'ordinal_or_continuous_stats' as const,
  missingPolicy: 'never_impute' as const,
  versionComparability: 'comparable_across_versions' as const,
  excludeExtraSessions: false,
};
function wearable(
  variableId: string,
  domain: VariableDomain,
  frequency: 'per_night' | 'per_day',
  constructLabel: string,
  scale: { min: number; max: number; unit: string },
  field: string,
  notes: string,
): void {
  VARIABLE_REGISTRY[variableId] = { ...WEARABLE_COMMON, variableId, domain, expectedFrequency: frequency, constructLabel, scale, versions: [{ version: 1, storageLocation: 'column', field }], notes };
}
const SLEEP_NOTE = 'WearableSleepSummary (evento de sono da Zepp). Valor informado pelo relogio para a noite, em minutos (segundos da Zepp / 60, sem arredondar); campo que a Zepp nao informou nao gera observacao. Descritivo, nao diagnostico.';
wearable('wearable.sleepDurationMin', 'sleep', 'per_night', 'duracao do sono da noite informada pelo relogio (minutos)', { min: 0, max: 2880, unit: 'min' }, 'durationSec', SLEEP_NOTE);
wearable('wearable.sleepDeepMin', 'sleep', 'per_night', 'sono profundo da noite (minutos)', { min: 0, max: 2880, unit: 'min' }, 'deepSleepSec', SLEEP_NOTE);
wearable('wearable.sleepLightMin', 'sleep', 'per_night', 'sono leve da noite (minutos)', { min: 0, max: 2880, unit: 'min' }, 'lightSleepSec', SLEEP_NOTE);
wearable('wearable.sleepRemMin', 'sleep', 'per_night', 'sono REM da noite (minutos)', { min: 0, max: 2880, unit: 'min' }, 'remSleepSec', SLEEP_NOTE);
wearable('wearable.sleepAwakeMin', 'sleep', 'per_night', 'tempo acordado durante a noite (minutos)', { min: 0, max: 2880, unit: 'min' }, 'awakeSec', SLEEP_NOTE);
wearable('wearable.napTotalMin', 'sleep', 'per_night', 'total de cochilos do dia informado pelo relogio (minutos)', { min: 0, max: 2880, unit: 'min' }, 'napTotalSec', SLEEP_NOTE);
wearable('wearable.sleepScore', 'sleep', 'per_night', 'pontuacao de sono calculada e informada pelo relogio (0 a 100; valor MAIOR = pontuacao maior do fabricante)', { min: 0, max: 100, unit: 'pontos' }, 'scoreValue',
  'WearableSleepSummary.scoreValue (overallSleepScore.value da Zepp). E a pontuacao do FABRICANTE, nao uma medida do Panzeri Run; escalas de marcas diferentes nao sao comparaveis.');
wearable('wearable.hrvLastNightAvg', 'physical_state', 'per_night', 'media de HRV da noite informada pelo relogio (unidade da Zepp, nao especificada na documentacao)', { min: 0, max: 100000, unit: 'unidade Zepp' }, 'lastNightAvg',
  'WearableHrvSummary.lastNightAvg. A Zepp nao especifica a unidade: o Panzeri Run nao a converte nem a presume; compare apenas a tendencia do PROPRIO aluno no MESMO relogio. Descritivo, nao diagnostico.');
wearable('wearable.restingHeartRateBpm', 'physical_state', 'per_day', 'frequencia cardiaca de repouso do dia informada pelo relogio (bpm)', { min: 20, max: 250, unit: 'bpm' }, 'restingHeartRateBpm',
  'WearableDailySummary.restingHeartRateBpm (evento DIARIO da Zepp). O evento de sono NAO fornece FC de repouso e ela nunca e derivada dele; ausente quando o relogio nao mediu.');
wearable('wearable.dailySteps', 'training_load', 'per_day', 'passos do dia informados pelo relogio', { min: 0, max: 300000, unit: 'passos' }, 'steps',
  'WearableDailySummary.steps (evento DIARIO da Zepp). Soma do dia, nao distingue treino de movimento cotidiano.');
wearable('wearable.dailyActiveKcal', 'training_load', 'per_day', 'calorias ativas do dia informadas pelo relogio (kcal)', { min: 0, max: 50000, unit: 'kcal' }, 'activeKilocalories',
  'WearableDailySummary.activeKilocalories (evento DIARIO da Zepp). Estimativa do FABRICANTE do relogio, nao medicao direta de gasto energetico.');

// 15/11/2026 (pedido de Elton): horario de dormir e de acordar pelo RELOGIO (desvio do padrao da propria aluna, em minutos; positivo = mais cedo) e distancia do dia.
const CLOCK_NOTE = 'WearableSleepSummary (inicio e fim do sono informados pelo relogio). Desvio em minutos em relacao ao padrao da PROPRIA aluna (mediana das ate 14 noites anteriores da mesma fonte, minimo de 5); positivo = mais cedo, negativo = mais tarde. Nunca mistura fontes; sem padrao ainda = sem observacao.';
wearable('wearable.bedtimeDeviationMin', 'sleep', 'per_night', 'horario de dormir informado pelo relogio, em relacao ao seu padrao (minutos; positivo = mais cedo)', { min: -180, max: 180, unit: 'min' }, 'startTimeSec', CLOCK_NOTE);
wearable('wearable.wakeDeviationMin', 'sleep', 'per_night', 'horario de acordar informado pelo relogio, em relacao ao seu padrao (minutos; positivo = mais cedo)', { min: -180, max: 180, unit: 'min' }, 'endTimeSec', CLOCK_NOTE);
wearable('wearable.dailyDistanceKm', 'training_load', 'per_day', 'distancia do dia informada pelo relogio (km)', { min: 0, max: 500, unit: 'km' }, 'distanceMeters',
  'WearableDailySummary.distanceMeters / 1000 (evento DIARIO). Soma do dia, inclui treinos e movimento cotidiano.');

// Natureza de cada indicador do relogio (nao e' inferencia nossa sobre o dado: e' o tipo de informacao que o proprio aparelho produz).
const WEARABLE_KINDS: Record<string, EvidenceKind> = {
  'wearable.sleepDurationMin': 'device_estimate',
  'wearable.sleepDeepMin': 'device_estimate',
  'wearable.sleepLightMin': 'device_estimate',
  'wearable.sleepRemMin': 'device_estimate',
  'wearable.sleepAwakeMin': 'device_estimate',
  'wearable.napTotalMin': 'device_estimate',
  'wearable.sleepScore': 'manufacturer_score',
  'wearable.hrvLastNightAvg': 'device_measurement',
  'wearable.restingHeartRateBpm': 'device_measurement',
  'wearable.bedtimeDeviationMin': 'device_estimate',
  'wearable.wakeDeviationMin': 'device_estimate',
  'wearable.dailyDistanceKm': 'device_measurement',
  'wearable.dailySteps': 'device_measurement',
  'wearable.dailyActiveKcal': 'device_estimate',
};
for (const [id, kind] of Object.entries(WEARABLE_KINDS)) VARIABLE_REGISTRY[id].evidenceKind = kind;

// Etapa 2.1 — indicadores de execucao que alimentam as janelas longitudinais (21/60/200 dias). Escolhidos pelos padroes pedidos, nao por quantidade:
//  - volume sistematicamente abaixo do prescrito mesmo com sessoes concluidas => distanceCompletionRatio
//  - evolucao da aderencia as intensidades => timeInBandPct
//  - intervalados executados como continuos => intervalStructureMatch
//  - resposta cardiovascular em esforcos comparaveis => avgHeartRateInBandBpm (FC enquanto estava DENTRO da faixa prescrita)
// (alteracoes de esforco percebido ja existem em workout.perceivedEffort.)
const EXECUTION_COMMON = {
  domain: 'training_load' as const,
  dataType: 'numeric_continuous' as const,
  direction: 'not_directional' as const,
  source: 'session_execution_analysis' as const,
  expectedFrequency: 'per_workout' as const,
  allowedMathStrategy: 'ordinal_or_continuous_stats' as const,
  missingPolicy: 'never_impute' as const,
  versions: [{ version: 1, storageLocation: 'column' as const, field: 'indicators' }],
  versionComparability: 'comparable_across_versions' as const,
  excludeExtraSessions: false,
};
VARIABLE_REGISTRY['execution.distanceCompletionRatio'] = {
  ...EXECUTION_COMMON, variableId: 'execution.distanceCompletionRatio', constructLabel: 'distancia realizada / distancia prescrita (corrida)', scale: { min: 0, max: 3, unit: 'razao' },
  notes: 'Por corrida analisada com atividade do relogio e distancia prescrita. 1 = fez exatamente o prescrito; abaixo de 1 = volume menor que o prescrito.',
};
VARIABLE_REGISTRY['execution.timeInBandPct'] = {
  ...EXECUTION_COMMON, variableId: 'execution.timeInBandPct', constructLabel: 'percentual do tempo observavel dentro da faixa de ritmo prescrita', scale: { min: 0, max: 100, unit: '%' },
  notes: 'Tempo confiavel dentro da faixa de CADA bloco prescrito (intervalado: estimulo + recuperacao; demais: blocos com faixa). So existe com cobertura suficiente da serie.',
};
VARIABLE_REGISTRY['execution.intervalStructureMatch'] = {
  ...EXECUTION_COMMON, variableId: 'execution.intervalStructureMatch', constructLabel: 'estrutura intervalada prescrita reproduzida (1) ou nao (0)', scale: { min: 0, max: 1, unit: 'binario' },
  notes: 'So treinos intervalados com estrutura classificada (nunca indeterminado). 1 = alternancias reconhecidas (cenarios A/E); 0 = continuo, parcial ou continuo com aceleracao final (B/C/D).',
};
VARIABLE_REGISTRY['execution.avgHeartRateInBandBpm'] = {
  ...EXECUTION_COMMON, variableId: 'execution.avgHeartRateInBandBpm', constructLabel: 'frequencia cardiaca media enquanto estava dentro da faixa de ritmo prescrita', scale: { min: 40, max: 230, unit: 'bpm' },
  notes: 'Esforcos comparaveis: exige pelo menos 60 s dentro da faixa. Permite acompanhar mudanca de resposta cardiovascular ao mesmo ritmo.',
};
export const EXECUTION_ANALYSIS_VARIABLE_IDS = ['execution.distanceCompletionRatio', 'execution.timeInBandPct', 'execution.intervalStructureMatch', 'execution.avgHeartRateInBandBpm'];

export function getVariableDefinition(variableId: string): VariableDefinition | undefined {
  return VARIABLE_REGISTRY[variableId];
}

export type VariabilityStrategy = 'robust_distributional' | 'not_applicable';

/**
 * Estrategia de variabilidade permitida pra uma variavel, derivada de allowedMathStrategy — nao
 * duplica a informacao numa segunda propriedade por variavel. 'robust_distributional' (mediana/IQR/
 * MAD) e' a unica estrategia real desta rodada; a funcao existe pra que a ESCOLHA continue vindo do
 * registry (nunca hardcoded no MathLayer/LongitudinalDynamics) mesmo quando uma segunda estrategia
 * for adicionada no futuro.
 */
export function getVariabilityStrategy(definition: VariableDefinition): VariabilityStrategy {
  return definition.allowedMathStrategy === 'ordinal_or_continuous_stats' ? 'robust_distributional' : 'not_applicable';
}

export function listVariableIds(): string[] {
  return Object.keys(VARIABLE_REGISTRY);
}

// 15/11/2026 (pedido de Elton): o RELATO de horario de dormir e de acordar em escala de -3 a +3 (positivo = mais cedo, 0 = habitual; teto em "mais de 1 hora"). Derivada da MESMA coluna categorica
// (que a IA continua lendo): nao a substitui. Ordinal com degraus desiguais; ver SHIFT_SCORE em sleep-clock.ts.
VARIABLE_REGISTRY['workout.bedtimeShiftScore'] = {
  variableId: 'workout.bedtimeShiftScore', domain: 'sleep', dataType: 'ordinal_scale', constructLabel: 'horario de dormir em relacao ao habitual (positivo = mais cedo)', scale: { min: -3, max: 3 },
  direction: 'not_directional', source: 'student_feedback_shared_record', expectedFrequency: 'per_night', allowedMathStrategy: 'ordinal_or_continuous_stats', missingPolicy: 'never_impute',
  relatedTable: { table: 'nightly_sleep_log', field: 'bedtimeShiftDirection' }, versions: [], versionComparability: 'not_comparable_across_versions', excludeExtraSessions: false,
  notes: 'Escala ordinal derivada das 7 faixas (+3 = mais de 1h mais cedo ... -3 = mais de 1h mais tarde). Degraus desiguais e teto em mais de 1 hora: a media e aproximada.',
};
VARIABLE_REGISTRY['workout.wakeTimeShiftScore'] = {
  variableId: 'workout.wakeTimeShiftScore', domain: 'sleep', dataType: 'ordinal_scale', constructLabel: 'horario de acordar em relacao ao habitual (positivo = mais cedo)', scale: { min: -3, max: 3 },
  direction: 'not_directional', source: 'student_feedback_shared_record', expectedFrequency: 'per_night', allowedMathStrategy: 'ordinal_or_continuous_stats', missingPolicy: 'never_impute',
  relatedTable: { table: 'nightly_sleep_log', field: 'wakeTimeShiftDirection' }, versions: [], versionComparability: 'not_comparable_across_versions', excludeExtraSessions: false,
  notes: 'Escala ordinal derivada das 7 faixas (+3 = mais de 1h mais cedo ... -3 = mais de 1h mais tarde). Degraus desiguais e teto em mais de 1 hora: a media e aproximada.',
};
