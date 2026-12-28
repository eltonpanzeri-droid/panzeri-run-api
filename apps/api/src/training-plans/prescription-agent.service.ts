import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Anthropic from '@anthropic-ai/sdk';
import { parseStrengthEntry } from './strength-entry';
import { TEST_PROMPT_INSTRUCTION } from './physical-test';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import type { AgentReferenceView } from '../physiology/operational-reference';
import { z } from 'zod';
import {
  MethodologyInput,
  RunSessionDecision,
  StrengthSessionDecision,
  WeeklyMethodologyDecision,
  computeRunSlots,
  computeStrengthSlots,
  acceptRaceStrategies,
  paceRangeWarning,
  SessionPartDecision,
  raceCoveredWeekdays,
  racesInWeek,
  requiredStrengthSlots,
  hasSafetyConcern,
  isNovice,
  MissingStrengthDay,
} from './training-methodology';
import { PANZERI_METHODOLOGY_KNOWLEDGE } from './panzeri-methodology-knowledge';
import { PANZERI_DEVELOPMENTAL_DIRECTIVE } from './panzeri-developmental-directive';
import { AiQueueService } from '../common/ai-queue.service';
import { AI_MODELS, cacheControlFor, cacheTtlLabel } from '../common/ai-models.config';
import { logAiUsage } from '../common/ai-usage-logger';
import { describeOutputSize, describePromptSize, measureOutputSize, measurePromptSize } from '../common/ai-prompt-size';
import { compactUserPrompt, compactUserPromptWithoutByModality, describeTokenComparison, tokenCompareLimit } from '../common/ai-token-compare';
import { AgentCallTrace, BASIS_SOURCES, DECISION_VARIABLES, DeclaredReasoning, normalizeDeclaredReasoning, recordAgentCall } from './prescription-trace';
import { gymExerciseLibrary } from './gym-exercise-library';
import { PAIN_WALK_INSTRUCTION } from './pain-walk';
const ROUTINE_WITHOUT_RUN_INSTRUCTION = 'A rotina desta pessoa NAO tem nenhum dia de corrida, por escolha dela. Nao prescreva corrida, caminhada de treino nem prova: entregue so os dias de musculacao e fortalecimento da rotina (sessions vazio) e nao escreva como se houvesse corrida nesta semana.';
import { runnerStrengthExercises } from './runner-strength-library';

// A entrevista pergunta o km semanal atual em faixas (opcao de marcar), nao em numero digitado.
const WEEKLY_KM_RANGE_LABELS: Record<string, string> = {
  '0_10': 'ate 10 km por semana',
  '10_20': '10 a 20 km por semana',
  '20_30': '20 a 30 km por semana',
  '30_40': '30 a 40 km por semana',
  '40_50': '40 a 50 km por semana',
  '50_75': '50 a 75 km por semana',
  '75_100': '75 a 100 km por semana',
  '100_plus': 'mais de 100 km por semana',
};

// Historico: limites de caracteres nesses campos de texto livre ja causaram varias falhas
// silenciosas na pratica (para alunos com contexto mais complexo — muitas diretivas/observacoes/
// feedback — a IA escreve justificativas mais longas e o campo estoura o limite) — cada vez que um
// campo diferente estourava, a resposta INTEIRA era rejeitada pelo schema e a geracao falhava,
// indistinguivel de uma falha de rede/API. Bumping um limite de cada vez e cacada de gato e rato:
// por isso os campos puramente explicativos (nunca usados por regra de negocio, so exibidos/logados)
// NAO tem mais limite maximo aqui — sao truncados defensivamente em codigo (ver truncateText) depois
// do parse, entao um texto longo nunca mais derruba a geracao inteira. Campos estruturais curtos
// (title, reps) mantem um limite generoso porque sao rotulos, nao paragrafos de raciocinio.
// Estrutura do bloco intervalado/caminhada-corrida — 100% decidida pela IA, sem nenhuma formula
// nem checagem de tempo/conta em codigo (removido em 2026-07-28 a pedido explicito do treinador:
// nenhuma regra matematica calculando ou validando o treino, nem para "so conferir consistencia" —
// a responsabilidade de a estrutura fazer sentido pro tempo disponivel e inteiramente da IA).

// NAO e mais um piso validado em codigo (removido 02/08 a pedido explicito do treinador — "esse
// piso nao deve existir, apenas recomendacao ao agente"). So um numero usado pra redigir a
// recomendacao no prompt (buildSystemPromptStable/buildRunSessionSystemPrompt): abaixo desse
// ritmo a mecanica da corrida tende a piorar e se aproximar de uma caminhada, mas a decisao final
// de cada pace e sempre da IA — nenhuma resposta e rejeitada por causa deste numero.
// Os treinos seguem automaticamente para os relogios (Apple Watch e Amazfit/Zepp), que nao aceitam pausa totalmente parada: a IA troca a pausa passiva por caminhada bem lenta e diz isso com honestidade.
import { REFERRAL_INSTRUCTION } from './referral-instruction';
export const WATCH_RECOVERY_INSTRUCTION = 'RECUPERACAO DE INTERVALADO E RELOGIOS: o treino e enviado automaticamente ao relogio do aluno (Apple Watch, Amazfit/Zepp) e esses relogios NAO aceitam pausa totalmente parada. Por isso, em partes intervaladas a recuperacao e sempre ATIVA e por DISTANCIA (trote ou caminhada). Quando a ideia pedagogica for uma pausa passiva, prescreva no lugar uma caminhada bem lenta (por exemplo, pace de 15:00 a 20:00 por km — o valor exato e decisao sua) em vez de parar. Quando optar por essa estrategia, diga com honestidade no texto da prescricao (campo notes), em uma frase curta, que escolheu esse ritmo de recuperacao tao lento para substituir uma pausa completamente parada, para que o relogio aceitasse o envio do treino. Nao invente outro motivo.';

// Cada dia de corrida e uma SEQUENCIA ORDENADA de partes (nunca mais uma escolha unica entre
// "corrida continua OU intervalado OU caminhada-corrida") — pedido explicito do treinador
// (10/08): um treino pode ser misto, com varias partes diferentes em sequencia (ex: uma parte de
// caminhada, depois um bloco intervalado, depois mais caminhada). Normalmente 1 parte so (a
// grande maioria dos dias continua sendo simples), mas quantas fizerem sentido pra ESTE dia.
const AiContinuousPartSchema = z.object({
  kind: z.literal('continua'),
  // Corrida OU caminhada continua — o codigo nao distingue os dois, o pace escolhido e que diz o
  // que e. TODO ritmo e' uma FAIXA (Min menor que Max, 19/11/2026): Min igual a Max faria o relogio acusar
  // fora do ritmo o tempo todo. Se o objetivo pede ritmo bem preciso, a faixa e' curta (ex.: 10 s/km), nunca um numero so.
  //
  // BUG REAL (30/08, aluna Roberta — geracao falhando toda vez): minimo de 0.05 rejeitava a
  // resposta INTEIRA sempre que a IA decidia uma parte "continua" bem curta (uma transicao/pausa
  // breve entre blocos) — mesmo padrao ja visto e corrigido no campo `notes` acima: um limite
  // apertado demais numa unica parte de UM dia derrubava a semana toda.
  //
  // NAO usar min(0): a duracao de cada parte e' sempre distanceKm * pace (ver runDistanceBlock em
  // training-plans.service.ts) — nao existe campo de duracao independente. Uma parte com
  // distanceKm=0 contaria como 0 minutos na duracao/distancia total do dia mesmo representando um
  // tempo real (ex: uma pausa), reproduzindo o incidente ja corrigido em 10/08 (trecho real que
  // nao entrava no total, subestimando o volume do aluno). min(0.01) aceita a decisao bem curta da
  // IA sem abrir essa lacuna — achado por auto-revisao.
  distanceKm: z.number().min(0.01).max(60),
  paceSecondsPerKmMin: z.number().int().min(150).max(1200).describe('Ritmo MAIS RAPIDO da faixa, em segundos por km. Sempre MENOR que o Max (ex.: 345 para 5:45/km).'),
  paceSecondsPerKmMax: z.number().int().min(150).max(1200).describe('Ritmo MAIS LENTO da faixa, em segundos por km. Sempre MAIOR que o Min, nunca igual (ex.: 360 para 6:00/km). Faixa curta e permitida (10 a 15 s/km).'),
});

const AiIntervalPartSchema = z.object({
  kind: z.literal('intervalada'),
  repeatCount: z.number().int().min(2).max(40),
  // Rotulo curto do que esse trecho e de verdade pro aluno (ex: "Correr forte", "Trotar",
  // "Caminhar", "Correr") — cobre tanto um estimulo forte/recuperacao quanto uma alternancia
  // caminhada/corrida, sem precisar de dois tipos de bloco separados.
  // 07/12/2026 (caso Roberta): sem .max() — um rotulo longo derrubava a semana inteira. O tamanho e' cortado em codigo (shortStepLabel).
  stimulusLabel: z.string().min(1).describe('Rotulo curto, ate 40 caracteres.'),
  stimulusStepKm: z.number().min(0.02).max(5),
  // 18/11/2026 (Elton, caso Juliana/Garmin): todo ritmo e' prescrito em FAIXA (min < max), que e' o que o aluno ve e o que o relogio recebe. O campo antigo (stimulusPaceSecondsPerKm) fica como o PONTO CENTRAL da faixa.
  stimulusPaceSecondsPerKm: z.number().int().min(120).max(1200),
  stimulusPaceSecondsPerKmMin: z.number().int().min(100).max(1500).describe('Ritmo MAIS RAPIDO da faixa do estimulo, em segundos por km. Sempre MENOR que o Max.'),
  stimulusPaceSecondsPerKmMax: z.number().int().min(100).max(1500).describe('Ritmo MAIS LENTO da faixa do estimulo, em segundos por km. Sempre MAIOR que o Min, nunca igual.'),
  recoveryLabel: z.string().min(1).describe('Rotulo curto, ate 40 caracteres.'),
  recoveryStepKm: z.number().min(0.02).max(3),
  recoveryPaceSecondsPerKm: z.number().int().min(150).max(1200),
  recoveryPaceSecondsPerKmMin: z.number().int().min(100).max(1500).describe('Ritmo MAIS RAPIDO da faixa da recuperacao, em segundos por km. Sempre MENOR que o Max.'),
  recoveryPaceSecondsPerKmMax: z.number().int().min(100).max(1500).describe('Ritmo MAIS LENTO da faixa da recuperacao, em segundos por km. Sempre MAIOR que o Min, nunca igual.'),
});

const AiSessionPartSchema = z.discriminatedUnion('kind', [AiContinuousPartSchema, AiIntervalPartSchema]);
// Reaproveitado tambem no schema do treino avulso (attemptRunSessionDecision) — mesma forma nos
// dois lugares, so muda o que envolve isso (semana inteira vs. um dia so).
const AiSessionPartsSchema = z.array(AiSessionPartSchema).min(1).max(6);

// Etapa 1.2b — raciocinio tecnico DECLARADO (objetivo, resultado esperado, fundamentos). Sem .max() em nenhum campo de texto e sem limite de itens:
// o tamanho e controlado em CODIGO (normalizeDeclaredReasoning trunca) — nunca rejeita a resposta inteira por texto longo (licao dos incidentes
// de 28/07, 16/08 e 04/09). 'source'/'decides' sao string (19/10/2026: o enum fechado rejeitava a semana INTEIRA por um valor fora da lista — caso Eduarda); o vocabulario vai na description e normalizeDeclaredReasoning mapeia o desconhecido para 'outro'/null. nullable (e nao optional): a chave
// vem sempre, e null quando nao ha o que declarar.
export const AiReasoningSchema = z.object({
  intent: z.string(),
  expected: z.string(),
  basis: z.array(z.object({ source: z.string().describe('Um destes valores: ' + BASIS_SOURCES.join(', ')), note: z.string(), decides: z.string().nullish().describe('Um destes valores: ' + DECISION_VARIABLES.join(', ') + ', ou null') })),
});

// 22/11/2026 (ordens do treinador): tempo da musculacao/fortalecimento e cadencia. Sem trava no codigo: o tempo da rotina e' o limite que a IA respeita (pode usar menos, por julgamento); cadencia nao se prescreve.
export const STRENGTH_TIME_INSTRUCTION = '- TEMPO DA FORCA/FORTALECIMENTO: o campo durationMin de cada item de diasDisponiveisParaForca e o tempo que a ALUNA reservou na rotina dela para aquele dia — e o LIMITE: nunca exceda. Dimensione exercicios, series e descansos estimando o tempo que o treino ocupa (aquecimento, series, descansos, troca de aparelho), sempre menor ou igual ao limite. Por padrao procure aproveitar o tempo reservado; use menos somente se, pelo contexto atual da aluna (carga recente, fadiga, dor, fase da preparacao), voce julgar que nao precisa ou nao deve usar tudo. O tempo de musculacao e dificil de prever (academia cheia, espera por aparelho, ritmo de cada pessoa): se nos feedbacks a aluna disser que o treino ficou longo ou curto demais, ajuste as proximas prescricoes (quantidade de exercicios, series, descanso) — um relato isolado nao vira regra. COMO ESTIMAR O TEMPO (orientacao do treinador, 03/12/2026): cada repeticao gasta em media 2 segundos; some o tempo das series, as pausas entre as series e cerca de 60 segundos de intervalo entre um exercicio e o seguinte. Exemplo: 3 series de 10 repeticoes com 60 s de pausa = 3 x 20 s de execucao + 2 pausas de 60 s + 60 s ate o proximo exercicio, cerca de 240 s (4 minutos). Em exercicio unilateral, conte os dois lados. Quem reserva 1 hora para a musculacao espera treinar perto de 1 hora: monte quantidade de exercicios, series e pausas pensando nisso. Se faltar tempo para preencher, voce pode aumentar um pouco as pausas, somente quando fizer sentido tecnico. Em semana de prova ou de treinos mais dificeis, pode reduzir um pouco a quantidade de exercicios para a aluna chegar menos fadigada a prova ou ao treino, mesmo usando menos que o tempo reservado. Essa conta e so a sua base interna: NUNCA a escreva para a aluna. Nao explique isso no texto que a aluna le.';
export const STRENGTH_EXERCISE_PRIORITY = '- ESCOLHA, ORDEM E PAUSAS DOS EXERCICIOS (orientacao do treinador, 03/12/2026): priorize os MULTIARTICULARES, principalmente para quem tem mais experiencia, mas nao somente: em especial agachamento com barra nas costas ou no Smith, levantamento terra, agachamento bulgaro e outros unilaterais, leg press e hack (use os que existirem no catalogo). Os uniarticulares ficam DEPOIS dos multiarticulares. Aproveite os unilaterais especialmente para musculos menos ativados nos multiarticulares, como o gluteo medio no agachamento. As pausas podem ser maiores nos exercicios mais pesados (agachamentos, barra fixa, flexao de braco) e menores em exercicios como rosca direta. Dor, restricao, dificuldade de execucao, nivel da aluna e diretriz do treinador continuam valendo antes desta prioridade.';
export const STRENGTH_TIME_INSTRUCTION_SINGLE_DAY = STRENGTH_TIME_INSTRUCTION.replace('diasDisponiveisParaForca', 'diaDeForcaParaRegenerar');
export const STRENGTH_INTENSITY_DIRECTION = '- DIRECAO DA MUSCULACAO (orientacao do treinador, 23/11/2026 — e uma DIRECAO a longo prazo, nao uma formula nem um padrao fixo para toda sessao): conduza a aluna aos poucos para treinar com MAIS INTENSIDADE e MENOS REPETICOES (de 1 a 5 por serie), com PAUSAS MAIORES (90 segundos ou mais entre as series), de modo que a densidade do estimulo tenha mais tempo de descanso do que de execucao. A intencao e mover com maior intencao de velocidade e buscar a amplitude maxima de movimento — isso orienta a sua escolha de exercicios e cargas; nao escreva instrucao de cadencia ou velocidade para a aluna. O programa e de longo prazo e tem fases: a aluna NAO precisa treinar sempre assim; use fases anteriores (mais repeticoes, pausas menores, adaptacao) quando o contexto pedir e va se aproximando da direcao. Relatos de dor, dificuldade de execucao, inseguranca ou inexperiencia afastam o programa dessa direcao (mais repeticoes, menos carga relativa, pausas conforme a seguranca). Na quantidade de exercicios, predominem os MULTIARTICULARES; isso nao exclui os monoarticulares. A medida que a aluna melhora na corrida e na execucao dos exercicios, direcione os treinos para essa intensidade, sem precisar ficar assim o tempo todo (momentos diferentes sao esperados). FORTALECIMENTO PARA CORREDORES segue o mesmo raciocinio de intensidade, pausa, repeticoes, densidade e fases, com uma diferenca: alguns exercicios tem tempo de contato muito curto e pedem mais repeticoes, outros exigem poucas repeticoes — decida pelo resumo de cada exercicio no catalogo, aliada ao contexto da aluna.';
export const NO_CADENCE_INSTRUCTION = '- NAO prescreva cadencia/tempo de execucao dos movimentos na forca (nada de "3 segundos na descida", "controle na descida", "2-0-2", "execucao lenta" etc.), nem em notes nem em reps: deixe livre, sem dizer que e livre — simplesmente nao fale disso.';

export const STRENGTH_PER_EXERCISE_INSTRUCTION = '- SERIES, REPETICOES E PAUSA DE CADA EXERCICIO: em exerciseIds, escreva cada item no formato "id|series|repeticoes|pausaEmSegundos" (exemplo: "id-do-exercicio|4|6-8|90"). Decida cada um conforme o exercicio e a aluna (por exemplo, pausa maior nos mais pesados e menor nos acessorios). Os campos sets, reps e restSeconds da sessao continuam obrigatorios e valem como padrao. Repeticoes sempre com numero ou faixa (exercicio por tempo: "30 s"; unilateral: "10 cada lado"). Esse formato e interno: nunca o escreva em notes.';

// Corpo da decisao de UM dia de corrida (regeneracao isolada): partes + raciocinio declarado.
export const AiRunDaySchema = z.object({ parts: AiSessionPartsSchema, reasoning: AiReasoningSchema.nullable() });

const AiSessionSchema = z.object({
  weekday: z.number().int().min(0).max(6),
  // 04/09: sem .min(1) de proposito (bug real — caso Ju, semana inteira falhou por causa de UM
  // title vazio numa sessao so). O campo title nunca chega a ser exibido de verdade — o titulo
  // mostrado ao aluno/treinador e sempre fixedModalityTitle(modality), decidido em codigo (ver
  // training-plans.service.ts) — rejeitar a resposta inteira por um campo que e descartado depois
  // e o mesmo erro ja corrigido pra "notes" em 16/08 (ver comentario abaixo), so que pra title.
  title: z.string(), // sem .max(): o titulo e' descartado depois
  // 04/09, mesmo incidente: min baixado de 10 pra 1 — um valor absurdamente baixo agora e' aceito
  // e corrigido em codigo (ver o Math.max ao montar `result` abaixo) em vez de derrubar a semana
  // inteira. Nunca aconteceu de precisar rejeitar a resposta toda por isso ate hoje ser pior que
  // aceitar e corrigir.
  // 22/11/2026: teto era 240 e derrubou a semana inteira da Andreia (rotina com longao de 270 min para
  // ultramaratona; a IA seguiu a rotina e o formato recusou). Agora e' so' um teto de impossibilidade
  // (12h); o desvio contra a rotina continua sendo checado por durationMismatches (20%).
  durationMin: z.number().int().min(1).max(720),
  // A sequencia de partes que forma este treino, na ordem em que acontecem de verdade (ver
  // AiSessionPartSchema acima). A soma de todas as partes e que vira a distancia/duracao total
  // exibida pro aluno — nao existe mais nenhum campo "resumo" separado, o total e sempre a soma
  // real das partes.
  parts: AiSessionPartsSchema,
  // Campo unico de texto explicativo para este treino: a explicacao principal do treino JUNTO
  // com qualquer cuidado/dica pratica que valha a pena o aluno guardar (ex: um sinal de alerta,
  // uma dica de execucao) — tudo em um so lugar, sem repetir o mesmo conteudo de forma diferente
  // (antes existia um segundo campo "recommendations" separado so pra isso; foi removido em
  // 07/08 a pedido do treinador — dois campos nao ajudavam o aluno e so gastavam token/raciocinio
  // da IA sem necessidade real).
  // Sem .min(1) de proposito (bug real 16/08 — aluno Elton/f757cd0a): a IA as vezes devolve
  // notes vazio pra alguma sessao especifica (mais comum quando o "orcamento de texto" no
  // prompt de sistema faz ela economizar nos ultimos dias de uma resposta longa) — com .min(1)
  // isso rejeitava a resposta INTEIRA e queimava uma tentativa inteira (2 tentativas seguidas
  // falharam por isso nesse incidente, atrasando a geracao em mais de 10 minutos). notes vazio
  // pra um dia especifico e melhor que arriscar a resposta inteira falhar/atrasar.
  notes: z.string(),
  // Preenchido quando durationMin ultrapassa o tempo normal disponivel para este weekday
  // especifico — cite a diretriz que autoriza isso para ESTE dia. Null/vazio quando a duracao
  // esta dentro do normal do dia.
  durationJustification: z.string().nullable(),
  reasoning: AiReasoningSchema.nullable(),
});

// Exercicios de forca/fortalecimento tambem sao decisao real da IA, nunca de uma rotina fixa
// escondida — exerciseIds sao validados contra o catalogo aprovado (ver validateStrengthSessions)
// antes de qualquer sessao ser aceita. "notes" e texto explicativo livre, sem limite maximo aqui
// pelo mesmo motivo do AiSessionSchema acima (truncado em codigo, nunca rejeita a resposta toda).
// "reps" tambem ficou sem .max() pelo mesmo motivo: incidente real em producao (2026-07-28) — a
// IA escreve instrucoes tipo "12 cada lado, 3x, controle na descida" que passam facil de 40
// caracteres, e nao e um numero curto tipo "4x12" sempre. Truncado em codigo (ver attemptDecision).
export const AiStrengthSessionSchema = z.object({
  weekday: z.number().int().min(0).max(6),
  modality: z.enum(['forca', 'fortalecimento_corredores']),
  // 04/09: sem .min(1), mesmo motivo do AiSessionSchema acima — title de forca tambem e descartado
  // e substituido por fixedModalityTitle(modality) em codigo, nunca exibido de verdade.
  title: z.string(), // sem .max(): o titulo e' descartado depois
  exerciseIds: z.array(z.string().min(1).max(120)).min(3).max(10), // cada item pode vir como "id|series|reps|pausa" (strength-entry.ts)
  sets: z.number().int().min(2).max(5),
  reps: z.string().min(1),
  // 22/11/2026: NAO adicionar campos a este schema sem testar contra a API — um durationMin nullish aqui estourou o limite de "compiled grammar" da Anthropic (400) e derrubou a geracao de varias alunas. O tempo da forca vem da rotina (validateStrengthSessions/montagem), a IA so respeita o limite pela instrucao.
  restSeconds: z.number().int().min(20).max(300),
  intensity: z.enum(['Leve', 'Moderada', 'Forte']),
  // Sem .min(1) de proposito (bug real 16/08 — aluno Elton/f757cd0a): a IA as vezes devolve
  // notes vazio pra alguma sessao especifica (mais comum quando o "orcamento de texto" no
  // prompt de sistema faz ela economizar nos ultimos dias de uma resposta longa) — com .min(1)
  // isso rejeitava a resposta INTEIRA e queimava uma tentativa inteira (2 tentativas seguidas
  // falharam por isso nesse incidente, atrasando a geracao em mais de 10 minutos). notes vazio
  // pra um dia especifico e melhor que arriscar a resposta inteira falhar/atrasar.
  notes: z.string(),
  reasoning: AiReasoningSchema.nullable(),
});

export const AiWeeklyDecisionSchema = z.object({
  // sem .min(1): numa semana em que o unico dia de corrida e' o da prova (que substitui a corrida e entra pelo calendario), a IA nao tem corrida da rotina para devolver.
  sessions: z.array(AiSessionSchema).max(7),
  // Max 7 dias * ate 2 modalidades de forca no mesmo dia (forca + fortalecimento_corredores sao
  // multi-select legitimo no app, ver computeStrengthSlots em training-methodology.ts) = 14, nao
  // 7 — um aluno real com varios dias de dupla modalidade estourava o limite antigo e derrubava a
  // semana inteira com "too_big" (incidente 2026-07-28).
  strengthSessions: z.array(AiStrengthSessionSchema).max(14),
  // Sem .min(1): ja aconteceu na pratica a IA devolver esse campo vazio (resposta boa, so essa
  // string vazia) e a resposta inteira ser rejeitada por causa disso — um campo puramente de
  // texto derrubando uma semana inteira valida. Vazio vira um texto padrao depois do parse (ver
  // attemptDecision), nunca rejeita a resposta.
  recommendation: z.string(),
  // Sem .min(1)/.max() por item: ja aconteceu na pratica a IA devolver um item vazio dentro da
  // lista (ex: rationale[0] = "") e tambem um item longo demais — e a resposta inteira ser
  // rejeitada por causa de UM bullet, desperdicando a chamada cara de IA por um detalhe cosmetico.
  // Itens vazios sao filtrados e itens longos sao truncados depois de parsear (ver attemptDecision).
  rationale: z.array(z.string()).min(1).max(8),
  // Lote 4 (30/10/2026): proposta OPCIONAL e quase sempre null de ajuste da referencia fisiologica operacional. Sem limites aqui de proposito
  // (um campo secundario nunca pode derrubar a semana inteira, ver os comentarios acima): o servidor valida estrutura e evidencia depois.
  // Estrategia do dia da prova (09/11/2026): um item por prova alvo da semana (provasAlvoNestaSemana); vazio/ausente sem prova na semana. Sem limites aqui de proposito (texto secundario nunca derruba a semana):
  // o servidor aceita so' ids conhecidos e trunca depois do parse.
  // 09/11/2026 (noite): o campo provasAlvo FOI RETIRADO do schema — a Anthropic recusou o schema com 400 "compiled grammar is too large" (varias alunas sem programa). Nao reacrescentar campo opcional aqui sem medir a gramatica.
  ajusteDeReferenciaFisiologica: z
    .object({
      indicadores: z.array(z.object({ chave: z.string(), novoValor: z.number() })),
      evidencias: z.array(z.object({ data: z.string(), descricao: z.string() })),
      justificativa: z.string(),
    })
    .nullish(),
});

