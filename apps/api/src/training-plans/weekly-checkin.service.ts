import { activityLocalDate } from '../common/local-date';
import { pickCanonicalPerEvent } from '../activity-execution/canonical-observation';
import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SubmitWeeklyCheckInDto } from './dto/submit-weekly-checkin.dto';
import { ReportTimelineService } from '../reporter/report-timeline.service';
import { STUDENT_REPORT_SOURCE_TYPES } from '../reporter/report-timeline.constants';
import { MedalEvaluationService } from '../medals/medal-evaluation.service';

// 31/08: dia de calendario em America/Sao_Paulo, nao no fuso do servidor (achado por auto-revisao
// — o servidor roda em UTC; entre 21h e 23h59 no horario de Brasilia, `new Date()` puro ja mostra
// "amanha", contando um treino que ainda nem aconteceu como "sem registro"). Mesma logica de
// todayInSaoPaulo() em training-plans.service.ts, duplicada aqui (nao importada de la) pra nao
// criar dependencia circular entre os dois arquivos (training-plans.service.ts ja injeta
// WeeklyCheckInService).
function todayInSaoPaulo(): Date {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return new Date(Date.UTC(value('year'), value('month') - 1, value('day')));
}

function startOfDay(date: Date) {
  const copy = new Date(date);
  copy.setUTCHours(0, 0, 0, 0);
  return copy;
}

export interface WeeklyCheckInSummary {
  asPrescribedSessions: number;
  changedModalitySessions: number;
  differentSessions: number;
  missedSessions: number;
  // 3C.2 (informativo): atividades fisicas adicionais/livres (sem prescricao correspondente) ja' realizadas na semana — um evento fisico conta
  // uma vez (observacao canonica), independente de quantos providers o entregaram. Nao entra em nenhum dos quatro numeros acima.
  additionalActivities: number;
}

