import { Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TelegramService, formatStudentCode } from '../billing/telegram.service';
import { PainReportsService } from '../pain-reports/pain-reports.service';
import { ProfileEventCode, StudentProfileService } from '../training-plans/student-profile.service';
import {
  describeRaceChanges, formatRaceChangeForProfile, formatRaceChangeForTelegram, formatRaceForProfile, formatRaceForTelegram, formatRaceRemovalForProfile, formatRaceRemovalForTelegram,
  RaceState, RaceSummary,
} from './target-race-messages';
import { TargetRaceCalendarService } from './target-race-calendar.service';
import { RACE_SESSION_ORIGIN, raceTargetIdOf } from './target-race-calendar';
import { raceOutcome } from './race-outcome';
import { CreateTargetRaceDto } from './dto/create-target-race.dto';
import { normalizeRaceLocation } from './race-location';
import { UpdateTargetRaceDto } from './dto/update-target-race.dto';

const dayNames = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];

@Injectable()
export class TargetRacesService {
  private readonly logger = new Logger(TargetRacesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly telegram: TelegramService,
    private readonly painReports: PainReportsService,
    private readonly studentProfile: StudentProfileService,
    // Prova alvo entra no calendario da semana sozinha (29/10/2026). Opcional so' para testes que constroem o servico sem Nest.
    @Optional() private readonly calendar?: TargetRaceCalendarService,
  ) {}

  async list(userId: string) {
    const races = await this.prisma.targetRace.findMany({
      where: { userId },
      orderBy: [{ status: 'asc' }, { raceDate: 'asc' }],
    });
    // 11/12/2026: resultado (feita / nao feita) das provas que ja passaram, a partir da sessao da prova no calendario e do que foi registrado nela.
    const raceSessions = await this.prisma.trainingSession.findMany({
      where: { userId, origin: RACE_SESSION_ORIGIN },
      select: { structure: true, completion: { select: { status: true } }, _count: { select: { executionLinks: { where: { status: 'active' } } } } },
    });
    const todayKey = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    return races.map((race) => ({
      ...withComputedPace(race),
      outcome: raceOutcome(race, todayKey, raceSessions
        .filter((session) => raceTargetIdOf(session.structure) === race.id)
        .map((session) => ({ completionStatus: session.completion?.status ?? null, activeExecutionLinks: session._count.executionLinks }))),
    }));
  }

  async create(userId: string, dto: CreateTargetRaceDto) {
    const race = await this.prisma.targetRace.create({
      data: {
        userId,
        name: dto.name.trim(),
        raceDate: new Date(dto.raceDate),
        distanceKm: dto.distanceKm,
        targetSeconds: dto.targetSeconds,
        priority: dto.priority ?? 'principal',
        notes: dto.notes,
        ...normalizeRaceLocation({ city: dto.city, state: dto.state, startTime: dto.startTime }),
        performanceIntent: dto.performanceIntent,
        socialIntent: dto.socialIntent,
        personalImportance: dto.personalImportance,
        perceivedDifficulty: dto.perceivedDifficulty,
        dedicationWillingness: dto.dedicationWillingness,
        achievementSatisfaction: dto.achievementSatisfaction,
        confidenceLevel: dto.confidenceLevel,
        injuryConcern: dto.injuryConcern,
        adjustmentOpenness: dto.adjustmentOpenness,
        anxietyLevel: dto.anxietyLevel,
        isFirstTimeAtDistance: dto.isFirstTimeAtDistance,
      },
    });
    // Toda meta cadastrada: aviso ao treinador (Telegram) + registro no Prontuario. Nenhum dos dois pode derrubar o cadastro (a meta ja' esta salva).
    await this.announceNewRace(userId, race).catch((error) => this.logger.warn(`Aviso de nova meta falhou para ${userId}: ${(error as Error).message?.slice(0, 160)}`));
    await this.studentProfile
      .recordEvent(userId, ProfileEventCode.TARGET_RACE_REGISTERED, formatRaceForProfile(race as RaceSummary))
      .catch((error) => this.logger.warn(`Registro de nova meta no Prontuario falhou para ${userId}: ${(error as Error).message?.slice(0, 160)}`));
    await this.calendar?.syncUser(userId);
    return withComputedPace(race);
  }

