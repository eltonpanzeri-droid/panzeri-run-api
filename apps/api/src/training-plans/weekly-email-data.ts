import type { PrismaService } from '../prisma/prisma.service';
import { loadWeeklyRealizedTotals } from '../activity-execution/weekly-realized-totals.loader';
import { earnedInWeek } from '../medals/earned-date';
import { shortObjective, type WeeklyEmailData, type WeeklyEmailLastWeek } from './weekly-email';

// Numeros do e-mail do programa da semana (22/11/2026). So' SOMAS e comparacoes dos registros da propria aluna, para o e-mail DELA: nada disto vai para a IA e nada aqui escolhe treino.
// ai-scope: nao-ia (e-mail enviado a propria aluna; as leituras abaixo nao alimentam nenhum agente).

const DAY_MS = 86_400_000;
const EXTRA_ORIGINS = ['device_extra', 'student_extra'];
// ATENCAO: TrainingSession.weekday vem de getUTCDay(): 0 = DOMINGO ... 6 = SABADO. (Bug de 30/11/2026: o e-mail tratava 0 como segunda e deslocava todos os dias em um.)
const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
// posicao no grafico "segunda..domingo": segunda = 0 ... domingo = 6
const mondayFirstIndex = (weekday: number) => (weekday + 6) % 7;
const pad = (n: number) => String(n).padStart(2, '0');
const dm = (date: Date) => `${pad(date.getUTCDate())}/${pad(date.getUTCMonth() + 1)}`;

export interface PlannedSessionForEmail { scheduledDate: Date; weekday: number; title: string; durationMin?: number | null; distanceKm?: number | null; intensityZone?: string | null; notes?: string | null }

// Numeros de UMA semana pela MESMA conta do Panzeri Run (21/12/2026): cada treino uma vez, com os extras do relogio/importados; o feito vale no dia realizado e o prescrito na semana prescrita.
export async function weekTotals(prisma: PrismaService, userId: string, start: Date): Promise<(Omit<WeeklyEmailLastWeek, 'previousKm' | 'medals'>) | null> {
  const end = new Date(start.getTime() + 7 * DAY_MS);
  const rows = await prisma.trainingSession.findMany({
    where: { userId, OR: [{ scheduledDate: { gte: start, lt: end } }, { prescribedDate: { gte: start, lt: end } }], AND: [{ OR: [{ plan: { status: 'active' } }, { completion: { isNot: null } }] }] },
    select: { id: true, origin: true, scheduledDate: true, prescribedDate: true },
  });
  const prescribedIds = rows.filter((row) => !EXTRA_ORIGINS.includes(row.origin ?? '')).filter((row) => { const day = row.prescribedDate ?? row.scheduledDate; return day >= start && day < end; }).map((row) => row.id);
  const totals = await loadWeeklyRealizedTotals(prisma, userId, start, prescribedIds);
  if (prescribedIds.length === 0 && totals.total.events === 0) return null;
  const events = [...totals.prescription.executedEvents, ...totals.extras.events, ...totals.pendingConfirmation.events]
    .filter((event) => event.date >= totals.weekStartDate && event.date <= totals.weekEndDate);
  const kmByWeekday = [0, 0, 0, 0, 0, 0, 0];
  let longest = 0;
  for (const event of events) {
    if (event.modality !== 'corrida' && event.modality !== 'esteira') continue;
    const km = event.distanceKm ?? 0;
    kmByWeekday[mondayFirstIndex(new Date(`${event.date}T00:00:00Z`).getUTCDay())] += km;
    longest = Math.max(longest, km);
  }
  const minutes = Object.values(totals.total.byModality).reduce((sum, item) => sum + (item.minutes ?? 0), 0);
  const round = (value: number) => Math.round(value * 10) / 10;
  return {
    prescribed: totals.prescription.prescribedSessions, done: totals.prescription.performedSessions, km: round(totals.total.run.km ?? 0), minutes: Math.round(minutes),
    longestKm: longest > 0 ? round(longest) : null, kmByWeekday: kmByWeekday.map(round), unregistered: totals.prescription.noRecordSessions,
    extras: totals.extras.events.length + totals.pendingConfirmation.events.length,
  };
}

export async function weekMedalNames(prisma: PrismaService, userId: string, start: Date): Promise<string[]> {
  const awards = await prisma.userAchievement.findMany({ where: { userId, status: 'active' }, include: { achievement: { select: { name: true, category: true, code: true } } } });
  return earnedInWeek(awards, start, new Date(start.getTime() + 7 * DAY_MS)).map((award) => award.achievement.name).slice(0, 3);
}

// Nunca lanca: qualquer falha devolve null e o e-mail sai no formato simples (a geracao do programa nao depende disto).
export async function collectWeeklyEmailData(prisma: PrismaService, input: { userId: string; weekStart: Date; sessions: PlannedSessionForEmail[]; goal: string | null; appUrl: string; guidance?: string | null }): Promise<WeeklyEmailData | null> {
  try {
    const { userId, weekStart } = input;
    const prevStart = new Date(weekStart.getTime() - 7 * DAY_MS);
    const [prev, prev2, medals] = await Promise.all([
      weekTotals(prisma, userId, prevStart),
      weekTotals(prisma, userId, new Date(weekStart.getTime() - 14 * DAY_MS)),
      weekMedalNames(prisma, userId, prevStart),
    ]);
    const lastWeek: WeeklyEmailLastWeek | null = prev ? { ...prev, previousKm: prev2 && prev2.km > 0 ? prev2.km : null, medals } : null;
    const days = [...input.sessions].sort((a, b) => a.scheduledDate.getTime() - b.scheduledDate.getTime()).map((session) => ({
      weekdayLabel: WEEKDAYS[session.weekday] ?? '', dateLabel: dm(session.scheduledDate), title: session.title,
      durationMin: session.durationMin ?? null, distanceKm: session.distanceKm ?? null, zone: session.intensityZone ?? null, objective: shortObjective(session.notes),
    }));
    return { goal: input.goal, weekLabel: `${dm(weekStart)} a ${dm(new Date(weekStart.getTime() + 6 * DAY_MS))}`, lastWeek, days, appUrl: input.appUrl, guidance: input.guidance?.trim() || null };
  } catch {
    return null;
  }
}
