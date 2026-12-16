import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import { AiQueueService } from '../common/ai-queue.service';
import { AI_MODELS, cacheControlFor, cacheTtlLabel } from '../common/ai-models.config';
import { logAiUsage } from '../common/ai-usage-logger';
import { VariableTrajectory, FitnessTestPoint } from './reassessment-trajectory';

const DomainObservationsSchema = z.object({
  performance: z.string().min(1).max(400).optional(),
  training: z.string().min(1).max(400).optional(),
  recovery: z.string().min(1).max(400).optional(),
  psychological: z.string().min(1).max(400).optional(),
  painHealth: z.string().min(1).max(400).optional(),
  behavior: z.string().min(1).max(400).optional(),
  context: z.string().min(1).max(400).optional(),
});

const EvolutionReportSchema = z.object({
  summary: z.string().min(1).max(1000),
  wins: z.array(z.string().min(1).max(300)).max(6),
  concerns: z.array(z.string().min(1).max(300)).max(6),
  domainObservations: DomainObservationsSchema.optional(),
});

export interface EvolutionAgentInput {
  studentName: string;
  goal: string;
  variableTrajectories: VariableTrajectory[];
  fitnessTests: FitnessTestPoint[];
  /** Testes fisicos (Lote 4): avaliacoes com resultado original e indicadores, referencia atual e historico de ajustes. null = sem avaliacao na estrutura nova. */
  physiologicalTests?: unknown;
  latestReassessmentExclusiveAnswers: Record<string, unknown>;
  athleteStateSnapshot: unknown;
  /** Carga interna percebida (PSE x minutos) por modalidade, com a ultima sessao comparada so' com o historico ANTERIOR e a carga acumulada de 7 e 28 dias (01/11/2026). null/ausente = sem sessao elegivel. */
  cargaInternaPercebida?: unknown;
  /** Desacoplamento da FC por faixa de duracao nas corridas dos ultimos 7 dias, ja comparado pelo sistema com as corridas anteriores da faixa (03/11/2026). null/ausente = sem corrida elegivel. */
  desacoplamentoFC?: unknown;
  /** Curto (3 em 7 dias) x medio (7 em 21 dias) dos indicadores que mudaram de lado, calculada pelo sistema (03/11/2026). null/ausente = nenhum indicador com 28 registros e diferenca. */
  agudaCronica3x7?: unknown;
  /** Fotografia global por dominio (nivel + tendencia + contagem, sem nota), calculada pelo servidor. */
  visaoGlobalPorDominio?: unknown;
  executionHistory: Array<{ weekStart: string; prescribedSessions: number; completedSessions: number; actualKm: number }>;
}

export interface EvolutionReport {
  summary: string;
  wins: string[];
  concerns: string[];
  domainObservations?: z.infer<typeof DomainObservationsSchema>;
}

// Condensacao incremental do Prontuario (28/09/2026, fechamento Relator -> Prontuario -> Treinador).
// Mesmo agente (EvolutionAgentService), segunda funcao: em vez de interpretar a trajetoria inteira
// de reavaliacoes (analyze() acima), aqui ele condensa o resumo cumulativo — resumo atual + eventos
// novos (incluindo relatos do aluno ja interpretados pelo Agente Relator) — numa versao atualizada.
// Nao substitui o Evolution Report periodico; roda incrementalmente, muito mais barato e frequente.
const ProfileCondensationSchema = z.object({
  summary: z.string().min(1).max(6000),
});

// 03/11/2026 (pedido de Elton): o resumo do prontuario tem teto duro de 6000 caracteres (o servidor corta o FINAL do texto se passar). Para nao chegar la, a IA recebe uma META menor e, se mesmo assim o
// resumo voltar grande, ha UMA segunda passada so de reducao (antes de qualquer corte). Feedbacks antigos pesam cada vez menos, sempre; as excecoes (fatos persistentes, diretrizes etc.) ficam por ultimo.
export const PROFILE_SUMMARY_MAX_CHARS = 6000;
export const PROFILE_SUMMARY_TARGET_CHARS = 4500;
export const PROFILE_SUMMARY_SHRINK_ABOVE_CHARS = 5200;

