export const PANZERI_METHODOLOGY_VERSION = 'panzeri-methodology-v1';

// Perguntas de entrevista que ja foram removidas/substituidas ao longo do tempo. Alunos que
// responderam a versao antiga da entrevista mantem essas chaves para sempre no JSON de
// respostas salvas (nunca sao apagadas). Sem este filtro, esse dado morto e contraditorio
// (ex: "current_continuous_run: Ate 5 minutos" de anos atras, de uma aluna que corre bem hoje)
// vaza sem filtro para dentro do contexto dos agentes de IA e gera conclusoes erradas.
// Sempre que uma pergunta for removida ou renomeada de verdade (nao so reformulada), adicione a
// chave antiga aqui.
const OBSOLETE_INTERVIEW_KEYS = new Set([
  'current_continuous_run', 'pain_region', 'ran_5k_recently', 'longest_distance_recent',
  'recent_physical_assessment', 'assessment_method', 'assessment_weight', 'muscle_mass', 'visceral_fat',
]);

export function sanitizeInterviewAnswers(answers: Record<string, unknown>): Record<string, unknown> {
  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(answers)) {
    if (!OBSOLETE_INTERVIEW_KEYS.has(key)) sanitized[key] = value;
  }

  // 'pain_region' (texto livre) foi substituido por 'pain_regions' (multipla escolha
  // hierarquica) nesta versao da entrevista. Alunos que responderam antes dessa mudanca e
  // ainda nao refizeram a entrevista tem apenas o campo antigo preenchido — sem esta migracao,
  // a informacao de dor deles simplesmente desaparece do contexto do agente (respostasEntrevista
  // e a UNICA fonte de dados de dor que o agente de prescricao recebe).
  const legacyPainRegion = typeof answers.pain_region === 'string' ? answers.pain_region.trim() : '';
  const hasStructuredPainRegions = Array.isArray(answers.pain_regions) && answers.pain_regions.length > 0;
  if (legacyPainRegion && !hasStructuredPainRegions) {
    const existingOther = typeof sanitized.pain_other_location === 'string' ? sanitized.pain_other_location.trim() : '';
    sanitized.pain_other_location = existingOther ? `${existingOther}; ${legacyPainRegion}` : legacyPainRegion;
  }

  return sanitized;
}

// ORDEM EXECUTIVA 09/09/2026 (Dr. Vanzao): WeeklyAvailability e a fonte canonica da rotina
// operacional. As chaves de rotina em OnboardingInterview.answers nao devem mais contaminar
// o contexto dos agentes de IA — a IA recebe a rotina exclusivamente via
// diasDisponiveisParaCorrida/Forca, derivados da WA.

const INTERVIEW_WEEK_DAY_PREFIXES = [
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
] as const;

const ROUTINE_ANSWER_SUFFIXES = [
  '_run_time', '_fortalecimento_time', '_musculacao_time',
  '_run_available_time', '_fortalecimento_available_time', '_musculacao_available_time',
] as const;

const ROUTINE_STATIC_KEYS = new Set([
  'routine_modality_choice', 'routine_observation', 'routine_intro',
  'routine_modality_confirmation', 'routine_confirmation',
]);

const ROUTINE_PER_DAY_KEYS: Set<string> = new Set();
for (const day of INTERVIEW_WEEK_DAY_PREFIXES) {
  for (const suffix of ROUTINE_ANSWER_SUFFIXES) {
    ROUTINE_PER_DAY_KEYS.add(`${day}${suffix}`);
  }
}

/**
 * Remove todas as chaves de rotina semanal de um objeto de respostas de entrevista antes de
 * montar o MethodologyInput.
 *
 * A IA de prescricao recebe a rotina operacional exclusivamente via diasDisponiveisParaCorrida
 * e diasDisponiveisParaForca, ambos derivados da WeeklyAvailability (fonte canonica). Passar
 * as chaves de rotina do answers junto criaria duas descricoes conflitantes da mesma rotina —
 * a IA poderia confiar na versao desatualizada do answers quando as duas divergissem.
 *
 * Essa funcao opera apenas sobre o objeto em memoria antes da chamada a IA e NUNCA altera o
 * registro persistido no banco. Chaves nao relacionadas a rotina (objetivo, saude, historico,
 * dor, etc.) sao preservadas integralmente.
 *
 * Principio 4 da ORDEM EXECUTIVA (Dr. Vanzao, 09/09/2026): respostas legadas nao devem
 * contradizer nem contaminar o contexto de IA.
 */
