import type { PrismaService } from '../prisma/prisma.service';
import { testIsStale } from './physical-test';

// Data real do teste mais recente do aluno (estrutura nova + testes de 3 km antigos).
export async function lastTestDate(prisma: PrismaService, userId: string): Promise<Date | null> {
  const [assessment, legacy] = await Promise.all([
    prisma.physiologicalAssessment.findFirst({ where: { userId, domain: 'aerobic' }, orderBy: { performedAt: 'desc' }, select: { performedAt: true } }),
    prisma.fitnessTest.findFirst({ where: { userId, assessment: null }, orderBy: { createdAt: 'desc' }, select: { performedAt: true, createdAt: true } }),
  ]);
  const dates = [assessment?.performedAt, legacy?.performedAt ?? legacy?.createdAt].filter((d): d is Date => Boolean(d));
  return dates.length ? new Date(Math.max(...dates.map((d) => d.getTime()))) : null;
}

export async function hasMainRaceInWeek(prisma: PrismaService, userId: string, weekStart: Date): Promise<boolean> {
  const end = new Date(weekStart.getTime() + 7 * 86_400_000);
  const race = await prisma.targetRace.findFirst({ where: { userId, priority: 'principal', status: 'em_andamento', raceDate: { gte: weekStart, lt: end } }, select: { id: true } });
  return Boolean(race);
}

export { testIsStale };