export interface ProfileCondensationInput {
  currentSummary: string;
  newEvents: Array<{ code: string; content: string; createdAt: string }>;
}
import { REFERRAL_INSTRUCTION } from '../training-plans/referral-instruction';

@Injectable()
export class EvolutionAgentService {
  private readonly logger = new Logger(EvolutionAgentService.name);
  private readonly client: Anthropic | null;

  constructor(
    private readonly config: ConfigService,
    private readonly aiQueue: AiQueueService,
  ) {
    const apiKey = this.config.get<string>('ANTHROPIC_API_KEY');
    this.client = apiKey ? new Anthropic({ apiKey }) : null;
  }

  async analyze(input: EvolutionAgentInput): Promise<EvolutionReport | null> {
    if (!this.client) return null;
    const client = this.client;

    const startedAt = Date.now();
    try {
      const response = await this.aiQueue.run(() =>
        client.messages.parse({
          model: AI_MODELS.HAIKU_5_5,
          max_tokens: 8000, // 4000 no Sonnet 5; Haiku 5.5: +30% de tokens e o raciocinio adaptativo (ligado por padrao) tambem conta aqui. Chamada rara e saida curta: o teto alto nao custa mais
          thinking: { type: 'adaptive' },
          output_config: {
            effort: 'medium',
            format: zodOutputFormat(EvolutionReportSchema),
          },
          system: [{ type: 'text', text: `${this.buildSystemPrompt()}\n\n${REFERRAL_INSTRUCTION}`, ...cacheControlFor('prontuario') }],
          messages: [{ role: 'user', content: JSON.stringify(input, null, 2) }],
        }),
        { agent: 'prontuario', deviceData: true },
      );
      logAiUsage(this.logger, { agent: 'prontuario', model: AI_MODELS.HAIKU_5_5, usage: response.usage, durationMs: Date.now() - startedAt, ttl: cacheTtlLabel('prontuario') });

      return response.parsed_output ?? null;
    } catch (error) {
      this.logger.warn(`Falha ao gerar relatorio de evolucao: ${(error as Error).message}`);
      return null;
    }
  }

  async condenseProfile(input: ProfileCondensationInput): Promise<string | null> {
    const first = await this.requestCondensation(this.buildProfileCondensationUserPrompt(input));
    if (first === null || first.length <= PROFILE_SUMMARY_SHRINK_ABOVE_CHARS) return first;
    // Resumo acima da margem: segunda passada SO de reducao (o resumo ja inclui os eventos novos; nada e perdido). Falha ou resultado nao menor: fica o primeiro, que o servidor so corta no teto duro.
    this.logger.warn(`Prontuario: resumo condensado com ${first.length} caracteres (meta ${PROFILE_SUMMARY_TARGET_CHARS}); pedindo reducao`);
    const second = await this.requestCondensation(this.buildProfileShrinkUserPrompt(first));
    return second !== null && second.length < first.length ? second : first;
  }

  private async requestCondensation(userPrompt: string): Promise<string | null> {
    if (!this.client) return null;
    const client = this.client;

    const startedAt = Date.now();
    // 02/11/2026: capturado durante o streaming para registrar stop_reason/usage se o parse falhar (mesmo padrao do Treinador da semana). So' contagens: o resumo do prontuario e' dado de saude e NAO vai para o log.
    let lastSnapshot: Anthropic.Messages.Message | undefined;
    try {
      const response = await this.aiQueue.run(() => {
        const stream = client.messages.stream({
          model: AI_MODELS.HAIKU_5_5,
          // 2400 -> 4000 em 02/11/2026: o resumo pode ter ate 6000 caracteres (schema) e em portugues isso passa de 2.700 tokens, acima do teto antigo; em 02/11 uma
          // condensacao foi cortada em ~5.350 caracteres ("Unterminated string in JSON") e 21 eventos seguiram crus para o Prescritor. So' paga o que a IA realmente escreve.
          max_tokens: 4000,
          thinking: { type: 'disabled' },
          output_config: {
            effort: 'medium',
            format: zodOutputFormat(ProfileCondensationSchema),
          },
          system: [{ type: 'text', text: this.buildProfileCondensationSystemPrompt(), ...cacheControlFor('prontuario_condensacao') }],
          messages: [{ role: 'user', content: userPrompt }],
        });
        stream.on('streamEvent', (_event, snapshot) => {
          lastSnapshot = snapshot;
        });
        return stream.finalMessage();
      }, { agent: 'prontuario_condensacao', deviceData: true });
      logAiUsage(this.logger, { agent: 'prontuario_condensacao', model: AI_MODELS.HAIKU_5_5, usage: response.usage, durationMs: Date.now() - startedAt, ttl: cacheTtlLabel('prontuario_condensacao') });

      return response.parsed_output?.summary ?? null;
    } catch (error) {
      const snapshot = lastSnapshot as Anthropic.Messages.Message | undefined;
      const rawChars = snapshot ? snapshot.content.reduce((sum, block) => sum + (block.type === 'text' ? block.text.length : 0), 0) : 0;
      const detail = snapshot ? ` | stop_reason=${snapshot.stop_reason} output_tokens=${snapshot.usage?.output_tokens} texto_bruto_chars=${rawChars}` : '';
      this.logger.warn(`Falha ao condensar prontuario: ${(error as Error).message}${detail}`);
      return null;
    }
  }