export function stripRoutineKeysFromAnswers(answers: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(answers)) {
    // 21/12/2026: 'acquisition_source' (como a pessoa conheceu o Panzeri Run) e' dado de marketing; nunca entra no contexto da IA de prescricao.
    if (key === 'acquisition_source') continue;
    if (!ROUTINE_STATIC_KEYS.has(key) && !ROUTINE_PER_DAY_KEYS.has(key)) {
      result[key] = value;
    }
  }
  return result;
}

export const PANZERI_PRESCRIPTION_PRINCIPLES = [
  'Individualizar acima de qualquer modelo fixo: objetivo, experiencia, condicionamento, rotina, dores, idade, teste e evolucao.',
  'Usar distribuicao polarizada como referencia flexivel, buscando aproximadamente 80% do volume em baixa intensidade.',
  'Prescrever corrida prioritariamente por distancia: quilometragem fixa por etapa, com pace, velocidade e tempo apresentados em faixas.',
  'Priorizar um treino longo progressivo, inclusive com corrida e caminhada quando isso ampliar o tempo aerobio com seguranca.',
  'Controlar progressao percentual e absoluta, evitando saltos bruscos de volume e do treino longo.',
  'Alternar aumento, manutencao e reducao dos longos quando as distancias e cargas crescerem.',
  'Preservar recuperacao, especialmente para iniciantes, pessoas pouco condicionadas ou com baixa resposta ao treino.',
  'Tratar caminhada como ferramenta valida de intensidade, recuperacao e progressao.',
  'Respeitar a rotina real e reduzir forca quando ela conflitar com corrida intensa ou longa.',
  'Usar fortalecimento com volume compativel, boa execucao e intensidade progressiva.',
  'Reduzir carga e orientar o aluno a falar com o treinador pelo Panzeri Run diante de dor importante, limitacao, lesao recente ou doenca aguda.',
  'Ajustar o pace prescrito pela evolucao real, aderencia e percepcao do aluno ao longo do tempo — usar a referencia fisiologica operacional (testes fisicos) como ponto de partida individual, sem trata-la como limite, e sem convidar nem cobrar teste nos textos do treino.',
  'Reavaliar semanalmente o que foi prescrito, realizado e registrado pelo aluno antes de manter, aumentar ou reduzir carga.',
] as const;

export interface MethodologyAvailability {
  weekday: number;
  modalities: string[];
  availableMin?: number | null;
  // 19/11/2026: dia injetado por uma prova alvo (nao faz parte da rotina). Sem limite de tempo; nao e oferecido a IA como dia de corrida (a prova substitui a corrida do dia).
  raceDay?: boolean;
  modalityDurations?: Record<string, number> | null;
}

export interface MethodologyHistoryWeek {
  runMinutes: number;
  completedRunMinutes: number;
  longestRunMinutes: number;
  prescribedSessions: number;
  completedSessions: number;
  // 08/09: separar "sem registro" (aluno nao abriu o app — pode ter feito o treino sim) de "nao
  // feito" (aluno marcou explicitamente). A IA recebia so prescribedSessions-completedSessions e
  // concluia que esses treinos nao foram feitos — errado quando o aluno simplesmente nao registrou.
  // unregisteredSessions = sessoes que o aluno nao abriu (completion === null); as restantes
  // (prescribedSessions - completedSessions - unregisteredSessions) foram marcadas explicitamente
  // como "nao feito" — so essas sao evidencia real de ausencia.
  unregisteredSessions: number;
  // Datas reais (incidente real 10/08 — aluna fez uma prova no domingo, e na terca seguinte a IA
  // escreveu "voce completou ontem", quando na verdade ja fazia 2 dias — ela nao tinha NENHUMA
  // data real pra calcular isso, so os numeros agregados da semana acima, sem nenhum dia anexado).
  // weekStartDate da o contexto geral de quando essa semana aconteceu; longestRunDate (quando
  // existir) e a data exata do dia do treino mais longo daquela semana — normalmente o dado mais
  // util pra situar uma prova/longao especifico no tempo.
  weekStartDate: string;
  longestRunDate: string | null;
  // 05/10/2026: uma linha por sessao COM registro do aluno (data, modalidade, forma, prescrito,
  // realizado, autorrelato de ter corrido tudo). Fatos para o Treinador situar sozinho a progressao.
  recordedSessions?: string[];
}

