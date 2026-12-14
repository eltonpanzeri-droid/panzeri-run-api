import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { isRunModality } from '../activity-execution/canonical-modality';
import { aiActivityWhere } from '../ai-governance/ai-scope';
import { pickCanonicalPerEvent } from '../activity-execution/canonical-observation';
import { localCalendarDate } from '../activity-execution/session-execution-link.service';
import { formatPaceSeconds } from './physiology-models';
import { OperationalReferenceService } from './operational-reference.service';
import { intensityRange, weeklyIntensity } from './intensity-distribution';

@Injectable()
export class IntensityDistributionService {
  constructor(private readonly prisma: PrismaService, private readonly reference: OperationalReferenceService) {}

  async forStudent(userId: string, now: Date = new Date()) {
    const periods = await this.reference.timeline(userId, now);
    const today = now.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    const range = intensityRange(today);
    const empty = { l1Pace: null, l2Pace: null, from: range.from, weeks: [], changes: [], runsTotal: 0, runsWithPace: 0 };
    if (periods.length === 0) return { hasReference: false, ...empty };

    const rows = await this.prisma.activityLog.findMany({
      where: { userId, startedAt: { gte: new Date(`${range.from}T00:00:00Z`), lt: new Date(Date.parse(`${range.to}T00:00:00Z`) + 86_400_000) }, executionClassification: { in: ['corresponding', 'alternative', 'ambiguous'] }, ...aiActivityWhere() },
    });
    const picks = await pickCanonicalPerEvent(rows, (ids) => this.prisma.activityLog.findMany({ where: { userId, id: { in: ids }, ...aiActivityWhere() } }));
    const runs = picks.map((pick) => pick.row)
      .filter((log) => isRunModality(log.sport))
      .map((log) => ({ id: log.id, day: localCalendarDate(log.startedAt, log.utcOffsetMinutes) }))
      .filter((run) => run.day >= range.from && run.day < range.to);

    const points = runs.length === 0 ? [] : await this.prisma.activityTimeSeriesPoint.findMany({
      where: { activityLogId: { in: runs.map((run) => run.id) } },
      orderBy: { offsetSec: 'asc' },
      select: { activityLogId: true, offsetSec: true, speedKmh: true, normalizationVersion: true },
    });
    const byRun = new Map<string, typeof points>();
    for (const point of points) {
      const list = byRun.get(point.activityLogId);
      if (list) list.push(point); else byRun.set(point.activityLogId, [point]);
    }
    const { weeks, runsWithPace } = weeklyIntensity(runs.map((run) => {
      const all = byRun.get(run.id) ?? [];
      const latest = all.reduce((max, p) => Math.max(max, p.normalizationVersion), 0);
      return { day: run.day, points: all.filter((p) => p.normalizationVersion === latest) };
    }), periods);
    const pace = (kmh: number) => `${formatPaceSeconds(3600 / kmh)}/km`;
    const now_ = periods[periods.length - 1];
    // A primeira referencia nao e' uma mudanca: so' as seguintes aparecem como "zonas atualizadas".
    const changes = periods.slice(1).filter((period) => period.from >= range.from).map((period) => ({ date: period.from, l1Pace: pace(period.l1), l2Pace: pace(period.l2) }));
    return { hasReference: true, l1Pace: pace(now_.l1), l2Pace: pace(now_.l2), from: range.from, weeks, changes, runsTotal: runs.length, runsWithPace };
  }
}