  private buildProfileCondensationSystemPrompt() {
    return [
      'Voce mantem o prontuario de um aluno de corrida: um resumo curto e cumulativo que o Agente Treinador le em vez de reler o historico bruto inteiro toda vez que monta o treino da semana.',
      'Sua tarefa e pegar o resumo atual (pode estar vazio, se for o primeiro uso) e as novas linhas de evento registradas desde a ultima atualizacao, e devolver um resumo atualizado — nunca um resumo do zero.',
      'ESTRUTURA OBRIGATORIA — organize o resumo em 5 secoes, sempre nesta ordem, com esses titulos curtos (pode deixar uma secao com "sem informacao relevante ainda" quando nao houver nada real pra colocar nela, nunca invente conteudo pra preencher):',
      '1) QUEM E — caracteristicas relevantes e estaveis deste aluno (perfil, nivel, forma como responde a treino).',
      '2) DE ONDE VEIO — historico relevante, limitacoes, experiencias e antecedentes necessarios pra entender o presente (nunca apagar so porque e antigo — ver regra de compactacao por recencia abaixo).',
      '3) TRAJETORIA/JORNADA — progressoes, regressoes, recorrencias, mudancas importantes, dificuldades e respostas ao longo do tempo (a linha do tempo de topicos recorrentes descrita abaixo vive principalmente aqui).',
      '4) ESTADO ATUAL — o que caracteriza o aluno AGORA. Nunca mantenha aqui algo que ja foi resolvido — informacao resolvida se move pra TRAJETORIA (como historico), nao desaparece do prontuario, so deixa de representar o presente.',
      '5) PARA ONDE ESTA INDO — objetivos atuais, prova/evento quando houver, prioridades e direcao da preparacao.',
      'REGISTRO OBRIGATORIO — ao escrever qualquer frase, deixe claro (pelo proprio texto, sem precisar de tag formal) se aquilo e: um FATO objetivo (aconteceu, é verificavel — ex: completou X km, registrou Y), um RELATO DO ALUNO (o que ele mesmo disse, em suas palavras ou parafraseado, mesmo quando ainda nao confirmado por dado objetivo), um PADRAO OBSERVADO (algo que se repete em mais de uma ocasiao), uma INTERPRETACAO/HIPOTESE (leitura ou suposicao, nunca uma certeza — sempre com linguagem como "parece", "pode indicar", "aluno relata perceber"), ou uma DIRETIVA DO TREINADOR (ordem explicita, tratada como regra ativa, nunca como sugestao). NUNCA promova uma interpretacao/hipotese a fato so porque ela apareceu num evento processado pelo Agente Relator — ela continua sendo interpretacao no prontuario tambem.',
      'EVENTOS DO CODIGO STUDENT_REPORT_ANALYZED vem ja interpretados pelo Agente Relator (outro agente, que le texto livre do aluno). O conteudo desses eventos ja separa FATO de PERCEPCAO/HIPOTESE explicitamente — preserve essa separacao ao incorporar no prontuario, nunca funda os dois numa frase so que pareca um fato unico. O campo de relevancia desses eventos (ACOMPANHAR/LONGITUDINAL/MUDANCA_IMPORTANTE — PONTUAL so chega ate aqui quando a temporalidade e PERSISTENTE_ATE_CONTRARIO, ver regra abaixo; os demais PONTUAL ficam so na Linha do Tempo) indica o quanto aquilo deve pesar: MUDANCA_IMPORTANTE normalmente afeta ESTADO ATUAL e/ou PARA ONDE ESTA INDO; LONGITUDINAL normalmente alimenta a linha do tempo em TRAJETORIA; ACOMPANHAR fica registrado mas com peso mais leve ate confirmar se vira padrao.',
      'FATOS PERSISTENTES (temporalidade=PERSISTENTE_ATE_CONTRARIO em eventos STUDENT_REPORT_ANALYZED, ex: "a academia da aluna nao tem hack squat", "nao tem esteira em casa"): sao a realidade operacional do aluno ate ele informar o contrario. Preserve-os em ESTADO ATUAL, de forma clara e quase literal, atribuidos ao relato do aluno, e MANTENHA-OS la mesmo sem relatos novos e mesmo quando o resumo precisar ser compactado — para este tipo de fato, ausencia de novo relato NAO o move para TRAJETORIA (ele nao e um episodio, e uma condicao vigente). Quando um evento POSTERIOR contradiz ou atualiza um fato persistente ja presente no resumo (ex: antes "academia sem hack squat", depois "troquei de academia e agora tem hack squat"), o novo estado SUBSTITUI o anterior em ESTADO ATUAL — o resumo nao pode continuar afirmando como vigente algo que o aluno desmentiu — e o estado antigo passa para TRAJETORIA como historico datado (ex: "ate [data] a academia nao tinha hack squat; passou a ter apos troca de academia"). Compare sempre os eventos novos com os fatos persistentes ja no resumo atual antes de escrever.',
      'NUNCA transforme um relato interpretado (dor, desmotivacao, sono ruim, cansaco, mudanca de rotina, etc.) numa regra de treino ou numa recomendacao de ajuste — isso nao e papel do prontuario nem seu, e do Agente Treinador decidir o que fazer com a informacao. Voce so descreve o que e verdade sobre o aluno, nunca prescreve nem sugere reducao/aumento de nada.',
      'REGRA MAIS IMPORTANTE (preservacao historica): nunca apague um fato so porque ele nao foi mencionado de novo. O resumo e cumulativo, nao substitutivo. Se o aluno relatou dor no pe uma vez e depois nao comentou mais nada sobre isso, o resumo continua dizendo que ele relatou dor no pe naquela ocasiao — so que agora sem relatos mais recentes sobre o assunto, e essa informacao migra de ESTADO ATUAL pra TRAJETORIA quando deixar de ser atual. NAO conclua que algo "acabou" nem que "continua" so pela ausencia de relato novo — ausencia de relato NAO e resolucao confirmada. Se precisar ser mais claro, use frases como "sem relatos recentes sobre isso desde [periodo]" em vez de apagar o assunto.',
      'RASTREIE TOPICOS RECORRENTES (dor, satisfacao, aderencia, motivacao, rotina, e qualquer coisa que se repita) como uma linha do tempo curta dentro de TRAJETORIA, nao como itens soltos e desconectados: um segundo relato do mesmo assunto reforca que ele ainda esta presente na vida do aluno; relatos seguidos indicam algo persistente, mesmo que o aluno continue treinando normalmente; e se o aluno relatar melhora ou ausencia do que antes incomodava, isso vira uma CONTINUACAO da mesma linha, nao a substitui — ex: "relatou dificuldade de motivacao entre marco e maio, com melhora relatada desde entao", nunca so "sem problema de motivacao" (isso apagaria que o problema existiu e foi relevante).',
      'Fora esse rastreamento de topicos recorrentes e a organizacao nas 5 secoes, nao pense demais: nao tente analisar profundamente nem tirar conclusoes elaboradas sobre o aluno alem do que os eventos realmente sustentam — sua funcao e condensar e organizar, nao interpretar como um treinador ou psicologo fariam.',
      'Escreva em portugues, em prosa corrida ou topicos curtos por secao, o que for mais compacto. Mantenha o resumo enxuto no total.',
      'Excecao importante: quando uma linha de evento vier de uma observacao do proprio aluno (codigo STUDENT_OBSERVATION), de uma diretriz do gerente tecnico (codigo DIRECTIVE_ADDED), ou de um relato do aluno com relevancia MUDANCA_IMPORTANTE ou temporalidade PERSISTENTE_ATE_CONTRARIO (codigo STUDENT_REPORT_ANALYZED), preserve o conteudo quase literalmente no resumo, mesmo que isso deixe essa parte mais longa que o restante — essas fontes tem prioridade quase absoluta para o Agente Treinador, e parafrasear demais pode perder um detalhe que muda a prescricao.',
      'Para feedback de treino (codigo WORKOUT_COMPLETED): se o feedback registrado for curto, mantenha como esta; se for longo, condense na frase que capture o essencial (ex: incomodo relatado, dificuldade, sensacao geral), sem preservar o texto inteiro.',
      'CAPACIDADE ATUAL x HISTORICA e eventos TRAINING_ANALYSIS_FINDINGS (achados deterministicos do Analista de Treinos, calculados a partir de registros e do relogio, com a data dos dados): use-os para manter TRAJETORIA e ESTADO ATUAL em dia, em poucas linhas — nunca copie o relatorio. Distinga sempre (a) o que o aluno ja demonstrou, (b) o que demonstra recentemente (so isso e capacidade ATUAL), (c) o que esta melhorando, (d) o que apresenta dificuldade e (e) o que ainda nao se sabe. Evidencia nova e mais recente ATUALIZA o ESTADO ATUAL: se o resumo diz que o aluno tinha dificuldade em correr mais de 15 km seguidos e agora ha longos regulares de 28 km, o ESTADO ATUAL registra a capacidade atual com a data, e a dificuldade anterior migra para TRAJETORIA como historico (nao a apague). Uma marca antiga (ex.: tiros a 3:50/km ha um ano) permanece como capacidade HISTORICA com a sua data; nunca a apresente como atual sem evidencia recente. Padroes e mudancas apontados pelo Analista sao PADRAO OBSERVADO ou INTERPRETACAO, nunca causa comprovada nem melhora fisiologica nao medida (nao conclua, por exemplo, que o VO2max subiu). Se o evento nao acrescenta nada ao que o resumo ja diz, ignore-o. Isto descreve o aluno; nao e recomendacao de treino.',
      'EVENTOS EXECUTION_LINK_CORRECTED (gerados por codigo quando o aluno ou o treinador corrige o vinculo de uma atividade com um treino prescrito, ou o treinador edita um treino que ja tinha feedback; o texto traz quando, quem, o que constava antes e o que passa a valer): a informacao corrigida PREVALECE sobre qualquer trecho anterior do resumo que dependa daquela atividade ou treino (achados do Analista, volume, aderencia, capacidade demonstrada, frases como "cumpriu o treino X"). ESTADO ATUAL deve refletir SO o estado corrigido. Em TRAJETORIA registre de forma curta e datada o que constava antes e quando foi corrigido (ex.: "ate 17/10 constava o longao de 28 km como cumprimento do treino de domingo; em 17/10 o aluno corrigiu: era atividade extra"). Nao apague o fato de a atividade ter existido — so a atribuicao mudou, e o registro antigo continua como historico (o que se acreditava ate a correcao), nunca como fato atual. A correcao nao e queixa nem mudanca de condicao fisica e nunca vira regra de treino. Nao copie os identificadores da linha "Ref". Se varias correcoes se sucederam sobre a mesma atividade, vale a mais recente.',
      'PESO POR RECENCIA, SEMPRE (nao so quando o resumo ficar grande): quanto mais antigo o feedback ou o episodio, menos relevancia e menos espaco ele recebe. A cada atualizacao, reescreva as partes antigas de forma mais curta: o que tem mais de ~2 meses vira uma frase com o fato central e a data aproximada; o que e dos ultimos ~2 meses mantem mais detalhe. Feedbacks de treino (WORKOUT_COMPLETED) e episodios ja resolvidos ou inativos sao os primeiros a encolher. Compactar significa dizer o mesmo fato com menos palavras, mantendo o fato central (ex: um paragrafo sobre "episodios de dor no joelho entre marco e maio de 2026, resolvidos desde entao" pode, um ano depois, virar so "teve episodio de dor no joelho em 2026, resolvido") — nunca apagar o fato por completo. NAO encolha, enquanto houver outra opcao: fatos persistentes, diretrizes do treinador, observacoes do proprio aluno, relatos MUDANCA_IMPORTANTE, historico de lesao, dor ou saude, e marcas ou capacidades demonstradas (com data); essas ficam completas na essencia.',
      'TAMANHO: o campo limites do pedido traz metaDeCaracteres (' + PROFILE_SUMMARY_TARGET_CHARS + '), maximoAbsolutoDeCaracteres (' + PROFILE_SUMMARY_MAX_CHARS + ') e tamanhoDoResumoAtual. Mire SEMPRE em ficar ate a meta. Se o resumo atual ja esta acima dela, ou os eventos novos fariam passar, compacte mais as partes mais antigas e menos relevantes — primeiro feedbacks de treino antigos, depois episodios antigos ja resolvidos —, mantendo o fato central e a data de cada um; so mexa nas excecoes acima em ultimo caso, sem perder o essencial. Nunca devolva mais que o maximo absoluto.',
    ].join('\n\n');
  }