export interface MethodologyInput {
  // 16/12/2026: resumo de todo o historico de corrida (fatos com data). Null quando nao pode ser lido.
  historicoDeCorrida?: string | null;
  // fontes de que o resumo deriva (so' para a trilha/exclusao; nao vai no texto)
  historicoDeCorridaProviders?: string[];
  // 10/12/2026: o aluno aceitou fazer o teste de 3 km nesta semana.
  includeThreeKmTest?: boolean;
  goal: string;
  experience: string;
  answers: Record<string, unknown>;
  availability: MethodologyAvailability[];
  history: MethodologyHistoryWeek[];
  studentDirectives?: string[];
  // Atividades por conta propria e horarios habituais (common/schedule-context.ts). null = o aluno nao informou.
  scheduleContext?: object | null;
  // Preferencia da aluna de grupos musculares por dia de musculacao (16/11/2026). Null/ausente = sem preferencia, a IA decide livremente. So' dias de forca da rotina atual.
  strengthSplitPreference?: Array<{ weekday: number; grupos: Array<{ opcao: string; gruposDoCatalogo: string[] }> }> | null;
  activeObservations?: string[];
  // Resumo condensado do prontuario do aluno (StudentProfileService.refreshProfile), gerado por
  // um agente pequeno e barato que le o log de eventos do aluno. Complementa (nao substitui) os
  // campos acima — pense nele como "o que um treinador ja sabe de cor sobre esse aluno", enquanto
  // history/studentDirectives/activeObservations continuam sendo a fonte primaria e mais recente.
  studentProfileSummary?: string;
  // Referencia fisiologica operacional atual (Testes fisicos, Lote 4); null/ausente = aluno sem avaliacao.
  physiologicalReference?: import('../physiology/operational-reference').AgentReferenceView | null;
  todayDate?: string;
  weekDates?: Array<{ weekday: number; date: string }>;
  // 26/11/2026: regeneracao de UM dia de corrida pelo MESMO agente da semana (mesmo prompt, mesmo schema, mesma validacao), restrito a um dia. Ausente na geracao da semana.
  singleDayRegeneration?: { weekday: number; modality?: string; otherSessionsThisWeek: Array<{ weekday: number; modality: string; durationMin: number | null; distanceKm: number | null; status: 'executada' | 'prescrita' }> } | null;
  // Data a partir da qual gerar treinos (YYYY-MM-DD, exclusive das datas anteriores). Definida
  // quando o aluno escolheu "gerar a partir de amanha" no dialogo do app. Null = incluir todos
  // os dias da rotina da semana, incluindo hoje (comportamento padrao e caso do domingo).
  generateFrom?: string | null;
  recentReassessment?: {
    completedAt: string;
    answers: Record<string, unknown>;
    evolutionSummary?: string | null;
    evolutionWins?: string[];
    evolutionConcerns?: string[];
  } | null;
  painTier?: 'normal' | 'reduced' | 'remove_running';
  painReason?: string | null;
  // Lista (nao mais uma unica prova) — correcao real 16/08: um aluno pode ter mais de uma prova
  // "em_andamento" simultaneamente (ex: 10km em 3 semanas + meia em 3 meses), e antes so a mais
  // proxima chegava ate a IA. Ver TargetRacesService.activeGoals — ja vem filtrado (sem provas
  // vencidas havia mais de 2 dias, arquivadas automaticamente ali).
  targetRaces?: Array<{
    // id, tempo-alvo e local/horario da prova (09/11/2026): a IA escreve a estrategia do dia da prova para cada prova da semana e devolve o id.
    id?: string;
    targetSeconds?: number | null;
    city?: string | null;
    state?: string | null;
    startTime?: string | null;
    name: string;
    raceDate: string;
    distanceKm: number;
    paceSecondsPerKm: number | null;
    // Questionario de contexto sobre a meta (10/08) — escala de 1 a 10, cada campo pode ser null
    // (aluno nao respondeu, ou prova cadastrada antes dessa pergunta existir). Existe pra IA
    // calibrar TOM e o quanto vale empurrar alem do confortavel — ver a regra correspondente em
    // buildSystemPromptStable (prescription-agent.service.ts), nunca uma formula/trava.
    performanceIntent: number | null;
    socialIntent: number | null;
    personalImportance: number | null;
    perceivedDifficulty: number | null;
    dedicationWillingness: number | null;
    achievementSatisfaction: number | null;
    confidenceLevel: number | null;
    injuryConcern: number | null;
    adjustmentOpenness: number | null;
    anxietyLevel: number | null;
    isFirstTimeAtDistance: boolean | null;
  }>;
  // Maior distancia de corrida/caminhada CONCLUIDA de verdade (registrada em completion), de toda
  // a historia do aluno — nao um resumo escrito por outro agente, e sim calculado direto do banco.
  // Existe para progressoes de longo prazo (ex: diretriz de maratona com escada de distancias ao
  // longo de meses) nao dependerem so da memoria/resumo do prontuario para saber o estado atual.
  // Relato de distancias da ENTREVISTA (09/11/2026): 3 maiores, ultimos 6 meses, SEM comprovacao. Diferente de longestRunEver (so' treinos concluidos).
  selfReportedLongRuns?: Array<{ position: number; distanceKm: number | null; distanceRaw: string | null; timesRun: number | null; timeSeconds: number | null }>;
  longestRunEver?: {
    distanceKm: number;
    date: string;
    satisfaction: string | null;
    // Autorrelato do aluno: 'correu_tudo' | 'caminhou_pouco' | 'caminhou_muito' | null (nao
    // respondido). Ver [[correr_vs_completar_distancia]] — distancia completada com caminhada NAO
    // e o mesmo que distancia corrida continuamente, especialmente pra decisoes de progressao.
    pacingMode: string | null;
  } | null;
  // So preenchido quando longestRunEver.distanceKm >= 8km (pedido explicito do treinador 10/08) —
  // treinos concluidos nas ultimas 10 semanas que chegaram perto (>=50%) da distancia do recorde
  // historico. Existe pra IA distinguir um recorde "quente" (reforcado por treinos recentes perto
  // desse patamar) de um recorde "frio" (feito uma vez, sem nada perto depois) — ela mesma faz essa
  // leitura como recomendacao de raciocinio (ver buildSystemPromptStable em
  // prescription-agent.service.ts), nao existe nenhuma formula em codigo decidindo isso.
  // Etapa 2.1: consolidacao matematica da semana ANTERIOR (frequencia x fidelidade, tempo por faixa prescrita, estrutura dos intervalados, km, musculacao).
  // Fato medido; so' numeros. Null quando nao ha semana anterior analisavel.
  weeklyExecutionReport?: Record<string, unknown> | null;
  // Etapa 2.2: achados do Analista de Treinos (semana, treinos, evolucao) — selecao enxuta, com sustentacao e horizonte. Evidencia, nao decisao. Null sem dados.
  trainingAnalysis?: Record<string, unknown> | null;
  recentSessionsNearRecord?: Array<{
    distanceKm: number;
    date: string;
    pacingMode: string | null;
  }>;
  // Contexto do ciclo menstrual: 26/09/2026 — removido daqui, agora chega dentro de
  // athleteStateContext.menstrualCycle (baseado em evidencia real via getCycleOverview, nunca 28
  // dias/ovulacao dia 14 fixos). Ver prescription-agent.service.ts.
  // Check-in obrigatorio que o aluno responde antes de gerar a proxima semana (31/08, pedido
  // explicito do treinador). Pode ser null pra quem ainda nao passou por essa tela (aluno novo,
  // ou plano sem sessoes ainda). 11/09: expandido para suportar v1 (3 perguntas) e v2 (15).
  // Sentinel de skip: elaborationSatisfaction===0 (v1) ou checkinSkipped===true (v2).
  weeklyCheckIn?: {
    // Meta
    checkinVersion: number;
    checkinSkipped: boolean;
    // V1 (legado 31/08) — null em v2
    elaborationSatisfaction: number | null;
    adherenceSatisfaction: number | null;
    // Compartilhado v1 (P3) e v2 (P11)
    nextWeekMotivation: number | null;
    // V2 Bloco 1
    prescriptionLiking: number | null;
    prescriptionSuitability: number | null;
    perceivedExecution: number | null;
    executionSatisfaction: number | null;
    postWeekMotivation: number | null;
    // V2 Bloco 2
    weeklySleep: number | null;
    currentPhysicalFatigue: number | null;
    weeklyStress: number | null;
    routineInterference: number | null;
    bodyResponseVsNormal: number | null;
    // V2 Bloco 3
    nextWeekConfidence: number | null;
    expectedScheduleFeasibility: number | null;
    expectedPhysicalState: number | null;
    // Reaproveitada pela v3 (universo de valores novo, ver schema.prisma) além de v2
    preferredNextWeekTraining: string | null;
    // V3 (24/09/2026) — colunas novas
    weekDemandVsNormal: number | null;
    expectedRoutineInterference: number | null;
    freeTextObservation: string | null;
  } | null;
  // Passo 2/6 da integracao Training Intelligence (25/09/2026, auditoria aprovada): derivado do
  // Athlete State Snapshot via buildCompactAgentContext() — NAO recalcula nada, so' seleciona o que
  // ja foi calculado por MathLayerService/LongitudinalDynamicsService. Complementar aos campos
  // acima (historico/execucao/check-in continuam existindo) — ver relatorio de mapeamento da
  // integracao para o que e' redundante vs complementar. Optional/nullable: falha ao buscar o
  // Snapshot NUNCA pode bloquear a geracao semanal (ver training-plans.service.ts).
  athleteStateContext?: import('../training-intelligence/compact-agent-context').CompactAgentContext | null;
  // Etapa 1.1 (09/10/2026) — informacoes textuais do aluno que NAO podem se perder entre o Relator, o prontuario e o
  // Prescritor. Ver training-plans/student-information-context.ts.
  // Relatos do aluno ja interpretados pelo Relator (persistentes + relevantes + resolvidos), em ordem cronologica.
  studentReports?: import('./student-information-context').ReportEntryForAgent[];
  // Relatos ainda SEM interpretacao (em processamento ou analise falhou), em texto bruto.
  pendingStudentReports?: import('./student-information-context').PendingReportForAgent[];
  // Eventos do prontuario que a condensacao ainda nao incorporou ao resumo (texto bruto, com data).
  pendingProfileEvents?: string[];
  // Partes do contexto que nao puderam ser recuperadas nesta geracao (nunca silencioso).
  contextGaps?: import('./student-information-context').ContextGap[];
  // Passo 3 (25/09/2026): trajetoria de MESES do aluno (INITIAL -> R1 -> R2 -> R3...), persistida
  // uma vez por reavaliacao concluida (ReassessmentService.complete()) e nunca recalculada aqui —
  // este campo so' LE o ultimo relatorio valido. Complementar a athleteStateContext (que descreve
  // "agora"): este descreve "como o aluno vem se transformando ao longo do tempo". Null quando o
  // aluno ainda nao tem nenhum Evolution Report valido (nunca fez reavaliacao, ou a ultima foi
  // reaberta e ainda nao reconcluida). Nunca contem score/nota geral — so' texto interpretativo por
  // dominio, sem nenhuma regra determinística de prescricao associada.
  evolutionReport?: {
    generatedAt: string;
    summary: string;
    wins: string[];
    concerns: string[];
    domainObservations: Record<string, string> | null;
  } | null;
}

