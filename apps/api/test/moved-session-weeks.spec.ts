import { TrainingPlansService } from '../src/training-plans/training-plans.service';

// 18/12/2026 (Elton): o card do treino prescrito vai para a semana em que foi FEITO, mesmo sem programa nela; o programa de origem nao muda.
const noop = {} as never;
const monday = new Date('2026-12-14T00:00:00.000Z');
const build = (prisma: unknown) => new TrainingPlansService(prisma as never, noop, noop, noop, { notifyCoach: jest.fn() } as never, noop, { notifyUser: jest.fn(async () => undefined) } as never, noop, noop, noop, noop, noop, { getWeekReconciliation: jest.fn() } as never, noop, noop);
const row = (over: Record<string, unknown>) => ({
  id: 'x', scheduledDate: monday, weekday: 1, modality: 'corrida', title: 'Longao', durationMin: 140, intensityZone: null, paceMinSec: null, distanceKm: 22, structure: null, notes: null,
  recommendations: null, routineMismatchNote: null, origin: null, prescribedDate: null, dateChanges: null, completion: null, ...over,
});
type Svc = {
  withMovedInSessions: (u: string, p: { id: string; startDate: Date; sessions: unknown[] }) => Promise<{ sessions: Array<{ id: string }> }>;
  extrasOfWeekWithoutProgram: (u: string, d: Date, ok: boolean) => Promise<{ sessions: Array<{ id: string }> }>;
  presentPlan: (plan: unknown, unlocked: boolean, hasTest: boolean) => { sessions: Array<{ id: string }> };
};

describe('treino movido para a semana em que foi feito', () => {
  it('semana COM programa: junta o treino de outro programa que foi feito nela, em ordem de data', async () => {
    const moved = row({ id: 'longao', scheduledDate: new Date('2026-12-16T00:00:00.000Z'), prescribedDate: new Date('2026-12-13T00:00:00.000Z') });
    const findMany = jest.fn(async () => [moved]);
    const own = row({ id: 'proprio', scheduledDate: new Date('2026-12-15T00:00:00.000Z') });
    const out = await (build({ trainingSession: { findMany } }) as unknown as Svc).withMovedInSessions('u1', { id: 'p-nova', startDate: monday, sessions: [own] });
    expect(out.sessions.map((s) => s.id)).toEqual(['proprio', 'longao']);
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ planId: { not: 'p-nova' }, prescribedDate: { not: null } }) }));
  });

  it('sem treino movido: devolve o mesmo programa; falha da consulta nunca derruba a semana', async () => {
    const plan = { id: 'p', startDate: monday, sessions: [] };
    expect(await (build({ trainingSession: { findMany: async () => [] } }) as unknown as Svc).withMovedInSessions('u1', plan)).toBe(plan);
    expect(await (build({ trainingSession: { findMany: async () => { throw new Error('banco fora'); } } }) as unknown as Svc).withMovedInSessions('u1', plan)).toBe(plan);
  });

  it('semana prescrita: o treino que a aluna fez em OUTRA semana nao aparece mais nela', () => {
    const plan = { id: 'p819', planCode: 819, name: '', goal: '', startDate: new Date('2026-12-07T00:00:00.000Z'), endDate: null, createdAt: new Date(), aiRecommendation: null,
      sessions: [row({ id: 'fica', scheduledDate: new Date('2026-12-08T00:00:00.000Z') }), row({ id: 'foi-feito-depois', scheduledDate: new Date('2026-12-16T00:00:00.000Z'), prescribedDate: new Date('2026-12-13T00:00:00.000Z') }), row({ id: 'movido-na-semana', scheduledDate: new Date('2026-12-10T00:00:00.000Z'), prescribedDate: new Date('2026-12-09T00:00:00.000Z') })] };
    const out = (build({}) as unknown as Svc).presentPlan(plan, true, true);
    expect(out.sessions.map((s) => s.id)).toEqual(['fica', 'movido-na-semana']);
  });
});