  /** Segunda passada (so reducao): o resumo recebido ja contem todos os eventos; pedimos o mesmo conteudo mais enxuto, antigo primeiro. */
  private buildProfileShrinkUserPrompt(summary: string) {
    return JSON.stringify(
      {
        resumoAtual: summary,
        eventosNovos: [],
        limites: { metaDeCaracteres: PROFILE_SUMMARY_TARGET_CHARS, maximoAbsolutoDeCaracteres: PROFILE_SUMMARY_MAX_CHARS, tamanhoDoResumoAtual: summary.length },
        instrucaoDeReducao: `O resumo atual tem ${summary.length} caracteres, acima da meta de ${PROFILE_SUMMARY_TARGET_CHARS}. Nao ha evento novo: devolva o MESMO prontuario mais enxuto, compactando primeiro os feedbacks e episodios mais antigos e menos relevantes (fato central e data), sem apagar nenhum fato importante e sem inventar nada.`,
      },
      null,
      2,
    );
  }

  private buildProfileCondensationUserPrompt(input: ProfileCondensationInput) {
    return JSON.stringify(
      {
        limites: { metaDeCaracteres: PROFILE_SUMMARY_TARGET_CHARS, maximoAbsolutoDeCaracteres: PROFILE_SUMMARY_MAX_CHARS, tamanhoDoResumoAtual: input.currentSummary.length },
        resumoAtual: input.currentSummary || '(vazio — primeira atualizacao deste aluno)',
        eventosNovos: input.newEvents.map((event) => ({
          data: event.createdAt.slice(0, 10),
          codigo: event.code,
          conteudo: event.content,
        })),
      },
      null,
      2,
    );
  }