// Um treino de corrida e descrito como uma SEQUENCIA ORDENADA de partes (nunca mais uma escolha
// unica entre "corrida continua OU intervalado OU caminhada-corrida") — pedido explicito do
// treinador (10/08): um treino pode ser misto, com varias partes diferentes (ex: caminhada, depois
// um bloco intervalado, depois mais caminhada). Cada parte e uma destas duas formas:
// (1) "continua" — uma distancia com um pace (pode ser um numero so, quando min===max, ou uma
// faixa quando o ritmo varia ao longo da parte); cobre tanto "caminhada"/"corrida constante"
// quanto "corrida variada", sem precisar de um terceiro tipo separado.
// (2) "intervalada" — um bloco que repete N vezes um estimulo + uma recuperacao, cada um com sua
// propria distancia e pace; cobre tanto "correr forte / recuperar" quanto "caminhar / correr"
// (os rotulos stimulusLabel/recoveryLabel dizem o que cada trecho e, ex: "Correr forte"/"Trotar",
// ou "Caminhar"/"Correr").
// A IA decide livremente quantas partes usar (normalmente 1, mas pode ser varias) e a ordem —
// o codigo so monta a exibicao somando todas elas, sem nenhuma conta ou regra propria decidindo
// o treino (ver [[no_math_rules_for_workout_calc]]).
export interface ContinuousPartDecision {
  kind: 'continua';
  distanceKm: number;
  paceSecondsPerKmMin: number;
  paceSecondsPerKmMax: number;
}

