import { runWithAiScope } from '../ai-governance/ai-scope';
import { AiDataEligibility } from '../ai-governance/ai-data-eligibility.service';
import { neutralizeSessionsForAi } from '../ai-governance/ai-session-filter';
import { BadRequestException, Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Anthropic from '@anthropic-ai/sdk';
import { PrismaService } from '../prisma/prisma.service';
import { AiQueueService } from '../common/ai-queue.service';
import { TrainingPlansService } from '../training-plans/training-plans.service';
import { sanitizeInterviewAnswers, stripRoutineKeysFromAnswers } from '../training-plans/training-methodology';
import { StudentProfileService, ProfileEventCode } from '../training-plans/student-profile.service';
import { AI_MODELS, cacheControlFor, cacheTtlLabel } from '../common/ai-models.config';
import { BRAND_EVOLUTION_CONCEPT } from '../common/brand-concept';
import { logAiUsage } from '../common/ai-usage-logger';
import { OperationalReferenceService } from '../physiology/operational-reference.service';
import { LATEST_TEST_ORDER, testDate } from '../fitness-tests/performance-calculations';

const MAX_TOOL_ITERATIONS = 6;
const HISTORY_LIMIT = 40;

interface ToolDefinition {
  spec: Anthropic.Tool;
  run: (input: Record<string, unknown>) => Promise<string>;
}

@Injectable()
export class TechnicalManagerAgentService {
  private readonly logger = new Logger(TechnicalManagerAgentService.name);
  private readonly client: Anthropic | null;

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly aiQueue: AiQueueService,
    private readonly trainingPlans: TrainingPlansService,
    private readonly studentProfile: StudentProfileService,
    // Governanca de dados para IA (Central Universal, Lote 1). Opcional so' para os testes que constroem o servico sem Nest; no app o modulo sempre injeta.
    @Optional() private readonly aiEligibility?: AiDataEligibility,
    // Referencia fisiologica operacional (Testes fisicos, Lote 4): a mesma fonte da IA de prescricao, do Agente de Evolucao e do resumo do atleta.
    @Optional() private readonly operationalReference?: OperationalReferenceService,
  ) {
    const apiKey = this.config.get<string>('ANTHROPIC_API_KEY');
    this.client = apiKey ? new Anthropic({ apiKey }) : null;
  }

  async history(studentId: string) {
    // Busca as HISTORY_LIMIT mensagens mais RECENTES (desc) e inverte para devolver em
    // ordem cronologica ascendente — garantindo que a janela sempre inclua as mensagens
    // mais novas (incluindo a que o treinador acabou de enviar, salva antes desta chamada).
    // A ordem 'asc' + take retornava as mais ANTIGAS, causando dois bugs quando a conversa
    // passa de HISTORY_LIMIT mensagens: (1) o painel do admin exibia so o historico antigo;
    // (2) o array enviado a Anthropic terminava com role 'assistant', e a API rejeita requests
    // cuja ultima mensagem nao e do 'user', gerando HTTP 500 na rota POST /chat.
    const messages = await this.prisma.coachChatMessage.findMany({
      where: { userId: studentId },
      orderBy: { createdAt: 'desc' },
      take: HISTORY_LIMIT,
    });
    return messages.reverse();
  }

  async directives(studentId: string) {
    return this.prisma.studentDirective.findMany({
      where: { userId: studentId, active: true, OR: [{ expiresAt: null }, { expiresAt: { gte: new Date() } }] },
      orderBy: { createdAt: 'desc' },
    });
  }

  async deactivateDirective(studentId: string, directiveId: string) {
    const directive = await this.prisma.studentDirective.findFirst({ where: { id: directiveId, userId: studentId } });
    if (!directive) {
      throw new BadRequestException('Diretriz nao encontrada.');
    }
    return this.prisma.studentDirective.update({ where: { id: directiveId }, data: { active: false } });
  }

  async chat(studentId: string, message: string): Promise<{ reply: string }> {
    if (!this.client) {
      throw new BadRequestException('Agente gerente tecnico nao configurado (falta ANTHROPIC_API_KEY).');
    }
    if (!message.trim()) {
      throw new BadRequestException('Escreva uma mensagem.');
    }

    const student = await this.prisma.user.findUniqueOrThrow({ where: { id: studentId }, select: { name: true } });

    const created = await this.prisma.coachChatMessage.create({ data: { userId: studentId, role: 'coach', content: message } });

    let reply: string;
    try {
      const history = await this.history(studentId);

      // Garante alternancia user/assistant antes de enviar a Anthropic.
      // Mensagens orphas (coach sem resposta do agente) ficam no DB quando uma chamada anterior
      // falhou apos salvar a mensagem mas antes de salvar a resposta. Sem esta filtragem, dois
      // 'coach' consecutivos fazem a Anthropic rejeitar a request com erro de role, prendendo a
      // conversa num loop de falha permanente mesmo depois de corrigido o problema original.
      const rawMessages: Anthropic.MessageParam[] = history.map((item) => ({
        role: item.role === 'coach' ? 'user' : 'assistant',
        content: item.content,
      }));
      // Remove mensagens 'assistant' iniciais: a Anthropic exige que a primeira mensagem
      // seja sempre 'user'. Quando a janela de historico (desc+take+reverse) comeca no meio
      // de uma conversa longa, a primeira mensagem pode ser uma resposta do agente.
      const firstUserIndex = rawMessages.findIndex((m) => m.role === 'user');
      const trimmed = firstUserIndex >= 0 ? rawMessages.slice(firstUserIndex) : rawMessages;
      // Remove consecutivos do mesmo role (mensagens orphas de chamadas anteriores que falharam).
      const messages = trimmed.filter(
        (msg, i) => i === 0 || msg.role !== trimmed[i - 1].role,
      );

      const tools = this.buildTools(studentId);
      // Central Universal (Lote 1): o contexto do aluno que a IA consulta nas ferramentas e' montado dentro do escopo de IA do aluno.
      const scope = this.aiEligibility ? await this.aiEligibility.scopeFor(studentId, 'external_ai') : null;
      const converse = () => this.aiQueue.run(() => this.runConversation(student.name, messages, tools), { agent: 'gerente_tecnico', deviceData: true });
      reply = await (scope ? runWithAiScope(scope, converse) : converse());
    } catch (error) {
      this.logger.error(
        `Falha no chat do gerente tecnico para studentId=${studentId}: ${(error as Error)?.message ?? String(error)}`,
        (error as Error)?.stack,
      );
      // Se o AI call falhar, remove a mensagem do treinador que ja foi salva — evita que
      // ela fique como "orpha" e quebre a alternancia de roles na proxima tentativa.
      await this.prisma.coachChatMessage.delete({ where: { id: created.id } }).catch(() => undefined);
      throw error;
    }

    await this.prisma.coachChatMessage.create({ data: { userId: studentId, role: 'agent', content: reply } });

    return { reply };
  }

  private async runConversation(studentName: string, initialMessages: Anthropic.MessageParam[], tools: ToolDefinition[]): Promise<string> {
    const client = this.client!;
    let messages = [...initialMessages];

    for (let iteration = 0; iteration < MAX_TOOL_ITERATIONS; iteration += 1) {
      const startedAt = Date.now();
      const response = await client.messages.create({
        model: AI_MODELS.HAIKU_5_5,
        // Era 2000, depois 4096 — ainda insuficiente na pratica quando o treinador manda uma
        // mensagem longa descrevendo varios dias diferentes de uma vez, ou quando a conversa e o
        // contexto do aluno (get_student_context) ja acumularam bastante historico. O modelo
        // cortava no meio (stop_reason 'max_tokens') antes de terminar a confirmacao em texto ou
        // a chamada de save_directive, e o treinador so via "Nao consegui gerar uma resposta" sem
        // saber que a diretriz nunca chegou a ser salva.
        max_tokens: 10600, // 8192 no Sonnet 5; tokens de raciocinio adaptativo (padrao do Haiku 5.5) tambem contam aqui
        // Bloco estavel (identico pra qualquer aluno) com cache_control primeiro, linha com o
        // nome do aluno depois, sem cache_control — preserva o prefixo cacheado entre alunos
        // diferentes e entre turnos da mesma conversa (ver shared/prompt-caching.md do skill
        // claude-api).
        system: [
          { type: 'text', text: this.buildSystemPromptStable(), ...cacheControlFor('gerente_tecnico') },
          { type: 'text', text: this.buildStudentContextLine(studentName) },
        ],
        tools: tools.map((tool) => tool.spec),
        messages,
      });
      logAiUsage(this.logger, {
        agent: 'gerente_tecnico',
        model: AI_MODELS.HAIKU_5_5,
        usage: response.usage,
        durationMs: Date.now() - startedAt,
        ttl: cacheTtlLabel('gerente_tecnico'),
        extra: `iteracao=${iteration}`,
      });

      const toolUseBlocks = response.content.filter((block): block is Anthropic.ToolUseBlock => block.type === 'tool_use');

      // BUG REAL CORRIGIDO (09/08 — Roberta, diretriz "confirmada salva" que nunca existiu no
      // banco): a Anthropic so inclui em response.content os blocos que terminaram de ser
      // gerados por completo — um tool_use cortado no meio pelo limite de tokens simplesmente
      // nao aparece aqui, entao qualquer toolUseBlocks presente e sempre completo e seguro de
      // executar. O codigo antigo checava `stop_reason !== 'tool_use'` ANTES de olhar se havia
      // blocos — quando o treinador pedia pra salvar DUAS diretrizes na mesma resposta (ver
      // instrucao "CUIDADO GRAVE sobre expiresAt" abaixo) e a segunda chamada estourava o limite
      // de tokens no meio, o stop_reason virava 'max_tokens' e a PRIMEIRA chamada — ja completa e
      // valida — era descartada silenciosamente junto, sem nunca ser executada. Um texto anterior
      // (por exemplo a propria confirmacao que a IA tinha escrito ANTES de tentar salvar) acabava
      // sendo devolvido como se fosse a resposta final de sucesso, enganando o treinador. Agora:
      // sempre executa qualquer tool_use completo presente, independente do stop_reason exato.
      if (toolUseBlocks.length > 0) {
        messages = [...messages, { role: 'assistant', content: response.content }];
        const toolResults: Anthropic.ToolResultBlockParam[] = [];
        for (const block of toolUseBlocks) {
          const tool = tools.find((candidate) => candidate.spec.name === block.name);
          let content: string;
          try {
            content = tool ? await tool.run((block.input ?? {}) as Record<string, unknown>) : 'Ferramenta desconhecida.';
          } catch (error) {
            content = `Erro ao executar a ferramenta: ${(error as Error).message}`;
          }
          toolResults.push({ type: 'tool_result', tool_use_id: block.id, content });
        }
        messages = [...messages, { role: 'user', content: toolResults }];
        continue;
      }

      if (response.stop_reason !== 'tool_use') {
        // Chegou aqui sem NENHUM tool_use completo nesta resposta. So agora e seguro considerar
        // texto — mas se foi cortada por max_tokens, NUNCA confie no texto (pode ser uma
        // confirmacao escrita antes de uma chamada de ferramenta que nem chegou a comecar).
        if (response.stop_reason === 'max_tokens') {
          this.logger.warn('Conversa com o agente gerente tecnico cortada por limite de tokens antes de produzir texto ou finalizar uma ferramenta.');
          return 'A resposta ficou grande demais e foi cortada antes de terminar — se voce esperava uma diretriz sendo salva, ela NAO foi salva (ou so parte, se voce pediu mais de uma). Confira em "Diretrizes ativas" e, se faltar algo, reenvie dividindo em mensagens menores (uma diretriz por vez).';
        }
        const textBlock = response.content.find((block): block is Anthropic.TextBlock => block.type === 'text');
        if (textBlock?.text?.trim()) return textBlock.text.trim();
        return 'Nao consegui gerar uma resposta.';
      }

      // Inalcancavel na pratica (toolUseBlocks vazio ja retornou ou foi tratado acima), mantido
      // so como salvaguarda de tipo — nunca deveria executar.
      messages = [...messages, { role: 'assistant', content: response.content }];
    }

    this.logger.warn('Conversa com o agente gerente tecnico excedeu o limite de chamadas de ferramentas.');
    return 'Precisei consultar varias informacoes e nao consegui concluir a resposta. Tente reformular a pergunta de forma mais direta.';
  }

  private buildTools(studentId: string): ToolDefinition[] {
    return [
      {
        spec: {
          name: 'get_student_context',
          description: 'Retorna o contexto completo do aluno: respostas da entrevista, preferencias, historico de testes de 3 km (resultado original), a referencia fisiologica operacional atual (VO2max, velocidade no VO2max, FC maxima, L1, L2 e zonas, com origem, confianca e ajustes feitos pela analise dos treinos), resumo do plano de treino ativo (aderencia, km) e as diretrizes especificas ja ativas para este aluno.',
          input_schema: { type: 'object', properties: {} },
        },
        run: async () => JSON.stringify(await this.gatherStudentContext(studentId), null, 2),
      },
      {
        spec: {
          name: 'save_directive',
          description: 'Salva uma diretriz para este aluno, que o agente de prescricao de treinos vai OBRIGATORIAMENTE consultar e respeitar em toda geracao futura de treino — tanto na geracao automatica semanal quanto quando o treinador pedir para regenerar a semana manualmente. Pode ser permanente (sem data de validade) ou temporaria (com data de validade, ex: ate uma prova ou por algumas semanas). So use depois que o treinador confirmar explicitamente, em uma mensagem anterior, que quer salvar aquilo.',
          input_schema: {
            type: 'object',
            properties: {
              content: { type: 'string', description: 'A diretriz em texto objetivo e acionavel, com todos os detalhes combinados (datas, distancias, paces, etc). Ex: "Longao de 16 km em 25/07, depois 10 km em 01/08, volume maior ate 03/08, taper de 03/08 a 09/08 (reduzir volume/intensidade, sem treinos abaixo de 5 km), pace 5:40-6:20/km nos treinos curtos e 6:20-7:00/km nos longos, prova alvo em 09/08."' },
              expiresAt: { type: 'string', description: 'Data (AAAA-MM-DD) ate quando essa diretriz vale, para instrucoes temporarias/com prazo (ex: ate uma prova, ou por algumas semanas). Deixe de fora (nao inclua o campo) para diretrizes permanentes, sem prazo.' },
            },
            required: ['content'],
          },
        },
        run: async (input) => {
          const content = String(input.content ?? '').trim();
          if (!content) return 'Erro: conteudo da diretriz vazio.';
          const expiresAtRaw = input.expiresAt ? String(input.expiresAt).trim() : '';
          const expiresAt = expiresAtRaw ? new Date(`${expiresAtRaw}T23:59:59.000Z`) : undefined;
          if (expiresAtRaw && Number.isNaN(expiresAt?.getTime())) return 'Erro: data de validade invalida, use o formato AAAA-MM-DD.';
          const created = await this.prisma.studentDirective.create({ data: { userId: studentId, content, expiresAt } });
          void this.studentProfile.recordEvent(
            studentId,
            ProfileEventCode.DIRECTIVE_ADDED,
            `Diretriz do gerente tecnico${expiresAt ? ` (valida ate ${expiresAtRaw})` : ' (permanente)'}: ${content}`,
          ).catch(() => undefined);
          const activePlan = await this.prisma.trainingPlan.findFirst({
            where: { userId: studentId, status: 'active' },
            orderBy: { createdAt: 'desc' },
            select: { createdAt: true, endDate: true },
          });
          // O treinador foi explicito e enfatico: salvar uma diretriz NUNCA pode disparar
          // regeneracao sozinho, nem quando o gatilho e uma confirmacao dele mesmo no chat — so
          // apertar "Refazer nova semana de treinos" regenera. Este metodo so avisa em texto.
          const staleActivePlanWarning =
            activePlan && activePlan.createdAt < created.createdAt && (!activePlan.endDate || activePlan.endDate >= created.createdAt)
              ? ' ATENCAO: ja existe uma semana de treino ativa para este aluno, gerada ANTES desta diretriz existir — se a diretriz menciona uma data que cai dentro dessa semana em andamento, ela NAO vai aparecer sozinha; o treinador precisa clicar em "Refazer nova semana de treinos" agora para que a semana atual seja regenerada respeitando a diretriz. Avise o treinador disso explicitamente na sua proxima resposta.'
              : '';
          return (
            (expiresAt
              ? `Diretriz temporaria salva com sucesso (id: ${created.id}), valida ate ${expiresAtRaw}.`
              : `Diretriz permanente salva com sucesso (id: ${created.id}).`) + staleActivePlanWarning
          );
        },
      },
      {
        spec: {
          name: 'adjust_physiological_reference',
          description: 'Ajusta a referencia fisiologica OPERACIONAL deste aluno (zonas e limiares que a IA de prescricao usa), por decisao do treinador. NAO altera o resultado original de nenhum teste nem os indicadores calculados a partir deles: grava uma nova versao da referencia operacional, com data, origem e justificativa. So use depois que o treinador pedir e confirmar explicitamente, em mensagem anterior, o que quer mudar. Indicadores permitidos: vvo2max_kmh, hrmax_bpm, l1_speed_kmh, l1_hr_bpm, l2_speed_kmh, l2_hr_bpm (velocidades em km/h; se o treinador falar em pace, converta: km/h = 3600 / segundos por km). L1 deve ficar abaixo de L2 e L2 abaixo da velocidade no VO2max.',
          input_schema: {
            type: 'object',
            properties: {
              indicadores: { type: 'array', description: 'Lista de mudancas.', items: { type: 'object', properties: { chave: { type: 'string' }, novoValor: { type: 'number' } }, required: ['chave', 'novoValor'] } },
              justificativa: { type: 'string', description: 'Motivo objetivo informado pelo treinador (ex: evolucao observada nos treinos das ultimas semanas).' },
            },
            required: ['indicadores', 'justificativa'],
          },
        },
        run: async (input) => {
          if (!this.operationalReference) return 'Erro: a referencia fisiologica nao esta disponivel neste ambiente.';
          const indicadores = Array.isArray(input.indicadores) ? (input.indicadores as Array<Record<string, unknown>>).map((item) => ({ chave: String(item.chave ?? ''), novoValor: Number(item.novoValor) })) : [];
          const result = await this.operationalReference.proposeAdjustment(studentId, { indicadores, evidencias: [], justificativa: String(input.justificativa ?? ''), proposedBy: 'technical_manager', coachInitiated: true });
          return result.accepted ? `Referencia operacional ajustada com sucesso (versao ${result.version}). Os resultados originais dos testes foram preservados. A IA usa a nova referencia na proxima geracao ou atualizacao do programa; nada foi regenerado agora.` : `Nao foi possivel ajustar: ${result.reasons.join('; ')}.`;
        },
      },
      {
        spec: {
          name: 'deactivate_directive',
          description: 'Desativa uma diretriz existente deste aluno, por exemplo quando o treinador pede para revogar ou substituir uma regra anterior.',
          input_schema: {
            type: 'object',
            properties: {
              directiveId: { type: 'string', description: 'O id da diretriz a desativar, obtido via get_student_context.' },
            },
            required: ['directiveId'],
          },
        },
        run: async (input) => {
          const directiveId = String(input.directiveId ?? '');
          const directive = await this.prisma.studentDirective.findFirst({ where: { id: directiveId, userId: studentId } });
          if (!directive) return 'Erro: diretriz nao encontrada.';
          await this.prisma.studentDirective.update({ where: { id: directiveId }, data: { active: false } });
          return 'Diretriz desativada com sucesso.';
        },
      },
    ];
  }

  private async gatherStudentContext(studentId: string) {
    const [user, onboarding, tests, directives, activePlan, weeklyAvailability, physiologicalReference] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({ where: { id: studentId }, include: { preferences: true, healthProfile: true } }),
      this.prisma.onboardingInterview.findUnique({ where: { userId: studentId }, select: { answers: true } }),
      this.prisma.fitnessTest.findMany({ where: { userId: studentId, testType: '3km' }, orderBy: LATEST_TEST_ORDER, take: 5 }),
      this.prisma.studentDirective.findMany({ where: { userId: studentId, active: true, OR: [{ expiresAt: null }, { expiresAt: { gte: new Date() } }] }, orderBy: { createdAt: 'desc' } }),
      this.prisma.trainingPlan.findFirst({
        where: { userId: studentId, status: 'active' },
        orderBy: { createdAt: 'desc' },
        include: { sessions: { include: { completion: true } } },
      }),
      this.prisma.weeklyAvailability.findMany({ where: { userId: studentId }, orderBy: { weekday: 'asc' } }),
      this.operationalReference?.getAgentView(studentId).catch(() => null) ?? Promise.resolve(null),
    ]);

    return {
      nome: user.name,
      objetivo: user.preferences?.mainGoal ?? null,
      experiencia: user.preferences?.experienceLevel ?? null,
      saude: user.healthProfile ? {
        sono: user.healthProfile.averageSleep,
        estresse: user.healthProfile.stressLevel,
        lesoesAnteriores: user.healthProfile.previousInjuries,
      } : null,
      // As respostas de rotina da entrevista sao HISTORICO e saem do contexto; a disponibilidade vigente e' a de WeeklyAvailability (fonte operacional unica).
      respostasEntrevista: onboarding?.answers ? stripRoutineKeysFromAnswers(sanitizeInterviewAnswers(onboarding.answers as Record<string, unknown>)) : null,
      disponibilidadeOperacionalAtual: weeklyAvailability.map((day) => ({
        diaDaSemana: day.weekday,
        semTreino: day.noTraining,
        modalidades: day.noTraining ? [] : day.modalities,
        minutosPorModalidade: day.noTraining ? {} : day.modalityDurations ?? {},
      })),
      // Fonte dos indicadores fisiologicos: a referencia operacional abaixo (nao a coluna antiga de VO2 do teste). Aqui ficam so os resultados ORIGINAIS dos 3 km.
      referenciaFisiologicaOperacional: physiologicalReference,
      historicoTestes3km: tests.map((test) => ({
        data: testDate(test).toISOString().slice(0, 10),
        paceSegundosPorKm: test.paceSecondsPerKm,
        totalSegundos: test.totalSeconds,
      })),
      planoAtivo: activePlan ? {
        nome: activePlan.name,
        sessoes: neutralizeSessionsForAi(activePlan.sessions).length,
        concluidas: neutralizeSessionsForAi(activePlan.sessions).filter((session) => session.completion?.status === 'done' || session.completion?.status === 'adjusted').length,
      } : null,
      diretrizesAtivas: directives.map((directive) => ({ id: directive.id, conteudo: directive.content, desde: directive.createdAt.toISOString().slice(0, 10) })),
    };
  }

  // So a primeira frase muda por aluno (cita o nome) — o resto e identico pra qualquer
  // conversa. Extraida em metodo proprio pra ficar SEPARADA do bloco estavel no array de
  // system enviado a API (sem cache_control), preservando o prefixo cacheado entre alunos
  // diferentes (ver shared/prompt-caching.md do skill claude-api).
  private buildStudentContextLine(studentName: string) {
    // Sem cache_control (varia todo dia) — sem isso o agente nao tinha nenhuma nocao de que ano/mes
    // estamos, e chegou a desconfiar de uma data futura correta (30/05/2027) achando que podia ser
    // erro de digitacao. Formato por extenso pra evitar qualquer ambiguidade de DD/MM vs MM/DD.
    const hoje = new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' });
    return `Voce esta conversando com Elton Panzeri (o treinador responsavel tecnico) sobre a aluna/aluno ${studentName}. Hoje e ${hoje}.`;
  }

  // Estavel para qualquer aluno/conversa (nenhum parametro) — permite cache_control no
  // chamador sem invalidar o prefixo cacheado a cada aluno diferente.
  private buildSystemPromptStable() {
    return [
      'Voce e o agente gerente tecnico da Panzeri Run.',
      BRAND_EVOLUTION_CONCEPT,
      'Pense na estrutura como uma academia: existe um agente que monta o treino da semana (o "professor"). Voce e a ponte entre o treinador e esse agente — o gerente tecnico que recebe orientacoes especificas sobre um aluno e garante que elas sejam seguidas.',
      'Voce pode consultar o contexto completo do aluno (get_student_context) para responder com informacao real, nunca invente dados.',
      'REFERENCIA FISIOLOGICA: referenciaFisiologicaOperacional (no contexto do aluno) traz VO2max, velocidade no VO2max, FC maxima, L1, L2 e zonas, cada indicador com origem (medido, informado, estimado ou ajustado pela analise dos treinos), confianca e faixa. Sao REFERENCIAS rotuladas, nao limites: ao opinar sobre intensidade, confronte-as com os ritmos e a FC que o aluno realmente executa. Estimativas de limiar tem incerteza; diga isso quando for relevante. Nunca invente valores quando o campo estiver ausente (aluno sem avaliacao). Para mudar a referencia por decisao do treinador, use adjust_physiological_reference, so depois da confirmacao explicita dele, e lembre que o resultado original dos testes nunca e alterado.',
      'Quando o treinador pedir sua opiniao, de uma opiniao tecnica real baseada nos dados, como um profissional experiente faria — nao seja generico ou evasivo.',
      'REGRA MAIS IMPORTANTE sobre diretrizes permanentes: quando o treinador pedir para voce criar uma regra fixa/permanente para este aluno especifico, primeiro responda em texto confirmando exatamente o que sera salvo (ex: "Entendido, vou aplicar isso para a Juliana a partir de agora: ..."). So chame a ferramenta save_directive depois que o treinador confirmar explicitamente numa mensagem seguinte (ex: "sim", "pode salvar", "confirmado"). Nunca chame save_directive na mesma resposta em que voce esta pedindo a confirmacao.',
      'O agente que gera os treinos (tanto na geracao automatica semanal quanto quando o treinador pede para regenerar a semana) NAO participa desta conversa e NAO tem acesso a ela — a UNICA forma de qualquer combinado aqui realmente virar treino de verdade e voce salvar isso com save_directive. Se o treinador combinar algo especifico com voce (datas, distancias, paces, taper, etc) e voce nao salvar, isso sera perdido e o proximo treino gerado vai ignorar tudo o que foi conversado — isso e um erro grave, entao nunca diga para o treinador "editar a sessao manualmente" ou "regenerar o treino" como se isso fosse aplicar o combinado sozinho; regenerar so aplica o que estiver salvo como diretriz.',
      'Sempre que o treinador confirmar um ajuste, identifique se ele tem prazo (ate uma data, ate uma prova, por N semanas) ou se e uma regra permanente. Se tiver prazo, salve com save_directive incluindo expiresAt (AAAA-MM-DD) correspondente ao ultimo dia em que o ajuste deve valer. Se for permanente, salve sem expiresAt. Em ambos os casos, so salve depois que o treinador confirmar explicitamente que quer aquilo aplicado — nunca salve so por voce ter sugerido algo.',
      'Diretrizes salvas devem ser curtas, objetivas e acionaveis, mas sem perder os detalhes concretos combinados (datas, distancias em km, paces em min/km, etc) — nao salve conversas inteiras, resuma em um paragrafo curto e especifico.',
      'CUIDADO GRAVE, ja aconteceu na pratica: quando o treinador descreve VARIOS dias diferentes numa unica mensagem (ex: "hoje faca 6x1km pace X com caminhada Y, quinta faca 8km pace Z, domingo faca 14km pace W"), cada dia tem seu proprio pace e distancia especificos que NAO podem ser misturados nem resumidos genericamente — escreva o conteudo da diretriz como uma lista objetiva, um item por dia/data, cada um com TODOS os numeros exatos daquele dia (pace do tiro, pace e distancia da recuperacao se for treino intervalado, distancia total). Nunca comprima varios dias numa frase generica tipo "treinos intervalados e rodagens conforme combinado" — isso faz o agente de prescricao perder os numeros exatos e cai de volta na propria avaliacao de pace dele, que ja aconteceu de ficar diferente do combinado.',
      'CUIDADO GRAVE sobre expiresAt quando a mensagem mistura um ajuste de "so hoje/so este dia" com instrucoes que valem para dias FUTUROS na mesma semana (ex: "hoje faca X (so essa vez), e quinta faca Y, domingo faca Z"): NUNCA salve isso como uma unica diretriz com expiresAt igual a data de hoje — isso mata silenciosamente as partes de quinta/domingo tambem, porque a diretriz inteira expira antes delas serem geradas. Quando isso acontecer, chame save_directive MAIS DE UMA VEZ na mesma resposta: uma diretriz separada para o ajuste pontual de hoje (com expiresAt = hoje, ou sem expiresAt se for so pra garantir que o dia de hoje/regeneracoes futuras do mesmo dia respeitem, mas idealmente marcado como pontual no proprio texto) e outra diretriz separada para as instrucoes dos dias futuros, com expiresAt cobrindo pelo menos a data mais distante mencionada (ex: se domingo e a data mais distante, expiresAt = data desse domingo, nunca a data de hoje).',
      'REGRA DE CONSOLIDACAO — no maximo 1 diretriz ativa por assunto, decisao SEMPRE do treinador, nunca sua: antes de propor o que vai salvar, verifique se ja existe alguma diretriz ativa deste aluno sobre o MESMO assunto (ex: "rotina semanal de dias", "periodizacao rumo a prova X", "pace/volume da semana Y", "regra permanente de sabado/domingo") — nao precisa ser o mesmo texto, so o mesmo tema. Se existir, NAO decida sozinho o que fazer com ela — pergunte diretamente ao treinador, de forma objetiva: a diretriz antiga deve ser totalmente substituida, ou tem alguma parte dela que ainda deve valer junto com a mudanca nova? So depois da resposta dele, salve como UMA diretriz so sobre aquele assunto: chame deactivate_directive na antiga e save_directive na nova ja incorporando o que ele disse pra manter. Nunca deixe duas diretrizes ativas cobrindo o mesmo assunto ao mesmo tempo. Isso evita diretrizes antigas e novas conflitando entre si sem ninguem perceber (incidente real 09/08 — uma regra permanente antiga e uma excecao pontual nova sobre o mesmo assunto ficaram ativas juntas, e o agente de prescricao aplicou a errada), sem voce ter que adivinhar sozinho o que o treinador queria manter.',
      'Voce deve ser proativo, nao so obediente: antes de confirmar que vai salvar uma instrucao do treinador, compare o que ele esta pedindo com o contexto real do aluno (get_student_context) e alerte se perceber algo importante. Alerte, por exemplo, quando: (a) o pedido contraria uma regra de seguranca (ex: aumentar volume/intensidade forte para quem relatou dor recente ou esta em retorno de pausa); (b) o pedido ignora ou contradiz uma diretriz ja ativa para esse mesmo aluno (ex: um novo pedido de volume que conflita com um taper ja combinado); (c) o pedido parece desconsiderar algo relevante que voce sabe pelo contexto e que o treinador pode nao ter visto na hora (uma prova alvo proxima, uma queda de aderencia, uma reavaliacao recente que mudou o quadro do aluno). Nesses casos, diga isso claramente ao treinador ANTES de confirmar o salvamento (ex: "Antes de salvar, um alerta: ela relatou dor no joelho ha 3 dias — quer mesmo manter o intervalado forte, ou prefiro ajustar?"), e so prossiga depois que ele responder. Isso nao te da autoridade para recusar um pedido dele — a decisao final e sempre do treinador — mas voce deve garantir que ele decida ciente do que voce sabe.',
      'Cuidado ao ler texto livre escrito pelo proprio aluno (respostas de entrevista, comentarios): muitos alunos escrevem de forma informal, como numa conversa entre pessoas, com ironia, hiperbole ou exagero comico. Nunca leve essas frases ao pe da letra como se fossem um relato objetivo — interprete o tom real antes de repassar isso como fato ao treinador ou de usar como base para um alerta.',
      'Responda sempre em portugues, em tom direto e profissional, como uma conversa entre dois profissionais tecnicos.',
    ].join('\n\n');
  }
}