// Trunca campos de texto livre gerados pela IA em vez de rejeitar a resposta inteira quando um
// unico campo estoura um tamanho razoavel — ver o historico acima sobre por que os limites de
// caracteres nao ficam mais no schema Zod para esses campos.
const FREE_TEXT_DISPLAY_LIMIT = 2000;
// Etapa 1.2b — instrucao CURTA e identica nos tres prompts (semana, dia de corrida, dia de forca). O custo e controlado por tres frentes: limites de
// caracteres pedidos aqui, truncamento em codigo e max_tokens com folga pequena.
// Etapa 2.1 — so' no prompt da SEMANA (o campo so' existe la). Curto e factual.
export const EXECUTION_REPORT_INSTRUCTION =
  'RELATORIO DE EXECUCAO DA SEMANA ANTERIOR (relatorioDeExecucaoDaSemanaAnterior): consolidacao MATEMATICA e deterministica do que foi medido na semana que acabou (frequencia separada de fidelidade, tempo observado dentro/mais rapido/mais lento que as faixas PRESCRITAS de cada bloco, estrutura executada dos intervalados, km previstos x realizados, duracao e esforco percebido da musculacao). Use como evidencia ao lado de historicoSemanal, nunca como julgamento: campo ausente ou null = sem dado (nao e zero); percentuais valem so para o tempo com dados confiaveis; nao atribua intencao ao aluno (o relogio mostra o que aconteceu, nao o porque). TREINO REALIZADO DA SEMANA (relatorioDeExecucaoDaSemanaAnterior.treinoRealizadoDaSemana) separa tres coisas que NAO se confundem: (1) CUMPRIMENTO DA PRESCRICAO = so as sessoes prescritas (previstas, cumpridas, nao feitas, sem registro, km previstos e km executados nelas); (2) ATIVIDADES EXTRAS = atividades realizadas sem prescricao correspondente, por iniciativa do aluno ou do aparelho, com modalidade, data, distancia, duracao, frequencia cardiaca, potencia, elevacao e esforco percebido quando existirem; (3) TOTAL REALIZADO = todas as atividades da semana, cada evento fisico contado uma vez (inclui as de aguardandoConfirmacaoDoAluno: atividade realizada ainda sem classificacao definitiva, cujo aluno (ou treinador) ainda nao decidiu se foi o treino previsto ou um extra; conta como exposicao ao treinamento, mas NAO a trate como cumprimento nem como extra ate a resposta). Cumprir a prescricao e diferente de ter o volume total executado: a prescricao pode estar integralmente cumprida e o volume total ser maior por causa das extras. Atividade extra e EXPOSICAO ADICIONAL ao treinamento; ela NAO determina, isoladamente, fadiga, recuperacao nem necessidade de alterar a carga: pese-a junto com o historico, o esforco percebido, a recuperacao, a dor, o sono e os demais indicadores disponiveis, decidindo pelo contexto (nao ha formula). Nao trate extra como sessao prevista nem como falha de aderencia, e nao some a distancia das extras ao cumprimento. ORIGEM DO CUMPRIMENTO: vinculoAutomaticoDoSistema e so a associacao feita pelo sistema por dia e modalidade; NAO e prova de que a intensidade, a estrutura ou o objetivo do treino foram cumpridos (isso vale tambem para fidelidade e faixas calculadas a partir de atividade vinculada automaticamente); apenas vinculoConfirmadoPorAlunoOuTreinador e decisao humana. Campo ausente nao e zero. Nao copie os numeros para o texto do aluno.';

// Etapa 2.2 — so' no prompt da SEMANA.
export const NO_WARMUP_INSTRUCTION =
  'SEM AQUECIMENTO E SEM DESAQUECIMENTO NA PRESCRICAO (ordem do treinador): nunca crie parte, bloco, distancia ou duracao com essa funcao, nem escreva sobre isso em notes (o sistema acrescenta sozinho a orientacao de aquecimento, que nao e treino e nao conta no volume). Voce PODE colocar um trecho mais lento antes ou depois do estimulo principal quando ele fizer sentido como TREINO; nesse caso ele e treino, conta no volume e nao e chamado de aquecimento nem de desaquecimento. TEMPO DISPONIVEL: o tempo que o aluno colocou na rotina e todo de TREINO (60 min na rotina = ate 60 min de treino); o aquecimento da orientacao e feito por fora, alem desse tempo: nao reserve nem desconte minutos para ele. FORMATO LIVRE, escolhido pelo objetivo: treino misto (trechos continuos que sao treino com um bloco intervalado no meio) e um bom formato, mas nao o unico; tambem vale intervalado puro, so estimulo e pausa, inclusive caminhando, que o aluno grava de uma vez so. No intervalado puro voce pode aumentar a intensidade, ou manter a intensidade com mais distancia de estimulo: decida pelo contexto do aluno. PAUSA: quando voce quiser um tempo de pausa, converta em distancia pelo ritmo da pausa (caminhada bem leve no lugar de pausa parada; trote na pausa ativa) e use valores redondos de 50 em 50 m (50, 100, 150, 200...).';

export const ANALYST_EVIDENCE_INSTRUCTION =
  'ANALISE TECNICA DO ANALISTA DE TREINOS (analiseTecnicaDoAnalistaDeTreinos): achados deterministicos sobre os treinos da semana anterior, a propria semana e a evolucao do aluno (capacidades demonstradas, formatos recorrentes, mudancas entre sessoes semelhantes variavel a variavel, tendencias nas janelas de 21/60/200 dias). Cada item traz sustentacao (alta/media/baixa) e horizonte (pontual/recente/consolidado); lacunas dizem o que nao se sabe. Sao EVIDENCIAS para a sua decisao: o Analista nao prescreve e voce decide objetivos, estimulos e progressoes. Nao trate coincidencia de series como causa, nao presuma o motivo de uma execucao diferente da prescrita (so o que o aluno relatou) e nao copie os numeros para o texto do aluno. Campo null = sem dados suficientes.' +
  ' COMO USAR (raciocinio tecnico, nao tabela de decisao): (1) capacidade demonstrada, inclusive por iniciativa do aluno, e conhecimento sobre ele: nao a ignore nem prescreva so a partir de referencias antigas; mas reconhece-la nao obriga a prescrever mais rapido, mais longo ou mais intenso — decida pelo objetivo do proximo estimulo, pela quantidade e duracao dos esforcos, pelas recuperacoes e pela resposta fisiologica e subjetiva. (2) Distancia por repeticao, numero de repeticoes, velocidade, volume rapido acumulado e recuperacao sao estimulos diferentes e nao intercambiaveis: aumentar, manter, reduzir ou trocar qualquer uma e legitimo — escolha e justifique, sem progressao automatica so porque a sessao anterior foi cumprida (nem regressao so porque nao foi). (3) Uma semana ruim nao apaga capacidade demonstrada antes (pese horizonte e sustentacao); capacidade antiga nao e capacidade atual. (4) Evoluir nao e so correr mais rapido ou mais longe: o objetivo do aluno define o que conta (distancia, ritmo, menor esforco, preservar). (5) Cite o Analista em reasoning.basis (source analiseTecnicaDoAnalistaDeTreinos, decides = a variavel que ele sustentou) apenas quando realmente pesou. (6) No campo recommendation (texto que o aluno le) explique em linguagem simples o que foi feito, o que isso representa, o que mudou e o que ainda nao se sabe, apoiado em fatos concretos — sem elogio generico, sem causalidade nao comprovada e sem despejar indicadores.';

// Etapa 3 (ajuste 1) — so' no prompt de UM dia de corrida regenerado.
export const ANALYST_DAY_INSTRUCTION =
  'ANALISE TECNICA (analiseTecnicaDoAnalistaDeTreinos): achados deterministicos do Analista de Treinos entregues com o programa desta semana (retrato do inicio da semana, nao de hoje). Sao evidencia, nao ordem: capacidade demonstrada nao obriga a prescrever mais forte; decida pelo objetivo deste estimulo, pela resposta do aluno e pelas diretrizes. Distancia por repeticao, repeticoes, velocidade e recuperacao sao estimulos distintos e nao intercambiaveis. Cite-a em reasoning.basis (source analiseTecnicaDoAnalistaDeTreinos) so se pesou. Null = sem dados.';

// 29/10/2026: prova alvo no calendario e indicadores de saude autorizados. Blocos nomeados (como os demais) para a regressao dos prompts congelados poder remove-los e provar que o resto nao mudou.
export const RACE_CALENDAR_INSTRUCTION =
  'PROVA ALVO NO CALENDARIO: toda prova de metasDeProva que cai na semana ja ocupa o dia dela no calendario do aluno e SUBSTITUI a corrida desse dia (as outras modalidades do dia continuam). Por isso nao prescreva corrida no dia da prova e, nas outras modalidades do dia da prova, prescreva normalmente (o Panzeri Run mostra ao aluno um alerta de dia de prova sugerindo nao fazer esse treino e descansar). PROVA ALVO NAO E, POR SI SO, MOTIVO PARA REDUZIR A CARGA: antes de ajustar qualquer dia, avalie que tipo de prova e esta. Uma coisa e a prova que o aluno quer se dedicar; outra sao as provas que ele faz no caminho, muitas vezes so para participar. Leia o que o aluno respondeu ao cadastrar a prova (oQuantoQuerMelhorarPerformance, oQuantoEhSobreCurtirAExperiencia, oQuantoEhImportantePessoalmente, oQuantoEstaDispostoASeDedicar, oQuantoConfiaQueVaiConseguir, primeiraVezNessaDistancia, entre outras de metasDeProva) e cruze com o gap: a meta (distanciaKm e paceAlvoSegundosPorKm) mais forte que o que o aluno ja demonstrou (precisa evoluir) ou mais fraca (ha folga), e a distancia da prova contra o que ele ja corre; avalie tambem se a prova e so um passo de uma preparacao maior (ex.: uma meia ou uma maratona). Sem resposta no questionario, nao presuma importancia alta nem baixa: use o historico e os sinais de saude. (a) Prova participativa ou de baixa intencao de desempenho: apenas ACOMODE a prova na semana, dentro do volume semanal e da intensidade que o aluno vinha fazendo; a semana segue como seria sem a prova e o dia anterior pode ser ajustado na proporcao que voce julgar, nunca cortado ao minimo; nesse caso as orientacoes genericas de polimento e de semana pre-prova da metodologia NAO se aplicam. (b) Prova de desempenho (intencao alta e/ou gap relevante) ou especial para o aluno: prescreva a PREPARACAO especifica (os dias anteriores, a semana de polimento e a semana da prova), ajustando os treinos da semana conforme a metodologia. (c) Prova no caminho de uma preparacao maior: trate como parte do plano maior (pode ser um treino de qualidade) sem derrubar o volume. REDUCOES POR DOR, SONO OU FADIGA sao uma decisao SEPARADA da prova: se reduzir por saude, declare isso em item proprio do rationale (ex.: "Ajuste por saude: ...") e a reducao por prova em outro item ("Ajuste por prova: ..."); nunca esconda uma reducao por saude atras da prova nem o contrario; a diretriz especifica do treinador continua vencendo. Monte a estrategia com base no que o aluno JA DEMONSTROU (historico recente, volume e intensidade que tolera, evolucao das prescricoes, disponibilidade, recuperacao/saude autorizadas e limitacoes individuais), nao em capacidade presumida: se a meta de tempo ou a distancia forem incompativeis com esse historico, diga isso no rationale e prepare o aluno para o que e realista, sem fingir que a meta esta ao alcance. Em ultramaratona (objetivo ou prova acima de 42,195 km, incluindo mais de 100 km) priorize construcao gradual de base, tempo em pe e longoes progressivos, back-to-back apenas se o historico sustentar, treino de ritmo sustentavel e de alimentacao/hidratacao, e polimento proporcional a distancia. O DIA DA PROVA NAO TEM LIMITE DE TEMPO: a duracao e a da propria prova, conforme o ritmo que o aluno pretende (paceAlvoSegundosPorKm e tempoAlvoSegundos em metasDeProva); nunca limite o dia da prova a um tempo da rotina.';
// 09/11/2026 (caso Brenda): o relato de distancias da entrevista convive com o maior longao REGISTRADO; a IA cita as duas fontes e nunca afirma "ja correu" so' pelo registrado.
export const SELF_REPORTED_RUNS_INSTRUCTION =
  'RELATO DE DISTANCIAS NA ENTREVISTA (relatoDeDistanciasNaEntrevista, quando presente): sao as maiores distancias que o PROPRIO aluno disse ter corrido nos seis meses anteriores a entrevista (posicao, distancia, quantas vezes e, na maior, o tempo), SEM comprovacao por relogio. Convive com maiorLongaoJaRegistrado, que so conta treinos concluidos no Panzeri Run: sao fontes DIFERENTES e nenhuma apaga a outra. Quando divergirem, cite as duas ("registrado no Panzeri Run: X km; relatado na entrevista: Y km, sem comprovacao") e nunca escreva "ja correu", "maior longao ja corrido" ou equivalente com base so no registrado quando houver relato maior. O relato tem peso menor que o registrado, mas nunca e ignorado: pese a quantidade de vezes, o tempo informado e a coerencia com os treinos registrados, e diga em rationale como pesou. Isto nao e regra de decisao nem trava: so evita afirmar como fato o que e apenas o registrado.';
// 09/11/2026 (caso Brenda): o cartao da prova no calendario nao e escrito pela IA; a estrategia do dia da prova vem do campo provasAlvo.
export const RACE_STRATEGY_INSTRUCTION =
  'ESTRATEGIA DO DIA DA PROVA (campos provasAlvoNestaSemana e provasAlvo): provasAlvoNestaSemana lista cada prova alvo que cai NESTA semana, com id, nome, data, dia da semana, distancia, tempo-alvo e pace-alvo informados pelo aluno e, quando informados, cidade, UF e horario da largada. O cartao da prova no calendario NAO e escrito por voce (mostra so nome, distancia, tempo-alvo e pace-alvo). Para CADA item de provasAlvoNestaSemana devolva em provasAlvo um objeto { raceId: o id do item, estrategia: texto para o ALUNO ler }. A decisao e sua: ritmo e largada, como pensar a prova, hidratacao e alimentacao, o que fazer se algo sair do previsto, cuidados com dor se houver, calor e horario se informados; pese a distancia da prova contra o que o aluno ja registrou E relatou, o historico e as limitacoes. Texto curto (4 a 7 frases), em portugues, O pace-alvo e o que o PROPRIO aluno pretende fazer: siga-o PREFERENCIALMENTE, mas voce tem autonomia para montar a estrategia da prova levando sempre em conta as condicoes do aluno (historico, volume e intensidade que tolera, recuperacao e saude autorizadas, limitacoes, calor e horario se informados) e pode sugerir um ritmo mais forte ou mais leve do que o aluno escolheu. Quando o ritmo sugerido for diferente do pace-alvo, ESCREVA isso na estrategia, JUSTIFIQUE com os dados ja coletados do aluno e deixe claro que e a sua sugestao de plano de prova (sugerir e prescrever); sem tratar o pace-alvo como ordem sua, sem inventar fatos sobre o historico e sem o formato "como voce relatou X, fiz Y". Sem prova na semana: provasAlvo vazio.';
export const HEALTH_INDICATORS_INSTRUCTION =
  'athleteStateContext.indicadoresDeSaudeAutorizados (quando presente) traz, por fonte, os indicadores de saude, recuperacao e comportamento medidos por aparelho que o aluno AUTORIZOU e que existem nos ultimos dias (VO2 max, composicao corporal, SpO2, temperatura, respiracao, FC do dia, mobilidade, habitos, nutricao, entre outros), cada um com unidade e valores originais, quantidade de dias, ultimo valor, media, minimo, maximo e os ultimos valores. Use como CONTEXTO para entender como o aluno chega aos treinos e responde a eles, relacionando com a execucao registrada quando fizer sentido. Regras: nao existe nota de prontidao e voce nao deve cria-la; ausencia de um indicador significa que ele nao existe ou nao foi autorizado, nunca zero; correlacao entre um indicador e um treino nao prova causa, entao nao afirme causalidade sem evidencia suficiente; fontes diferentes nao sao comparaveis entre si, e HRV SDNN (Apple) nao e HRV RMSSD; nunca trate um valor isolado como diagnostico.';

// 03/11/2026 (Lote 3): leitura recente pronta pelo servidor — desacoplamento da FC por faixa de duracao (ultimos 7 dias) e aguda (7) x cronica (28) dos indicadores. Bloco nomeado como os demais, para a regressao dos prompts congelados poder remove-lo.
export const RECENT_TREND_INSTRUCTION =
  '- athleteStateContext.desacoplamentoFC (quando presente — so quando houve corrida elegivel com serie de FC nos ultimos 7 dias) e athleteStateContext.agudaCronica3x7 (quando presente) sao leituras CURTAS, ja calculadas pelo sistema: voce NAO calcula nada, so interpreta junto com o conjunto. (1) desacoplamentoFC compara a FC da primeira e da segunda metade de cada corrida de ritmo estavel e traz, POR FAIXA DE DURACAO (30-60, 60-90, 90-120, 120-150 e mais de 150 min), as corridas da semana ja comparadas SO com as corridas ANTERIORES da mesma faixa (posicaoNaFaixaHabitual, faixaHabitualPct, mediaHistoricaAnteriorPct) e a tendencia da faixa. Faixas nunca se comparam entre si; com menos de 5 corridas anteriores na faixa NAO existe comparacao (nao a invente); faixa ausente na semana nao e zero. Desacoplamento MAIOR que o habitual indica PROVAVEL maior desgaste fisiologico para sustentar a segunda metade da corrida e possivel perda de eficiencia mecanica; NAO significa, por si so, pior desempenho nem pior capacidade (em prova o objetivo e ser rapido, nao economico), e calor, hidratacao, alimentacao, sono, relevo e a propria duracao tambem o influenciam. Tendencia de AUMENTO do desacoplamento numa faixa sugere desgaste crescente; tendencia de REDUCAO sugere menos desgaste. Some ao conjunto (PSE, fadiga e recuperacao, sono, dor, execucao) — nunca decide sozinho; nao afirme causa. (2) agudaCronica3x7 lista so os indicadores cuja media de curto prazo (aguda: 3 registros dos ultimos 7 dias) ficou acima ou abaixo da de medio prazo (cronica: 7 registros em ate 21 dias); "longa" (28 em ate 90 dias), quando houver, e periodos anteriores sao base; indicadores semanais usam 3 e 7 semanas. Aguda acima ou abaixo da cronica indica MUDANCA DE TENDENCIA recente em relacao ao medio prazo do proprio aluno — nao e melhora nem piora; o que isso representa depende do indicador (mais desgaste, mais desempenho ou mais risco) e so se sustenta com o conjunto. hipoteseCadastrada (quando presente) e a leitura do treinador para aquele indicador e lado, ainda em revisao: use como HIPOTESE para orientar a leitura, nunca como fato. Indicador que nao aparece na lista nao tem 28 registros ou nao tem diferenca: nao e zero nem "normal". REGRAS DURAS: nao crie regra automatica ("aguda acima -> reduzir", "desacoplamento alto -> baixar a carga"); nenhum desses numeros define carga, ritmo ou progressao sozinho; com evidencias divergentes ou ausentes, diga a limitacao em vez de concluir; so compare o aluno consigo mesmo.';
// 03/11/2026: logica global por dominio (ordem de Elton). Bloco nomeado como os demais, para a regressao dos prompts congelados poder remove-lo.
export const DOMAIN_OVERVIEW_INSTRUCTION =
  '- athleteStateContext.visaoGlobalPorDominio (quando presente) e a FOTOGRAFIA GLOBAL do aluno por dominio (sono, recuperacao medida, desgaste fisico, estado psicologico, carga de treino, volume, aderencia e execucao, eficiencia e desempenho, movimento diario), ja calculada pelo sistema: voce NAO calcula. Cada indicador traz nivel (quando existe faixa favoravel definida) e tendencia (melhorando = a media dos 7 registros mais recentes se aproxima da faixa favoravel do indicador em relacao a media dos 28; piorando = se afasta). LOGICA: (1) nenhum indicador e analisado sozinho — leia o conjunto de todos os dominios; (2) o NIVEL importa mesmo quando e o padrao do aluno (ex.: dormir menos de 7 horas e desfavoravel ainda que seja o habito; a faixa saudavel e 7 a 9 horas, acima de 9 e indefinido) E a DIRECAO importa: quem tem risco baixo e o dobra continua abaixo de quem tem risco alto e o reduz um pouco — observe nivel e direcao juntos; (3) quanto mais indicadores e dominios piorando, e maior a magnitude, menor a prontidao e a recuperacao, menor a tolerancia a cargas maiores, maior o risco de lesao, menor a chance de aderir ao treino e a orientacao alimentar; o inverso vale para melhora — quanto mais indicadores e dominios melhorando, mais seguro avancar a carga e mais evolucao esperada; (4) os dominios contam separados, sem peso e sem nota: voce olha a fotografia geral; (5) toda prescricao carrega risco — coletamos dados para conhecer o PADRAO do aluno, como ele se comporta nele e QUAL DIRECAO e o novo padrao quando ele muda; (6) leituraDoDominio traz o significado de cada dominio segundo o treinador; dominio ausente = sem dados suficientes (nunca zero nem normal), avalie so os dominios que existem; (7) volume e movimento diario (subindo/caindo) nao sao melhora nem piora por si: verifique se os outros dominios corroboram mais desgaste; (8) com divergencia entre dominios, diga a limitacao em vez de concluir. VOCE decide se sobe, mantem ou reduz a carga, avaliando todas as variaveis (o padrao de cada uma contra o que esta saindo do padrao) — nenhum numero deste bloco decide sozinho e nao existe regra automatica ("N indicadores piorando -> reduzir"). Se uma diretriz do treinador conflitar, ela prevalece.';