export interface IntervalPartDecision {
  kind: 'intervalada';
  repeatCount: number;
  stimulusLabel: string;
  stimulusStepKm: number;
  stimulusPaceSecondsPerKm: number; // ponto central da faixa
  stimulusPaceSecondsPerKmMin?: number; // faixa (18/11/2026); ausente em decisoes antigas => banda de +-20 s ao redor do ponto central
  stimulusPaceSecondsPerKmMax?: number;
  recoveryLabel: string;
  recoveryStepKm: number;
  recoveryPaceSecondsPerKm: number; // ponto central da faixa
  recoveryPaceSecondsPerKmMin?: number;
  recoveryPaceSecondsPerKmMax?: number;
}

export type SessionPartDecision = ContinuousPartDecision | IntervalPartDecision;

// Alerta (NAO bloqueia; ordem de Elton, 19/11/2026): todo ritmo deve vir em FAIXA (minimo e maximo diferentes). Se a IA mandar limites iguais ou sem faixa, o treinador e' avisado (aviso do treino) e o relogio recebe um valor so'.
// Funcao pura: so' compara numeros; nao altera a prescricao.
export function paceRangeWarning(parts: SessionPartDecision[]): string | null {
  const problems: string[] = [];
  parts.forEach((part, index) => {
    const label = parts.length > 1 ? `parte ${index + 1}` : 'o treino';
    if (part.kind === 'continua') {
      if (part.paceSecondsPerKmMin === part.paceSecondsPerKmMax) problems.push(label);
      return;
    }
    const noRange = (min: number | undefined, max: number | undefined) => typeof min !== 'number' || typeof max !== 'number' || min === max;
    if (noRange(part.stimulusPaceSecondsPerKmMin, part.stimulusPaceSecondsPerKmMax)) problems.push(`${label} (estimulo)`);
    if (noRange(part.recoveryPaceSecondsPerKmMin, part.recoveryPaceSecondsPerKmMax)) problems.push(`${label} (recuperacao)`);
  });
  return problems.length ? `Ritmo sem faixa de minimo e maximo em: ${problems.join(', ')}. O relogio recebe um valor so e pode avisar fora do ritmo; confira o treino.` : null;
}

