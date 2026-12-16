import { Injectable, NotFoundException } from '@nestjs/common';
import { pairPendingWithFeedback } from '../activity-execution/session-validity';
import { isRunModality } from '../activity-execution/canonical-modality';
import { pickCanonicalPerEvent } from '../activity-execution/canonical-observation';
import { AiDataEligibility } from '../ai-governance/ai-data-eligibility.service';
import { aiActivityWhere, runWithAiScope } from '../ai-governance/ai-scope';
import { BestMarksService, reviewManualCompletion } from '../best-marks/best-marks.service';
import { activityLocalDate } from '../common/local-date';
import { PrismaService } from '../prisma/prisma.service';
import { buildHistorySummary, type HistoryRun } from './history-summary';

// Resumo do historico: o MESMO texto vai ao agente que monta o programa de treino e ao botao do treinador no painel (16/12/2026, autorizado por Elton). So' leitura, no escopo de dados da IA.
@Injectable()
export class HistorySummaryService {
  constructor(private readonly prisma: PrismaService, private readonly eligibility: AiDataEligibility, private readonly bestMarks: BestMarksService) {}

  async preview(userId: string): Promise<{ text: string; providers: string[] }> {
    if (!(await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true } }))) throw new NotFoundException('Aluno nao encontrado.');
    const scope = await this.eligibility.scopeFor(userId);
    return runWithAiScope(scope, async () => {
      const logs = await this.prisma.activityLog.findMany({ where: { userId, ...aiActivityWhere() } });
      const picks = await pickCanonicalPerEvent(logs.filter((row) => isRunModality(row.sport)), (ids) => this.prisma.activityLog.findMany({ where: { userId, id: { in: ids }, ...aiActivityWhere() } }));
      const runs: HistoryRun[] = picks.filter(({ row }) => (row.distanceMeters ?? 0) > 0).map(({ row }) => ({
        localDate: activityLocalDate(row.startedAt, row.utcOffsetMinutes), km: (row.distanceMeters as number) / 1000, durationSec: row.durationSec, avgHeartRateBpm: row.avgHeartRateBpm,
      }));
      // registros feitos sem relogio (os ligados a uma atividade ja' entraram acima)
      const completions = await this.prisma.workoutCompletion.findMany({
        where: { userId, session: { modality: { in: ['corrida', 'esteira'] } } },
        select: { id: true, status: true, distanceKm: true, durationMin: true, avgHeartRate: true, session: { select: { modality: true, scheduledDate: true, origin: true, executionLinks: { where: { status: 'active' }, select: { id: true } } } } },
      });
      const manual = completions.filter((c) => c.session && reviewManualCompletion({ status: c.status, distanceKm: c.distanceKm, durationMin: c.durationMin, sessionOrigin: c.session.origin ?? null, activeLinks: c.session.executionLinks.length }).included);
      const paired = pairPendingWithFeedback(
        manual.map((c) => ({ id: c.id, isoDate: c.session!.scheduledDate.toISOString().slice(0, 10), modality: c.session!.modality, distanceKm: c.distanceKm })),
        picks.filter(({ representedBy }) => representedBy.executionClassification === 'ambiguous').map(({ row }) => ({ id: row.id, isoDate: activityLocalDate(row.startedAt, row.utcOffsetMinutes), sport: row.sport, distanceKm: (row.distanceMeters ?? 0) / 1000 })),
      );
      runs.push(...manual.filter((c) => !paired.has(c.id)).map((c) => ({
        localDate: c.session!.scheduledDate.toISOString().slice(0, 10), km: c.distanceKm as number, durationSec: c.durationMin != null ? c.durationMin * 60 : null, avgHeartRateBpm: c.avgHeartRate,
      })));
      const { marks } = await this.bestMarks.forUser(userId);
      // so' avisa sobre fonte bloqueada em que o aluno realmente TEM treino (o escopo bloqueia tambem as que ele nunca conectou)
      const present = await this.prisma.activityLog.findMany({ where: { userId }, distinct: ['provider'], select: { provider: true } }); // ai-scope: nao-ia (so' o nome da fonte)
      const leftOut = present.map((row) => row.provider).filter((provider) => scope.blocked.includes(provider));
      return { providers: [...new Set(picks.map(({ row }) => row.provider))].sort(), text: buildHistorySummary({ runs, marks, today: activityLocalDate(new Date(), -180), blocked: leftOut }) };
    });
  }
}
