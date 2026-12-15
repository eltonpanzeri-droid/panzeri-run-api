import { PrismaService } from '../prisma/prisma.service';

// 14/12/2026 (ordem de Elton): aviso ao treinador no Telegram quando a dor passa de 8 (nota 9 ou 10) mais de 2 vezes em uma semana, ou mais de 3 vezes em duas.
// Cada DIA conta uma vez (o feedback do treino e o "Relatar dor" do mesmo dia sao o mesmo episodio). Dado antigo sem nota (leve/moderado/forte) vale no maximo 8 e nao conta.
export const SEVERE_PAIN_ABOVE = 8;

const dayInBrazil = (date: Date) => new Date(date.getTime() - 3 * 3_600_000).toISOString().slice(0, 10);
const daysAgo = (now: Date, days: number) => dayInBrazil(new Date(now.getTime() - days * 86_400_000));

// Puro: recebe o dia de cada registro forte (um por registro, repetidos permitidos) e o dia do registro que acabou de entrar.
export function severePainCounts(recordDays: string[], triggerDay: string, now: Date): { week: number; fortnight: number } | null {
  // so' o PRIMEIRO registro forte do dia dispara: o segundo (ou o relato detalhado do mesmo treino) nao repete o aviso
  if (recordDays.filter((day) => day === triggerDay).length !== 1 || triggerDay < daysAgo(now, 13)) return null;
  const days = [...new Set(recordDays)];
  const week = days.filter((day) => day >= daysAgo(now, 6) && day <= dayInBrazil(now)).length;
  const fortnight = days.filter((day) => day >= daysAgo(now, 13) && day <= dayInBrazil(now)).length;
  return week > 2 || fortnight > 3 ? { week, fortnight } : null;
}

export async function severePainAlert(prisma: PrismaService, userId: string, triggeredAt: Date, now = new Date()): Promise<string | null> {
  const since = new Date(now.getTime() - 15 * 86_400_000);
  const [completions, reports, student] = await Promise.all([
    prisma.workoutCompletion.findMany({ where: { userId, painIntensity: { gt: SEVERE_PAIN_ABOVE }, completedAt: { gte: since } }, select: { completedAt: true } }),
    prisma.painReport.findMany({ where: { userId, intensity: { gt: SEVERE_PAIN_ABOVE }, createdAt: { gte: since } }, select: { createdAt: true } }),
    prisma.user.findUnique({ where: { id: userId }, select: { name: true, studentCode: true } }),
  ]);
  const recordDays = [...completions.flatMap((row) => (row.completedAt ? [dayInBrazil(row.completedAt)] : [])), ...reports.map((row) => dayInBrazil(row.createdAt))];
  const counts = severePainCounts(recordDays, dayInBrazil(triggeredAt), now);
  if (!counts) return null;
  const code = student?.studentCode == null ? '?' : String(student.studentCode).padStart(7, '0');
  return `🚨 Dor acima de ${SEVERE_PAIN_ABOVE} repetida\n👤 ${student?.name ?? 'aluno'} (Cod. ${code})\nDias com nota 9 ou 10: ${counts.week} nos ultimos 7 dias, ${counts.fortnight} nos ultimos 14.\nFale com o aluno.`;
}