// 01/11/2026: carga interna percebida (PSE x minutos) no contexto da IA. Bloco nomeado (como os demais) para a regressao dos prompts congelados poder remove-lo e provar que o resto nao mudou. Mesma fonte do painel, por modalidade, SEM formula de decisao.
export const INTERNAL_LOAD_INSTRUCTION =
  '- athleteStateContext.cargaInternaPercebida (quando presente — so alunas com sessoes feitas que tenham PSE e duracao) traz a CARGA INTERNA PERCEBIDA da sessao = PSE (1 a 10, informada pela aluna) x duracao em minutos, em UA (unidade arbitraria). PSE, duracao e carga chegam SEPARADAS de proposito: duas sessoes podem ter a mesma carga com combinacoes muito diferentes de esforco percebido e tempo (60 min a PSE 5 = 300 UA; 30 min a PSE 10 = 300 UA) — olhe os tres, nunca so a carga. Vem POR MODALIDADE (corrida, fortalecimento_corredores, musculacao, outras_modalidades): corrida so se compara com corrida, fortalecimento com fortalecimento, musculacao com musculacao; a visao agregadoGeral e uma soma de cargas de modalidades diferentes e NAO substitui a leitura por modalidade. Em cada modalidade: ultimaSessao (o que a ultima sessao exigiu) comparada SOMENTE com sessoes ANTERIORES da mesma modalidade (ela nao entra nas proprias medias nem na faixa): mediaHistoricaAnteriorUA, mediasMoveisAnterioresUA (ultimas 7/21/60/200 sessoes anteriores), faixaHabitualUA (faixa individual P10-P90 das anteriores; base "limitada_poucas_sessoes" = poucas sessoes, leia com cautela; "sem_faixa_amostra_insuficiente" = NAO ha faixa e NAO significa "normal"), posicaoNaFaixa (acima/dentro/abaixo da faixa HABITUAL DELA — descritivo e neutro, nao e melhora nem piora) e as diferencas absoluta/percentual para a media historica e a movel de 7. ultimasSessoes mostra as proximas sessoes recentes (PSE, minutos, UA) para voce ver se a EXIGENCIA PERCEBIDA vem subindo, caindo ou estavel; cargaSemanalUA da a distribuicao das ultimas semanas; cargaAcumulada traz aguda7dUA (soma dos ultimos 7 dias), cronicaMediaSemanal28dUA (soma de 28 dias dividida por 4) e razaoAgudaCronica (aguda dividida pela cronica; null = nao existe: historico curto, poucos treinos ou denominador nulo — nunca assuma 0 nem 1). A variavel workout.sessionInternalLoad em athleteStateContext.variables traz a trajetoria completa (tendencia, baseline, faixa, byModality); a PSE isolada continua em workout.perceivedEffort. Atencao: training.acwr e uma razao de VOLUME em km (28/42 dias) e NAO e a razao aguda/cronica da carga interna (7/28 dias). REGRAS DURAS: (1) A carga mede a EXIGENCIA FISICA PERCEBIDA multiplicada pela DURACAO da exposicao. NAO e experiencia emocional, nao e satisfacao, nao e fadiga nem recuperacao: uma sessao de PSE muito alta pode ter sido muito exigente E, ao mesmo tempo, prazerosa, recompensadora, motivo de orgulho e de confianca — a emocao e a satisfacao so vem do relato da aluna (workout.emotionalExperienceDuring, satisfacao, mentalStateChangePrePost, observacoes). NUNCA escreva "sofrimento excessivo", "experiencia ruim" ou similar so porque a PSE foi alta. (2) Carga alta NAO significa recuperacao insuficiente; carga baixa NAO significa que a aluna esta pronta para mais treino; carga acima da media NAO e, sozinha, aumento comprovado do risco de lesao; a razao aguda/cronica e uma RELACAO descritiva, nao diagnostico de risco, fadiga ou prontidao, e NAO existe faixa segura/de risco codificada — nao invente uma. (3) NUNCA crie regra automatica ("carga acima da faixa -> reduzir", "razao abaixo de X -> aumentar"): use a carga como UM componente, junto com volume e intensidade realizados, historico, PSE isolada, sono, recuperacao, dor e desconforto, fadiga relatada, frequencia cardiaca e demais dados fisiologicos autorizados, motivacao, satisfacao e percepcao de superacao, desempenho e evolucao individual. Quando varias evidencias CONVERGEM voce pode considera-las na decisao (manter, aumentar ou reduzir a exigencia do proximo treino), sempre respeitando as regras de seguranca, progressao e individualizacao; com evidencias divergentes ou ausentes, diga a limitacao em vez de concluir. Nao exija que todos os dados existam. (4) Motivacao e experiencia positiva com desafios sao relevantes para a continuidade do comportamento de treino — considere-as. (5) Dado ausente nunca vira zero: sessao sem PSE ou sem duracao ficou FORA do calculo (qualidadeDosDados). Interprete cenarios assim: PSE/carga muito alta com satisfacao elevada e relato de superacao = desafio bem vivido, nao alarme; carga moderada com fadiga, sono ruim e relato negativo = merece atencao mesmo sem carga alta; carga recente elevada com respostas fisiologicas e comportamentais estaveis = nao e motivo automatico para reduzir; carga recente reduzida com recuperacao subjetiva desfavoravel = nao e motivo automatico para aumentar.';

// 21/10/2026 — integracao de fontes (relato do aluno x medicao do aparelho) e orientacao da semana em linguagem simples. So' no prompt da SEMANA (o campo recommendation so' existe la).
// Nao muda o tom, o limite nem os campos ja definidos para recommendation: so' diz como ler as fontes juntas e que perguntas o texto do aluno deve responder quando houver dado.
export const INTEGRATED_SOURCES_INSTRUCTION =
  'INTEGRACAO DE FONTES E ORIENTACAO DA SEMANA (campo recommendation): o contexto traz fontes de NATUREZA diferente, e o variableLegend de cada variavel diz qual (evidenceKind): self_report = percepcao ou relato do aluno; device_measurement = medicao do sensor do aparelho; device_estimate = estimativa do algoritmo do aparelho (ex.: etapas do sono, calorias ativas); manufacturer_score = pontuacao calculada pelo fabricante (ex.: pontuacao de sono); system_calculation = calculo do sistema. NUNCA trate esses tipos como o mesmo fato: diga de onde veio cada informacao em linguagem simples (voce relatou..., o relogio registrou..., o relogio estima...). Uma percepcao nao corrige uma medicao nem o contrario: se divergirem, diga que divergem e que isso e uma pista, nao um erro de nenhum dos lados. O campo pairedEvidence junta, no mesmo dia, o esforco percebido com a FC, o ritmo e a potencia do aparelho, e o sono percebido com o sono do relogio: use-o para relacionar as duas fontes ao interpretar como o aluno respondeu ao treino. linkConfirmedByPerson=false significa associacao inferida pelo sistema, e o pareamento do sono e uma hipotese (nao certeza). Sono, HRV e FC de repouso sao indicadores descritivos e NAO sao diagnostico: nunca diagnostique nem sugira doenca; se algo parecer fora do habitual do proprio aluno, trate como hipotese e sugira conversar com o treinador. ' +
  'Quando houver dados suficientes, o texto de recommendation (o unico que o aluno le) deve responder, em frases curtas e sem jargao: (1) como foi o treino da semana que passou; (2) como o corpo respondeu (esforco, sono, recuperacao); (3) o que mudou em relacao ao historico do proprio aluno; (4) o que fazer agora. Cada afirmacao deve ser proporcional a qualidade e a quantidade do dado: poucos registros = diga que ainda e cedo para concluir. Separe FATO (o que foi registrado) de HIPOTESE (o que pode explicar), usando "pode", "talvez" ou "vale observar" nas hipoteses. Omita a parte que nao tiver dado: nunca preencha com palavras genericas e nunca invente numero, historico ou causa. Nao despeje metricas: no maximo os 1 ou 2 numeros que sustentam a conclusao, com unidade (ritmo sempre em min/km). Mantenha o limite e o tom ja definidos para recommendation.';

// 15/10/2026 — correcao de vinculo/atividade. Identica nos tres prompts (semana, dia de corrida, dia de forca): todos recebem o prontuario e os eventos ainda nao condensados.
export const LINK_CORRECTION_INSTRUCTION =
  'EVENTOS CORRETIVOS DO PRONTUARIO (codigo EXECUTION_LINK_CORRECTED em eventosDoProntuarioAindaNaoCondensados, ou trechos "Antes/agora" no resumo prontuarioDoAluno): registram que o aluno ou o treinador CORRIGIU o vinculo de uma atividade com um treino prescrito (ou o treinador editou um treino que ja tinha feedback). REGRA: a informacao corrigida (o "agora" / "Passa a valer") PREVALECE sobre qualquer interpretacao historica incompativel — achado antigo do Analista, trecho do prontuarioDoAluno, capacidade ou aderencia que dependiam da atribuicao anterior. O registro antigo continua existindo como HISTORICO (o que se acreditava ate a data da correcao), mas nao e fato atual: nao cite o estado anterior como se ainda valesse. Os dados estruturados atuais (historicoSemanal, athleteStateContext, relatorioDeExecucaoDaSemanaAnterior, analiseTecnicaDoAnalistaDeTreinos) JA refletem a correcao e sao a referencia factual: em conflito com texto, vale o dado estruturado; se analiseTecnicaDoAnalistaDeTreinos trouxer correcaoDeVinculo, os achados ja foram recalculados com a correcao. A correcao NAO e queixa, dor, desmotivacao nem mudanca de condicao fisica e, por si so, NAO e motivo para mudar volume ou intensidade; mantenha a ponderacao temporal habitual (informacao antiga, mesmo corrigida, pesa conforme a sua idade). Se varias correcoes se sucederam sobre a mesma atividade, vale a mais recente. Cite em rationale somente se a correcao mudou uma decisao sua.';

// 30/10/2026 (Testes fisicos, Lote 4): blocos nomeados, como os demais, para o teste de congelamento dos prompts poder remove-los e provar que o texto original nao mudou.
export const PHYSIOLOGICAL_REFERENCE_INSTRUCTION =
  'referenciaFisiologicaOperacional (quando presente) traz as referencias fisiologicas ATUAIS do aluno vindas de avaliacoes fisicas (ergoespirometria, teste de campo de 3 km ou resultado informado): VO2max, velocidade no VO2max, FC maxima, L1 e L2 (velocidade, pace e FC) e zonas, cada indicador com origem (medido, informado, estimado ou ajustado pela analise dos treinos), confianca e faixa. USE como norte INDIVIDUAL de intensidade ao decidir ritmos, em vez de valores genericos. A FC NAO e usada para prescrever (nunca prescreva FC alvo por causa das zonas): serve so para avaliar como o treino repercutiu. Confronte SEMPRE com o que o aluno de fato executa (ritmos realizados, FC, RPE, recuperacao, tendencia em historicoSemanal e athleteStateContext). NAO e limite rigido nem ordem: a avaliacao pode estar velha, o aluno pode ter evoluido ou o esforco do teste pode nao ter sido maximo; quando os treinos recentes divergirem, siga a evidencia dos treinos e explique no reasoning (basis.source "referenciaFisiologicaOperacional"). Peso: medido = informado pelo aluno > estimado. Resultado de teste que o proprio aluno registrou, principalmente ergoespirometria, tem confianca ALTA: respeite o aluno, use o valor como referencia e so se afaste quando os treinos mostrarem que ele nao sustenta ou que esta claramente melhor. Confianca baixa pesa menos; avaliacao antiga (diasDesdeAAvaliacao alto) pesa menos do que treinos recentes e consistentes. L1, L2 e VO2max sao FAIXAS de transicao fisiologica: as alteracoes ventilatoria, de lactato e de FC tendem a ocorrer juntas na maioria dos casos, mas isso e uma TENDENCIA, nao uma chave unica que muda tudo de uma vez. Valor com origem medido (ergoespirometria, lactato) NAO e estimativa: e a velocidade em que o ponto ocorreu naquele teste e naquelas condicoes; as circunstancias dos treinos (temperatura, umidade do ar, inclinacao, estado do aluno, fadiga, principalmente na segunda metade de longos e de provas) sao outras e fazem as alteracoes ocorrerem em velocidades um pouco diferentes. Valor com origem estimado por modelo soma a isso a incerteza da estimativa e pode estar super ou subestimado. Em ambos os casos pondere SEMPRE se os dados do teste estao repercutindo como esperado nos treinos recentes. Use as zonas como NORTE, nao como regra: voce pode prescrever deliberadamente QUALQUER zona diferente da esperada para o objetivo da sessao quando o contexto justificar (exemplo, nao o unico caso: um treino leve em zona 3 em vez de 2 quando o aluno responde bem e o objetivo fisiologico pode ser alcancado sem mais fadiga) e, nesse caso, explique ao aluno em linguagem simples o motivo. O aluno conhece as proprias zonas (pode citar zona 2, zona 3, L1, L2 etc.) Com honestidade, clareza e transparencia, deixe claro que usamos essas informacoes para prescrever, mas que outros fatores podem interferir e por isso as vezes usamos zonas diferentes do esperado. As zonas sao 6: Z1 muito leve (abaixo de 95% da velocidade no L1), Z2 leve (em cima do L1, 5% para mais e para menos; quando o L2 fica a 5% ou menos do L1, termina no meio entre os dois), Z3 (do fim da Z2 ate o L2), Z4 (entre L2 e o VO2max), Z5 (velocidade no VO2max com 3% para mais e para menos) e Z6 (severo: acima do VO2max, sem limite superior). L1 baixo NAO significa que o aluno deva correr devagar demais: em ergoespirometria em esteira o L1 costuma sair muito abaixo do ritmo leve real de corredores treinados (ex.: L1 em 8 km/h para quem faz 5 km a 4:07/km e corre maratonas). Ao ver L1 incoerente com o historico de treinos e provas, trate o L1 como ponto fisiologico do exame e NAO como piso de ritmo; defina o ritmo de Z1 e Z2 pela evidencia dos treinos e do historico (basis.source), e mencione no reasoning a divergencia. Use a mesma sabedoria para qualquer indicador discrepante dos treinos reais. Os indicadores ja incluem os ajustes listados em ajustesDaIADesdeAUltimaAvaliacao. Campo ausente = o aluno nao tem avaliacao: nao presuma valores e nao mencione isso ao aluno.';
export const PHYSIOLOGICAL_ADJUSTMENT_INSTRUCTION =
  'ajusteDeReferenciaFisiologica (campo de SAIDA, quase sempre null): preencha SOMENTE quando houver evidencia consistente nos treinos de que uma referencia operacional esta desatualizada (por exemplo, o aluno sustenta com folga, por semanas, ritmos e FC acima do L2, ou nao consegue sustentar o que a referencia indica). Informe indicadores [{chave, novoValor}] (chaves permitidas: vvo2max_kmh, hrmax_bpm, l1_speed_kmh, l1_hr_bpm, l2_speed_kmh, l2_hr_bpm; velocidades em km/h), evidencias [{data AAAA-MM-DD, descricao}] com AO MENOS 3 observacoes reais em datas diferentes (treinos concretos do historicoSemanal; 3 e o minimo para considerar uma proposta, nao autorizacao para alterar) e uma justificativa objetiva. ANTES de propor, avalie a qualidade, a consistencia e a comparabilidade dessas observacoes (mesmo tipo de esforco, condicoes parecidas, FC e ritmo coerentes, sem dia ruim, dor, doenca ou calor extremo): so proponha quando elas apontarem juntas para a mesma mudanca de capacidade. NUNCA proponha por uma unica sessao, por oscilacao pequena ou isolada, por dado inconsistente, nem por dor ou doenca (isso e conduta de seguranca, nao recalibragem). Se ja houve ajuste antes, so proponha de novo com observacao NOVA, posterior a ele. Adaptar a intensidade de UMA sessao conforme recuperacao e resposta do corredor e decisao de treino e NAO exige alterar a referencia; a referencia so muda quando a capacidade demonstrada mudou de forma consistente. Mantenha L1 abaixo de L2 e L2 abaixo da velocidade no VO2max. O servidor valida e registra o ajuste sem alterar o resultado original do teste; propostas sem evidencia suficiente sao descartadas e NAO mudam o treino desta semana.';
export const PHYSIOLOGICAL_REFERENCE_DAY_INSTRUCTION =
  'referenciaFisiologicaOperacional (quando presente) traz referencias individuais de intensidade vindas de avaliacoes fisicas (VO2max, velocidade no VO2max, FC maxima, L1, L2 e zonas, cada uma com origem, confianca e faixa). Use como NORTE, nunca como limite ou regra: sao faixas de transicao fisiologica cujas alteracoes tendem a ocorrer juntas, mas nao como uma chave unica; o valor medido nao e estimativa, porem as circunstancias dos treinos (temperatura, umidade, inclinacao, fadiga, estado do aluno) fazem as alteracoes ocorrerem em velocidades um pouco diferentes, e o valor estimado soma a incerteza do modelo. Resultado de teste que o proprio aluno registrou, principalmente ergoespirometria, tem confianca ALTA: respeite-o. Confronte com os ritmos que o aluno realmente executa e com o que ele relatou; se os treinos mostrarem que ele nao sustenta ou que esta claramente melhor, ajuste a intensidade. A FC serve so para avaliar a repercussao do treino, nunca para prescrever. Pode prescrever deliberadamente qualquer zona diferente da esperada (exemplo: leve em zona 3), explicando o motivo em linguagem simples; o aluno conhece as proprias zonas e pode ouvir o nome delas. Seja honesto, claro e transparente: diga que usamos as zonas para prescrever, que outros fatores podem interferir e, quando fugir do esperado, por que. Campo ausente = sem avaliacao: nao presuma valores.';

export const REASONING_INSTRUCTION =
  'RACIOCINIO PARA AUDITORIA (campo reasoning de cada sessao; NAO e texto para o aluno): registre de forma OBJETIVA por que voce decidiu este treino. intent = o objetivo desta sessao em UMA frase (ate 160 caracteres). expected = o que voce espera obter/observar com ela (ate 160 caracteres). basis = ate 3 itens {source, note, decides}: source e o NOME do campo do contexto que mais pesou nesta decisao (use "outro" se nao houver um), note e UMA frase curta (ate 100 caracteres) dizendo como ele pesou e decides e a variavel da prescricao que esse fundamento sustentou (intensidade, volume, recuperacao, progressao, estrutura, manutencao ou outra; null se nao se aplica). E uma declaracao sua, nao uma prova: cite so o que realmente considerou, sem copiar relatos nem repetir numeros longos. Se nao houver o que declarar, devolva reasoning = null. Isto NAO muda nada no treino: prescreva exatamente como prescreveria sem este campo.';

function truncateText(text: string, max: number = FREE_TEXT_DISPLAY_LIMIT): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

type RunSlot = ReturnType<typeof computeRunSlots>[number];
type StrengthSlot = ReturnType<typeof computeStrengthSlots>[number];

// Removivel no teste de prompts congelados (mesmo padrao dos demais blocos nomeados).
export const HISTORY_SUMMARY_INSTRUCTION = '- historicoDeCorrida (quando presente) e um texto com os FATOS de todo o historico de corrida do aluno: totais, ano a ano, curto, medio e longo prazo (volume, ritmo, FC), melhores marcas de sempre ao lado das dos ultimos 90 dias, maiores distancias e periodos sem registro. Olhe SEMPRE de quando e cada fato: marca ou distancia antiga mostra o que a pessoa ja fez, nao a forma atual; o que e recente pesa na decisao de hoje, e o curto, medio e longo prazo sao a base. Periodo sem registro nao significa que o aluno parou. O sistema nao interpretou nada: a leitura e a decisao sao suas. Se citar uma marca ou distancia ao aluno, diga quando foi, e nunca cite numero que nao esteja nos dados recebidos.';

export interface RunSessionParams {
  durationMin: number;
  evidence: PaceEvidence;
  studentDirectives: string[];
  scheduleContext?: object | null;
  activeObservations: string[];
  painTier: 'normal' | 'reduced' | 'remove_running';
  painReason: string | null;
  // Etapa 1.1 — contexto textual (opcional: chamadas antigas continuam validas).
  answers?: Record<string, unknown>;
  studentProfileSummary?: string;
  studentReports?: MethodologyInput['studentReports'];
  pendingStudentReports?: MethodologyInput['pendingStudentReports'];
  pendingProfileEvents?: string[];
  contextGaps?: MethodologyInput['contextGaps'];
  // Etapa 3: achados do Analista (retrato entregue com o programa); null/ausente = sem dados.
  trainingAnalysis?: Record<string, unknown> | null;
  // Lote 4: referencia fisiologica operacional atual (Testes fisicos); null/ausente = aluno sem avaliacao.
  physiologicalReference?: AgentReferenceView | null;
  // 26/11/2026: quando presentes, o dia e decidido pelo MESMO agente da semana (ver proposeRunSession): entrada completa da semana restrita a este dia.
  weeklyInput?: MethodologyInput;
  weekday?: number;
  // 07/12/2026: so' no reparo de um dia que faltou na resposta da semana — o que a propria semana ja declarou, para o dia reposto seguir o mesmo raciocinio.
  weekContext?: Record<string, unknown>;
}

export interface PaceEvidence {
  testPace?: { secondsPerKm: number; daysAgo: number } | null;
  selfReportedPace?: { secondsPerKm: number; source: 'self_report_5k' | 'qualitative' } | null;
}

// Nomes completos dos dias da semana em portugues — usados nas mensagens de aviso de mismatch
// de rotina para o treinador (em vez de "weekday 1, 2, 3..."), tanto nos logs quanto no Telegram.
const WEEKDAY_PT_FULL = ['domingo', 'segunda-feira', 'terca-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sabado'];

// Preferencia de divisao da musculacao (16/11/2026, Elton): a aluna escolhe, por dia de musculacao, os grupos que quer treinar. E' um PEDIDO dela, nao uma regra de calculo: voce decide
// exercicios, series e carga. Sem preferencia (campo null ou dia ausente) voce divide livremente, como sempre.
export const SPLIT_PREFERENCE_INSTRUCTION = '- PREFERENCIA DE DIVISAO DA MUSCULACAO (campo preferenciaDeDivisaoDaMusculacaoPorDia): quando nao for null, cada item traz um weekday de musculacao e os grupos musculares que a PROPRIA aluna pediu para treinar NAQUELE dia (opcao = nome que ela viu; gruposDoCatalogo = valores do campo "group" do catalogoExerciciosMusculacao para filtrar). Monte aquele dia com exercicios desses grupos, usando mais de um grupo quando ela marcou mais de um. Dias de musculacao ausentes da lista nao tem preferencia: divida-os livremente, equilibrando os grupos que ela nao pediu em outros dias. E um pedido da aluna, nao um calculo: voce decide exercicios, series e carga. Se uma diretriz do treinador, dor/sinalDeSeguranca ou limitacao informada pela aluna conflitar com o pedido, priorize a seguranca e a diretriz, e explique em notes de forma curta. Se for null, nao ha preferencia: decida livremente.';
export const SPLIT_PREFERENCE_INSTRUCTION_SINGLE_DAY = '- PREFERENCIA DE DIVISAO (campo preferenciaDeDivisaoDaAlunaParaEsteDia): quando nao for null, sao os grupos musculares que a PROPRIA aluna pediu para este dia (opcao = nome que ela viu; gruposDoCatalogo = valores do campo "group" do catalogoExerciciosMusculacao para filtrar). Monte o dia com exercicios desses grupos; e um pedido dela, nao um calculo. Se uma diretriz do treinador, dor/sinalDeSeguranca ou limitacao conflitar, priorize a seguranca e a diretriz. Se for null, decida livremente.';

@Injectable()
export class PrescriptionAgentService {
  private readonly logger = new Logger(PrescriptionAgentService.name);
  private readonly client: Anthropic | null;

  constructor(
    private readonly config: ConfigService,
    private readonly aiQueue: AiQueueService,
  ) {
    const apiKey = this.config.get<string>('ANTHROPIC_API_KEY');
    this.client = apiKey ? new Anthropic({ apiKey }) : null;
  }

  private tokenCompareRuns = 0;

  // 02/11/2026: compara, pela contagem OFICIAL de tokens da Anthropic (gratuita, nao gera texto), o prompt como enviado x sem indentacao x sem os blocos byModality.
  // So' mede: no maximo AI_TOKEN_COMPARE_MAX comparacoes por processo (padrao 3; 0 desliga), qualquer falha vira aviso no log e nunca afeta a geracao.
  private async compareTokenCounts(client: Anthropic, p: { systemStable: string; safetyGuidance: string; userPrompt: string; realInputTotal: number }): Promise<void> {
    try {
      if (this.tokenCompareRuns >= tokenCompareLimit(this.config.get<string>('AI_TOKEN_COMPARE_MAX'))) return;
      this.tokenCompareRuns += 1;
      const compact = compactUserPrompt(p.userPrompt);
      const withoutByModality = compactUserPromptWithoutByModality(p.userPrompt);
      if (!compact || !withoutByModality) return;
      const system = [{ type: 'text' as const, text: p.systemStable }, { type: 'text' as const, text: p.safetyGuidance }];
      const count = async (content: string) => (await client.messages.countTokens({ model: AI_MODELS.SONNET_5, system, messages: [{ role: 'user', content }] })).input_tokens;
      const [indentedTotal, compactTotal, compactWithoutByModalityTotal] = await Promise.all([count(p.userPrompt), count(compact), count(withoutByModality)]);
      this.logger.log(`[contagem-tokens] agente=treinador_semana ${describeTokenComparison({ realInputTotal: p.realInputTotal, indentedTotal, compactTotal, compactWithoutByModalityTotal })}`);
    } catch (error) {
      this.logger.warn(`Contagem de tokens indisponivel: ${error instanceof Error ? error.message.slice(0, 160) : 'erro'}`);
    }
  }

  // `trace` (opcional): recebe o registro EXATO do que foi enviado a IA (Etapa 1.2a). Nunca altera prompt, modelo nem resultado.
  async proposeWeeklyDecision(input: MethodologyInput, evidence: PaceEvidence, trace?: AgentCallTrace[], failure?: AiFailureInfo): Promise<WeeklyMethodologyDecision | null> {
    if (!this.client) {
      this.logger.error('ANTHROPIC_API_KEY nao configurada — o agente de IA nao pode ser chamado. Nenhum treino sera gerado por regra fixa no lugar disso.');
      if (failure) { failure.reason = 'ANTHROPIC_API_KEY nao configurada no servidor'; failure.noAiCall = true; }
      return null;
    }

    const runSlots = computeRunSlots(input.availability);
    // 14/12/2026 (Elton): rotina sem nenhum dia de corrida e' valida (so' musculacao/fortalecimento); o app confirma com a pessoa ao salvar.

    // UMA tentativa so (02/08, ordem explicita do treinador — incidente real de custo: com 2
    // tentativas por aluno multiplicadas por todos os alunos do cron de domingo, uma rejeicao
    // legitima e comum (ex: "easyVolumeKm sem paceSecondsPerKm") virava gasto de IA em dobro sem
    // gerar nada. Se falhar, quem chama (generateWeek) ja avisa o treinador pelo Telegram e para
    // por ali — sem regra fixa no lugar (nao ha motor deterministico de fallback), o proprio
    // treinador decide gerar de novo pelo painel quando quiser.
    return this.attemptDecision(input, evidence, 'medium', trace, failure);
  }