// 31/08: check-in obrigatorio antes do aluno gerar a proxima semana (pedido explicito do
// treinador) — nunca bloqueia por conta propria, so' quando o aluno de fato toca em "Gerar treino
// da semana" (ver TrainingPlansService.doGenerateCurrentWeekOnDemand, que consulta hasCheckedIn
// antes de consumir uma tentativa). Guarda numero, nao texto livre, de proposito: o objetivo
// declarado e' permitir analise de padrao de adesao/engajamento/risco de abandono no medio prazo,
// o que exige dado consultavel.
@Injectable()
export class WeeklyCheckInService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reportTimeline: ReportTimelineService,
    private readonly medalEvaluation: MedalEvaluationService,
  ) {}

  async getStatus(userId: string) {
    const plan = await this.currentActivePlan(userId);
    if (!plan) return { needsCheckIn: false, summary: null, showExplanation: false, todayHasRoutine: false, pendingFeedbacks: [] };

    // todayHasRoutine: informa o app se hoje (dia da geracao) tem treino na rotina do aluno.
    // Consultado junto com o check-in existente para nao adicionar uma viagem extra ao banco.
    // Usado pelo app para exibir o dialogo "incluir hoje?" antes de gerar — so aparece
    // de segunda a sabado E quando todayHasRoutine=true (ver generateCurrentWeekNow no app).
    const [existing, todayRoutine, pendingFeedbacks] = await Promise.all([
      this.prisma.weeklyCheckIn.findFirst({ where: { userId, planId: plan.id }, select: { id: true } }),
      this.prisma.weeklyAvailability.findFirst({
        where: { userId, weekday: todayInSaoPaulo().getUTCDay(), noTraining: false },
        select: { id: true },
      }),
      this.pendingFeedbacksForPlan(userId, plan),
    ]);
    const todayHasRoutine = !!todayRoutine;

    if (existing) return { needsCheckIn: false, summary: null, showExplanation: false, todayHasRoutine, pendingFeedbacks };

    const [summary, totalCheckIns] = await Promise.all([
      this.computeSummary(userId, plan, { skipCache: true }),
      this.prisma.weeklyCheckIn.count({ where: { userId } }),
    ]);
    // Explicacao do "pra que serve" some depois das duas primeiras vezes (pedido do treinador —
    // ele espera que o aluno aprenda o padrao e nao precise mais de contexto repetido toda semana).
    return { needsCheckIn: true, summary, showExplanation: totalCheckIns < 2, todayHasRoutine, pendingFeedbacks };
  }

  // Feedbacks pendentes da semana do plano ativo (03/10/2026): sessoes com execucao objetiva
  // (vinculo ativo, ou atividade alternativa materializada) cujo feedback subjetivo ainda nao foi
  // respondido (sem completion ou sem RPE). INFORMATIVO: nunca bloqueia a geracao — o aluno pode
  // seguir sem completar tudo, como ja acontece com o check-in (pular / prosseguir).
  // 02/11/2026: atividades do relogio SEM vinculo e ainda sem treino extra criado (a aluna nunca abriu o cartao) tambem contam como pendentes — antes so' apareciam como o
  // numero "atividades adicionais" do check-in e ficavam fora do aviso. Sem sessao ainda, o item traz `sessionId: null` e o `activityLogId` da atividade canonica do evento.
  private async pendingFeedbacksForPlan(userId: string, plan: { startDate: Date }) {
    const weekEnd = new Date(plan.startDate.getTime() + 7 * 24 * 60 * 60 * 1000);
    const sessions = await this.prisma.trainingSession.findMany({
      where: {
        userId,
        scheduledDate: { gte: plan.startDate, lt: weekEnd },
        OR: [{ executionLinks: { some: { status: 'active' } } }, { origin: 'device_extra' }],
      },
      select: { id: true, title: true, scheduledDate: true, origin: true, structure: true, completion: { select: { perceivedEffort: true, feedbackSkippedAt: true } } },
      orderBy: { scheduledDate: 'asc' },
    });
    const pending: Array<{ sessionId: string | null; title: string; isoDate: string; activityLogId?: string }> = sessions
      .filter((s) => !s.completion || (s.completion.perceivedEffort == null && s.completion.feedbackSkippedAt == null))
      .map((s) => ({ sessionId: s.id, title: s.title, isoDate: s.scheduledDate.toISOString().slice(0, 10) }));

    const materializedActivityIds = new Set(
      sessions
        .filter((s) => s.origin === 'device_extra')
        .map((s) => (s.structure as { activityLogId?: string } | null)?.activityLogId)
        .filter((id): id is string => Boolean(id)),
    );
    for (const pick of await this.additionalActivityPicks(userId, plan.startDate, todayInSaoPaulo())) {
      if (materializedActivityIds.has(pick.row.id) || pick.members.some((m) => materializedActivityIds.has(m.id))) continue;
      pending.push({
        sessionId: null,
        activityLogId: pick.row.id,
        title: `${pick.row.sport ?? 'Atividade'} (relógio)`,
        isoDate: activityLocalDate(pick.row.startedAt, pick.row.utcOffsetMinutes),
      });
    }
    return pending.sort((a, b) => a.isoDate.localeCompare(b.isoDate));
  }

  async submit(userId: string, dto: SubmitWeeklyCheckInDto) {
    const plan = await this.currentActivePlan(userId);
    if (!plan) throw new BadRequestException('Nenhum plano ativo encontrado para registrar o check-in.');

    const existing = await this.prisma.weeklyCheckIn.findFirst({ where: { userId, planId: plan.id } });
    if (existing) return existing; // idempotente — reenvio nao duplica nem sobrescreve

    // 31/08: usa os numeros que vieram no proprio envio (o que o aluno viu e confirmou na tela de
    // GET .../status), em vez de recalcular aqui — achado por auto-revisao: recalcular podia
    // divergir do que foi realmente confirmado se algo mudasse (webhook do Strava, edicao em outro
    // aparelho) no meio do tempo entre abrir a tela e responder as perguntas. Mesma logica de
    // "dado limpo pra analise" pedida pelo treinador exige que o numero registrado seja o mesmo que
    // o aluno de fato confirmou, nao um recalculo silencioso.
    // 11/09: detecta versao pelo campo checkinVersion ou pela presenca de campos exclusivos de
    // cada versao. V1 envia elaborationSatisfaction/adherenceSatisfaction; v2 envia
    // prescriptionLiking (e mais 14 campos); v3 (24/09/2026) envia weekDemandVsNormal e/ou
    // expectedRoutineInterference, que so existem na v3 — checado ANTES do v2 porque v3 tambem
    // preenche prescriptionLiking/prescriptionSuitability/executionSatisfaction/
    // bodyResponseVsNormal/postWeekMotivation/preferredNextWeekTraining (colunas reaproveitadas).
    const isV3 = (dto.checkinVersion === 3) || dto.weekDemandVsNormal !== undefined || dto.expectedRoutineInterference !== undefined || dto.freeTextObservation !== undefined;
    const isV2 = !isV3 && ((dto.checkinVersion === 2) || (dto.prescriptionLiking !== undefined));
    const version = isV3 ? 3 : isV2 ? 2 : 1;

    try {
      const created = await this.prisma.weeklyCheckIn.create({
        data: {
          userId,
          planId: plan.id,
          weekStartDate: plan.startDate,
          asPrescribedSessions: dto.asPrescribedSessions,
          changedModalitySessions: dto.changedModalitySessions,
          differentSessions: dto.differentSessions,
          missedSessions: dto.missedSessions,
          checkinVersion: version,
          // V1 campos (null em v2/v3)
          elaborationSatisfaction: isV2 || isV3 ? null : (dto.elaborationSatisfaction ?? null),
          adherenceSatisfaction: isV2 || isV3 ? null : (dto.adherenceSatisfaction ?? null),
          // nextWeekMotivation: compartilhado v1 (P3) e v2 (P11). Retirada na v3 (redundante com
          // postWeekMotivation/P6, "vontade de continuar treinando") — fica null em v3 de proposito.
          nextWeekMotivation: isV3 ? null : (dto.nextWeekMotivation ?? null),
          // Reaproveitadas pela v3 com semantica adaptada (ver comentarios no schema.prisma):
          // prescriptionLiking (P1), prescriptionSuitability (P2), executionSatisfaction (P3),
          // bodyResponseVsNormal (P5), postWeekMotivation (P6), preferredNextWeekTraining (P8).
          prescriptionLiking: dto.prescriptionLiking ?? null,
          prescriptionSuitability: dto.prescriptionSuitability ?? null,
          executionSatisfaction: dto.executionSatisfaction ?? null,
          bodyResponseVsNormal: dto.bodyResponseVsNormal ?? null,
          postWeekMotivation: dto.postWeekMotivation ?? null,
          preferredNextWeekTraining: dto.preferredNextWeekTraining ?? null,
          // Retiradas na v3 (nao mais coletadas; ficam null quando isV3, preservadas quando v2 as envia)
          perceivedExecution: isV3 ? null : (dto.perceivedExecution ?? null),
          weeklySleep: isV3 ? null : (dto.weeklySleep ?? null),
          currentPhysicalFatigue: isV3 ? null : (dto.currentPhysicalFatigue ?? null),
          weeklyStress: isV3 ? null : (dto.weeklyStress ?? null),
          routineInterference: isV3 ? null : (dto.routineInterference ?? null),
          nextWeekConfidence: isV3 ? null : (dto.nextWeekConfidence ?? null),
          expectedScheduleFeasibility: isV3 ? null : (dto.expectedScheduleFeasibility ?? null),
          expectedPhysicalState: isV3 ? null : (dto.expectedPhysicalState ?? null),
          // V3 — colunas novas
          weekDemandVsNormal: dto.weekDemandVsNormal ?? null,
          expectedRoutineInterference: dto.expectedRoutineInterference ?? null,
          freeTextObservation: dto.freeTextObservation?.trim() || null,
        },
      });
      void this.reportTimeline.record({
        userId,
        sourceType: STUDENT_REPORT_SOURCE_TYPES.WEEKLY_CHECKIN_FREE_TEXT,
        sourceId: created.id,
        promptQuestion: 'Tem alguma coisa importante sobre sua semana ou sobre a proxima que nao perguntamos?',
        relatedLabel: `Check-in semanal - ${plan.startDate.toISOString().slice(0, 10)}`,
        originalText: dto.freeTextObservation,
        occurredAt: created.createdAt,
      });
      // Sistema de Medalhas (30/09/2026) — fire-and-forget. O avaliador já sabe distinguir
      // check-in pulado de check-in real (v1: elaborationSatisfaction===0; v2/v3: checkinSkipped),
      // então chamar aqui incondicionalmente é seguro mesmo pra um check-in pulado.
      void this.medalEvaluation?.evaluateForUser(userId, 'weekly_checkin_submitted').catch(() => undefined);
      return created;
    } catch (error) {
      // 31/08: cobre a corrida entre o findFirst acima e este create (duplo toque, dois
      // aparelhos) — a restricao @@unique([userId, planId]) no banco e' quem garante de verdade a
      // unicidade agora; aqui so' trata a violacao dela devolvendo a linha que ja existe, em vez
      // de estourar erro pro aluno por causa de algo que, do lado dele, e' idempotente.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const existingAfterRace = await this.prisma.weeklyCheckIn.findFirst({ where: { userId, planId: plan.id } });
        if (existingAfterRace) return existingAfterRace;
      }
      throw error;
    }
  }

  // 07/09: aluno optou por nao registrar o feedback — nao bloqueia a geracao, mas a IA recebe
  // contexto "sem dados, nao presuma execucao" em vez dos scores de satisfacao.
  // 11/09: sentinel atualizado para v2: checkinSkipped=true. Backward compat: registros v1 antigos
  // ainda usam elaborationSatisfaction===0 como sentinel — ambos sao reconhecidos pelo
  // prescription-agent (ver isSkipped ali). 24/09: checkinVersion carimbado agora e' 3 (versao do
  // questionario vigente no momento do skip); todos os campos de pergunta ficam null de qualquer forma.
  async skip(userId: string) {
    const plan = await this.currentActivePlan(userId);
    if (!plan) return { skipped: true }; // sem plano ativo, nao ha o que registrar

    const existing = await this.prisma.weeklyCheckIn.findFirst({ where: { userId, planId: plan.id } });
    if (existing) return existing; // idempotente — registro ja existe (mesmo que seja um skip anterior)

    try {
      return await this.prisma.weeklyCheckIn.create({
        data: {
          userId,
          planId: plan.id,
          weekStartDate: plan.startDate,
          asPrescribedSessions: 0,
          changedModalitySessions: 0,
          differentSessions: 0,
          missedSessions: 0,
          checkinVersion: 3,
          checkinSkipped: true,
          // Todos os campos de perguntas ficam null no skip
          elaborationSatisfaction: null,
          adherenceSatisfaction: null,
          nextWeekMotivation: null,
        },
      });
    } catch (error) {
      // Corrida entre findFirst e create (duplo toque) — mesmo tratamento de WeeklyCheckInService.submit
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const existingAfterRace = await this.prisma.weeklyCheckIn.findFirst({ where: { userId, planId: plan.id } });
        if (existingAfterRace) return existingAfterRace;
      }
      throw error;
    }
  }

  // Usado por TrainingPlansService antes de permitir gerar a proxima semana — leitura pura, sem
  // efeito colateral, nunca cria nada sozinha.
  async hasCheckedInForCurrentPlan(userId: string): Promise<boolean> {
    const plan = await this.currentActivePlan(userId);
    if (!plan) return true; // sem plano ativo, o proprio fluxo de geracao ja bloqueia por outro motivo
    const existing = await this.prisma.weeklyCheckIn.findFirst({ where: { userId, planId: plan.id }, select: { id: true } });
    return Boolean(existing);
  }

  private currentActivePlan(userId: string) {
    return this.prisma.trainingPlan.findFirst({
      where: { userId, status: 'active' },
      orderBy: { createdAt: 'desc' },
      select: { id: true, startDate: true },
    });
  }

  // Contagem so' pelo registro do aluno (feito/ajustado, 'nao feito', sem registro). Dados do Strava nao entram
  // aqui (politica Strava, 05/10/2026): nao ha como inferir 'modalidade diferente' sem eles — fica 0.
  //
  // 3C.2 — execucao objetiva x feedback subjetivo (dois conceitos, nunca confundidos): uma sessao prescrita com vinculo ATIVO a um evento fisico
  // (SessionExecutionLink) foi EXECUTADA mesmo que o aluno ainda nao tenha respondido o feedback — conta como feita; a ausencia de
  // WorkoutCompletion nunca a transforma em 'nao realizada' nem inventa uma resposta. Quando o aluno registrou um status explicito, ele
  // continua valendo (inclusive 'nao feito'). Sessao sintetica de atividade adicional (device_extra) nao e' prescricao: sai da contagem 'feita
  // como prescrito' e a atividade e' reconhecida em additionalActivities.
  private async computeSummary(userId: string, plan: { id: string; startDate: Date }, options?: { skipCache?: boolean }): Promise<WeeklyCheckInSummary> {
    const sessions = await this.prisma.trainingSession.findMany({
      where: { planId: plan.id },
      select: { scheduledDate: true, origin: true, completion: { select: { status: true } }, executionLinks: { where: { status: 'active' }, select: { id: true } } },
    });
    const today = todayInSaoPaulo();
    let asPrescribedSessions = 0;
    let missedSessions = 0;
    for (const session of sessions) {
      const isPastOrToday = startOfDay(session.scheduledDate).getTime() <= today.getTime();
      if (!isPastOrToday) continue;
      if (session.origin === 'device_extra') continue;
      const status = session.completion?.status;
      if (!status && (session.executionLinks?.length ?? 0) > 0) {
        asPrescribedSessions += 1; // execucao objetiva comprovada, feedback ainda nao respondido
        continue;
      }
      // 08/09: separar status='missed' (aluno marcou "nao feito" explicitamente) de completion=null
      // (sem nenhuma interacao — treino pode ter sido feito e nao registrado). Antes ambos iam pra
      // missedSessions, gerando "sem registro" falso pro aluno quando ele marcou "nao feito" de
      // proposito — causava confusao e bloqueio de geracao desnecessario (bug Eduarda).
      // Sessoes sem completion (null) nao contam aqui — o aluno confirma que "registrou o que tinha
      // pra registrar" na propria tela do check-in; o numero nao precisa bater com as sessoes passadas.
      if (status === 'done' || status === 'adjusted') asPrescribedSessions += 1;
      else if (status === 'missed') missedSessions += 1;
      // status null/undefined: sem interacao — nao conta em nenhum bucket (nao e' missedSessions)
    }
    const additionalActivities = await this.countAdditionalActivities(userId, plan.startDate, today);
    return { asPrescribedSessions, changedModalitySessions: 0, differentSessions: 0, missedSessions, additionalActivities };
  }

  // Atividades fisicas adicionais/livres da semana do plano, um evento fisico = uma atividade (canonica da 3A).
  private async countAdditionalActivities(userId: string, planStart: Date, today: Date): Promise<number> {
    return (await this.additionalActivityPicks(userId, planStart, today)).length;
  }

  private async additionalActivityPicks(userId: string, planStart: Date, today: Date) {
    const weekEnd = new Date(planStart.getTime() + 7 * 24 * 60 * 60 * 1000);
    const dayAfterToday = new Date(today.getTime() + 24 * 60 * 60 * 1000);
    const rangeEnd = weekEnd.getTime() < dayAfterToday.getTime() ? weekEnd : dayAfterToday;
    // Janela UTC com folga de 1 dia nas pontas; o dia LOCAL (regra unica, common/local-date.ts) decide o que pertence a' semana — a mesma regra dos totais semanais.
    const dayMs = 24 * 60 * 60 * 1000;
    const firstDay = planStart.toISOString().slice(0, 10);
    const lastDay = new Date(rangeEnd.getTime() - 1).toISOString().slice(0, 10);
    // ai-scope: nao-ia (contagem do check-in que o PROPRIO aluno confirma na tela; a IA recebe o check-in confirmado pelo aluno, ver comentario de limitacao no relatorio do Lote 1)
    const rows = (await this.prisma.activityLog.findMany({
      where: { userId, executionClassification: 'alternative', startedAt: { gte: new Date(planStart.getTime() - dayMs), lt: new Date(rangeEnd.getTime() + dayMs) } },
    })).filter((row) => { const day = activityLocalDate(row.startedAt, row.utcOffsetMinutes); return day >= firstDay && day <= lastDay; });
    // ai-scope: nao-ia (idem acima)
    return pickCanonicalPerEvent(rows, (ids) => this.prisma.activityLog.findMany({ where: { userId, id: { in: ids } } }));
  }
}