export interface RunSessionDecision {
  weekday: number;
  title: string;
  durationMin: number;
  notes: string;
  parts: SessionPartDecision[];
  // Etapa 1.2b: raciocinio tecnico DECLARADO pela IA (objetivo, resultado esperado, fundamentos), ja normalizado/truncado. Ausente em respostas sem o campo.
  declared?: import('./prescription-trace').DeclaredReasoning | null;
}

export type StrengthModality = 'forca' | 'fortalecimento_corredores';

export interface StrengthSlot {
  weekday: number;
  modality: StrengthModality;
  durationMin: number;
}

// Escolha de exercicios de UM dia de forca/fortalecimento, decidida pela IA — nao existe mais
// nenhuma rotina fixa de exercicios escondida do agente (ver [[ai_only_prescription_engine]]).
// exerciseIds sao validados contra o catalogo aprovado (gymExerciseLibrary ou
// runnerStrengthExercises, conforme a modalidade) antes de serem aceitos.
export interface StrengthSessionDecision {
  weekday: number;
  modality: StrengthModality;
  title: string;
  // Estimativa da IA (<= tempo da rotina). Ausente/null: usa-se o tempo da rotina.
  durationMin?: number | null;
  exerciseIds: string[];
  // Series/reps/pausa por exercicio, na mesma ordem de exerciseIds; o que faltar usa o padrao da sessao abaixo.
  exercisePlan?: Array<{ sets?: number; reps?: string; restSeconds?: number }>;
  sets: number;
  reps: string;
  restSeconds: number;
  intensity: 'Leve' | 'Moderada' | 'Forte';
  notes: string;
  declared?: import('./prescription-trace').DeclaredReasoning | null;
}

// 28/12/2026: dia de forca/fortalecimento que a semana nao escreveu e cujo reparo avulso tambem falhou. A semana e' mantida sem ele e o treinador e' avisado (missing-strength-notice.ts).
export interface MissingStrengthDay {
  weekday: number;
  modality: StrengthModality;
  reason: string;
}

export interface WeeklyMethodologyDecision {
  sessions: RunSessionDecision[];
  strengthSessions?: StrengthSessionDecision[];
  recommendation: string;
  rationale: string[];
  safetyAdjustment: boolean;
  // Preenchido quando a IA cobriu menos/mais dias ou duracao diferente da rotina cadastrada sem
  // nenhuma diretriz individual justificando — ver validateSessions em prescription-agent.service.ts.
  // generateWeek() usa isso pra avisar o treinador so quando nao ha diretriz ativa (com diretriz,
  // o desvio e esperado).
  routineMismatch?: string | null;
  // Weekdays esperados na rotina de corrida mas que a IA nao cobriu — usados por generateWeek()
  // pra montar a notificacao Telegram com nome/data de cada dia faltante.
  routineMismatchMissingRunWeekdays?: number[];
  // Dias de forca sem treino porque o reparo avulso falhou (a semana boa foi mantida); generateWeek() avisa o treinador no Telegram.
  missingStrengthDays?: MissingStrengthDay[];
  // Dias da rotina sem corrida da IA que estao cobertos pela prescricao de prova alvo (nao sao falta).
  routineMismatchRaceCoveredWeekdays?: number[];
  // Estrategia do dia da prova escrita pela IA (09/11/2026): so' ids de provas desta semana, textos nao vazios e truncados; gravada em notes da sessao da prova.
  raceStrategies?: Array<{ raceId: string; strategy: string }>;
  // Mesma informacao, quebrada por sessao (chave "weekday:modality", modality="corrida" pra
  // qualquer sessao de corrida) — generateWeek() usa isso pra marcar SO a sessao especifica que
  // saiu do combinado (TrainingSession.routineMismatchNote), em vez de tratar a semana inteira
  // como fora da rotina. Pedido explicito do treinador 03/08: aviso ao aluno + pedido de feedback
  // por sessao, nunca bloqueio.
  sessionMismatches?: Record<string, string>;
  // Lote 4: proposta opcional da IA de ajustar a referencia operacional (validada e registrada depois pelo OperationalReferenceService).
  physiologicalReferenceAdjustment?: { indicadores: Array<{ chave: string; novoValor: number }>; evidencias: Array<{ data: string; descricao: string }>; justificativa: string } | null;
}

