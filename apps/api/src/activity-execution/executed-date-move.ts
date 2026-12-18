import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { DateChangeBy, appendDateChange } from './date-change';

// 22/11/2026 (ordem de Elton): a data em que o treino foi REALIZADO prevalece. Ao vincular uma atividade feita em outro dia a um treino prescrito, o treino passa para o dia da execucao
// (em qualquer semana); o dia que a IA prescreveu fica em `prescribedDate`. Desvincular devolve o treino ao dia prescrito. So' troca data/dia da semana/semana do treino: nenhum conteudo
// prescrito e' recalculado (Principio da prescricao). Funcoes recebem o cliente do Prisma (ou a transacao) para rodarem dentro da mesma trava do vinculo.

type Db = Pick<PrismaService, 'trainingSession' | 'trainingPlan' | 'workoutCompletion'>;
const DAY_MS = 86_400_000;
const EXTRA_ORIGINS = ['device_extra', 'student_extra'];

export const isoToUtcDate = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
export const isoOf = (date: Date) => date.toISOString().slice(0, 10);
// Convencao de TrainingSession.weekday em todo o sistema: domingo = 0 ... sabado = 6 (04/12/2026: a versao anterior contava segunda = 0 e gravava o dia errado).
export const sessionWeekday = (date: Date) => date.getUTCDay();
const dmy = (iso: string) => iso.split('-').reverse().join('/');

// Meio-dia UTC: o dia-calendario nao muda em nenhum fuso do Brasil.
export const noonOf = (iso: string) => new Date(`${iso}T12:00:00.000Z`);
const saoPauloDay = (date: Date) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(date);

// 13/12/2026 (ordem de Elton): o registro de "feito" acompanha o dia em que o treino ficou. Telas e contas que olham `completedAt` nao podem continuar no dia antigo.
async function alignCompletionDate(db: Db, sessionId: string, iso: string) {
  const completion = await db.workoutCompletion.findUnique({ where: { sessionId }, select: { id: true, status: true, completedAt: true } });
  if (!completion || completion.status === 'missed' || saoPauloDay(completion.completedAt) === iso) return;
  await db.workoutCompletion.update({ where: { id: completion.id }, data: { completedAt: noonOf(iso) } });
}

export interface MoveResult {
  moved: boolean;
  reason: 'moved' | 'same_day' | 'no_plan';
  from?: string; // YYYY-MM-DD
  to?: string;
}