  async update(userId: string, raceId: string, dto: UpdateTargetRaceDto) {
    const existing = await this.prisma.targetRace.findUnique({ where: { id: raceId } });
    if (!existing || existing.userId !== userId) throw new NotFoundException('Meta nao encontrada.');

    const race = await this.prisma.targetRace.update({
      where: { id: raceId },
      data: {
        name: dto.name?.trim(),
        ...normalizeRaceLocation({ city: dto.city, state: dto.state, startTime: dto.startTime }),
        raceDate: dto.raceDate ? new Date(dto.raceDate) : undefined,
        distanceKm: dto.distanceKm,
        targetSeconds: dto.targetSeconds,
        priority: dto.priority,
        status: dto.status,
        notes: dto.notes,
        performanceIntent: dto.performanceIntent,
        socialIntent: dto.socialIntent,
        personalImportance: dto.personalImportance,
        perceivedDifficulty: dto.perceivedDifficulty,
        dedicationWillingness: dto.dedicationWillingness,
        achievementSatisfaction: dto.achievementSatisfaction,
        confidenceLevel: dto.confidenceLevel,
        injuryConcern: dto.injuryConcern,
        adjustmentOpenness: dto.adjustmentOpenness,
        anxietyLevel: dto.anxietyLevel,
        isFirstTimeAtDistance: dto.isFirstTimeAtDistance,
      },
    });
    // Toda alteracao real (dados ou status): aviso ao treinador + Prontuario, numa mensagem so'. Reenvio sem mudanca nao avisa. Motivos de risco entram so' quando
    // data ou distancia mudaram. A aluna nao recebe mensagem. Falhas aqui nunca desfazem a edicao.
    const changes = describeRaceChanges(existing as RaceState, race as RaceState);
    if (changes.length) await this.announceRaceChange(userId, existing as RaceState, race as RaceState & { id: string }, changes);
    await this.calendar?.syncUser(userId); // data, distancia, nome ou status mudaram: a sessao da prova acompanha (sem duplicar)
    return withComputedPace(race);
  }

  async remove(userId: string, raceId: string) {
    const existing = await this.prisma.targetRace.findUnique({ where: { id: raceId } });
    if (!existing || existing.userId !== userId) throw new NotFoundException('Meta nao encontrada.');
    await this.prisma.targetRace.delete({ where: { id: raceId } });
    await this.announceRaceRemoval(userId, existing as RaceState);
    await this.calendar?.syncUser(userId); // a sessao vinculada sai do calendario
    return { removed: true };
  }

  // Usado pelo agente de prescricao. Duas correcoes reais feitas em 16/08 (auditoria do fluxo de
  // prova alvo, achados no mesmo dia do questionario de contexto):
  // 1. Antes so retornava a prova "em_andamento" mais proxima — uma aluna com duas provas
  //    marcadas (ex: 10km em 3 semanas e uma meia em 3 meses) so tinha a mais proxima visivel
  //    pra IA, a segunda ficava invisivel ate a primeira mudar de status. Agora retorna TODAS as
  //    provas em andamento, a IA decide como equilibrar multiplas metas simultaneas.
  // 2. Antes uma prova cuja data ja passou, mas o aluno nunca voltou no app pra marcar
  //    "concluida", ficava "em_andamento" pra sempre — a IA continuava recebendo uma prova ja
  //    vencida como meta ativa indefinidamente. Agora, antes de buscar, arquiva automaticamente
  //    (status -> 'arquivada') qualquer prova em_andamento com raceDate mais de 2 dias no
  //    passado (folga de 2 dias pra dar tempo do aluno marcar como concluida manualmente antes
  //    do arquivamento automatico "roubar" essa marcacao).
  async activeGoals(userId: string) {
    const staleThreshold = addDays(new Date(), -2);
    await this.prisma.targetRace.updateMany({
      where: { userId, status: 'em_andamento', raceDate: { lt: staleThreshold } },
      data: { status: 'arquivada' },
    });
    const races = await this.prisma.targetRace.findMany({
      where: { userId, status: 'em_andamento' },
      orderBy: { raceDate: 'asc' },
    });
    return races.map(withComputedPace);
  }