export function computeRunSlots(availability: MethodologyAvailability[]) {
  return availability.filter((day) => day.raceDay !== true)
    .flatMap((day) => (day.modalities.some(isRunModality) ? [{
      weekday: day.weekday,
      // Um dia de corrida e' UM dia (so' existe corrida). Linhas antigas com corrida+esteira no mesmo dia sao lidas como uma so' ate a migracao dos dados.
      durationMin: day.modalityDurations?.corrida ?? Object.entries(day.modalityDurations ?? {}).find(([modality]) => isRunModality(modality))?.[1] ?? day.availableMin ?? 45,
    }] : []))
    .sort((left, right) => left.weekday - right.weekday);
}

// 09/11/2026 (caso Andreia): quando a aluna escolhe "Nao, a partir de amanha" (generateFrom), o prompt manda a IA PULAR os dias anteriores a essa data — entao a conferencia nao pode EXIGIR a
// forca desses dias. Devolve so' os dias de forca cuja data e' >= generateFrom. Sem generateFrom: todos (comportamento de sempre). Dia sem data conhecida: continua exigido (conservador).
// Estrutural: nao escolhe treino nenhum; so' diz quais dias da rotina ainda cabem na geracao.
// 09/11/2026 (caso Brenda): dias da semana cuja data e' a de uma prova alvo ATIVA. Nesse dia a prova substitui a corrida (modulo do calendario de provas), entao a ausencia de corrida da IA nele
// nao e' "sem cobertura": e' "coberto por prescricao de prova alvo". Estrutural: so' compara datas.
export function raceCoveredWeekdays(targetRaces: Array<{ raceDate: string }> | null | undefined, weekDates: Array<{ weekday: number; date: string }> | null | undefined): number[] {
  const dateToWeekday = new Map((weekDates ?? []).map((item) => [item.date, item.weekday]));
  const out = new Set<number>();
  for (const race of targetRaces ?? []) {
    const weekday = dateToWeekday.get(String(race.raceDate).slice(0, 10));
    if (weekday !== undefined) out.add(weekday);
  }
  return [...out].sort((a, b) => a - b);
}

// Provas alvo ativas cuja data cai nesta semana (09/11/2026), com o que a IA precisa para escrever a estrategia do dia da prova. Puro: so' compara datas.
export function racesInWeek(targetRaces: NonNullable<MethodologyInput['targetRaces']> | null | undefined, weekDates: Array<{ weekday: number; date: string }> | null | undefined) {
  const dateToWeekday = new Map((weekDates ?? []).map((item) => [item.date, item.weekday]));
  const out: Array<{ id: string; name: string; date: string; weekday: number; distanceKm: number; targetSeconds: number | null; paceSecondsPerKm: number | null; city: string | null; state: string | null; startTime: string | null }> = [];
  for (const race of targetRaces ?? []) {
    const date = String(race.raceDate).slice(0, 10);
    const weekday = dateToWeekday.get(date);
    if (weekday === undefined || !race.id) continue;
    out.push({ id: race.id, name: race.name, date, weekday, distanceKm: race.distanceKm, targetSeconds: race.targetSeconds ?? null, paceSecondsPerKm: race.paceSecondsPerKm, city: race.city ?? null, state: race.state ?? null, startTime: race.startTime ?? null });
  }
  return out;
}