// Programa (semana) que contem o dia: o do proprio treino, se cobrir o dia; senao o ativo da semana; senao o mais recente.
async function planCovering(db: Db, userId: string, day: Date, preferPlanId: string) {
  const candidates = await db.trainingPlan.findMany({
    where: { userId, startDate: { lte: day, gt: new Date(day.getTime() - 7 * DAY_MS) } },
    select: { id: true, status: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
  });
  return candidates.find((p) => p.id === preferPlanId) ?? candidates.find((p) => p.status === 'active') ?? candidates[0] ?? null;
}

export async function moveSessionToExecutedDate(db: Db, params: { sessionId: string; executedIso: string; confirmConflict?: boolean; by?: DateChangeBy }): Promise<MoveResult> {
  const session = await db.trainingSession.findUnique({ where: { id: params.sessionId } });
  if (!session || EXTRA_ORIGINS.includes(session.origin ?? '')) return { moved: false, reason: 'same_day' };
  const from = isoOf(session.scheduledDate);
  if (from === params.executedIso) {
    await alignCompletionDate(db, session.id, from);
    return { moved: false, reason: 'same_day' };
  }
  const target = isoToUtcDate(params.executedIso);
  const plan = await planCovering(db, session.userId, target, session.planId);
  const weekday = sessionWeekday(target);

  // 18/12/2026 (ordem de Elton): o dia feito vale SEMPRE, mesmo numa semana sem programa. Sem programa cobrindo o dia, o treino muda de dia e CONTINUA no programa de
  // origem (a prescricao nao muda); a tela da semana feita monta o card pelo dia (ver withMovedInSessions).
  if (!plan) {
    await db.trainingSession.update({
      where: { id: session.id },
      data: { scheduledDate: target, weekday, prescribedDate: session.prescribedDate ?? session.scheduledDate, dateChanges: appendDateChange(session.dateChanges, { from, to: params.executedIso, by: params.by ?? 'activity' }, session.prescribedDate) as never },
    });
    await alignCompletionDate(db, session.id, params.executedIso);
    return { moved: true, reason: 'moved', from, to: params.executedIso };
  }

  // Ja' existe OUTRO treino prescrito da mesma modalidade nesse dia: a aluna decide (o sistema so' avisa para ela nao se confundir).
  const conflict = await db.trainingSession.findFirst({
    where: { planId: plan.id, weekday, modality: session.modality, id: { not: session.id }, NOT: { origin: { in: EXTRA_ORIGINS } } },
    select: { title: true },
  });
  if (conflict && params.confirmConflict !== true) {
    throw new BadRequestException({
      code: 'date_conflict',
      message: `Em ${dmy(params.executedIso)} já existe o treino "${conflict.title}" da mesma modalidade. Quer mesmo mover este treino para esse dia? Os dois ficarão no mesmo dia.`,
      existingTitle: conflict.title, date: params.executedIso,
    });
  }

  await db.trainingSession.update({
    where: { id: session.id },
    data: { scheduledDate: target, weekday, planId: plan.id, prescribedDate: session.prescribedDate ?? session.scheduledDate, dateChanges: appendDateChange(session.dateChanges, { from, to: params.executedIso, by: params.by ?? 'activity' }, session.prescribedDate) as never },
  });
  await alignCompletionDate(db, session.id, params.executedIso);
  return { moved: true, reason: 'moved', from, to: params.executedIso };
}

// Desvincular: se o treino foi movido pelo vinculo, volta ao dia prescrito (o programa daquele dia e' procurado de novo; se nao existir mais, fica onde esta).
export async function restorePrescribedDate(db: Db, sessionId: string): Promise<MoveResult> {
  const session = await db.trainingSession.findUnique({ where: { id: sessionId } });
  if (!session || !session.prescribedDate) return { moved: false, reason: 'same_day' };
  const back = session.prescribedDate;
  const plan = await planCovering(db, session.userId, back, session.planId);
  if (!plan) return { moved: false, reason: 'no_plan' };
  const from = isoOf(session.scheduledDate);
  await db.trainingSession.update({ where: { id: session.id }, data: { scheduledDate: back, weekday: sessionWeekday(back), planId: plan.id, prescribedDate: null, dateChanges: appendDateChange(session.dateChanges, { from, to: isoOf(back), by: 'unlink' }, session.prescribedDate) as never } });
  await alignCompletionDate(db, session.id, isoOf(back));
  return { moved: true, reason: 'moved', from, to: isoOf(back) };
}

// Quando a ALUNA muda o dia de um treino ja' realizado, o vinculo automatico passa a valer como decisao dela: senao a reconciliacao desfaria o vinculo por a data nao bater mais.
export async function keepLinksAsStudentDecision(db: Pick<PrismaService, 'sessionExecutionLink'>, sessionId: string) {
  await db.sessionExecutionLink.updateMany({ where: { trainingSessionId: sessionId, status: 'active', origin: 'automatic' }, data: { origin: 'student' } });
}

// Data gravada no registro de "feito". Sem escolha da aluna, vale o dia do treino, e nao o dia em que o formulario foi enviado (aplicativo antigo preenche HOJE).
export function completionDate(params: { status: string; completedAt?: string; declaredDay: string | null; sessionDay: string; today: string; isExtra: boolean }): Date | undefined {
  const sent = params.completedAt ? new Date(params.completedAt) : undefined;
  if (params.declaredDay || params.isExtra || (params.status !== 'done' && params.status !== 'adjusted') || params.sessionDay > params.today) return sent;
  return params.completedAt?.slice(0, 10) === params.sessionDay ? sent : noonOf(params.sessionDay);
}

// Data digitada pela aluna em "Data realizada" (formulario de feedback). Devolve o dia (AAAA-MM-DD) para onde o treino deve ir, ou null. O app antigo preenche o campo com HOJE
// sem a aluna tocar: por isso so' vale se ela mexeu no campo (`chosen`) ou se o dia difere do que o formulario ja' trazia (feedback anterior; sem ele, hoje).
export function declaredExecutionDay(params: { status: string; completedAt?: string; chosen?: boolean; previousCompletedAt?: Date | null; sessionDay: string; today: string; isExtra: boolean }): string | null {
  if (params.isExtra || (params.status !== 'done' && params.status !== 'adjusted') || !params.completedAt) return null;
  const day = params.completedAt.slice(0, 10);
  if (day === params.sessionDay || day > params.today) return null;
  const prefilled = params.previousCompletedAt ? isoOf(params.previousCompletedAt) : params.today;
  return params.chosen === true || day !== prefilled ? day : null;
}