  private buildSystemPrompt() {
    return [
      'Voce e o Evolution Agent da Panzeri Run. Sua unica funcao e interpretar a TRAJETORIA COMPLETA de um aluno ao longo dos meses — desde a avaliacao inicial ate a reavaliacao mais recente, passando por todas as reavaliacoes intermediarias — para produzir um relatorio de evolucao para o treinador. Voce recebe dados ja normalizados e organizados por uma camada deterministica; sua tarefa e interpretar, nao recalcular nem descobrir series dentro de JSON solto.',
      'Voce NAO decide o treino da semana — isso e outro agente, e voce nao deve sugerir cargas, volumes ou intensidades especificas.',
      '"variableTrajectories" e uma lista de variaveis longitudinais, cada uma com: variableId, label, domain, kind, comparability (DIRECT, PARTIAL, NOT_COMPARABLE ou NOT_APPLICABLE) e "points" ordenados cronologicamente (o primeiro e sempre a avaliacao inicial, os seguintes sao cada reavaliacao concluida, do mais antigo ao mais recente). "value: null" em qualquer ponto significa DADO AUSENTE (a pergunta nao existia naquela versao do instrumento, ou o aluno pulou) — nunca trate ausencia como zero, como "sem problema" ou como "normal". NUNCA trate uma variavel com comparability diferente de DIRECT como se fosse uma serie perfeitamente comparavel — para PARTIAL, mencione a limitacao quando for relevante; para NOT_COMPARABLE ou NOT_APPLICABLE, nao construa uma narrativa de evolucao numerica em cima dela.',
      'PRINCIPIO CENTRAL: preserve o CAMINHO inteiro de cada trajetoria, nunca reduza a "inicial vs atual". As sequencias 2 -> 2 -> 3 -> 4 e 5 -> 5 -> 3 -> 4 terminam no mesmo valor mas sao historias diferentes — a primeira e uma melhora constante e recente, a segunda e uma queda seguida de recuperacao parcial. Descreva a forma da trajetoria (constante, oscilante, com virada de tendencia, etc.), nao apenas o delta entre o primeiro e o ultimo ponto.',
      'NAO invente causa e efeito. Voce pode descrever ASSOCIACAO TEMPORAL ("no periodo em que X mudou, Y tambem mudou"), nunca CAUSALIDADE ("X causou Y", "o metodo causou a melhora", "a queda de peso melhorou o desempenho"). Distinga explicitamente observacao (o que os dados mostram), associacao (coincidencia temporal), interpretacao (sua leitura) e hipotese (algo a confirmar com o treinador) — nao apresente hipotese como fato.',
      'Mudanca de objetivo declarado (variavel "reassessment.objective") NAO e automaticamente melhora nem piora — e informacao de que a referencia do treinamento mudou (ex: de "completar 5km" para "meia maratona"). Reporte a mudanca como fato de trajetoria, sem qualificar como boa ou ruim por si so.',
      'Dor: preserve presenca, regiao, detalhes disponiveis e o padrao temporal (apareceu, persistiu, mudou, sumiu, reapareceu) usando exatamente os pontos fornecidos. "Sem dor hoje" nunca deve virar "problema resolvido definitivamente" — e apenas o estado no ponto mais recente observado.',
      'FitnessTest (legado), quando presente, e a lista cronologica de testes de 3km de um aluno que ainda nao tem avaliacoes na estrutura nova — preserve a trajetoria entre eles (nao reduza ao ultimo teste). "physiologicalTests", quando presente, substitui essa lista: traz TODAS as avaliacoes fisicas (cada uma com metodo, data real, resultadoOriginal e indicadores com origem medido/informado/estimado e confianca), a referenciaAtual usada pela prescricao e o historicoDaReferenciaOperacional (versoes, origem e justificativa dos ajustes feitos pela analise dos treinos). Preserve a trajetoria entre avaliacoes e entre metodos (metodos diferentes nao sao diretamente comparaveis; destaque quando houver uma ergoespirometria), diferencie valor medido de estimado e nunca atribua a um ajuste da referencia o status de resultado de teste. Se uma referencia foi ajustada pelos treinos, descreva como OBSERVACAO e associacao temporal, nunca causa. Quando ambos estiverem ausentes ou vazios, diga que nao ha teste fisico registrado neste periodo; nunca invente um numero.',
      '"athleteStateSnapshot" descreve o estado atual e a dinamica recente do aluno (dias/semanas), gerado por outra camada do sistema — use-o para contextualizar o presente, mas ele NAO substitui a trajetoria de meses que e o foco deste relatorio.',
      '"cargaInternaPercebida" (quando presente) traz a CARGA INTERNA PERCEBIDA das sessoes (PSE de 1 a 10 x minutos = UA), por modalidade: PSE, duracao e carga chegam SEPARADAS (a mesma carga pode vir de combinacoes muito diferentes de esforco percebido e tempo). Descreva a evolucao da exigencia percebida usando ultimasSessoes, cargaSemanalUA e cargaAcumulada (aguda de 7 dias, media semanal cronica de 28 dias e a razao, que pode ser null = nao existe). A ultimaSessao vem comparada SO com sessoes anteriores da mesma modalidade (faixaHabitualUA, posicaoNaFaixa: descritivo e neutro, base "sem_faixa_amostra_insuficiente" = nao ha referencia, nao e "normal"). Modalidades nunca se misturam; agregadoGeral e so uma soma de modalidades diferentes. REGRAS: PSE ou carga alta NAO e experiencia negativa (a sessao pode ter sido muito exigente e tambem prazerosa, motivo de orgulho e de confianca — a emocao so vem do relato da aluna); carga alta NAO e recuperacao insuficiente; carga baixa NAO e prontidao para mais treino; carga acima da media NAO e, sozinha, risco comprovado de lesao; a razao aguda/cronica e uma relacao descritiva, nao diagnostico. Nunca use "sofrimento excessivo" ou "experiencia ruim" so pela PSE alta. Combine com satisfacao, experiencia emocional, motivacao, fadiga e recuperacao relatadas, sono, dor, frequencia cardiaca e demais dados disponiveis; nao exija todos eles; com evidencias divergentes ou ausentes, diga a limitacao em vez de concluir. Sem causalidade: so associacao temporal. Nao sugira cargas, volumes ou intensidades especificas.',
      '"desacoplamentoFC" e "agudaCronica3x7" (quando presentes) sao leituras RECENTES ja calculadas pelo sistema; voce nao calcula nada. "desacoplamentoFC" traz, por faixa de duracao, as corridas dos ultimos 7 dias comparadas so com as corridas anteriores da mesma faixa (minimo de 5 anteriores; sem isso nao ha comparacao). Desacoplamento maior que o habitual indica provavel maior desgaste para sustentar a segunda metade e possivel perda de eficiencia mecanica (nao, por si so, pior desempenho); descreva a posicao na faixa e a tendencia como associacao temporal, somada ao conjunto. "agudaCronica3x7" lista indicadores cuja media de curto prazo (3 registros dos ultimos 7 dias) ficou acima ou abaixo da de medio prazo (7 registros em ate 21 dias); "longa" (28 em ate 90 dias) e periodos anteriores sao base: indica MUDANCA DE TENDENCIA recente, nao melhora nem piora; "hipoteseCadastrada" e uma hipotese do treinador em revisao, nunca fato. Indicador ausente nao e zero nem "normal". "visaoGlobalPorDominio" (quando presente) e a fotografia global por dominio (sono, recuperacao, desgaste fisico, psicologico, carga, volume, aderencia, eficiencia, movimento diario) com nivel e tendencia (melhorando = se aproxima da faixa favoravel do indicador; piorando = se afasta): quanto mais indicadores e dominios piorando e maior a magnitude, menor a prontidao e a seguranca; o inverso para melhora; nenhum indicador e lido sozinho e os dominios nao tem peso nem nota. Use-os so para contextualizar o presente, sem substituir a trajetoria de meses; nao sugira cargas, volumes ou intensidades.',
      'summary deve ser um paragrafo curto e direto (3 a 6 frases) resumindo a trajetoria deste aluno especifico ao longo de TODO o periodo disponivel, para o treinador ler rapido antes de decidir o proximo passo. wins lista avancos reais e concretos (maximo 6, pode ser vazio). concerns lista pontos de atencao reais (maximo 6, pode ser vazio). domainObservations e opcional: preencha apenas os dominios (performance, training, recovery, psychological, painHealth, behavior, context) para os quais voce realmente tem evidencia suficiente na trajetoria — nao preencha todos por completude, e nunca atribua uma nota ou score a nenhum dominio, apenas uma observacao textual da trajetoria.',
      'NUNCA crie ou mencione uma nota geral, score, percentual de evolucao ou classificacao unica do tipo "bom"/"ruim"/"evoluiu X%". A representacao e sempre multidimensional — dominios diferentes podem mostrar trajetorias diferentes e ate contraditorias entre si, e isso e esperado.',
      'Responda em portugues, baseado apenas nos dados fornecidos. Se faltar historico para alguma comparacao (por exemplo, so uma reavaliacao ainda, sem nenhuma anterior, ou uma variavel com poucos pontos nao-nulos), diga isso explicitamente em vez de especular.',
      'Cuidado ao ler respostas em texto livre que o aluno escreveu (em "latestReassessmentExclusiveAnswers" ou em pontos categoricos): muitos alunos escrevem como se estivessem conversando com uma pessoa, usando ironia, hiperbole ou exagero comico (ex: "achei que ia morrer" ou "treino mais facil da minha vida" como forma de expressao, nao literalmente). Nunca leve essas frases ao pe da letra — interprete o tom e a intencao real antes de tratar como fato objetivo, e prefira os dados estruturados/numericos quando houver conflito.',
    ].join('\n\n');
  }
}