// So' estrategias de provas desta semana (ids conhecidos), sem repetir id, sem texto vazio, truncadas. A IA decide o texto; o codigo so' valida estrutura.
export function acceptRaceStrategies(raw: Array<{ raceId: string; estrategia: string }> | null | undefined, validRaceIds: string[], maxChars = 1170): Array<{ raceId: string; strategy: string }> {
  const seen = new Set<string>();
  const out: Array<{ raceId: string; strategy: string }> = [];
  for (const item of raw ?? []) {
    const text = (item.estrategia ?? '').replace(/\s+/g, ' ').trim();
    if (!text || !validRaceIds.includes(item.raceId) || seen.has(item.raceId)) continue;
    seen.add(item.raceId);
    out.push({ raceId: item.raceId, strategy: text.length > maxChars ? `${text.slice(0, maxChars - 1).trimEnd()}…` : text });
  }
  return out;
}

export function requiredStrengthSlots<T extends { weekday: number }>(slots: T[], weekDates: Array<{ weekday: number; date: string }> | null | undefined, generateFrom: string | null | undefined): T[] {
  if (!generateFrom) return slots;
  const dateOf = new Map((weekDates ?? []).map((item) => [item.weekday, item.date]));
  return slots.filter((slot) => {
    const date = dateOf.get(slot.weekday);
    return date === undefined || date >= generateFrom;
  });
}

export function computeStrengthSlots(availability: MethodologyAvailability[]): StrengthSlot[] {
  return availability
    .flatMap((day) => day.modalities.filter(isStrengthModality).map((modality) => ({
      weekday: day.weekday,
      modality: modality as StrengthModality,
      durationMin: day.modalityDurations?.[modality] ?? day.availableMin ?? 45,
    })))
    .sort((left, right) => left.weekday - right.weekday);
}

function isStrengthModality(modality: string) {
  return modality === 'forca' || modality === 'fortalecimento_corredores';
}

function isRunModality(modality: string) {
  return modality === 'corrida' || modality === 'esteira';
}

// A entrevista guardava esse tempo como M:SS (duas partes); a versao atual usa um seletor de
// roda H:MM:SS (tres partes). Aceitamos os dois formatos para nao quebrar respostas antigas ja
// salvas por alunos que ainda nao refizeram a entrevista.
export function parseMmSsToSeconds(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const parts = value.split(':').map((part) => Number(part));
  if (parts.some((part) => !Number.isFinite(part))) return null;
  let hours = 0;
  let minutes = 0;
  let seconds = 0;
  if (parts.length === 2) [minutes, seconds] = parts;
  else if (parts.length === 3) [hours, minutes, seconds] = parts;
  else return null;
  if (minutes >= 60 || seconds >= 60) return null;
  const total = hours * 3600 + minutes * 60 + seconds;
  return total > 0 ? total : null;
}

const CURRENTLY_RUNNING_VALUES = new Set(['currently_lt_3m', 'currently_lt_6m', 'currently_lt_1y', 'currently_gt_1y']);
export function isCurrentlyRunning(answers: Record<string, unknown>): boolean {
  return CURRENTLY_RUNNING_VALUES.has(String(answers.running_experience ?? ''));
}

export function numericAnswer(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value > 0 ? value : null;
  if (typeof value === 'string') {
    const normalized = Number(value.replace(',', '.'));
    if (Number.isFinite(normalized) && normalized > 0) return normalized;
  }
  return null;
}

export function isNovice(experience: string, answers: Record<string, unknown>) {
  const experienceText = experience.toLowerCase();
  if (['nunca', 'algumas vezes', 'nao consigo'].some((term) => experienceText.includes(term))) return true;

  if (!isCurrentlyRunning(answers)) {
    const rating = typeof answers.fitness_self_rating === 'string' ? answers.fitness_self_rating : '';
    return rating === 'muito_leve' || rating === 'leve';
  }

  const distanceKm = numericAnswer(answers.longest_distance);
  const feeling = typeof answers.recent_running_feeling === 'string' ? answers.recent_running_feeling : '';
  if (distanceKm !== null && distanceKm < 5) return true;
  return feeling === 'dificil' || feeling === 'muito_dificil';
}

export function hasSafetyConcern(answers: Record<string, unknown>) {
  const injury = String(answers.important_injury ?? '').toLowerCase();
  const pain = answers.current_pain === 'yes';
  return pain || injury.includes('limitacoes') || injury.includes('limitações');
}


// (26/10/2026) Chave de resposta que pertence a ROTINA (nunca a entrevista): usada para recusar a gravacao de respostas de rotina em /me/onboarding/answer.
export function isRoutineAnswerKey(key: string): boolean {
  return ROUTINE_STATIC_KEYS.has(key) || ROUTINE_PER_DAY_KEYS.has(key);
}