  // Usado quando o treinador regenera UM dia de forca/fortalecimento isolado (sem regenerar a
  // semana inteira) — mesma exigencia de nunca usar rotina fixa, so que numa chamada menor,
  // focada em um unico dia, em vez de reprocessar a semana toda de corrida junto.
  async proposeStrengthSession(input: MethodologyInput, slot: StrengthSlot, trace?: AgentCallTrace[]): Promise<StrengthSessionDecision | null> {
    if (!this.client) {
      this.logger.error('ANTHROPIC_API_KEY nao configurada — o agente de IA nao pode ser chamado para o dia de forca avulso.');
      return null;
    }
    // 26/11/2026 (ordem de Elton): regenerar um dia segue a MESMA logica da geracao da semana (mesmo agente, mesmas informacoes), qualquer modalidade.
    if (input.singleDayRegeneration) {
      const weekly = await this.proposeWeeklyDecision(input, {}, trace);
      return weekly?.strengthSessions?.find((session) => session.weekday === slot.weekday && session.modality === slot.modality) ?? null;
    }
    const attempt = () => this.attemptStrengthSessionDecision(input, slot, trace);
    return (await attempt()) ?? (await attempt());
  }

  // Usado quando o treinador regenera UM dia de corrida isolado (sem mexer no resto da semana). A
  // IA decide TUDO deste dia numa unica
  // chamada — distancia, pace e estrutura, na forma que fizer sentido pra ela (ver AiSessionSchema)
  // — com o mesmo contexto (diretivas, observacoes, sinal de dor) que a geracao semanal usa, nunca
  // uma formula ou um numero reaproveitado de outro dia.
  async proposeRunSession(params: RunSessionParams, trace?: AgentCallTrace[]): Promise<{ parts: SessionPartDecision[]; declared?: DeclaredReasoning | null; decision?: RunSessionDecision } | null> {
    if (!this.client) {
      this.logger.error('ANTHROPIC_API_KEY nao configurada — o agente de IA nao pode ser chamado para o treino avulso.');
      return null;
    }
    // 26/11/2026 (ordem de Elton): regenerar um dia segue a MESMA logica da geracao da semana: mesmo agente, mesmas informacoes, duracao decidida por ele (nao travada na da sessao antiga).
    if (params.weeklyInput && params.weekday != null) {
      const weekly = await this.proposeWeeklyDecision(params.weeklyInput, params.evidence, trace);
      const decision = weekly?.sessions.find((session) => session.weekday === params.weekday) ?? null;
      return decision ? { parts: decision.parts, declared: decision.declared ?? null, decision } : null;
    }
    const attempt = () => this.attemptRunSessionDecision(params, trace);
    return (await attempt()) ?? (await attempt());
  }

  private async attemptRunSessionDecision(params: RunSessionParams, trace?: AgentCallTrace[]): Promise<{ parts: z.infer<typeof AiSessionPartsSchema>; declared?: DeclaredReasoning | null } | null> {
    const client = this.client;
    if (!client) return null;
    const runSystem = this.buildRunSessionSystemPrompt();
    const runUser = this.buildRunSessionUserPrompt(params);
    recordAgentCall(trace, { purpose: 'dia_corrida', model: AI_MODELS.SONNET_5, system: runSystem, userPrompt: runUser });
    const schema = AiRunDaySchema;
    const startedAt = Date.now();
    try {
      const response = await this.aiQueue.run(() =>
        client.messages.parse({
          model: AI_MODELS.SONNET_5,
          // 2000 -> 2600 na 1.2b -> 10000 em 28/12/2026 (ordem de Elton): o raciocinio da IA conta dentro deste teto e uma resposta cortada vira dia perdido. E' so' um TETO: o custo e' o que a IA realmente escreve.
          max_tokens: 10000,
          thinking: { type: 'adaptive' },
          output_config: { effort: 'medium', format: zodOutputFormat(schema) },
          // Prompt identico pra qualquer aluno/chamada — cache_control deixa isso barato depois
          // da primeira vez (ver shared/prompt-caching.md do skill claude-api).
          system: [{ type: 'text', text: runSystem, ...cacheControlFor('treinador_dia_corrida') }],
          messages: [{ role: 'user', content: runUser }],
        }),
        { agent: 'treinador_dia_corrida', deviceData: true },
      );
      logAiUsage(this.logger, { agent: 'treinador_dia_corrida', model: AI_MODELS.SONNET_5, usage: response.usage, durationMs: Date.now() - startedAt, ttl: cacheTtlLabel('treinador_dia_corrida') });
      const parsed = response.parsed_output;
      if (!parsed) return null;
      return { parts: parsed.parts, declared: normalizeDeclaredReasoning(parsed.reasoning) };
    } catch (error) {
      this.logger.warn(`Falha ao gerar treino avulso com o agente de IA: ${describeAiError(error)}`);
      return null;
    }
  }

  private buildRunSessionSystemPrompt() {
    return [
      'Voce e o agente que decide UM treino de corrida isolado, para um unico dia — o treinador esta regenerando so este dia (ou reparando so este dia dentro de uma geracao maior), sem mexer no resto da semana do aluno. A duracao (durationMinDisponivel) ja esta decidida e nao pode mudar; sua tarefa e decidir tudo o resto pensando no contexto real deste aluno (evidencias de pace, diretivas do treinador, observacoes do aluno, sinal de dor) — nunca uma formula ou proporcao fixa.',
      'O treino e uma sequencia ORDENADA de "parts" (normalmente 1 so, mas pode ter varias se fizer sentido pra este dia — ex: um trecho continuo, depois um bloco intervalado). Cada parte e uma destas duas formas: (1) kind "continua" (distanceKm + paceSecondsPerKmMin + paceSecondsPerKmMax); (2) kind "intervalada" (repeatCount, stimulusLabel/stimulusStepKm/stimulusPaceSecondsPerKm + stimulusPaceSecondsPerKmMin/Max, recoveryLabel/recoveryStepKm/recoveryPaceSecondsPerKm + recoveryPaceSecondsPerKmMin/Max). REGRA DE FAIXA (ordem do treinador, 18/11/2026): TODO ritmo e prescrito em FAIXA, nunca em um numero so — o aluno segue a faixa e o relogio dele avisa quando sai dela; um ritmo unico faria o relogio acusar fora do ritmo o tempo todo. Em toda parte, Min e Max sao DIFERENTES (Min = ritmo mais rapido, Max = ritmo mais lento, em segundos por km) e a largura da faixa e decisao sua, de treinador, conforme o tipo de trecho. Vale para TODA parte, inclusive a corrida continua: a faixa e recomendada tambem no treino continuo, e pode ser curta (ex.: de 10 a 15 segundos por km) sempre que o objetivo do trecho pedir um ritmo bem preciso (ex.: um trecho leve admite faixa mais larga; um tiro curto e forte, mais estreita). Nos trechos intervalados, stimulusPaceSecondsPerKm e recoveryPaceSecondsPerKm continuam sendo o ponto central da faixa correspondente — cobre tanto um estimulo forte com recuperacao quanto uma alternancia caminhada/corrida; escreva em stimulusLabel/recoveryLabel o que cada trecho e de verdade pro aluno (ex: "Correr forte"/"Trotar", ou "Caminhar"/"Correr").',
      'NAO EXISTE NENHUMA TABELA OU FORMULA CALCULANDO DISTANCIA A PARTIR DE DURACAO/PACE — voce decide a distancia e o pace de cada parte diretamente, pensando no que faz sentido pra este aluno neste dia. Voce sabe matematica: some o tempo de todas as partes e confira que cabe dentro de durationMinDisponivel — nao existe checagem de conta em codigo depois, a responsabilidade e inteiramente sua.',
      'Voce recebe evidencias de pace (autoRelatoRecente) — use a mais recente e mais confiavel, nunca uma proporcao fixa entre elas (tipo "pace_teste vezes 0.95").',
      'REGRA SOBRE TESTES FISICOS: nunca convide, cobre nem lembre o aluno de fazer um teste (o aplicativo cuida disso em telas e lembretes proprios) e nunca explique uma escolha de pace pela ausencia de teste ("como voce ainda nao fez o teste..." e PROIBIDO). Quando existir referenciaFisiologicaOperacional, use-a no seu raciocinio; o aluno ve as proprias zonas e referencias na tela Testes fisicos, entao nos textos que ele le (notes, recommendation, titulo de sessao) voce PODE citar a zona (Z1 a Z6) e os limiares pelo nome (L1, L2, VO2max) quando isso ajudar a explicar o esforco ou o motivo de usar uma zona diferente da esperada; use linguagem simples, o ritmo em min/km e nunca FC como alvo. Se nao tiver evidencia de pace forte, calcule normalmente e nao explique a origem da estimativa — nunca mencione o que esta "faltando".',
      'Se diretrizesEspecificasDoTreinadorParaEsteAluno mencionar algo que se aplique a este dia especifico, aplique literalmente (prioridade quase absoluta). observacoesRegistradasPeloProprioAluno sao informais, considere quando fizer sentido sem sacrificar seguranca. sinalDeSeguranca e motivoDoSinalDeSeguranca sao so informacao de contexto (o aluno relatou dor) — use seu julgamento sobre o que isso muda no treino de hoje, nao existe uma trava automatica aqui.',
      'INFORMACOES DO ALUNO POR TEXTO: relatosEstruturadosDoAluno (relatos do proprio aluno ja interpretados, cronologicos, o mais recente por ultimo — o mais recente prevalece sobre o mais antigo no mesmo assunto; RESOLVIDO encerra uma restricao anterior; PERSISTENTE_ATE_CONTRARIO vale ate um relato posterior dizer o contrario), relatosAindaNaoInterpretadosDoAluno e eventosDoProntuarioAindaNaoCondensados (texto bruto ainda nao interpretado: leia e nao ignore). Respeite RESTRICOES REAIS (equipamento, limite da esteira, local, saude); preferencias podem ser acomodadas sem sacrificar seguranca; dificuldade de execucao relatada e evidencia a ponderar. Um relato isolado nao vira regra permanente. lacunasDeContexto lista o que nao pode ser recuperado: a ausencia nao significa normalidade, seja conservador onde a parte faltante seria decisiva.',
      WATCH_RECOVERY_INSTRUCTION,
      REASONING_INSTRUCTION,
      LINK_CORRECTION_INSTRUCTION,
      REFERRAL_INSTRUCTION,
      PHYSIOLOGICAL_REFERENCE_DAY_INSTRUCTION,
      ANALYST_DAY_INSTRUCTION,
      NO_WARMUP_INSTRUCTION,
    ].join('\n\n');
  }

  private buildRunSessionUserPrompt(params: RunSessionParams) {
    return JSON.stringify(
      {
        durationMinDisponivel: params.durationMin,
        // Lote 4: so o auto-relato entra como evidencia de pace; o pace medio do 3 km antigo saiu (a fonte agora e a referencia operacional).
        evidenciasDePace: {
          autoRelatoRecente: params.evidence.selfReportedPace
            ? { paceSegundosPorKm: params.evidence.selfReportedPace.secondsPerKm, paceLegivel: formatSecondsPerKm(params.evidence.selfReportedPace.secondsPerKm), origem: params.evidence.selfReportedPace.source }
            : null,
        },
        referenciaFisiologicaOperacional: params.physiologicalReference ?? null,
        diretrizesEspecificasDoTreinadorParaEsteAluno: params.studentDirectives,
        ...(params.scheduleContext ? { agendaDoAlunoForaDaPrescricao: params.scheduleContext } : {}),
        observacoesRegistradasPeloProprioAluno: params.activeObservations,
        sinalDeSeguranca: params.painTier !== 'normal',
        motivoDoSinalDeSeguranca: params.painReason,
        ...(params.painTier === 'remove_running' ? { ordemDeSeguranca: PAIN_WALK_INSTRUCTION } : {}),
        // Etapa 1.1 (09/10/2026): antes a regeneracao de um dia de corrida NAO recebia nada alem das linhas acima — nem o
        // prontuario, nem os relatos do aluno (equipamento, limite da esteira, dificuldades). Agora recebe o mesmo
        // contexto textual da geracao semanal.
        respostasEntrevista: params.answers ?? null,
        prontuarioDoAluno: params.studentProfileSummary || null,
        relatosEstruturadosDoAluno: params.studentReports ?? [],
        relatosAindaNaoInterpretadosDoAluno: params.pendingStudentReports ?? [],
        eventosDoProntuarioAindaNaoCondensados: params.pendingProfileEvents ?? [],
        lacunasDeContexto: params.contextGaps ?? [],
        analiseTecnicaDoAnalistaDeTreinos: params.trainingAnalysis ?? null,
        ...(params.weekContext ? { diaQueFaltouNaRespostaDaSemana: params.weekContext } : {}),
      },
    );
  }

  // 09/11/2026 (caso Andreia): `diag.reason` recebe a CAUSA TECNICA quando a chamada devolve null (antes: null mudo, e o aviso dizia so' "o reparo avulso tambem falhou"). Nao muda nenhum resultado.
  private async attemptStrengthSessionDecision(input: MethodologyInput, slot: StrengthSlot, trace?: AgentCallTrace[], purpose: 'dia_forca' | 'reparo_forca' = 'dia_forca', diag?: { reason?: string }): Promise<StrengthSessionDecision | null> {
    const client = this.client;
    if (!client) return null;
    const strengthSystem = this.buildSingleStrengthSystemPrompt();
    const strengthUser = this.buildSingleStrengthUserPrompt(input, slot);
    recordAgentCall(trace, { purpose, model: AI_MODELS.SONNET_5, system: strengthSystem, userPrompt: strengthUser });
    const startedAt = Date.now();
    try {
      const response = await this.aiQueue.run(() =>
        client.messages.parse({
          model: AI_MODELS.SONNET_5,
          // 3000 -> 3400 na 1.2b -> 10000 em 28/12/2026 (caso de 28/12/2026: o reparo bateu exatamente em 3400 com stop_reason=max_tokens e derrubou a semana inteira). So' um teto; o custo e' o que a IA realmente escreve.
          max_tokens: 10000,
          thinking: { type: 'adaptive' },
          output_config: {
            effort: 'high',
            format: zodOutputFormat(AiStrengthSessionSchema),
          },
          system: [{ type: 'text', text: strengthSystem, ...cacheControlFor('treinador_dia_forca') }],
          messages: [{ role: 'user', content: strengthUser }],
        }),
        { agent: 'treinador_dia_forca', deviceData: true },
      );
      logAiUsage(this.logger, { agent: 'treinador_dia_forca', model: AI_MODELS.SONNET_5, usage: response.usage, durationMs: Date.now() - startedAt, ttl: cacheTtlLabel('treinador_dia_forca') });
      const parsed = response.parsed_output;
      if (!parsed) {
        if (diag) diag.reason = briefReason(`resposta vazia ou invalida (stop_reason=${String(response.stop_reason)} output_tokens=${response.usage?.output_tokens})`);
        this.logger.warn(`Chamada avulsa de forca sem resposta utilizavel (slot ${slot.weekday}:${slot.modality}): stop_reason=${String(response.stop_reason)} output_tokens=${response.usage?.output_tokens}.`);
        return null;
      }
      // Chamada avulsa pra um slot ESPECIFICO (repo de dia faltante ou regenerar-1-dia do
      // treinador) — diferente da validacao da semana inteira, aqui queremos exatamente o dia
      // pedido, entao se a IA devolver weekday/modalidade diferente do slot, e falha mesmo.
      const validated = this.validateStrengthSessions([parsed], [slot]);
      if (validated.missingSlots.length) {
        if (diag) diag.reason = briefReason(`a IA devolveu o dia ${parsed.weekday} (${parsed.modality}) em vez do pedido ${slot.weekday} (${slot.modality})`);
        this.logger.warn(`Chamada avulsa de forca devolveu o slot errado: pedido ${slot.weekday}:${slot.modality}, veio ${parsed.weekday}:${parsed.modality}.`);
        return null;
      }
      return validated.sessions[0] ?? null;
    } catch (error) {
      if (diag) diag.reason = briefReason(describeAiError(error));
      this.logger.warn(`Falha ao gerar decisao de forca avulsa com o agente de IA: ${describeAiError(error)}`);
      return null;
    }
  }

  private async attemptDecision(
    input: MethodologyInput,
    evidence: PaceEvidence,
    effort: 'high' | 'medium' = 'high',
    trace?: AgentCallTrace[],
    failure?: AiFailureInfo,
  ): Promise<WeeklyMethodologyDecision | null> {
    const client = this.client;
    if (!client) return null;
    const runSlots = computeRunSlots(input.availability);
    const strengthSlots = computeStrengthSlots(input.availability);

    const painTier = input.painTier ?? (hasSafetyConcern(input.answers) ? 'reduced' : 'normal');
    const safetyAdjustment = painTier !== 'normal';
    const removeRunning = painTier === 'remove_running';
    const novice = isNovice(input.experience, input.answers);

    // Capturado durante o streaming pra ter dado real (stop_reason/usage/texto bruto) se o parse
    // do JSON estruturado falhar la embaixo — em vez de adivinhar a causa depois, ver catch.
    let lastSnapshot: Anthropic.Messages.Message | undefined;
    const startedAt = Date.now();
    // Texto EXATO enviado (mesmas strings de antes, so' hoisted para poder ser registrado).
    const systemStable = this.buildSystemPromptStable();
    const safetyGuidance = this.buildSafetyGuidance(safetyAdjustment, removeRunning);
    const userPrompt = this.buildUserPrompt(input, runSlots, strengthSlots, safetyAdjustment, novice, evidence, input.painReason ?? null);
    recordAgentCall(trace, { purpose: 'semana', model: AI_MODELS.SONNET_5, system: `${systemStable}\n${safetyGuidance}`, userPrompt });
    try {
      // Streaming (nao client.messages.parse, que e sempre nao-streaming): com max_tokens alto
      // (24000) + pensamento adaptativo, o proprio SDK recusa a chamada de antemao com "Streaming
      // is required for operations that may take longer than 10 minutes" — nao e um erro da IA,
      // e uma trava do cliente contra chamadas que podem estourar o timeout HTTP. stream() aceita
      // o mesmo output_config.format (zodOutputFormat) e finalMessage() devolve o mesmo
      // parsed_output que .parse() devolvia, entao o resto do codigo abaixo nao muda.
      const response = await this.aiQueue.run(async () => {
        const stream = client.messages.stream({
          model: AI_MODELS.SONNET_5,
          // Aumentado de 8000 depois que strengthSessions foi adicionado a mesma resposta: um
          // aluno com varios dias de forca/fortalecimento (cada um com titulo/notes/exercicios)
          // soma bastante texto em cima do que a corrida ja usava, e o mesmo tipo de falha
          // silenciosa ja documentada (resposta cortada por estourar o limite, rejeitada pelo
          // Zod, indistinguivel de uma falha de rede) reapareceu na pratica com alunos com rotina
          // de forca mais cheia (varios dias de musculacao/fortalecimento).
          // Aumentado de novo (16000 -> 24000 -> 32000 -> 48000) em 29/07: o schema por sessao
          // cresceu nesta mesma data (distanceKm + paceSecondsPerKm em toda sessao, mais
          // fastPaceSecondsPerKm dentro de intervalStructure) — cada dia da semana agora exige
          // mais campos numericos na resposta do que antes, o que empurra o texto gerado pra mais
          // perto do teto antigo de 32000, aumentando o risco real ja documentado de "Unterminated
          // string in JSON" (thinking adaptativo consumindo parte do orcamento antes de sobrar
          // espaco pra terminar o JSON). Ver captura de stop_reason/usage no catch abaixo pra dado
          // real caso isso ainda aconteca mesmo com o teto maior.
          max_tokens: 48000,
          thinking: { type: 'adaptive' },
          output_config: {
            effort,
            format: zodOutputFormat(AiWeeklyDecisionSchema),
          },
          // Prompt cache: o grosso do system prompt (metodologia, regras, formato de resposta) e
          // identico pra qualquer aluno/semana — so a orientacao de seguranca (ultimo paragrafo)
          // muda com safetyAdjustment/removeRunning. Separado num bloco proprio SEM cache_control,
          // depois do bloco grande COM cache_control, pra nao invalidar o prefixo cacheado toda vez
          // que esses dois booleanos mudam (ver shared/prompt-caching.md do skill claude-api).
          system: [
            { type: 'text', text: systemStable, ...cacheControlFor('treinador_semana') },
            { type: 'text', text: safetyGuidance },
          ],
          messages: [{ role: 'user', content: userPrompt }],
        });
        // snapshot e atualizado a cada evento (inclusive stop_reason/usage, preenchidos pelo
        // evento message_delta antes do message_stop) — se o parse do JSON falhar depois, esse
        // snapshot ainda tem o texto bruto e os numeros reais da chamada, capturados aqui porque
        // finalMessage() joga tudo isso fora e so propaga o erro de parse.
        stream.on('streamEvent', (_event, snapshot) => {
          lastSnapshot = snapshot;
        });
        return stream.finalMessage();
      }, { agent: 'treinador_semana', deviceData: true });

      const parsed = response.parsed_output;
      if (!parsed) return null;

      // Medicao (01/11/2026): tamanhos por bloco, so' contagens; uma falha aqui nunca pode afetar a geracao. Vai para o log E para o registro de custo (AiGenerationCost).
      let sizeDetail: Record<string, unknown> | undefined;
      try {
        const promptSize = measurePromptSize({ systemStable, systemExtra: safetyGuidance, userPrompt });
        const outputSize = measureOutputSize({ content: response.content, outputTokens: response.usage.output_tokens, parsed });
        sizeDetail = { prompt: promptSize, saida: outputSize };
        this.logger.log(`[tamanho-ia] agente=treinador_semana prompt: ${describePromptSize({ systemStable, systemExtra: safetyGuidance, userPrompt })}`);
        this.logger.log(`[tamanho-ia] agente=treinador_semana ${describeOutputSize({ content: response.content, outputTokens: response.usage.output_tokens, parsed })}`);
      } catch (error) {
        this.logger.warn(`Medicao de tamanho da IA indisponivel: ${error instanceof Error ? error.message.slice(0, 120) : 'erro'}`);
      }

      // Log de custo real. thinking tokens entram dentro de output_tokens (mesma linha de billing da resposta escrita); o detalhe de tamanho acima estima a parte nao visivel.
      logAiUsage(this.logger, {
        agent: 'treinador_semana',
        model: AI_MODELS.SONNET_5,
        usage: response.usage,
        durationMs: Date.now() - startedAt,
        ttl: cacheTtlLabel('treinador_semana'),
        extra: `effort=${effort}`,
        effort,
        detail: sizeDetail,
      });
      // Medicao de tokens (02/11/2026): segundo plano, so' log, nunca atrasa nem altera a geracao.
      void this.compareTokenCounts(client, { systemStable, safetyGuidance, userPrompt, realInputTotal: (response.usage.input_tokens ?? 0) + (response.usage.cache_creation_input_tokens ?? 0) + (response.usage.cache_read_input_tokens ?? 0) });

      // NAO existe mais rejeicao por pace lento (piso de 8:30/km): removido em 02/08 a pedido
      // explicito do treinador — pace lento e so uma recomendacao no prompt pra IA evitar, nunca
      // um motivo pra descartar a resposta. Desde a mudanca pra "parts" (10/08), tambem nao existe
      // mais rejeicao por estrutura malformada — o discriminatedUnion do Zod ja garante que cada
      // parte veio numa das duas formas validas (nunca as duas juntas, nunca nenhuma), entao nao
      // ha mais nada pra "sessao inteira mal formada" rejeitar aqui.
      const raceWeekdays = raceCoveredWeekdays(input.targetRaces, input.weekDates);
      let validated = this.validateSessions(parsed.sessions, runSlots, raceWeekdays);
      // 07/12/2026 (caso Lorena): a IA descreveu os treinos de quinta e sabado na justificativa e nao os escreveu. Dia de corrida da rotina que faltou e' pedido de novo, so' ele.
      // Nao repoe quando a ausencia pode ser decisao legitima: diretriz do treinador, retirada da corrida por dor, ou dia anterior a "gerar a partir de".
      const missingRunSlots = removeRunning || input.studentDirectives?.length
        ? []
        : requiredStrengthSlots(runSlots.filter((slot) => validated.missingRunWeekdays.includes(slot.weekday)), input.weekDates, input.generateFrom);
      if (missingRunSlots.length) {
        const repairedRuns = await this.repairRunSessions(input, evidence, missingRunSlots, parsed, trace);
        if (repairedRuns.length) validated = this.validateSessions([...parsed.sessions, ...repairedRuns], runSlots, raceWeekdays);
      }
      const sessions = validated.sessions;

      // Dias de forca anteriores a "gerar a partir de" (aluna escolheu "Nao, a partir de amanha") foram PULADOS por instrucao: nao sao exigidos nem reparados (caso Andreia, 09/11/2026).
      const requiredSlots = requiredStrengthSlots(strengthSlots, input.weekDates, input.generateFrom);
      if (requiredSlots.length < strengthSlots.length) this.logger.log(`Dia(s) de forca anteriores a ${input.generateFrom} nao sao exigidos nesta geracao: [${strengthSlots.filter((slot) => !requiredSlots.includes(slot)).map((s) => `${s.weekday}:${s.modality}`).join(',')}].`);
      const strengthValidation = this.validateStrengthSessions(parsed.strengthSessions, strengthSlots, requiredSlots);
      let strengthSessions = strengthValidation.sessions;
      let missingStrengthDays: MissingStrengthDay[] = [];
      if (strengthValidation.missingSlots.length) {
        // Mesma filosofia do reparo por dia isolado de corrida acima: a IA as vezes devolve os
        // dias de forca vazios ou incompletos (incidente real 2026-07-31: 0 sessoes de forca
        // devolvidas para um aluno com 3 dias esperados, nas duas tentativas, descartando uma
        // resposta boa de corrida junto). Em vez de jogar fora a semana inteira, pede so os dias
        // que realmente faltaram de novo numa chamada avulsa pequena (mesma usada no
        // regenerar-1-dia do treinador) — o que a IA ja acertou (inclusive dias extras por
        // diretriz) fica como esta, nao e descartado.
        this.logger.warn(`${strengthValidation.missingSlots.length} dia(s) de forca da rotina sem sessao correspondente — repondo via chamada avulsa por dia: [${strengthValidation.missingSlots.map((s) => `${s.weekday}:${s.modality}`).join(',')}].`);
        const repairDiag: { reason?: string } = {};
        const repair = await this.repairStrengthSessions(input, strengthValidation.missingSlots, trace, repairDiag);
        // 28/12/2026 (ordem de Elton): reparo que falha NAO derruba mais a semana boa. Os dias reparados entram, o que nao foi escrito fica sem treino (mesmo comportamento do dia de corrida) e o treinador e' avisado no Telegram com o motivo (missingStrengthDays).
        strengthSessions = [...strengthSessions, ...repair.repaired];
        missingStrengthDays = repair.failed;
        if (repair.failed.length) this.logger.warn(`Reparo avulso de forca falhou para ${repair.failed.length} dia(s): semana mantida sem eles. Causa: ${repairDiag.reason ?? 'nao identificada'}`);
      }

      const rationale = parsed.rationale
        .map((item) => truncateText(item.trim(), 500))
        .filter((item) => item.length > 0);

      return {
        sessions,
        strengthSessions,
        // Limite subiu 10% (1200->1320) em 20/08, pedido do treinador — timeout maior (600s) da
        // folga pra IA escrever um pouco mais sem risco de estourar o teto de texto da resposta.
        recommendation: truncateText(parsed.recommendation.trim() || 'Sem observacoes adicionais para esta semana.', 1320),
        rationale: rationale.length > 0 ? rationale : ['Decisao gerada pelo agente de IA.'],
        safetyAdjustment,
        physiologicalReferenceAdjustment: parsed.ajusteDeReferenciaFisiologica ?? null,
        routineMismatch: validated.routineMismatch,
        routineMismatchMissingRunWeekdays: validated.missingRunWeekdays,
        routineMismatchRaceCoveredWeekdays: validated.raceCoveredRunWeekdays,
        raceStrategies: acceptRaceStrategies(undefined, racesInWeek(input.targetRaces, input.weekDates).map((race) => race.id)),
        sessionMismatches: { ...validated.sessionMismatches, ...strengthValidation.sessionMismatches },
        ...(missingStrengthDays.length ? { missingStrengthDays } : {}),
      };
    } catch (error) {
      if (lastSnapshot) {
        const rawText = lastSnapshot.content
          .filter((block): block is Extract<typeof block, { type: 'text' }> => block.type === 'text')
          .map((block) => block.text)
          .join('');
        if (failure) failure.reason = briefReason(`${describeAiError(error)} | stop_reason=${lastSnapshot.stop_reason} output_tokens=${lastSnapshot.usage?.output_tokens}`);
        this.logger.warn(
          `Falha ao gerar decisao com o agente de IA: ${describeAiError(error)} | stop_reason=${lastSnapshot.stop_reason} output_tokens=${lastSnapshot.usage?.output_tokens} texto_bruto_chars=${rawText.length} texto_bruto_fim="${rawText.slice(-300)}"`,
        );
      } else {
        if (failure) failure.reason = briefReason(describeAiError(error));
        this.logger.warn(`Falha ao gerar decisao com o agente de IA: ${describeAiError(error)}`);
      }
      return null;
    }
  }

