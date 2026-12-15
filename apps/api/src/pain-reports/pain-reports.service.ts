import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePainReportDto } from './dto/create-pain-report.dto';
import { StudentProfileService, ProfileEventCode } from '../training-plans/student-profile.service';
import { ReportTimelineService } from '../reporter/report-timeline.service';
import { STUDENT_REPORT_SOURCE_TYPES } from '../reporter/report-timeline.constants';
import { pickCanonicalPerEvent } from '../activity-execution/canonical-observation';
import { buildPainHistory } from './pain-history';

const SEVERE_WINDOW_DAYS = 14;
const REPORT_LOOKBACK_DAYS = 21;

export interface PainSafetyTier {
  tier: 'normal' | 'reduced' | 'remove_running';
  reason: string | null;
  lastReportAt: Date | null;
}
import { TelegramService } from '../billing/telegram.service';
import { SEVERE_PAIN_ABOVE, severePainAlert } from './severe-pain-alert';

@Injectable()
export class PainReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly studentProfile: StudentProfileService,
    private readonly reportTimeline: ReportTimelineService,
    // opcional so' para testes que constroem o servico sem ele
    private readonly telegram?: TelegramService,
  ) {}

  list(userId: string) {
    return this.prisma.painReport.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } });
  }

  // 02/11/2026 — base da area "Dor" da Evolucao: dor por treino registrado (ver pain-history.ts) + relatos avulsos. So' leitura, so' do proprio aluno.
  async history(userId: string) {
    const since = new Date(Date.now() - 182 * 86_400_000);
    const [sessions, materializedExtras, alternativeLogs, reports] = await Promise.all([
      this.prisma.trainingSession.findMany({
        where: {
          userId,
          scheduledDate: { gte: since },
          OR: [{ completion: { is: { status: { in: ['done', 'adjusted'] } } } }, { executionLinks: { some: { status: 'active' } } }],
        },
        select: {
          id: true,
          modality: true,
          scheduledDate: true,
          origin: true,
          completion: { select: { status: true, painFlag: true, painIntensity: true, painTiming: true } },
          executionLinks: { where: { status: 'active' }, select: { id: true } },
        },
        orderBy: { scheduledDate: 'asc' },
      }),
      this.prisma.trainingSession.findMany({ where: { userId, origin: 'device_extra', scheduledDate: { gte: since } }, select: { structure: true } }),
      // ai-scope: nao-ia (historico mostrado ao proprio aluno; nunca enviado a IA)
      this.prisma.activityLog.findMany({ where: { userId, executionClassification: 'alternative', startedAt: { gte: since } } }),
      this.prisma.painReport.findMany({
        where: { userId, createdAt: { gte: since } },
        orderBy: { createdAt: 'asc' },
        select: { id: true, createdAt: true, regions: true, otherLocation: true, intensity: true, worseningTrend: true, dailyLifeImpact: true },
      }),
    ]);

    // Um evento fisico = uma atividade (canonica); a que ja virou treino extra aparece pela propria sessao.
    // ai-scope: nao-ia (idem acima)
    const picks = await pickCanonicalPerEvent(alternativeLogs, (ids) => this.prisma.activityLog.findMany({ where: { userId, id: { in: ids } } }));
    const materializedIds = new Set(
      materializedExtras.map((s) => (s.structure as { activityLogId?: string } | null)?.activityLogId).filter((id): id is string => Boolean(id)),
    );
    const unlinkedActivities = picks
      .filter((pick) => !materializedIds.has(pick.row.id) && !pick.members.some((m) => materializedIds.has(m.id)))
      .map((pick) => ({ id: pick.row.id, sport: pick.row.sport, startedAt: pick.row.startedAt, utcOffsetMinutes: pick.row.utcOffsetMinutes }));

    return {
      entries: buildPainHistory({
        sessions: sessions.map((s) => ({ id: s.id, modality: s.modality, scheduledDate: s.scheduledDate, origin: s.origin, completion: s.completion, hasActiveLink: s.executionLinks.length > 0 })),
        unlinkedActivities,
      }),
      reports,
    };
  }

  async previousRegions(userId: string) {
    const reports = await this.prisma.painReport.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: { regions: true },
    });
    return [...new Set(reports.flatMap((report) => report.regions))];
  }

  async create(userId: string, dto: CreatePainReportDto) {
    const report = await this.prisma.painReport.create({
      data: {
        userId,
        regions: dto.regions,
        regionDetails: (dto.regionDetails ?? undefined) as Prisma.InputJsonValue,
        otherLocation: dto.otherLocation,
        intensity: dto.intensity,
        onsetPattern: dto.onsetPattern,
        persistencePattern: dto.persistencePattern,
        worseningTrend: dto.worseningTrend,
        dailyLifeImpact: dto.dailyLifeImpact,
        previousPainStatus: dto.previousPainStatus,
        resolvedRegions: dto.resolvedRegions ?? [],
        comment: dto.comment,
      },
    });

    // Auditoria Astra (29/09/2026), item 10 — CAUSA RAIZ: dto.comment e dto.otherLocation sao texto
    // livre do aluno que TAMBEM alimentam reportTimeline.record() logo abaixo (analisado pelo
    // Agente Relator). Antes, esta linha estruturada repetia o texto original de ambos DENTRO do
    // profileText, e o Relator (quando relevance != PONTUAL) gerava uma SEGUNDA incorporacao no
    // Prontuario pro mesmo relato — a mesma ocorrencia virava duas evidencias independentes.
    // Correcao: profileText mantem so os campos ESTRUTURADOS (regioes/intensidade/inicio/padrao/
    // tendencia/impacto — nunca produzidos pelo Relator, entao nunca duplicados por ele); o texto
    // livre passa a ter uma unica incorporacao narrativa, via Relator.
    const profileText = [
      `Relato de dor: regioes ${dto.regions.join(', ')}, intensidade ${dto.intensity}/10.`,
      dto.onsetPattern ? `Inicio: ${dto.onsetPattern}.` : '',
      dto.persistencePattern ? `Padrao: ${dto.persistencePattern}.` : '',
      dto.worseningTrend ? `Tendencia: ${dto.worseningTrend}.` : '',
      dto.dailyLifeImpact ? `Atrapalha o dia a dia: ${dto.dailyLifeImpact}.` : '',
    ].filter(Boolean).join(' ');
    void this.studentProfile.recordEvent(userId, ProfileEventCode.PAIN_REPORT, profileText).catch(() => undefined);

    const relatedLabel = `Relato de dor - ${dto.regions.join(', ')} (${dto.intensity}/10)`;
    void this.reportTimeline.record({
      userId,
      sourceType: STUDENT_REPORT_SOURCE_TYPES.PAIN_REPORT,
      sourceId: report.id,
      promptQuestion: 'Comentario (opcional)',
      relatedLabel,
      originalText: dto.comment,
      occurredAt: report.createdAt,
    });
    void this.reportTimeline.record({
      userId,
      sourceType: STUDENT_REPORT_SOURCE_TYPES.PAIN_REPORT,
      sourceId: report.id,
      promptQuestion: 'Outra localizacao (descreva)',
      relatedLabel,
      originalText: dto.otherLocation,
      occurredAt: report.createdAt,
    });

    if (dto.intensity > SEVERE_PAIN_ABOVE && this.telegram) {
      const telegram = this.telegram;
      void severePainAlert(this.prisma, userId, report.createdAt).then((text) => (text ? telegram.notifyCoach(text) : undefined)).catch(() => undefined);
    }

    return report;
  }

  // Calcula o "tier" de seguranca com base em relatos RECENTES, nao na entrevista de
  // onboarding (que e uma resposta unica e nunca expira sozinha). Um relato isolado leve
  // nao restringe nada; um relato grave restringe por um periodo limitado, e se o aluno nao
  // relatar de novo apos esse periodo a restricao mais forte cai sozinha para o nivel
  // reduzido (nunca fica "eterna" so por falta de retorno do aluno).
  async computeSafetyTier(userId: string): Promise<PainSafetyTier> {
    const since = new Date(Date.now() - REPORT_LOOKBACK_DAYS * 24 * 60 * 60 * 1000);
    const recentReports = await this.prisma.painReport.findMany({
      where: { userId, createdAt: { gte: since } },
      orderBy: { createdAt: 'desc' },
    });

    let tier: PainSafetyTier['tier'] = 'normal';
    let reason: string | null = null;
    let lastReportAt: Date | null = null;

    if (recentReports.length) {
      const latest = recentReports[0];
      lastReportAt = latest.createdAt;
      const ageDays = (Date.now() - latest.createdAt.getTime()) / (24 * 60 * 60 * 1000);

      if (latest.intensity >= 8) {
        if (ageDays <= SEVERE_WINDOW_DAYS) {
          tier = 'remove_running';
          reason = `Relato de dor intensa (${latest.intensity}/10) nos ultimos ${SEVERE_WINDOW_DAYS} dias.`;
        } else {
          tier = 'reduced';
          reason = `Relato de dor intensa ha ${Math.round(ageDays)} dias, sem atualizacao recente — reduzindo cautela gradualmente.`;
        }
      } else if (latest.intensity >= 5) {
        tier = 'reduced';
        reason = `Relato de dor moderada (${latest.intensity}/10).`;
      }

      // "Tendencia" e "atrapalha o dia a dia" nao mudam o tier por regra fixa (nenhum numero
      // nem calculo aqui) — sao so mais duas frases de contexto real anexadas ao motivo, pro
      // agente de IA pesar isso do jeito que um treinador real pesaria (ver panzeri_methodology
      // na memoria do projeto: dor que atrapalha o dia a dia ou que vem piorando pesa mais do
      // que uma dor estavel/isolada, mesmo com intensidade parecida).
      if (reason && (latest.worseningTrend || latest.dailyLifeImpact)) {
        const extra: string[] = [];
        if (latest.worseningTrend === 'worsening') extra.push('o aluno relata que esta piorando ao longo dos treinos');
        else if (latest.worseningTrend === 'improving') extra.push('o aluno relata que esta melhorando');
        if (latest.dailyLifeImpact === 'yes') extra.push('atrapalha o dia a dia fora do treino');
        else if (latest.dailyLifeImpact === 'a_little') extra.push('atrapalha um pouco o dia a dia fora do treino');
        if (extra.length) reason = `${reason} ${extra.join('; ')}.`;
      }
    }

    if (tier === 'normal') {
      const recentCompletions = await this.prisma.workoutCompletion.findMany({
        where: { userId, painFlag: { not: null } },
        orderBy: { completedAt: 'desc' },
        take: 3,
        select: { painFlag: true },
      });
      const painfulCount = recentCompletions.filter((completion) => completion.painFlag && completion.painFlag !== 'none').length;
      if (painfulCount >= 2) {
        tier = 'reduced';
        reason = 'Dor leve recorrente nos ultimos treinos concluidos.';
      }
    }

    return { tier, reason, lastReportAt };
  }
}