  // Gatilho de alerta pro treinador (pedido 16/08, "pode fazer o gatilho para o Telegram" —
  // discutido em detalhe antes, sem trigger definido; esta e a primeira versao concreta).
  // Puramente INFORMATIVO — nunca bloqueia o cadastro da prova nem muda nada na prescricao, so
  // avisa o treinador que essa prova especifica merece um olhar. Reusa dados/calculos que ja
  // existem no sistema (nada de formula nova validando treino, so comparacao de fatos objetivos
  // pra decidir SE avisa, igual o padrao ja usado pelo alerta de dor/diretriz vencida).
  private async announceRaceChange(userId: string, before: RaceState, after: RaceState & { id: string }, changes: string[]) {
    try {
      const riskMayChange = before.raceDate.getTime() !== after.raceDate.getTime() || before.distanceKm !== after.distanceKm;
      const { reasons, user } = riskMayChange
        ? await this.riskReasons(userId, after)
        : { reasons: [] as string[], user: await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true, studentCode: true } }) };
      await this.telegram.notifyCoach(formatRaceChangeForTelegram(after, { name: user.name, code: formatStudentCode(user.studentCode) }, changes, reasons));
    } catch (error) {
      this.logger.warn(`Aviso de alteracao de meta falhou para ${userId}: ${(error as Error).message?.slice(0, 160)}`);
    }
    await this.studentProfile
      .recordEvent(userId, ProfileEventCode.TARGET_RACE_CHANGED, formatRaceChangeForProfile(after, changes))
      .catch((error) => this.logger.warn(`Registro de alteracao de meta no Prontuario falhou para ${userId}: ${(error as Error).message?.slice(0, 160)}`));
  }

  private async announceRaceRemoval(userId: string, race: RaceState) {
    try {
      const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true, studentCode: true } });
      await this.telegram.notifyCoach(formatRaceRemovalForTelegram(race, { name: user.name, code: formatStudentCode(user.studentCode) }));
    } catch (error) {
      this.logger.warn(`Aviso de remocao de meta falhou para ${userId}: ${(error as Error).message?.slice(0, 160)}`);
    }
    await this.studentProfile
      .recordEvent(userId, ProfileEventCode.TARGET_RACE_REMOVED, formatRaceRemovalForProfile(race))
      .catch((error) => this.logger.warn(`Registro de remocao de meta no Prontuario falhou para ${userId}: ${(error as Error).message?.slice(0, 160)}`));
  }

  // Nova meta (14/10/2026): SEMPRE avisa o treinador; quando ha motivo de risco, vai na mesma mensagem (nunca duas mensagens para a mesma meta).
  private async announceNewRace(userId: string, race: RaceSummary & { id: string }) {
    const { reasons, user } = await this.riskReasons(userId, race);
    await this.telegram.notifyCoach(formatRaceForTelegram(race, { name: user.name, code: formatStudentCode(user.studentCode) }, reasons));
  }

  private async riskReasons(userId: string, race: { id: string; name: string; raceDate: Date; distanceKm: number }) {
    const reasons: string[] = [];

    const [user, availability, painSafety, longestRun] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true, studentCode: true } }),
      this.prisma.weeklyAvailability.findMany({ where: { userId } }),
      this.painReports.computeSafetyTier(userId),
      this.prisma.trainingSession.findFirst({
        where: {
          userId,
          modality: { in: ['corrida', 'esteira'] },
          completion: { status: { in: ['done', 'adjusted'] }, distanceKm: { not: null } },
        },
        orderBy: { completion: { distanceKm: 'desc' } },
        select: { completion: { select: { distanceKm: true } } },
      }),
    ]);

    // 1) Dia da prova nao esta na rotina cadastrada do aluno — a aluna pode nao ter percebido que
    // vai precisar treinar/estar disponivel num dia que normalmente nao e dela.
    const raceWeekday = race.raceDate.getUTCDay();
    const routineDay = availability.find((day) => day.weekday === raceWeekday && !day.noTraining);
    if (!routineDay) {
      reasons.push(`A prova cai numa ${dayNames[raceWeekday]}, dia que nao esta na rotina de treino cadastrada dela.`);
    }

    // 2) Gap de distancia grande demais em relacao ao que ja foi demonstrado de verdade — mesma
    // logica de "recorde quente/frio" usada na prescricao, aqui so pra decidir SE avisa, nao pra
    // decidir treino nenhum.
    const recordKm = longestRun?.completion?.distanceKm ?? null;
    if (recordKm == null && race.distanceKm >= 10) {
      reasons.push(`Prova de ${race.distanceKm}km cadastrada sem nenhum treino concluido registrado no historico dela ate agora.`);
    } else if (recordKm != null && race.distanceKm > recordKm * 2) {
      reasons.push(`Prova de ${race.distanceKm}km e mais que o dobro do maior treino concluido dela (${recordKm}km).`);
    }

    // 3) Tier de seguranca elevado no momento do cadastro (dor recente moderada/grave).
    if (painSafety.tier !== 'normal') {
      reasons.push(`Ela esta com sinal de cautela ativo por dor recente (${painSafety.reason ?? 'sem detalhe'}) no momento em que cadastrou essa prova.`);
    }

    return { reasons, user };
  }
}

function addDays(date: Date, days: number) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function withComputedPace<T extends { distanceKm: number; targetSeconds: number | null }>(race: T) {
  if (!race.targetSeconds || !race.distanceKm) {
    return { ...race, paceSecondsPerKm: null, speedKmh: null };
  }
  const paceSecondsPerKm = Math.round(race.targetSeconds / race.distanceKm);
  const speedKmh = Number(((race.distanceKm / race.targetSeconds) * 3600).toFixed(2));
  return { ...race, paceSecondsPerKm, speedKmh };
}