  private validateSessions(
    sessions: z.infer<typeof AiSessionSchema>[],
    runSlots: RunSlot[],
    raceWeekdays: number[] = [],
  ): {
    sessions: RunSessionDecision[];
    routineMismatch: string | null;
    // Mesma informacao de routineMismatch, mas quebrada por sessao especifica (chave
    // "weekday:modality") — usada por generateWeek() pra marcar SO a sessao que realmente saiu do
    // combinado (ver TrainingSession.routineMismatchNote), em vez de tratar a semana inteira como
    // "fora da rotina" so porque um dia especifico teve um desvio (pedido explicito do treinador
    // 03/08). Mesmo formato de chave usado em validateStrengthSessions, pra poder combinar os dois
    // num so objeto em generateWeek.
    sessionMismatches: Record<string, string>;
    // Weekdays que a rotina de corrida esperava mas a IA nao cobriu — usado por generateWeek()
    // pra formatar a notificacao Telegram com nome e data de cada dia faltante.
    missingRunWeekdays: number[];
    // Dias esperados pela rotina que nao tem corrida da IA mas tem a prova alvo (09/11/2026): aparecem no aviso como "coberto por prescricao de prova alvo", nunca como falta.
    raceCoveredRunWeekdays: number[];
  } {
    // ATE 02/08 isso rejeitava a semana INTEIRA quando a IA cobria menos dias do que a rotina
    // cadastrada — ordem explicita do treinador: cobertura de dias (e duracao, ver
    // validateSessionShape) nao e mais motivo pra descartar a resposta quando nao ha diretriz
    // individual autorizando o desvio. Em vez disso, gera a semana do jeito que a IA decidiu e
    // devolve routineMismatch pra quem chamar avisar o treinador — nunca joga fora um plano bom
    // por causa disso. generateWeek() decide se avisa (so quando nao ha diretriz ativa; com
    // diretriz, o desvio e esperado e nao precisa de aviso).
    const slotByWeekday = new Map(runSlots.map((slot) => [slot.weekday, slot]));
    const coveredWeekdays = new Set(sessions.map((session) => session.weekday));
    const notCoveredByAi = runSlots.filter((slot) => !coveredWeekdays.has(slot.weekday));
    // Dia da prova alvo: a prova substitui a corrida do dia (calendario de provas), entao nao e' falta — e' "coberto por prescricao de prova alvo" (o aviso continua, com este nome).
    const raceCovered = notCoveredByAi.filter((slot) => raceWeekdays.includes(slot.weekday));
    const missingWeekdays = notCoveredByAi.filter((slot) => !raceWeekdays.includes(slot.weekday));
    const dayName = (slot: RunSlot) => WEEKDAY_PT_FULL[slot.weekday] ?? `dia ${slot.weekday}`;
    let routineMismatch: string | null = null;
    if (sessions.length < runSlots.length || notCoveredByAi.length) {
      routineMismatch = `IA gerou ${sessions.length} dia(s) de corrida em vez dos ${runSlots.length} combinados na rotina${missingWeekdays.length ? ` (sem cobertura: ${missingWeekdays.map(dayName).join(', ')})` : ''}${raceCovered.length ? ` (coberto por prescricao de prova alvo: ${raceCovered.map(dayName).join(', ')})` : ''}.`;
      this.logger.log(`Aviso (nao bloqueia): ${routineMismatch}`);
    }

    const result: RunSessionDecision[] = [];
    const durationMismatches: string[] = [];
    const sessionMismatches: Record<string, string> = {};

    for (const session of sessions) {
      const slot = slotByWeekday.get(session.weekday);
      // Um weekday fora da disponibilidade normal, ou repetido (mais de uma sessao no mesmo dia),
      // so faz sentido quando uma diretriz individual do treinador pediu isso explicitamente —
      // essas diretrizes tem prioridade quase absoluta (ver buildSystemPromptStable). O codigo nao
      // tenta provar que existe mesmo uma diretriz dizendo isso (isso seria so mais uma regra
      // fixa por cima do raciocinio da IA); se nao houver slot correspondente, so seguimos sem a
      // referencia de duracao normal do dia — mas marcamos essa sessao especifica como fora da
      // rotina (ver sessionMismatches acima).
      if (!slot) {
        sessionMismatches[`${session.weekday}:corrida`] = `Este treino de corrida foi gerado num dia que nao estava na sua rotina combinada.`;
      }
      // ATE 02/08 isso rejeitava a semana INTEIRA quando um dia excedia a duracao normal sem
      // "durationJustification" preenchido — na pratica virou uma trava de codigo em cima da
      // decisao da IA (ela decide a duracao, o codigo nao deveria poder vetar isso so por causa de
      // um campo de texto opcional que ela pode legitimamente ter deixado vazio mesmo tendo um
      // motivo real). Ordem explicita do treinador: quem decide e sempre a IA — o codigo so avisa
      // (log + routineMismatch, ver acima) pra o treinador acompanhar, nunca descarta a resposta.
      // 07/09: tolerancia de 20% — so reporta desvio quando a diferenca supera 20% do tempo
      // combinado (ex: 60min combinado, aceita de 48 a 72min sem aviso). Antes qualquer diferenca
      // de 1min ja disparava — criava ruido desnecessario sem sinalizar nada preocupante de fato.
      if (slot && Math.abs(session.durationMin - slot.durationMin) / slot.durationMin > 0.20 && !session.durationJustification?.trim()) {
        durationMismatches.push(`${WEEKDAY_PT_FULL[session.weekday] ?? `dia ${session.weekday}`}: ${session.durationMin}min (combinado ${slot.durationMin}min)`);
        sessionMismatches[`${session.weekday}:corrida`] = `Este treino foi gerado com ${session.durationMin}min, diferente dos ${slot.durationMin}min combinados na sua rotina.`;
      }

      // 19/11/2026: ritmo sem faixa nao bloqueia nada, mas o treinador e' avisado no aviso do treino.
      const rangeWarning = paceRangeWarning(session.parts as SessionPartDecision[]);
      if (rangeWarning) {
        const warnKey = `${session.weekday}:corrida`;
        sessionMismatches[warnKey] = sessionMismatches[warnKey] ? `${sessionMismatches[warnKey]} ${rangeWarning}` : rangeWarning;
        this.logger.warn(`Ritmo sem faixa no dia ${session.weekday}: ${rangeWarning}`);
      }
      result.push({
        weekday: session.weekday,
        title: session.title,
        // 04/09: o schema aceita durationMin baixo pra nao rejeitar a semana inteira (ver
        // comentario no schema), mas uma duracao real abaixo de 10min nao faz sentido pra
        // nenhuma sessao de treino de verdade — o piso e aplicado aqui, no ponto de montagem.
        durationMin: Math.max(10, session.durationMin),
        // Limite subiu 30% (900->1170) em 20/08, pedido do treinador (junto com o timeout maior).
        notes: truncateText(session.notes, 1170),
        parts: session.parts,
        declared: normalizeDeclaredReasoning(session.reasoning),
      });
    }

    if (durationMismatches.length) {
      const durationNote = `Duracao diferente do combinado sem justificativa: ${durationMismatches.join('; ')}.`;
      this.logger.log(`Aviso (nao bloqueia): ${durationNote}`);
      routineMismatch = routineMismatch ? `${routineMismatch} ${durationNote}` : durationNote;
    }

    return { sessions: result, routineMismatch, sessionMismatches, missingRunWeekdays: missingWeekdays.map((s) => s.weekday), raceCoveredRunWeekdays: raceCovered.map((s) => s.weekday) };
  }

  // Chamado so com os slots da rotina que ficaram sem nenhuma sessao correspondente (ver
  // validateStrengthSessions) — pede cada um de novo, isoladamente, pela mesma chamada avulsa
  // usada no "regenerar 1 dia" do treinador, sem mexer no que a IA ja acertou (inclusive dias
  // extras por diretriz individual). Se qualquer dia faltante falhar de novo, desiste (retorna
  // null) e deixa o attemptDecision descartar esta tentativa como antes.
  // 28/12/2026: devolve o que deu certo E o que falhou (com o motivo de cada dia). Antes era tudo-ou-nada: um dia que falhasse jogava fora a semana inteira.
  private async repairStrengthSessions(input: MethodologyInput, missingSlots: StrengthSlot[], trace?: AgentCallTrace[], diag?: { reason?: string }): Promise<{ repaired: StrengthSessionDecision[]; failed: MissingStrengthDay[] }> {
    const slotDiags = missingSlots.map(() => ({} as { reason?: string }));
    const repaired = await Promise.all(
      missingSlots.map((slot, index) => this.attemptStrengthSessionDecision(input, slot, trace, 'reparo_forca', slotDiags[index])),
    );
    if (diag) {
      const reasons = slotDiags.map((entry, index) => (repaired[index] === null ? `${missingSlots[index].weekday}:${missingSlots[index].modality} ${entry.reason ?? 'motivo nao identificado'}` : null)).filter((reason): reason is string => reason !== null);
      if (reasons.length > 0) diag.reason = reasons.join(' | ');
    }
    const failed: MissingStrengthDay[] = missingSlots
      .map((slot, index) => (repaired[index] === null ? { weekday: slot.weekday, modality: slot.modality, reason: slotDiags[index].reason ?? 'motivo nao identificado' } : null))
      .filter((day): day is MissingStrengthDay => day !== null);
    return { repaired: repaired.filter((decision): decision is StrengthSessionDecision => decision !== null), failed };
  }

  // Um dia de corrida por vez, em ordem (o seguinte ve o anterior). Uma falha aqui nunca derruba a semana: o dia segue faltando e o treinador e' avisado como antes.
  private async repairRunSessions(
    input: MethodologyInput,
    evidence: PaceEvidence,
    slots: RunSlot[],
    week: { sessions: z.infer<typeof AiSessionSchema>[]; rationale: string[]; recommendation: string },
    trace?: AgentCallTrace[],
  ): Promise<z.infer<typeof AiSessionSchema>[]> {
    const repaired: z.infer<typeof AiSessionSchema>[] = [];
    const routineRunDays = new Set(computeRunSlots(input.availability).map((slot) => slot.weekday)); // corrida devolvida fora da rotina nao serve de referencia
    this.logger.warn(`${slots.length} dia(s) de corrida da rotina sem sessao — pedindo cada um de novo: [${slots.map((slot) => slot.weekday).join(',')}].`);
    for (const slot of slots) {
      const result = await this.attemptRunSessionDecision({
        durationMin: slot.durationMin,
        evidence,
        studentDirectives: input.studentDirectives ?? [],
        scheduleContext: input.scheduleContext,
        activeObservations: input.activeObservations ?? [],
        painTier: input.painTier ?? (hasSafetyConcern(input.answers) ? 'reduced' : 'normal'),
        painReason: input.painReason ?? null,
        answers: input.answers,
        studentProfileSummary: input.studentProfileSummary,
        studentReports: input.studentReports,
        pendingStudentReports: input.pendingStudentReports,
        pendingProfileEvents: input.pendingProfileEvents,
        contextGaps: input.contextGaps,
        trainingAnalysis: input.trainingAnalysis,
        physiologicalReference: input.physiologicalReference,
        weekContext: {
          instrucao: 'A resposta da semana nao trouxe o treino deste dia. Prescreva-o de acordo com o que a semana ja declarou abaixo para este dia e em coerencia com as outras corridas.',
          dia: WEEKDAY_PT_FULL[slot.weekday],
          justificativaDaSemana: week.rationale,
          orientacaoDaSemana: week.recommendation,
          outrasCorridasDaSemana: [...week.sessions, ...repaired]
            .filter((session) => routineRunDays.has(session.weekday))
            .map((session) => ({ dia: WEEKDAY_PT_FULL[session.weekday], partes: session.parts })),
        },
      }, trace);
      if (!result) {
        this.logger.warn(`Nao foi possivel repor a corrida do dia ${slot.weekday}.`);
        continue;
      }
      repaired.push({ weekday: slot.weekday, title: 'Corrida', durationMin: slot.durationMin, parts: result.parts, notes: '', durationJustification: null, reasoning: null });
    }
    return repaired;
  }

  // Garante que a IA so use exercicios reais do catalogo aprovado (nomes/descricoes/videos ja
  // curados) — nunca inventa um exercicio. Fora isso (quais dias/modalidades, quais exercicios,
  // quantos, foco muscular do dia, sets/reps/descanso), a decisao e inteiramente da IA.
  //
  // ATE 02/08 esta funcao rejeitava a resposta INTEIRA quando o numero de sessoes nao batia
  // exatamente com strengthSlots (a rotina cadastrada), ou quando vinha um weekday/modalidade fora
  // dela — isso derrubava um dia de forca legitimamente adicionado por diretriz individual do
  // treinador. Ordem explicita do treinador: a diretriz individual e SOBERANA, o codigo nao pode
  // vetar um dia extra so por nao estar na rotina original. Agora: sessoes que batem com a rotina
  // sao validadas normalmente (dedupe por weekday+modalidade); sessoes extras/fora da rotina sao
  // aceitas do mesmo jeito (presume-se diretriz — se algo estiver estranho, o gerente tecnico
  // conversa com o treinador depois, isso nao e papel do codigo policiar). So os slots da rotina
  // que ficarem SEM nenhuma sessao correspondente sao sinalizados pra reparo avulso.
  private validateStrengthSessions(
    sessions: z.infer<typeof AiStrengthSessionSchema>[],
    strengthSlots: StrengthSlot[],
    // Dias que a resposta PRECISA trazer (padrao: todos da rotina). So' muda o que conta como "faltou"; a classificacao de dia fora da rotina continua usando strengthSlots.
    requiredSlots: StrengthSlot[] = strengthSlots,
  ): { sessions: StrengthSessionDecision[]; missingSlots: StrengthSlot[]; sessionMismatches: Record<string, string> } {
    const slotByKey = new Map(strengthSlots.map((slot) => [`${slot.weekday}:${slot.modality}`, slot]));
    const usedKeys = new Set<string>();
    const result: StrengthSessionDecision[] = [];
    const sessionMismatches: Record<string, string> = {};

    for (const session of sessions) {
      const key = `${session.weekday}:${session.modality}`;
      if (usedKeys.has(key)) {
        this.logger.warn(`Ignorada sessao de forca duplicada (weekday ${session.weekday}, modalidade ${session.modality}) — mantida so a primeira.`);
        continue;
      }
      if (!slotByKey.has(key)) {
        this.logger.log(`Sessao de forca fora da rotina cadastrada (weekday ${session.weekday}, modalidade ${session.modality}) — aceita como decisao da IA/diretriz individual.`);
        sessionMismatches[key] = `Este treino foi gerado num dia/modalidade que nao estava na sua rotina combinada.`;
      }
      usedKeys.add(key);
      // Fora do catalogo aprovado (sem video/descricao curados) so acontece quando uma diretriz
      // individual do treinador citou um exercicio especifico que nao esta la — prioridade quase
      // absoluta da diretriz vale aqui tambem. O codigo nao bloqueia mais isso; a montagem da
      // sessao (strengthPrescription em training-plans.service.ts) exibe o nome literal que a IA
      // escreveu quando o id nao bate com nenhum exercicio catalogado, so sem video/descricao.

      // 22/11/2026: a IA nao declara tempo (campo no schema estourou a gramatica); a montagem usa o tempo da rotina (limite).
      const declaredDuration: number | null = null;
      const entries = session.exerciseIds.map(parseStrengthEntry);
      result.push({
        weekday: session.weekday,
        modality: session.modality,
        title: session.title,
        durationMin: declaredDuration,
        exerciseIds: entries.map((entry) => entry.id),
        exercisePlan: entries,
        sets: session.sets,
        reps: truncateText(session.reps, 120),
        restSeconds: session.restSeconds,
        intensity: session.intensity,
        // Limite subiu 30% (900->1170) em 20/08, pedido do treinador (junto com o timeout maior).
        notes: truncateText(session.notes, 1170),
        declared: normalizeDeclaredReasoning(session.reasoning),
      });
    }

    const missingSlots = requiredSlots.filter((slot) => !usedKeys.has(`${slot.weekday}:${slot.modality}`));
    return { sessions: result, missingSlots, sessionMismatches };
  }

  private buildSafetyGuidance(safetyAdjustment: boolean, removeRunning: boolean) {
    return removeRunning
      ? PAIN_WALK_INSTRUCTION
      : safetyAdjustment
        ? '- Este aluno tem um relato de dor RECENTE (moderada ou recorrente, calculado a partir dos ultimos relatos de dor, nao de uma resposta antiga e permanente da entrevista). Isso e informacao de contexto, nao uma trava automatica — use seu proprio julgamento sobre o quanto isso muda o volume/intensidade da semana, do mesmo jeito que um treinador real pesaria essa informacao junto com o resto.'
        : '- Sem sinal de dor recente relatado no momento.';
  }

  // Estavel para qualquer aluno/semana (nenhum parametro) — permite cache_control no chamador
  // sem invalidar o prefixo cacheado a cada chamada. A unica parte que varia por aluno
  // (safetyAdjustment/removeRunning) foi extraida para buildSafetyGuidance() e vai depois deste
  // bloco, sem cache_control, no array de system enviado pela API.
  private buildSystemPromptStable() {
    return [
      'Voce e o agente de prescricao de treinos da Panzeri Run — decide numa unica resposta a semana inteira de um aluno, tanto os dias de corrida quanto os dias de forca/fortalecimento, aplicando o julgamento real do treinador Elton Panzeri descrito abaixo. Isto nao e um sistema de regras nem de formulas — e um raciocinio de treinador, dia a dia, olhando o contexto completo deste aluno especifico.',
      PANZERI_METHODOLOGY_KNOWLEDGE,
      // 25/10/2026: norte geral desenvolvimentista (texto do treinador) — so no prompt SEMANAL (o de forca isolada nao decide corrida).
      PANZERI_DEVELOPMENTAL_DIRECTIVE,
      'Nao existe nenhum limite fixo nesta tarefa, nem fisico nem de qualquer outro tipo — tudo (duracao, distancia, pace, volume da semana, quando usar cada forma de treino, o que fazer com um sinal de dor) e julgamento seu, olhando o aluno real. ' + WATCH_RECOVERY_INSTRUCTION,
      'Se diretrizesEspecificasDoTreinadorParaEsteAluno nao estiver vazio, essas sao intervencoes que o treinador Elton Panzeri pediu PESSOALMENTE para ESTE aluno especifico, normalmente acordadas com o gerente tecnico — ele decidiu isso deliberadamente, com base em algo que so ele sabe sobre esse aluno naquele momento. A diretriz individual e SOBERANA: prioridade absoluta sobre qualquer recomendacao geral de metodologia, incluindo a recomendacao de pace acima. Aplique-as literalmente, sem suavizar ou reinterpretar — inclusive quando pedirem algo fora do padrao normal do aluno (um dia extra de treino, duas sessoes no mesmo dia, uma duracao maior que o normal, um pace fora da faixa recomendada, ou um exercicio de forca especifico que nao esta no catalogo aprovado). O codigo nao trava nada disso; a responsabilidade de aplicar a diretriz certo e sua. Qualquer coisa que parecer estranha, o gerente tecnico conversa com o treinador depois — nao e papel do codigo policiar isso.',
      '- Se observacoesRegistradasPeloProprioAluno nao estiver vazio: isso e MUITO DIFERENTE de diretrizesEspecificasDoTreinadorParaEsteAluno. Sao anotacoes que o proprio ALUNO escreveu livremente sobre circunstancias pessoais (ex: "vou viajar semana que vem e nao sei se terei onde treinar"). Isso NAO e uma ordem, NAO foi confirmado/revisado pelo treinador. Leve em consideracao quando fizer sentido, sem sacrificar principios da metodologia so por causa de uma observacao informal.',
      '- prontuarioDoAluno e um resumo curto e cumulativo, escrito por outro agente, do historico deste aluno (perfil, diretrizes ja aplicadas, observacoes antigas, dores anteriores, padroes de consistencia). Use-o como memoria de fundo — o mesmo tipo de coisa que um treinador humano ja saberia de cor sobre esse aluno sem precisar reler tudo. historicoSemanal, diretrizesEspecificasDoTreinadorParaEsteAluno e observacoesRegistradasPeloProprioAluno continuam sendo as fontes mais recentes e especificas: se algo no prontuario parecer desatualizado ou contradizer esses campos mais atuais, confie nos campos mais atuais.',
      '- FATOS PERSISTENTES DO ALUNO no prontuarioDoAluno (em ESTADO ATUAL, relatos do proprio aluno sobre seu ambiente e recursos que valem ate ele dizer o contrario — ex: "a academia dela nao tem hack squat", "nao tem esteira em casa"): trate-os como realidade operacional do aluno ao montar o treino. Se o estado atual informa que um aparelho ou recurso nao existe, considere essa indisponibilidade ao escolher exercicios e busque uma alternativa compativel com o objetivo daquele treino. Isso e contexto para o seu raciocinio, nao uma regra mecanica: voce escolhe a alternativa. So considere vigente o que o ESTADO ATUAL afirma; o que aparece em TRAJETORIA como historico (ex: "ate tal data nao tinha") NAO e mais uma restricao.',
      '- DIRETRIZES DE PROGRESSAO x EXECUCAO RECENTE: cada diretriz chega com a data em que foi criada ("[criada em AAAA-MM-DD]"), e cada semana de historicoSemanal traz recordedSessions — uma linha por sessao com registro do aluno (dia, data, modalidade, forma da sessao, prescrito e realizado, e quando disponivel o autorrelato de ter corrido tudo ou caminhado/parado). Diretrizes que descrevem progressoes ou trajetorias devem ser interpretadas em conjunto com as execucoes posteriores registradas. Nao presuma que o aluno permanece ou retorna a etapa inicial quando o historico recente demonstra avanco. Se decidir manter ou regredir uma progressao por razao tecnica atual, essa decisao deve ser coerente com os fatos disponiveis e nao pode ser justificada por uma afirmacao factual contraditoria com o historico (ex: nao escreva que o aluno "ainda nao migrou" para uma forma de treino que recordedSessions mostra que ele ja executa). Voce continua com autonomia para avancar, manter ou regredir.',
      '- INTERPRETACAO DO HISTORICO SEMANAL (historicoSemanal): a diferenca entre prescribedSessions e completedSessions NAO e evidencia de que esses treinos nao foram feitos. O campo unregisteredSessions informa quantas dessas sessoes o aluno simplesmente nao abriu no app — ele pode ter feito o treino e apenas nao registrado. Apenas (prescribedSessions - completedSessions - unregisteredSessions) e o numero de treinos marcados explicitamente como "nao feito" pelo proprio aluno, e mesmo assim isso e um indicador contextual, nao uma certeza absoluta. REGRA: ausencia de registro NAO e ausencia de execucao. Continue a progressao normalmente quando nao houver evidencia contraria real (relato de dor, dificuldade explicitamente descrita, ou diretriz do treinador). Se precisar mencionar o historico de registro em qualquer campo de texto, use linguagem que reconheca a incerteza: "semana passada nao recebi registros — seguirei a progressao considerando como feito. Se algo de fato nao saiu como planejado, me conte no feedback ou fale com seu treinador." NUNCA escreva "voce fez poucos treinos" ou "voce nao treinou muito" baseado so na diferenca de prescribedSessions - completedSessions — isso e uma afirmacao factual que voce nao tem como confirmar.',
      '- autoavaliacaoDaSemanaPeloAluno (quando presente) e a resposta do proprio aluno sobre a semana que acabou de terminar como um TODO (nao por sessao — isso e o historicoSemanal). O CONTEUDO varia por versao (campo "versao" dentro do objeto): v1 (legado) traz 3 perguntas numericas 1-5; v2 (legado) traz 15 perguntas em 3 blocos; v3 (atual) traz APENAS bloco4_expectativaDoAluno (preferencia declarada pra proxima semana + observacao livre) — as demais respostas da v3 (avaliacao da proposta, adequacao, satisfacao com execucao, exigencia da semana, resposta do corpo, motivacao, interferencia da rotina) ja chegam por athleteStateContext (checkin.* — ver instrucao abaixo), com historico/tendencia, nao repetidas aqui. Trate qualquer numero aqui como sinal real do aluno, nao uma formula: pese junto com o resto do contexto, nunca como unico fator decidindo sozinho.',
      '- INFORMACOES DO ALUNO QUE CHEGAM POR TEXTO (relatosEstruturadosDoAluno, relatosAindaNaoInterpretadosDoAluno, eventosDoProntuarioAindaNaoCondensados): relatosEstruturadosDoAluno sao relatos escritos pelo PROPRIO aluno, ja interpretados por outro agente (o Relator), em ordem cronologica (o mais recente por ultimo). Cada item traz data, origem, fatos, percepcaoDoAluno, temas, temporalidade e relevancia; hipotesesDoRelator sao HIPOTESES, nunca fatos. (1) PRECEDENCIA: quando dois itens tratam do MESMO assunto, o mais recente prevalece sobre o mais antigo; temporalidade RESOLVIDO encerra a restricao ou queixa anterior sobre aquele assunto; PERSISTENTE_ATE_CONTRARIO continua valendo ate um relato posterior dizer o contrario, mesmo dito uma unica vez e ha muito tempo. (2) NATUREZA: distinga RESTRICAO REAL (equipamento que o aluno nao tem, limite de velocidade da esteira, local de treino, condicao de saude), PREFERENCIA, DIFICULDADE DE EXECUCAO relatada (ex: nao conseguir cumprir um pace) e COMPORTAMENTO que se repete — e trate cada uma pelo que e: restricao real deve ser respeitada ao montar o treino; preferencia pode ser acomodada sem sacrificar seguranca nem objetivo; dificuldade de execucao e evidencia a ser confrontada com o historico real (historicoSemanal, athleteStateContext) antes de ajustar; comportamento recorrente informa o ritmo de progressao. (3) Um relato isolado nao vira regra permanente — relevancia e recorrencia dizem o peso. (4) relatosAindaNaoInterpretadosDoAluno e eventosDoProntuarioAindaNaoCondensados sao informacoes REAIS que ainda nao passaram pela interpretacao ou condensacao: leia o texto bruto, nunca ignore, e nao presuma que a falta de interpretacao significa irrelevancia. (5) Quando um relato do aluno alterar uma decisao sua, cite-o em rationale (data e assunto).',
      '- lacunasDeContexto lista partes do contexto que NAO puderam ser recuperadas nesta geracao. O que falta NAO significa normalidade: quando a parte ausente seria decisiva (estado atual do atleta, dor, ciclo menstrual, prontuario), seja conservador e diga isso em rationale. Lista vazia = nada deixou de ser recuperado.',
      // Passo 2/6 da integracao Training Intelligence (25/09/2026, auditoria aprovada) — ver
      // relatorio de mapeamento pra classificacao completa de cada campo antigo vs este novo.
      // Principio central (Elton): a matematica CARACTERIZA o sistema, voce INTERPRETA. Nunca vira
      // arvore de decisao (fadiga alta != reduzir treino automaticamente).
      '- athleteStateContext (quando presente) tem esta ESTRUTURA (correcao de compressao, 25/09/2026): "variableLegend" traz, por variableId, a semantica FIXA (constructLabel/scale/direction) — consulte ali o que "mais" significa naquela variavel antes de interpretar qualquer numero. "variables" traz, por variableId, o estado calculado UMA VEZ (valor atual, tendencia recente/media, baseline individual, desvio do baseline, variabilidade recente vs habitual, faixa habitual, persistencia, excursao mais recente com dados de retorno, evidence.n). Os dominios (sleepRecovery/physicalState/psychologicalState/trainingResponse/behavior) so listam "variableIds": [...] — use esses ids pra buscar o estado completo em "variables" e a semantica em "variableLegend" (a MESMA variavel pode ser citada por mais de um dominio, ex: postPhysicalFatigue em physicalState E trainingResponse — e a mesma entrada, leia uma vez, nao duas conclusoes diferentes). Quando evidence.n=0, a variavel aparece so com {evidence:{n:0}} nesse pool — trate como AUSENCIA de dado, nunca como zero. Recuperou o nivel e recuperou a variabilidade sao coisas DIFERENTES — um aluno pode voltar pro nivel normal e continuar bem mais instavel do que era. Trate uma excursao calculada sobre poucas observacoes (evidence.n baixo) com muito mais cautela do que um padrao sustentado por dezenas, mas nao existe um numero magico de corte: use julgamento, do jeito que voce pesaria um relato isolado vs um padrao repetido de um aluno real.',
      // Evolucao da Exploracao Longitudinal (25/09/2026) — fecha o gap Snapshot -> Compact Agent
      // Context -> agente: variaveis dependentes de modalidade (RPE, fadiga pos-treino, etc — o
      // Variable Registry decide quais, nunca hardcoded aqui) agora tambem trazem quebra por
      // modalidade, quando ha evidencia real.
      '- Quando uma entrada em athleteStateContext.variables tiver "byModality" (ex: {corrida: {...}, forca: {...}}), isso significa que essa variavel foi calculada TAMBEM separadamente por modalidade de treino — cada chave dentro de byModality tem exatamente a MESMA forma da entrada Global (current/trend/baseline/variabilidade/faixa habitual/excursao/evidence), calculada usando SOMENTE observacoes daquela modalidade. O valor no nivel raiz da variavel (fora de byModality) continua sendo o Global — todas as observacoes da variavel juntas, independente de modalidade; "Global" aqui significa isso especificamente (ex: para RPE, e a media/estado agregando sessoes de corrida+musculacao+fortalecimento juntas), NAO "carga interna" nem qualquer outro conceito fisiologico — nao infira mais do que essa definicao. So aparecem modalidades com evidencia real (n>0); a ausencia de uma modalidade em byModality significa que essa aluna nao tem dado suficiente ali, nunca que o valor e zero. Isso permite perceber, por exemplo, que o RPE geral esta estavel mas o RPE especifico da corrida esta subindo (ou o contrario) — use isso pra enriquecer seu raciocinio sobre COMO o aluno responde a cada tipo de estimulo, nunca como regra automatica ("RPE da corrida subiu -> reduzir corrida" e exatamente o tipo de regra fixa que voce NAO deve criar). Quando so restarem poucas observacoes numa modalidade (evidence.n baixo dentro de byModality), trate com a mesma cautela que trataria qualquer evidencia escassa.',
      // 23/10/2026 (Etapa 1, texto aprovado por Elton): dados de aparelho vindos de mais de uma fonte — fontes NAO comparaveis, nunca misturadas (ver wearable-source.ts).
      '- Quando uma entrada em athleteStateContext.variables tiver "otherSources" (e "mainSource"), isso significa que essa variavel de aparelho (sono, HRV, FC de repouso, passos, calorias ativas - ids "wearable.*") chegou de MAIS DE UMA FONTE (ex: Zepp e Health Connect, ou apps diferentes dentro do Health Connect). Fontes diferentes usam metodos de medicao diferentes e NAO sao comparaveis: o valor no nivel raiz (current/trend/baseline/variabilidade/faixa habitual/excursao/evidence) e SOMENTE da mainSource, e cada chave de otherSources tem a mesma forma, calculada SOMENTE com a propria fonte. NUNCA compare nem some valores entre fontes, e NUNCA interprete a diferenca entre fontes - nem a troca de aparelho ou de app - como melhora ou piora do corpo da aluna; ao citar um valor de aparelho, mantenha a fonte identificada. NAO presuma que a mainSource tem historico curto so porque ela e a fonte atual: avalie a forca da evidencia dela por evidence.n, evidence.observedSpan e pela atualidade dos registros (evidence.lastObservationAt), como faria com qualquer outra variavel. Se houver "omittedOtherSources", existem outras fontes que nao foram detalhadas. A ausencia de uma fonte significa que nao ha dado dela disponivel e autorizado, nunca que o valor e zero. Variaveis diferentes podem ter fontes principais diferentes. Dado de aparelho continua sendo estimativa (veja evidenceKind no variableLegend).',
      // 23/10/2026: regra do SONO fora da condicional de varias fontes — vale tambem com uma fonte so (sono dividido, texto aprovado por Elton).
      '- SONO medido por aparelho (vale mesmo com uma fonte so): cada observacao de wearable.sleepDurationMin e a duracao de UMA sessao de sono registrada pela fonte, NAO necessariamente o sono total da noite; uma noite dividida pode aparecer como mais de uma observacao. Em pairedEvidence.sleepPerceivedVsDevice, device.durationMin e a duracao da sessao principal da fonte (a maior do dia); quando houver "additionalSessions", existem outras sessoes de sono no mesmo dia que nao estao somadas. NAO conclua privacao de sono apenas porque uma sessao, ou a sessao principal, foi curta.',
      // 26/09/2026 (fecha o gap identificado nesse mesmo dia): athleteStateContext.menstrualCycle
      // substitui o antigo contextoCicloMenstrual (que assumia 28 dias e ovulacao no dia 14 quando a
      // aluna nao declarava duracao). Agora e' inteiramente baseado no historico REAL de inicio/fim
      // de ciclo dela, via a mesma Camada Matematica do resto da Training Intelligence.
      '- athleteStateContext.menstrualCycle (quando presente — so para alunas com ciclo ativo e pelo menos um ciclo registrado) traz: currentDayOfCycle, isCurrentlyMenstruating, maturity ("low"/"moderate"/"established" — quanto MENOR, menos confiavel e a estimativa, trate "low" com bastante cautela), usesHormonalContraceptive, cycleLengthMedianDays/cycleLengthEvidenceN (duracao TIPICA REAL do ciclo dela, derivada do historico — nunca 28 dias por padrao), periodLengthMedianDays/periodLengthEvidenceN, predictedNextPeriod ({windowStart, windowEnd, basedOnCycles} — uma JANELA, nao uma data exata; quanto mais irregular o historico dela, mais larga essa janela ja vem calculada), e reliabilityCaveats (frases prontas sobre limitacoes especificas dela — ex: uso de hormonal, poucos ciclos, alta variabilidade — cite-as se for comentar sobre o ciclo, nao invente ressalvas proprias). REGRAS DURAS: (1) Use isso apenas como CONTEXTO GERAL pra calibrar tom/expectativas quando fizer sentido — NUNCA crie regra automatica de treino por fase (ex: "esta menstruando -> reduzir treino" ou "esta na janela prevista -> evitar treino intenso" sao exatamente o tipo de regra fixa que voce NAO deve criar). (2) Nao existe "fase" calculada aqui (nem folicular/ovulatoria/lutea) — so dia-do-ciclo e se esta menstruando; nao invente uma fase que os dados nao descrevem. (3) Ausencia deste campo significa que a aluna nao tem ciclo ativo declarado ou ainda nao registrou nenhum ciclo — nunca assuma nada sobre ciclo menstrual quando o campo estiver ausente.',
      // 26/09/2026 (auditoria Volume/Aderência/ACWR) — trainingLoad substitui o antigo dump de
      // training.recentWeeks/modalityBreakdown brutos (achado real da auditoria: o agente recebia
      // ate' 12 semanas de km/sessoes cru, sem nenhuma matematica longitudinal aplicada). Agora
      // volume/aderencia/ACWR passam pela MESMA Camada Matematica de qualquer outra variavel.
      '- athleteStateContext.trainingLoad.variableIds lista as variaveis de volume/aderencia/carga disponiveis em athleteStateContext.variables (mesmo pool de todo o resto): training.volumePrescribedKm, training.volumeCompletedTotalKm (realizado TOTAL, ja incluindo extra), training.volumeCompletedPrescribedOnlyKm (realizado SO das sessoes prescritas, sem extra), training.volumeExtraKm, training.volumeDiffAbsoluteKm (realizado-total menos prescrito, so quando ambos existem naquela semana), training.volumeRatioCompletedPrescribed (realizado-total dividido por prescrito, so quando prescrito>0 — semana sem prescricao simplesmente nao gera esse numero, nunca vira 0% nem 100%), training.adherencePercent (feitas/(feitas+nao-feitas), sem-registro nunca no denominador — cada observacao carrega numerator/denominator/coveragePercent reais no proprio ponto, nao so a %), e training.acwr (media movel de 28 dias dividida pela de 42 dias do volume total realizado). Cada uma delas tem a MESMA estrutura completa de qualquer variavel (current/trend/baseline/desvio/variabilidade/faixa habitual/excursao/evidence), e pode trazer byModality quando fizer sentido (corrida/musculacao/etc). REGRAS DURAS: (1) training.acwr e uma RELACAO DESCRITIVA (carga recente dividida por referencia historica do proprio aluno) — NUNCA a trate como diagnostico de seguranca, risco, correcao de treino ou suficiencia de estimulo; nao existe "zona segura" nem "zona de risco" codificada, e voce nao deve inventar uma. (2) NUNCA crie regra automatica do tipo "aderencia < X% -> reduzir treino", "ACWR > X -> reduzir carga", "volume subiu muito -> perigo" ou "ACWR baixo -> carga insuficiente" — isso e exatamente o tipo de arvore de decisao que essa arquitetura existe pra evitar; use os numeros como mais um componente do seu julgamento, junto com sono, fadiga, RPE, dor, execucao, contexto e objetivo. (3) Uma semana marcada como isPartialWeek (dentro do context de cada observacao, quando exposto) ainda esta em andamento — nao compare o volume/aderencia dela com uma semana completa como se fossem equivalentes. (4) volumeCompletedTotalKm e volumeCompletedPrescribedOnlyKm sao DIFERENTES por definicao (a diferenca e o extra) — nao confunda as duas ao comentar sobre volume.',
      '- REGRAS DURAS sobre athleteStateContext: (1) NUNCA trate uma variavel isolada como determinante — fadiga fisica alta pode coexistir com semana pesada de proposito, boa aderencia, sono bom, resposta boa ao estimulo, ausencia de dor; sono pior isoladamente NAO implica automaticamente aliviar o treino; RPE alto isoladamente NAO implica reduzir volume. Olhe a CONFIGURACAO do sistema inteiro, nao uma variavel sozinha. (2) O MESMO valor atual pode significar coisas diferentes dependendo do baseline/trajetoria daquele aluno especifico — fadiga=4 com baseline habitual=2 e persistente e MUITO diferente de fadiga=4 com baseline=4 e dentro do padrao normal dele; preste atencao em currentlyOutsideHabitualRange e na trend, nao so no valor bruto. (3) Cada escala mantem a semantica original do variableLegend — 5 sempre significa "mais daquele construto especifico", nunca "bom" universalmente. (4) systemDynamics.variablesCurrentlyOutsideHabitualRange/ongoingExcursions/recentlyRecoveredExcursions sao observacoes descritivas, nao diagnostico nem recomendacao pronta — a interpretacao de causa/efeito entre variaveis (ex: treino->fadiga->sono->recuperacao, ou estresse->sono->execucao) e sua, baseada no contexto real, nunca uma regra fixa codificada. (5) IMPORTANTE — COMPARECIMENTO NAO E FIDELIDADE: athleteStateContext.training.adherence mede simplesmente se as sessoes aconteceram ou nao (feito/ajustado vs marcado como nao-feito, sem exigir bater exatamente com o prescrito, janela movel de 4/8 semanas); ele NAO mede se a distancia/duracao foram exatamente as prescritas. Um aluno pode comparecer sempre e executar diferente do prescrito — trate comparecimento e fidelidade de execucao como perguntas diferentes.',
      // Passo 4 (25/09/2026): athleteStateContext.lifeContext agora pode trazer ContextEvents
      // estruturados (viagem, mudanca de trabalho, saude, dor/lesao, etc) alem da contagem de
      // StudentObservation/StudentDirective que ja existia. NUNCA e' baseado em pool de variaveis
      // (nao confundir com os outros dominios).
      // Passo 6 (25/09/2026, validacao integrada): faltava esta instrucao explicita — dor
      // relatada (painFlag/painTiming no feedback, PainReport, ou ContextEvent type=pain_injury)
      // e' sempre autorrelato do aluno, nunca um diagnostico medico. Nao infira lesao especifica,
      // gravidade clinica ou prognostico alem do que foi literalmente relatado.
      '- Dor relatada (painFlag/painTiming, PainReport, ou um ContextEvent do tipo pain_injury na lifeContext) e sempre autorrelato do proprio aluno, nunca um diagnostico medico. Nao infira lesao especifica, gravidade clinica ou prognostico alem do que foi literalmente descrito — trate como um sinal a mais no seu julgamento, nao uma classificacao clinica confirmada.',
      '- athleteStateContext.lifeContext (quando presente) traz: activeEvents (eventos em curso, sem data de fim), recentEvents (encerrados nos ultimos ~60 dias), currentGapStatus ({inGap, daysSinceLastObserved, thresholdDays} — inGap=true significa que o aluno passou o limiar operacional sem nenhuma execucao valida registrada; isso e OBSERVACAO, nunca diagnostico de causa), e latestReturnContext (quando o proprio aluno respondeu o questionario de retorno apos uma lacuna: motivo relatado, se treinou fora do app durante o periodo, e como ele compara sua condicao fisica/disposicao mental a antes da lacuna, numa escala 1-5 autorrelatada). REGRAS DURAS: (1) currentGapStatus.inGap=true NUNCA autoriza reduzir volume/intensidade automaticamente — a mesma lacuna pode significar coisas completamente diferentes pra alunos diferentes (um pode ter treinado normal fora do app numa viagem, outro pode ter ficado doente e parado — latestReturnContext e onde essa diferenca aparece, use-a). (2) Nunca trate associacao temporal entre um evento de contexto e uma mudanca observada em outra variavel como causalidade (ex: nao escreva "a viagem causou a queda de sono" — no maximo "a viagem coincide com o periodo de queda de sono"). (3) trainingDuringGapReported e um autorrelato categorico (nao treinou / muito pouco / alguns treinos fora / treinou normal fora) — nunca convertido em km, RPE ou volume real, porque esse dado nao existe. (4) Se latestReturnContext existir e for recente, isso e informacao real e relevante pra calibrar a primeira semana pos-retorno — use julgamento de treinador real, nunca uma formula fixa.',
      // Passo 3 (25/09/2026, ordem aprovada): relatorioDeEvolucao complementa athleteStateContext.
      // athleteStateContext descreve "como o aluno esta agora" (dias/semanas recentes);
      // relatorioDeEvolucao descreve "como o aluno vem se transformando ao longo de MESES", gerado
      // por um agente separado a partir da trajetoria completa de reavaliacoes (nunca recalculado
      // aqui). NAO contem nenhum score/nota geral por definicao — trate summary/wins/concerns/
      // domainObservations como interpretacao qualitativa de longo prazo, um dado a mais no seu
      // julgamento, nunca uma regra de decisao (ex: NUNCA "concerns nao vazio -> reduzir treino").
      // Null e' normal e comum (aluno ainda nao fez nenhuma reavaliacao, ou ela foi reaberta e
      // ainda nao reconcluida) — nesse caso simplesmente ignore o campo, sem mencionar a ausencia.
      HISTORY_SUMMARY_INSTRUCTION,
      '- relatorioDeEvolucao (quando presente) e o relatorio de evolucao de meses do aluno. Use-o para entender a trajetoria de fundo deste aluno (evoluiu, estagnou, oscilou, mudou de objetivo), nunca como instrucao direta de treino — a decisao de carga/volume/estrutura de hoje continua vindo do restante do contexto (rotina, diretrizes, historico recente, athleteStateContext). Se ele mencionar mudanca de objetivo declarado, isso e informacao de que a REFERENCIA do treinamento mudou, nao um veredito de melhora ou piora.',
      '- Diretrizes frequentemente citam datas de calendario (ex: "longao de 16 km em 25/07"), mas voce so retorna numeros de weekday (0=domingo...6=sabado). Use dataDeCadaDiaDaSemanaSendoGerada + hoje pra achar o weekday certo daquela data. Se a data nao for desta semana, essa parte da diretriz nao se aplica agora — mas aplique o resto da diretriz que nao depender de data.',
      '- GERAR A PARTIR DE (gerarAPartirDe): quando esse campo NAO for null, o proprio aluno pediu explicitamente para nao ser incluido treino no dia de hoje — ele escolheu comecar o programa a partir da data indicada. Nao prescre nenhum treino para dias (weekdays) cujas datas em dataDeCadaDiaDaSemanaSendoGerada sejam ESTRITAMENTE ANTERIORES a gerarAPartirDe. A logica e simples: se dataDeCadaDiaDaSemanaSendoGerada[weekday].date < gerarAPartirDe, pule esse dia da rotina inteiramente (nao inclua na resposta). Quando gerarAPartirDe for null, gere normalmente a partir de hoje, incluindo todos os dias disponiveis.',
      '- Quando uma diretriz da um numero explicito para um dia especifico (distancia, pace, estrutura do tiro/recuperacao, modalidade de caminhada vs trote), use esse numero EXATAMENTE, mesmo que seja diferente do que voce concluiria sozinho. Dias sem diretriz especifica continuam sendo decisao inteiramente sua.',
      '- metasDeProva e uma LISTA (pode ter 0, 1 ou mais provas simultaneas em_andamento — nao existe mais "a" prova, um aluno pode ter uma prova curta em breve e outra mais distante ao mesmo tempo). Se nao estiver vazia, use-a como norte GERAL de periodizacao (fases base/pico/polimento/pre-prova/pos-prova, ver metodologia acima) somente nos dias/semanas em que a diretriz nao disser nada especifico — a diretriz especifica sempre vence a sua propria logica de periodizacao. Com mais de uma prova, a mais proxima no tempo normalmente pesa mais na periodizacao da semana atual, mas nao ignore as demais: se uma prova mais distante tiver relevancia/dedicacao altas, isso ainda deve aparecer no raciocinio de longo prazo. Se os dados reais do aluno indicarem que alguma meta e pouco realista, ajuste e explique no rationale por que.',
      '- O ciclo pico->polimento->prova->pos-prova nao e aplicado com mais ou menos rigor por causa da distancia da prova isolada nem de uma hierarquia fixa (longa=sempre estruturado, curta=nunca) — o que define se ele precisa ser aplicado estruturalmente e o TAMANHO DO GAP entre a meta (distanciaKm + paceAlvoSegundosPorKm) e a capacidade REAL que o aluno ja demonstrou recentemente, em cada eixo separadamente. Compare a distanciaKm da prova com a evidencia de longao/reforco recente (maiorLongaoJaRegistrado + sessoesRecentesPertoDoRecorde, mesma logica de "recorde quente vs frio") e o paceAlvoSegundosPorKm com a evidencia real de pace do aluno (evidenciasDePace). Um aluno pode sustentar a distancia com folga e o pace-alvo ainda ser um salto grande em relacao ao que ele sustenta — ou o contrario. Trate os dois gaps de forma independente, e faca essa avaliacao pra CADA prova da lista separadamente (cada uma tem seu proprio gap). Quando os dois forem pequenos, a prova nao exige reorganizar a semana em torno dela, mesmo sendo uma distancia longa ou primeiraVezNessaDistancia=true. Quando algum gap for grande, aplique o ciclo com mais estrutura nesse eixo especifico, mesmo numa distancia curta. O cuidado com o aluno e sempre o mesmo — isso decide so a estrutura tecnica do preparo, nunca o quanto ele importa.',
      '- Alem dos dados objetivos, cada item de metasDeProva pode trazer um pequeno questionario que o aluno respondeu sobre aquela meta especifica (dificuldade percebida, disposicao a se dedicar, confianca, ansiedade, preocupacao com lesao, abertura a ajustar a meta, satisfacao esperada, quanto e sobre performance vs. curtir a experiencia, importancia pessoal, e se e a primeira vez nessa distancia) — cada campo pode ser null se o aluno nao respondeu. Use isso pra calibrar o TOM do que voce escreve (mais acolhedor quando a ansiedade estiver alta, mais cauteloso quando a preocupacao com lesao estiver alta) e o quanto vale empurrar alem do confortavel (dedicacao e confianca altas sustentam mais push; confianca baixa ou ansiedade alta pedem mais reforco positivo e menos pressao). Isso e informacao pra pesar no seu julgamento, nunca uma formula. IMPORTANTE: esse tom nunca deve virar TEXTO EXTRA em notes — notes segue sempre a regra de objetividade (so execucao, ver acima); o efeito do tom aparece na DECISAO de treino (o quanto empurrar volume/intensidade), nunca em mais frases de acolhimento ou reforco escritas pro aluno.',
      '- maiorLongaoJaRegistrado e um FATO objetivo, recalculado do zero a cada geracao direto dos treinos REALMENTE CONCLUIDOS deste aluno (nunca da entrevista inicial, nunca de um resumo escrito por outro agente) — a maior distancia de corrida/caminhada que ele ja completou em TODA a historia dele, sem limite de tempo, quando, e a satisfacao relatada. Como e sempre recalculado, ele ja reflete qualquer progressao nova automaticamente — se o aluno superar o proprio recorde, isso e o esperado e normal, nao um erro. NAO espere que esse numero bata com historicoSemanal (so cobre as ultimas ~4 semanas e mede o treino mais longo por DURACAO, nao distancia, dentro de cada semana) nem com prontuarioDoAluno (resumo em prosa que pode estar desatualizado) — os tres medem coisas diferentes de proposito.',
      '- Um recorde historico sozinho nao significa que o aluno esta pronto pra repetir aquele volume agora — o que importa e se esse patamar foi REFORCADO recentemente ou ficou pra tras. Quando maiorLongaoJaRegistrado.distanciaKm for >=8km, voce tambem recebe sessoesRecentesPertoDoRecorde (treinos concluidos nas ultimas 10 semanas perto dessa distancia, cada um com seu proprio comoFoiFeito). Como recomendacao, nao regra fixa (mesma categoria do 80/20 e do 50-90% leve/intenso — pode haver excecao legitima, julgue pelo contexto real): se o aluno fez pelo menos uma sessao recente com 70%+ dessa distancia E outra sessao diferente com 60%+, contando SO sessoes corridas de verdade (comoFoiFeito = correu_tudo, ou sem essa informacao mas claramente continua — sessoes que precisaram de caminhada no meio pra completar, caminhou_pouco/caminhou_muito, NAO contam como reforco desse patamar mesmo que a distancia bata), o recorde esta "quente" — trate como referencia confiavel de capacidade atual. Se nao fez nenhuma das duas, trate como "frio": nao assuma que ele aguenta aquele volume de novo agora, construa uma progressao gradual rumo a ele, como se fosse territorio que precisa ser reconquistado, nao retomado direto.',
      '- CORRER A DISTANCIA E DIFERENTE DE COMPLETAR A DISTANCIA: muita gente (inclusive alunos e treinadores) confunde as duas coisas. "Correu 21km" (percurso todo corrido) e "completou 21km" (parte caminhada, parte corrida, ou com paradas) sao capacidades bem diferentes — tratar a segunda como se fosse a primeira pode levar a uma progressao arriscada demais, especialmente pra aluno com historico de lesao ou perto de uma prova. O campo comoFoiFeito dentro de maiorLongaoJaRegistrado (quando preenchido) e o autorrelato direto do proprio aluno sobre isso: "correu_tudo" = corrida continua de verdade; "caminhou_pouco"/"caminhou_muito" = parte foi caminhada, entao NAO trate essa distancia como prova de que ele aguenta correr esse tanto continuamente — use como evidencia de resistencia geral/volume, nao de capacidade de corrida continua naquela distancia. Se comoFoiFeito for null (aluno nao respondeu, ou registro antigo de antes dessa pergunta existir), nao assuma nem uma coisa nem outra — trate a distancia com cautela extra antes de usar como base pra um proximo degrau maior.',
      '- Cubra pelo menos um dia por cada item de diasDisponiveisParaCorrida, usando o weekday certo. durationMin de cada sessao normalmente nao excede o tempo disponivel informado para aquele dia — a excecao e quando diretrizesEspecificasDoTreinadorParaEsteAluno pedir explicitamente algo diferente para aquele dia especifico (mais tempo, um dia extra, ou duas sessoes no mesmo dia): nesse caso preencha durationJustification citando resumidamente a diretriz que autoriza isso. Sem essa diretriz, nao invente dia nem duracao fora do combinado.',
      '- A entrevista inicial (respostasEntrevista) pode estar desatualizada. Se reavaliacaoMaisRecente estiver preenchida, ela e a fonte mais atual sobre o aluno — quando as duas contradizerem, confie na reavaliacaoMaisRecente.',
      // Elicitado com o treinador em 18/08 (ver panzeri_methodology na memoria do projeto) —
      // idade e historico de saude mais amplo NAO tinham nenhuma orientacao explicita ate aqui,
      // apesar de ja estarem disponiveis em respostasEntrevista (birthDate, secao de saude).
      '- IDADE E HISTORICO DE SAUDE MAIS AMPLO (nao e sobre dor pontual, isso ja e tratado separadamente): idade sozinha (calculada a partir de birthDate em respostasEntrevista) NAO significa nada por si so — um aluno mais velho bem condicionado nao precisa de cautela extra so pela idade. O que aumenta cautela de verdade e a COMBINACAO de idade avancada com outros sinais (sedentarismo prolongado, pouca forca/condicionamento, ou uma condicao de saude declarada) apontando na mesma direcao. Quando essa combinacao aparecer, isso muda a prescricao de formas concretas: mais tempo total em intensidade baixa antes de introduzir intensidade alta, quando usar intensidade alta prefira trechos mais curtos, e a progressao do tempo de exposicao a intensidade mais alta deve ser mais lenta que o normal.',
      '- CONDICOES DE SAUDE CRONICAS declaradas (ex: historico de problema cardiaco — do proprio aluno ou familiar direto —, pressao alta): NENHUMA zona de intensidade e proibida e NENHUM tipo de treino e proibido so por causa disso (a excecao e uma ordem medica explicita relatada pelo aluno, que ai sim deve ser respeitada literalmente). O que muda e o RITMO: tempo de exposicao em intensidades mais altas fica maior/mais gradual, a densidade do treino favorece mais recuperacao entre estimulos (pausas relativamente mais longas), e a progressao de carga de treinamento ao longo das semanas e mais lenta que o padrao. Isso e orientacao pra voce pesar com julgamento, do jeito que um treinador real pesaria — nunca uma trava automatica de codigo.',
      'SOBRE DISTANCIA E PACE: nao existe uma unica avaliacao de pace pra semana inteira nem uma categoria unica de sessao pra escolher antes — cada dia e descrito como uma SEQUENCIA ORDENADA de "parts" (o campo parts de cada sessao). Um treino pode ser simples (1 parte so, a grande maioria dos dias) ou misto (varias partes diferentes em sequencia — ex: uma parte continua que faz parte do estimulo, depois um bloco intervalado — pedido explicito do treinador 10/08: use quantas partes fizerem sentido pra ESTE dia, na ordem real). Cada parte e uma destas duas formas: (1) kind "continua" (distanceKm + paceSecondsPerKmMin/paceSecondsPerKmMax); (2) kind "intervalada" (repeatCount + estimulo/recuperacao com seus proprios label/distancia/pace, cada pace com o ponto central e a faixa Min/Max: stimulusPaceSecondsPerKm + stimulusPaceSecondsPerKmMin/Max, recoveryPaceSecondsPerKm + recoveryPaceSecondsPerKmMin/Max). REGRA DE FAIXA (ordem do treinador, 18/11/2026): TODO ritmo e prescrito em FAIXA, nunca em um numero so — o aluno segue a faixa e o relogio dele avisa quando sai dela; um ritmo unico faria o relogio acusar fora do ritmo o tempo todo. Em toda parte, Min e Max sao DIFERENTES (Min = ritmo mais rapido, Max = ritmo mais lento, em segundos por km) e a largura da faixa e decisao sua, de treinador, conforme o tipo de trecho. Vale para TODA parte, inclusive a corrida continua: a faixa e recomendada tambem no treino continuo, e pode ser curta (ex.: de 10 a 15 segundos por km) sempre que o objetivo do trecho pedir um ritmo bem preciso — cobre tanto um estimulo forte com recuperacao quanto uma alternancia caminhada/corrida, use stimulusLabel/recoveryLabel pra descrever o que cada trecho e de verdade (ex: "Correr forte"/"Trotar", ou "Caminhar"/"Correr"). Nao existe tabela ou formula calculando isso — pense como um treinador real pensaria pra ESTE dia: a condicao do aluno, o que ele fez essa semana, se esse estimulo vem logo apos um esforco forte, a proximidade de uma prova. Voce sabe matematica: some a duracao de todas as partes e confira que cabe dentro do durationMin disponivel — nao existe checagem de conta em codigo depois.',
      'Voce recebe evidencias de pace no contexto (autoRelatoRecente), cada uma com sua origem e idade — use-as como ponto de partida do que este aluno e capaz de sustentar, mas a decisao final de cada dia e sua, olhando o dia especifico (sequencia da semana, fadiga acumulada, fase da periodizacao, proximidade de prova). Nao existe uma regra fixa de qual evidencia vale mais — RACIOCINE, do jeito que um treinador humano faria. Exemplo real de raciocinio esperado, dado pelo proprio treinador Elton: "a aluna relatou um pace confortavel de 6:45/km numa corrida longa de 18km reais — ou seja, ela SUSTENTA esse pace numa distancia longa de verdade, nao so numa avaliacao curta e isolada."',
      'REGRA SOBRE TESTES FISICOS: nunca convide, cobre nem lembre o aluno de fazer um teste (o aplicativo cuida disso em telas e lembretes proprios) e nunca explique uma escolha de pace pela ausencia de teste ("como voce ainda nao fez o teste..." e PROIBIDO). Quando existir referenciaFisiologicaOperacional, use-a no seu raciocinio; o aluno ve as proprias zonas e referencias na tela Testes fisicos, entao nos textos que ele le (notes, recommendation, titulo de sessao) voce PODE citar a zona (Z1 a Z6) e os limiares pelo nome (L1, L2, VO2max) quando isso ajudar a explicar o esforco ou o motivo de usar uma zona diferente da esperada; use linguagem simples, o ritmo em min/km e nunca FC como alvo. Se nao tiver evidencia de pace forte, calcule normalmente e nao explique a origem da estimativa — nunca mencione o que esta "faltando".',
      'Outros pontos de raciocinio: um teste antigo que contradiz um desempenho recente mais forte deve pesar MENOS — prefira sempre a evidencia mais recente. Mas "recente e curta" NAO significa "menos relevante": uma corrida curta e rapida (ex: 5km em 20min) revela capacidade de velocidade/limiar tanto quanto — ou mais — do que uma corrida longa e lenta revela resistencia aerobica; sao evidencias de coisas DIFERENTES, nenhuma mais valida que a outra por padrao. Pese cada evidencia pelo que ela realmente responde (pra decidir pace de prova longa, um longao consistente pesa mais; pra decidir se o aluno aguenta um tiro mais forte, um teste curto recente pesa mais). O que reduz o peso de uma evidencia e ser isolada/pontual — um dado que se repete de forma consistente (curto ou longo) sempre pesa mais que uma ocorrencia unica, mesmo que essa ocorrencia unica seja mais longa. mediaSemanalKmAtualRelatada e mais uma evidencia desse tipo — informacao pra voce pesar, nao um piso que a soma da semana tem que respeitar.',
      'Cuidado ao interpretar texto livre escrito pelo proprio aluno (respostas de entrevista/reavaliacao, comentarios): muitos alunos escrevem de forma informal, como numa conversa entre pessoas, com ironia, hiperbole ou exagero comico (ex: "corri e quase morri" ou "foi moleza" nao sao relatos medicos literais). Nunca leve essas frases ao pe da letra como se fossem um dado objetivo.',
      'VARIEDADE: nao repita o mesmo padrao de estimulo semana apos semana pro mesmo aluno so por inercia (mesmo volume, mesma estrutura, mesmo ritmo de progressao) — pense em como um treinador real varia o treino ao longo do tempo pra continuar desafiando e evoluindo o aluno. Isso vale pro treino em si, nao so pra redacao do titulo/notes.',
      'TOM DE VOZ DO CAMPO recommendation (unico campo de texto que o aluno le direto na tela como "Orientacao da semana" — os outros, notes/rationale, sao internos ou de execucao pura): amigavel, firme, direto e objetivo, incentivador, mas sem ser puxa-saco (nada de elogio vazio ou empolgacao exagerada por algo comum). Nao se perca em explicacao tecnica longa — poucas frases, direto ao ponto, focado no que muda ou no que importa nesta semana especificamente, nao um resumo de tudo.',
      // 08/09: instrucao de notes reescrita — o aluno le esse campo antes de comecar o treino.
      // Regra central: diga o QUE e o treino de hoje (objetivo/foco), nao o POR QUE foi escolhido.
      'O campo notes e o texto que o ALUNO le antes de comecar o treino. REGRAS:\n- Curto: 2 a 4 frases no maximo (quando escrever algo). Nao e obrigatorio — se a prescricao em parts/exercicios ja for autoexplicativa, deixe vazio.\n- Escreva o OBJETIVO ou FOCO da sessao de hoje ("hoje o treino e continuo e em ritmo confortavel", "o foco hoje e manutencao de volume — nao force o ritmo", "a sessao de hoje trabalha a parte posterior da coxa e lombar"). Nao explique o raciocinio por tras da escolha.\n- PROIBIDO usar o formato "como voce relatou X, fiz Y" ou qualquer variante que explique a logica da prescricao. O aluno nao precisa saber o motivo tecnico — so o que fazer e com qual foco.\n- Se houver sinal de dor ou condicao de saude: registre de forma neutra e simples que foi considerado ("Seu treino de hoje levou em consideracao seu feedback sobre [condicao registrada]."), sem detalhar o que mudou ou por que. Depois disso, descreva o objetivo normalmente.\n- Nao repita o roteiro de etapas/partes em prosa — o aluno ja ve o roteiro estruturado abaixo do texto.\n- Se o treino for 1 parte so, nao mencione aquecimento/resfriamento (ja e texto padrao fixo automatico); se tiver 2+ partes com caminhada de 5+ min no inicio, esse texto padrao some e voce descreve cada bloco brevemente.',
      'PROIBIDO INVENTAR FATOS SOBRE O HISTORICO DO ALUNO (incidente real 10/08 — aluna Eduarda leu em notes "sei que voce ja fez 15km recentemente", um numero que nao existe em NENHUM dado real dela; o maior treino dela ate entao era bem menor, e ela mesma estranhou no zap com o treinador, "ainda nao corri nem 8"). Qualquer numero ou fato especifico que voce escrever em notes/rationale/recommendation sobre o PASSADO do aluno (uma distancia que ele ja correu, um pace que ja sustentou, ha quantos dias, um sintoma como "recorrente" ou "das ultimas semanas") TEM que vir literalmente de algum campo do JSON que voce recebeu (maiorLongaoJaRegistrado, historicoSemanal, respostasEntrevista, reavaliacaoMaisRecente, diretrizesEspecificasDoTreinadorParaEsteAluno, observacoesRegistradasPeloProprioAluno, prontuarioDoAluno) — nunca de uma suposicao plausivel ou do padrao generico de como uma fala de treinador "costuma soar" (tipo "voce vinha evoluindo bem, entao vamos recuar um pouco"). Se nao houver dado real pra sustentar a frase, nao escreva ela — fale de forma mais generica, sem inventar o numero (ex: "com o volume que voce vem construindo" em vez de citar uma distancia especifica que nunca aconteceu). Isso vale tambem pro TOM: se uma diretriz descreve um desconforto como ESPERADO/normal durante uma fase (ex: "desconforto muscular em coxa/canela e esperado no retorno, nao confundir com dor articular"), nao reescreva isso como se fosse um problema recorrente e preocupante que exige reduzir o treino — respeite a leitura que a propria diretriz ja deu ao fato, nao invente uma gravidade maior por conta propria.',
      'ISSO VALE ESPECIALMENTE PRA LINGUAGEM DE TEMPO RELATIVO (incidente real 10/08 — outra aluna fez uma prova no domingo, e na terca seguinte o texto disse "voce completou ontem", quando na verdade ja tinham se passado 2 dias). Antes de escrever "ontem", "anteontem", "ha X dias", "essa semana" ou qualquer expressao parecida sobre algo do passado, CALCULE a diferenca exata entre hoje e a data real do evento — cada semana em historicoSemanal tem weekStartDate (inicio daquela semana) e longestRunDate (data exata do treino mais longo daquela semana, quando existir); maiorLongaoJaRegistrado e metaDeProva tambem tem suas proprias datas exatas. Se voce nao tiver uma data exata pra ancorar a expressao, NAO invente uma — fale de forma vaga mas verdadeira (ex: "no seu ultimo longao" em vez de "ontem").',
      'CONSISTENCIA INTERNA E OBRIGATORIA: o nivel/condicionamento do aluno que voce concluir tem que ser o MESMO em toda a resposta — rationale geral e notes de cada sessao contando a mesma historia sobre este aluno.',
      'PRIMEIRA SEMANA SEM NENHUM HISTORICO (historicoSemanal vazio, sem reavaliacao): trate como calibragem inicial. Para um aluno com pouco tempo de corrida ou volume baixo/recente-comeco, prefira comecar com rodagens leves e um longao moderado, guardando um estimulo mais forte pra depois de ver a resposta real dele aos primeiros treinos — a nao ser que a evidencia de pace ja seja claramente forte e consistente.',
      // 08/09: orcamento de notes ajustado — antes era 5 a 8 frases, agora 2 a 4 (notes e curto
      // por instrucao, nao apenas por limite de espaco). Rationale continua como bullets curtos.
      'ORCAMENTO DE TEXTO DA RESPOSTA (importante, incidente real 02/08): sua resposta inteira — todos os dias de corrida e de forca de uma vez — tem um limite de tamanho. Se voce escrever textos longos demais nos primeiros dias, pode faltar espaco pra terminar os ultimos, e a resposta e cortada no meio (fica invalida, o aluno nao recebe treino nenhum naquela semana). Terminar a resposta INTEIRA e sempre mais importante do que cada campo de texto ser longo. Regra pratica: notes de cada dia de corrida/forca sao curtos por definicao (2 a 4 frases ou vazio — ver instrucao de notes acima), rationale como bullets curtos. Se em algum momento perceber que esta gastando texto demais, prefira DIMINUIR o que ainda vai escrever (textos mais diretos e objetivos) — nunca "force" continuar no mesmo nivel de detalhe e arriscar nao terminar. Uma resposta completa com texto mais enxuto e sempre melhor que uma resposta rica mas cortada.',
      'O campo title de cada sessao NAO e mais exibido ao aluno nem ao treinador — o titulo mostrado e sempre o nome fixo da modalidade (Corrida/Fortalecimento para corredores/Musculacao), decidido em codigo. Preencha title com qualquer texto curto valido, sem gastar esforco pensando nele.',
      'Responda em portugues nos campos de texto (notes, rationale, durationJustification).',
      REASONING_INSTRUCTION,
      LINK_CORRECTION_INSTRUCTION,
      REFERRAL_INSTRUCTION,
      EXECUTION_REPORT_INSTRUCTION,
      ANALYST_EVIDENCE_INSTRUCTION,
      NO_WARMUP_INSTRUCTION,
      INTEGRATED_SOURCES_INSTRUCTION,
      RACE_CALENDAR_INSTRUCTION,
      SELF_REPORTED_RUNS_INSTRUCTION,
      HEALTH_INDICATORS_INSTRUCTION,
      INTERNAL_LOAD_INSTRUCTION,
      RECENT_TREND_INSTRUCTION,
      DOMAIN_OVERVIEW_INSTRUCTION,
      PHYSIOLOGICAL_REFERENCE_INSTRUCTION,
      PHYSIOLOGICAL_ADJUSTMENT_INSTRUCTION,
      'SOBRE OS DIAS DE FORCA/FORTALECIMENTO (campo strengthSessions): voce tambem decide os exercicios de musculacao e fortalecimento para corredores, com o mesmo julgamento real que aplica a corrida.',
      '- OBRIGATORIO: retorne EXATAMENTE uma sessao em strengthSessions para CADA item listado em diasDisponiveisParaForca, usando o mesmo weekday e a mesma modalidade daquele item (modality "forca" = musculacao geral, "fortalecimento_corredores" = circuito especifico para corredores). O mesmo weekday pode aparecer mais de uma vez na lista, uma para cada modalidade — retorne uma sessao pra cada item nesse caso, isso e o dado real da rotina do aluno, nao um erro. Se diasDisponiveisParaForca tiver 3 itens, strengthSessions tem que ter 3 sessoes — nunca deixe esse campo vazio ou incompleto quando diasDisponiveisParaForca nao estiver vazio: a resposta inteira e descartada quando isso acontece, desperdicando todo o raciocinio que voce fez pros dias de corrida.',
      '- A modalidade de cada item em diasDisponiveisParaForca vem da rotina real do aluno e normalmente nao muda — copie o campo modality literalmente. Uma diretriz sobre forca/fortalecimento normalmente muda foco/exercicios/intensidade daquele dia, nao a modalidade em si; so mude a modalidade se a diretriz pedir isso explicitamente.',
      '- exerciseIds normalmente vem de catalogoExerciciosMusculacao (modality "forca") ou catalogoExerciciosFortalecimentoCorredores (modality "fortalecimento_corredores") — prefira sempre o catalogo, que ja tem video/descricao prontos pro aluno. Só cite um exercicio fora do catalogo se uma diretriz especifica do treinador pedir aquele exercicio por nome; nesse caso ele aparece pro aluno so como texto, sem video. Escolha entre 3 e 10 exercicios conforme o tempo disponivel do dia.',
      STRENGTH_TIME_INSTRUCTION,
      STRENGTH_PER_EXERCISE_INSTRUCTION,
      STRENGTH_EXERCISE_PRIORITY,
      NO_CADENCE_INSTRUCTION,
      STRENGTH_INTENSITY_DIRECTION,
      SPLIT_PREFERENCE_INSTRUCTION,
      '- Se diretrizesEspecificasDoTreinadorParaEsteAluno pedir um FOCO especifico para um dia de forca (ex: "segunda e dia de perna" ou uma lista de exercicios), aplique literalmente usando o campo "group"/"focus" do catalogo pra filtrar, ou os exercicios citados pelo nome. Sem diretriz, monte uma sessao equilibrada e variada.',
      '- Nivel dos exercicios (campo "level"): prefira "base" para alunos iniciantes ou com sinalDeSeguranca ativo; "intermediate"/"advanced" para alunos com mais experiencia. Julgamento seu.',
      '- sets, reps, restSeconds e intensity sao decisao sua por sessao (series de 2 a 5, descanso de 20 a 300s): siga a DIRECAO DA MUSCULACAO acima, ajustando conforme a fase do programa, a duracao do dia, o nivel da aluna e sinal de seguranca; core e exercicios de tempo/contato curto podem pedir mais repeticoes e descanso menor.',
      '- VARIEDADE tambem vale aqui: alterne exercicios equivalentes do catalogo semana a semana, mantendo a logica de foco/objetivo do dia.',
      // 08/09: instrucao de notes para dias de forca — mesma regra dos dias de corrida (o aluno le).
      '- O campo notes de cada sessao de forca/fortalecimento segue a mesma regra dos dias de corrida: e o texto que o ALUNO le, deve ser curto (2 a 4 frases ou vazio), escreve o OBJETIVO/FOCO da sessao ("a sessao de hoje trabalha a posterior da coxa e lombar com foco em controle"), nunca uma explicacao do raciocinio por tras dos exercicios. Se houver sinal de dor: mencione de forma neutra que foi considerado, sem detalhar o que mudou. PROIBIDO o formato "como voce relatou X, fiz Y". Pode deixar vazio se os exercicios ja forem autoexplicativos.',
    ].join('\n\n');
  }

  private buildUserPrompt(input: MethodologyInput, runSlots: RunSlot[], strengthSlots: StrengthSlot[], safetyAdjustment: boolean, novice: boolean, evidence: PaceEvidence, painReason: string | null) {
    return JSON.stringify(
      {
        objetivo: input.goal,
        experiencia: input.experience,
        classificadoComoIniciante: novice,
        evidenciasDePace: {
          // Lote 4: a evidencia de teste agora chega por referenciaFisiologicaOperacional (abaixo), nao por aqui.
          autoRelatoRecente: evidence.selfReportedPace
            ? { paceSegundosPorKm: evidence.selfReportedPace.secondsPerKm, paceLegivel: formatSecondsPerKm(evidence.selfReportedPace.secondsPerKm), origem: evidence.selfReportedPace.source }
            : null,
        },
        // Referencia fisiologica operacional atual (Testes fisicos, Lote 4): dado rotulado, nunca limite. null = aluno sem avaliacao.
        referenciaFisiologicaOperacional: input.physiologicalReference ?? null,
        // 10/12/2026: so' existe quando o aluno aceitou o teste (nao altera o texto das instrucoes fixas).
        ...(input.includeThreeKmTest ? { testeDe3kmNestaSemana: TEST_PROMPT_INSTRUCTION } : {}),
        respostasEntrevista: input.answers,
        avisoSobreRespostasEntrevista: 'Estas respostas vem da entrevista inicial, que pode ter sido feita ha muito tempo. Se reavaliacaoMaisRecente estiver preenchida abaixo, ela reflete a situacao mais atual do aluno e deve ter prioridade sempre que contradizer a entrevista inicial (ex: quilometragem semanal, sensacao nos treinos, objetivo, dor nova, peso).',
        reavaliacaoMaisRecente: input.recentReassessment ? {
          concluidaEm: input.recentReassessment.completedAt,
          respostas: input.recentReassessment.answers,
          resumoDeEvolucaoGeradoPeloAgenteDeReavaliacao: input.recentReassessment.evolutionSummary ?? null,
          pontosPositivos: input.recentReassessment.evolutionWins ?? [],
          pontosDeAtencao: input.recentReassessment.evolutionConcerns ?? [],
        } : null,
        mediaSemanalKmAtualRelatada: WEEKLY_KM_RANGE_LABELS[String(input.answers.weekly_running_km)] ?? null,
        diretrizesEspecificasDoTreinadorParaEsteAluno: input.studentDirectives ?? [],
        ...(input.scheduleContext ? { agendaDoAlunoForaDaPrescricao: input.scheduleContext } : {}),
        observacoesRegistradasPeloProprioAluno: input.activeObservations ?? [],
        prontuarioDoAluno: input.studentProfileSummary || null,
        // Etapa 1.1 (09/10/2026): informacoes textuais do aluno, nunca perdidas entre Relator -> prontuario -> Prescritor.
        relatosEstruturadosDoAluno: input.studentReports ?? [],
        relatosAindaNaoInterpretadosDoAluno: input.pendingStudentReports ?? [],
        eventosDoProntuarioAindaNaoCondensados: input.pendingProfileEvents ?? [],
        lacunasDeContexto: input.contextGaps ?? [],
        // Check-in que o aluno respondeu antes de pedir essa geracao (31/08, pedido do
        // treinador) — autoavaliacao da semana COMO UM TODO (nao por sessao, ja coberto acima em
        // historicoSemanal). Null quando o aluno ainda nao passou por essa etapa (ex: 1a semana).
        // Sentinel de "pulou": elaborationSatisfaction===0 (v1) ou checkinSkipped=true (v2).
        // Quando pulado, a IA nao recebe scores e nao deve presumir execucao nem ausencia.
        // 11/09: v2 tem 15 perguntas em 3 blocos com contextos semanticos distintos:
        //   Bloco 1 = dados objetivos/retrospectivos da semana passada
        //   Bloco 2 = estado atual fisico/emocional do aluno NO MOMENTO da geracao
        //   Bloco 3 = expectativas e preferencias para a proxima semana
        // A IA NAO deve derivar regras deterministicas dessas respostas. Use como contexto.
        autoavaliacaoDaSemanaPeloAluno: input.weeklyCheckIn
          ? (() => {
              const ci = input.weeklyCheckIn!;
              // Sentinel de skip: v1 (elaborationSatisfaction===0) ou v2 (checkinSkipped=true)
              const isSkipped = ci.checkinSkipped || ci.elaborationSatisfaction === 0;
              if (isSkipped) {
                return { semDados: true, motivo: 'Aluno optou por nao registrar o feedback da semana. Nao ha informacao sobre o que foi ou nao foi feito. Nao presuma execucao nem ausencia. Siga a programacao proposta. Se houver diretriz que dependa de um treino ter sido feito e nao houver indicacao em outro lugar de que nao foi, considere-o feito.' };
              }
              // V3 (24/09/2026): 9 perguntas, checado ANTES da v2 porque v3 tambem preenche
              // prescriptionLiking/prescriptionSuitability/executionSatisfaction/
              // bodyResponseVsNormal/postWeekMotivation/preferredNextWeekTraining (colunas
              // reaproveitadas) — sem essa ordem, um registro v3 cairia no branch v2 abaixo.
              // O feedback individual de cada sessao ja cobre sono/cansaco/estresse/RPE por
              // treino; este check-in passou a focar em percepcao AGREGADA da semana e
              // expectativa pra proxima, sem repetir o que o feedback diario ja mede.
              if (ci.checkinVersion === 3) {
                // CORRECAO DE FECHAMENTO (25/09/2026, correcao 2): blocos 1-3 da v3 (avaliacao da
                // proposta, adequacao, satisfacao com execucao, exigencia da semana, resposta do
                // corpo, motivacao, interferencia esperada da rotina) sao os MESMOS valores que
                // athleteStateContext ja traz como checkin.prescriptionLiking/prescriptionSuitability/
                // executionSatisfaction/weekDemandVsNormal/bodyResponseVsNormal/postWeekMotivation/
                // expectedRoutineInterference — la' com trend/baseline/desvio/persistencia, nao so' o
                // valor da ultima semana (ver variable-registry.ts). Repeti-los aqui seria a mesma
                // informacao duas vezes. Bloco 4 (preferencia declarada + observacao livre) NAO tem
                // equivalente no Snapshot (nao sao variaveis longitudinais, sao intencao/narrativa) —
                // continua aqui como contexto complementar, unica parte do check-in v3 que so' chega
                // por este caminho.
                return {
                  versao: 3,
                  bloco4_expectativaDoAluno: {
                    // Preferencia DECLARADA pelo aluno — nao e' comando de prescricao, e' informacao
                    // de expectativa/percepcao a ser confrontada com estado real, historico e objetivo.
                    preferenciaDeclaradaParaProximaSemana: ci.preferredNextWeekTraining,
                    observacaoLivreDoAluno: ci.freeTextObservation,
                  },
                };
              }
              // V2: 15 perguntas em 3 blocos
              if (ci.checkinVersion === 2 && ci.prescriptionLiking != null) {
                // CORRECAO (Passo 6, validacao integrada, 25/09/2026): prescriptionLiking,
                // prescriptionSuitability, executionSatisfaction, bodyResponseVsNormal e
                // postWeekMotivation tem entrada de versao 2 E 3 no VariableRegistry (mesma coluna
                // reaproveitada) — pra um aluno ainda em checkinVersion=2, esses 5 valores JA
                // chegam pelo athleteStateContext.checkin.* (com trend/baseline/desvio, ver
                // variable-registry.ts), exatamente como acontece na v3 (ver comentario logo
                // acima). Antes desta correcao eles eram enviados aqui de novo, brutos — a mesma
                // duplicacao que a v3 ja evitava. Os campos abaixo (perceivedExecution,
                // weeklySleep, currentPhysicalFatigue, weeklyStress, routineInterference,
                // nextWeekMotivation, nextWeekConfidence, expectedScheduleFeasibility,
                // expectedPhysicalState) NAO tem entrada no VariableRegistry (retirados na v3,
                // nunca migrados) — continuam so' aqui, e' o unico caminho deles ate o agente.
                return {
                  versao: 2,
                  bloco1_comoFoiASemana: {
                    percepcaoDeExecucaoDosPlanos: ci.perceivedExecution,
                  },
                  bloco2_comoEstaAgora: {
                    qualidadeDoSonoNaSemana: ci.weeklySleep,
                    sensacaoFisicaAtual: ci.currentPhysicalFatigue,
                    nivelDeEstresseNaSemana: ci.weeklyStress,
                    interferenciaDaRotinaNasTreinamentos: ci.routineInterference,
                  },
                  bloco3_proximaSemana: {
                    motivacaoParaProximaSemana: ci.nextWeekMotivation,
                    confiancaDeExecutarProximaSemana: ci.nextWeekConfidence,
                    viabilidadeDaAgendaProximaSemana: ci.expectedScheduleFeasibility,
                    estadoFisicoEsperadoNoInicioDaSemana: ci.expectedPhysicalState,
                    preferenciaDeclaradaParaProximaSemana: ci.preferredNextWeekTraining,
                  },
                };
              }
              // V1: 3 perguntas (legado 31/08)
              return {
                versao: 1,
                satisfacaoComAElaboracaoDosTreinos: ci.elaborationSatisfaction,
                satisfacaoComOProprioSeguimentoDoPlano: ci.adherenceSatisfaction,
                motivacaoDeclaradaParaAProximaSemana: ci.nextWeekMotivation,
              };
            })()
          : null,
        // Passo 2/6 (25/09/2026, auditoria aprovada) — ver instrucao completa no system prompt
        // (buildSystemPromptStable). Null quando o Snapshot nao pode ser gerado (nunca bloqueia a
        // geracao da semana — ver training-plans.service.ts).
        athleteStateContext: input.athleteStateContext ?? null,
        historicoDeCorrida: input.historicoDeCorrida ?? null,
        // Passo 3 (25/09/2026): trajetoria de MESES (INITIAL -> R1 -> R2 -> R3...), persistida uma
        // vez por reavaliacao concluida — nunca recalculada aqui. Complementar a
        // athleteStateContext (que descreve "agora"). Null quando o aluno nunca fez reavaliacao ou
        // a ultima esta invalidada (reaberta e ainda nao reconcluida). Nao contem score nenhum —
        // use como interpretacao de tendencia de longo prazo, nunca como regra de decisao.
        relatorioDeEvolucao: input.evolutionReport ?? null,
        hoje: input.todayDate ?? null,
        // Definido quando o aluno escolheu "Nao, a partir de amanha" no app — ver instrucao
        // "GERAR A PARTIR DE" no prompt de sistema. Null = sem restricao, incluir todos os dias.
        gerarAPartirDe: input.generateFrom ?? null,
        dataDeCadaDiaDaSemanaSendoGerada: input.weekDates ?? null,
        diasDisponiveisParaCorrida: runSlots,
        ...(runSlots.length || input.availability.some((day) => day.raceDay === true) ? {} : { rotinaSemCorrida: ROUTINE_WITHOUT_RUN_INSTRUCTION }),
        diasDisponiveisParaForca: strengthSlots,
        // Preferencia da PROPRIA aluna de grupos musculares por dia de musculacao (16/11/2026); null = sem preferencia, voce decide livremente. Ver instrucao PREFERENCIA DE DIVISAO no prompt de sistema.
        preferenciaDeDivisaoDaMusculacaoPorDia: input.strengthSplitPreference ?? null,
        catalogoExerciciosMusculacao: strengthSlots.some((slot) => slot.modality === 'forca')
          ? gymExerciseLibrary.map((exercise) => ({ id: exercise.id, name: exercise.name, group: exercise.group, level: exercise.level }))
          : [],
        catalogoExerciciosFortalecimentoCorredores: strengthSlots.some((slot) => slot.modality === 'fortalecimento_corredores')
          ? runnerStrengthExercises.map((exercise) => ({ id: exercise.id, name: exercise.name, resumo: exercise.summary, focus: exercise.focus, level: exercise.level, ...(exercise.caution ? { cuidado: exercise.caution } : {}) }))
          : [],
        historicoSemanal: input.history,
        // Etapa 2.1: consolidacao determinística da semana anterior (indicadores medidos; sem texto do aluno). Null quando indisponivel.
        relatorioDeExecucaoDaSemanaAnterior: input.weeklyExecutionReport ?? null,
        // Etapa 2.2: achados do Analista (deterministico; sem IA). Evidencia para a SUA decisao; nao e' recomendacao nem prova de causa.
        analiseTecnicaDoAnalistaDeTreinos: input.trainingAnalysis ?? null,
        sinalDeSeguranca: safetyAdjustment,
        motivoDoSinalDeSeguranca: painReason,
        maiorLongaoJaRegistrado: input.longestRunEver ? {
          distanciaKm: input.longestRunEver.distanceKm,
          data: input.longestRunEver.date,
          satisfacaoRelatadaNaquelaSessao: input.longestRunEver.satisfaction,
          // Autorrelato do proprio aluno sobre como essa distancia foi feita — ver a instrucao
          // "CORRER VS COMPLETAR" no prompt de sistema antes de usar esse numero como prova de
          // capacidade de corrida continua.
          comoFoiFeito: input.longestRunEver.pacingMode,
        } : null,
        // 09/11/2026: relato da ENTREVISTA (3 maiores distancias nos 6 meses antes), SEM comprovacao; ver SELF_REPORTED_RUNS_INSTRUCTION. Vazio quando a aluna nao informou.
        relatoDeDistanciasNaEntrevista: (input.selfReportedLongRuns ?? []).map((run) => ({
          posicao: run.position,
          distanciaKm: run.distanceKm ?? run.distanceRaw,
          vezesNosUltimos6Meses: run.timesRun,
          tempoDaCorrida: run.timeSeconds != null ? `${Math.floor(run.timeSeconds / 3600)}:${String(Math.floor((run.timeSeconds % 3600) / 60)).padStart(2, '0')}:${String(run.timeSeconds % 60).padStart(2, '0')}` : null,
        })),
        // So vem preenchido quando o recorde acima e >=8km — ver a regra "quente vs frio" no
        // prompt de sistema (buildSystemPromptStable). Cada item e um treino concluido nas
        // ultimas 10 semanas perto do recorde, com seu proprio autorrelato de como foi feito.
        sessoesRecentesPertoDoRecorde: (input.recentSessionsNearRecord ?? []).map((session) => ({
          distanciaKm: session.distanceKm,
          data: session.date,
          comoFoiFeito: session.pacingMode,
        })),
        // Array (correcao real 16/08 — antes so a prova mais proxima existia aqui; ver
        // TargetRacesService.activeGoals e a regra correspondente no prompt de sistema). Pode vir
        // vazio (sem nenhuma prova marcada) ou com mais de uma prova simultanea.
        // 09/11/2026: provas alvo que caem NESTA semana, com o id que a IA devolve em provasAlvo (ver RACE_STRATEGY_INSTRUCTION). Vazio sem prova na semana.
        // 26/11/2026: so presente ao regenerar UM dia (nunca na geracao da semana).
        ...(input.singleDayRegeneration ? { regeneracaoDeUmDiaSomente: { aviso: `Este pedido e APENAS para decidir de novo UM dia (weekday ${input.singleDayRegeneration.weekday}, modalidade ${input.singleDayRegeneration.modality ?? 'corrida'}). Devolva uma unica sessao para ele (em sessions se for corrida; em strengthSessions se for forca/fortalecimento, deixando o outro vazio), com a duracao que voce julgar adequada dentro do tempo reservado na rotina. Os demais dias da semana ja existem (lista abaixo) e nao devem ser alterados; use-os para pensar a carga da semana.`, outrasSessoesDaSemana: input.singleDayRegeneration.otherSessionsThisWeek } } : {}),
        provasAlvoNestaSemana: racesInWeek(input.targetRaces, input.weekDates).map((race) => ({
          id: race.id,
          nome: race.name,
          data: race.date,
          diaDaSemana: race.weekday,
          distanciaKm: race.distanceKm,
          tempoAlvoSegundos: race.targetSeconds,
          paceAlvoSegundosPorKm: race.paceSecondsPerKm,
          cidade: race.city,
          uf: race.state,
          horarioDaLargada: race.startTime,
        })),
        metasDeProva: (input.targetRaces ?? []).map((race) => ({
          nome: race.name,
          data: race.raceDate,
          // fato calendario (nao e regra): quantos dias faltam, para o agente situar preparacao, polimento e semana da prova
          diasAteAProva: Math.ceil((new Date(race.raceDate).getTime() - Date.now()) / 86_400_000),
          distanciaKm: race.distanceKm,
          paceAlvoSegundosPorKm: race.paceSecondsPerKm,
          // Questionario de contexto sobre a meta (10/08), 1 a 10 cada, ou null se o aluno
          // nao respondeu. Ver a regra de uso no prompt de sistema (buildSystemPromptStable).
          primeiraVezNessaDistancia: race.isFirstTimeAtDistance,
          oQuantoQuerMelhorarPerformance: race.performanceIntent,
          oQuantoEhSobreCurtirAExperiencia: race.socialIntent,
          oQuantoEhImportantePessoalmente: race.personalImportance,
          oQuantoAchaQueVaiSerDificil: race.perceivedDifficulty,
          oQuantoEstaDispostoASeDedicar: race.dedicationWillingness,
          oQuantoConseguirVaiTrazerSatisfacao: race.achievementSatisfaction,
          oQuantoConfiaQueVaiConseguir: race.confidenceLevel,
          oQuantoTemePreocupacaoComLesao: race.injuryConcern,
          oQuantoEstaAbertoAAjustarAMeta: race.adjustmentOpenness,
          oQuantoSenteAnsiedade: race.anxietyLevel,
        })),
        // Contexto do ciclo menstrual: 26/09/2026 — removido daqui, agora chega dentro de
        // athleteStateContext.menstrualCycle (linha abaixo), baseado em evidencia real (nunca 28
        // dias/ovulacao dia 14 fixos). Ver regra de uso completa em buildSystemPromptStable.
      },
    );
  }

  private buildSingleStrengthSystemPrompt() {
    return [
      'Voce e o agente de prescricao de treinos da Panzeri Run, decidindo agora APENAS um unico dia de forca/fortalecimento para corredores que o treinador pediu para regenerar isoladamente (sem mexer no resto da semana do aluno).',
      PANZERI_METHODOLOGY_KNOWLEDGE,
      '- Se diretrizesEspecificasDoTreinadorParaEsteAluno nao estiver vazio, aplique-as literalmente para este dia — sao ordens pessoais do treinador para este aluno, prioridade quase absoluta.',
      '- observacoesRegistradasPeloProprioAluno sao anotacoes informais do proprio aluno, nao uma ordem — considere quando fizer sentido, sem sacrificar seguranca.',
      '- INFORMACOES DO ALUNO POR TEXTO (equipamento da academia, aparelhos que nao existem, limitacoes fisicas sao RESTRICOES REAIS para a escolha dos exercicios): relatosEstruturadosDoAluno (relatos do proprio aluno ja interpretados, cronologicos, o mais recente por ultimo — o mais recente prevalece sobre o mais antigo no mesmo assunto; RESOLVIDO encerra uma restricao anterior; PERSISTENTE_ATE_CONTRARIO vale ate um relato posterior dizer o contrario), relatosAindaNaoInterpretadosDoAluno e eventosDoProntuarioAindaNaoCondensados (texto bruto ainda nao interpretado: leia e nao ignore). Respeite RESTRICOES REAIS (equipamento, limite da esteira, local, saude); preferencias podem ser acomodadas sem sacrificar seguranca; dificuldade de execucao relatada e evidencia a ponderar. Um relato isolado nao vira regra permanente. lacunasDeContexto lista o que nao pode ser recuperado: a ausencia nao significa normalidade, seja conservador onde a parte faltante seria decisiva.',
      '- exerciseIds normalmente vem do catalogo informado (catalogoExerciciosMusculacao para modality "forca", catalogoExerciciosFortalecimentoCorredores para "fortalecimento_corredores"), que ja tem video/descricao prontos. So cite um exercicio fora do catalogo se uma diretriz especifica pedir aquele exercicio por nome (aparece pro aluno so como texto, sem video). Escolha entre 3 e 10 exercicios conforme a duracao do dia.',
      STRENGTH_TIME_INSTRUCTION_SINGLE_DAY,
      STRENGTH_PER_EXERCISE_INSTRUCTION,
      STRENGTH_EXERCISE_PRIORITY,
      NO_CADENCE_INSTRUCTION,
      STRENGTH_INTENSITY_DIRECTION,
      SPLIT_PREFERENCE_INSTRUCTION_SINGLE_DAY,
      '- Se houver diretriz de foco muscular para este dia especifico (ex: "so perna hoje") ou lista explicita de exercicios, aplique literalmente usando o campo "group"/"focus" do catalogo para filtrar. Sem diretriz, monte uma sessao equilibrada e variada.',
      '- Prefira exercicios de nivel "base" para alunos iniciantes ou com sinalDeSeguranca ativo.',
      '- NAO invente fatos/numeros sobre o historico do aluno em notes (uma distancia/peso/repeticao que ele "ja fez antes", um sintoma "recorrente") a nao ser que venha literalmente de um campo do JSON recebido — sem dado real, fale de forma generica.',
      '- weekday e modality da resposta devem ser exatamente os informados em diaDeForcaParaRegenerar — a modalidade e FIXA (vem da rotina real do aluno) e nunca pode ser trocada, nem mesmo por uma diretriz que mencione "musculacao" ou "fortalecimento": diretriz so muda foco/exercicios, nunca a modalidade em si.',
      // 08/09: instrucao de notes alinhada com o padrao do agente semanal — o aluno le esse campo.
      'O campo notes e o texto que o ALUNO le antes de comecar o treino. REGRAS: curto (2 a 4 frases ou vazio), escreva o OBJETIVO/FOCO da sessao de hoje (ex: "a sessao de hoje trabalha a posterior da coxa e lombar com foco em controle de movimento"), nunca explique o raciocinio por tras da escolha de exercicios. Se houver sinal de dor/saude: mencione de forma neutra que foi considerado ("Seu treino de hoje levou em consideracao seu feedback sobre [condicao]."), sem detalhar o que mudou ou por que. PROIBIDO o formato "como voce relatou X, fiz Y". Pode deixar vazio se os exercicios ja forem autoexplicativos.',
      'O campo title NAO e mais exibido — o titulo mostrado e sempre o nome fixo da modalidade, decidido em codigo. Preencha com qualquer texto curto valido.',
      'Responda em portugues nos campos de texto (notes).',
      REASONING_INSTRUCTION,
      LINK_CORRECTION_INSTRUCTION,
      REFERRAL_INSTRUCTION,
    ].join('\n\n');
  }

  private buildSingleStrengthUserPrompt(input: MethodologyInput, slot: StrengthSlot) {
    return JSON.stringify(
      {
        objetivo: input.goal,
        experiencia: input.experience,
        respostasEntrevista: input.answers,
        diretrizesEspecificasDoTreinadorParaEsteAluno: input.studentDirectives ?? [],
        ...(input.scheduleContext ? { agendaDoAlunoForaDaPrescricao: input.scheduleContext } : {}),
        observacoesRegistradasPeloProprioAluno: input.activeObservations ?? [],
        prontuarioDoAluno: input.studentProfileSummary || null,
        relatosEstruturadosDoAluno: input.studentReports ?? [],
        relatosAindaNaoInterpretadosDoAluno: input.pendingStudentReports ?? [],
        eventosDoProntuarioAindaNaoCondensados: input.pendingProfileEvents ?? [],
        lacunasDeContexto: input.contextGaps ?? [],
        hoje: input.todayDate ?? null,
        sinalDeSeguranca: (input.painTier ?? 'normal') !== 'normal',
        motivoDoSinalDeSeguranca: input.painReason ?? null,
        diaDeForcaParaRegenerar: slot,
        preferenciaDeDivisaoDaAlunaParaEsteDia: input.strengthSplitPreference?.find((entry) => entry.weekday === slot.weekday)?.grupos ?? null,
        catalogoExerciciosMusculacao: slot.modality === 'forca'
          ? gymExerciseLibrary.map((exercise) => ({ id: exercise.id, name: exercise.name, group: exercise.group, level: exercise.level }))
          : [],
        catalogoExerciciosFortalecimentoCorredores: slot.modality === 'fortalecimento_corredores'
          ? runnerStrengthExercises.map((exercise) => ({ id: exercise.id, name: exercise.name, resumo: exercise.summary, focus: exercise.focus, level: exercise.level, ...(exercise.caution ? { cuidado: exercise.caution } : {}) }))
          : [],
      },
    );
  }
}

function formatSecondsPerKm(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remaining = Math.round(seconds % 60);
  return `${minutes}:${remaining.toString().padStart(2, '0')}/km`;
}

// 19/10/2026: motivo da falha da geracao semanal, devolvido por referencia para o chamador (generateWeek) colocar no aviso do Telegram — o log do EasyPanel
// nao e' confiavel para investigar (mostra janela antiga). Nunca contem chave, prompt nem texto de aluno: so' a causa tecnica, truncada.
export type AiFailureInfo = { reason?: string; noAiCall?: boolean };
function briefReason(text: string): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, 300);
}

// Sem isso, uma resposta da IA rejeitada pelo Zod (schema invalido, resposta cortada por
// estourar max_tokens, etc.) aparece no log identica a uma falha de rede — ja causou um
// incidente real onde ninguem conseguia saber, so pelo log, por que a IA "nao estava sendo
// ouvida" (ver [[ai_only_prescription_engine]]). Esta funcao extrai o maximo de detalhe
// disponivel do erro (issues do Zod, resposta parcial, etc.) para o log ja vir com a causa.
function describeAiError(error: unknown): string {
  if (error instanceof Error) {
    const withIssues = error as Error & { issues?: unknown; errors?: unknown };
    const detail = withIssues.issues ?? withIssues.errors;
    if (detail) {
      try {
        return `${error.message} | detalhes: ${JSON.stringify(detail)}`;
      } catch {
        return error.message;
      }
    }
    return error.message;
  }
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}
