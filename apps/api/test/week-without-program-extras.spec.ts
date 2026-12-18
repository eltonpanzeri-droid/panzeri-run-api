import { BadRequestException } from '@nestjs/common';
import { TrainingPlansService } from '../src/training-plans/training-plans.service';

// 01/12/2026 (pedido de Elton): a semana sem programa gerado continua mostrando o que a aluna ja' registrou, e ela pode registrar um treino extra mesmo sem programa ATIVO
// (o programa e' so' o dono da linha). Nada aqui cria programa nem mexe na geracao.
const noop = {} as never;
const monday = new Date('2026-11-30T00:00:00.000Z');
const emptyRecon = { activeLinkBySessionId: new Map(), alternativeActivities: [], pendingActivities: [] };

function build(prisma: unknown, recon: unknown = emptyRecon) {
  const link = { getWeekReconciliation: jest.fn(async () => recon) };
  const service = new TrainingPlansService(prisma as never, noop, noop, noop, { notifyCoach: jest.fn() } as never, noop, { notifyUser: jest.fn(async () => undefined) } as never, noop, noop, noop, noop, noop, link as never, noop, noop);
  return { service, link };
}

describe('extras da semana sem programa gerado', () => {
  const extraSession = (over: Record<string, unknown> = {}) => ({
    id: 's1', scheduledDate: new Date('2026-11-30T00:00:00.000Z'), weekday: 1, modality: 'forca', title: 'Musculação (extra)', durationMin: null, intensityZone: null, paceMinSec: null, distanceKm: null,
    structure: { type: 'extra', source: 'student' }, notes: null, recommendations: null, routineMismatchNote: null, origin: 'student_extra', prescribedDate: null, completion: { status: 'done', durationMin: 55, distanceKm: null, notes: null, shoeUsage: null }, ...over,
  });

  it('devolve o treino extra ja registrado no dia certo, sem criar nem alterar nada', async () => {
    const findMany = jest.fn(async () => [extraSession()]);
    const prisma = { trainingSession: { findMany, create: jest.fn() } };
    const { service } = build(prisma);
    const out = await (service as unknown as { extrasOfWeekWithoutProgram: (u: string, d: Date, ok: boolean) => Promise<{ sessions: Array<{ isoDate: string; id: string }>; alternativeActivities: unknown[] }> }).extrasOfWeekWithoutProgram('u1', monday, true);
    expect(out.sessions.map((s) => [s.id, s.isoDate])).toEqual([['s1', '2026-11-30']]);
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ userId: 'u1', OR: [{ origin: { in: ['student_extra', 'device_extra'] } }, { prescribedDate: { not: null } }] }) }));
    expect(prisma.trainingSession.create).not.toHaveBeenCalled();
  });

  it('sem acesso (assinatura) nao devolve nada; e qualquer falha vira listas vazias (nunca derruba a tela)', async () => {
    const { service } = build({ trainingSession: { findMany: jest.fn(async () => { throw new Error('banco fora'); }) } });
    const call = (ok: boolean) => (service as unknown as { extrasOfWeekWithoutProgram: (u: string, d: Date, ok: boolean) => Promise<{ sessions: unknown[]; alternativeActivities: unknown[]; pendingActivities: unknown[] }> }).extrasOfWeekWithoutProgram('u1', monday, ok);
    expect(await call(false)).toEqual({ sessions: [], alternativeActivities: [], pendingActivities: [] });
    expect(await call(true)).toEqual({ sessions: [], alternativeActivities: [], pendingActivities: [] });
  });
});

describe('registrar treino extra sem programa ativo', () => {
  const input = { date: '2026-11-30', modality: 'forca', reason: 'por_conta_propria', durationMin: 55 };
  const today = () => jest.useFakeTimers({ now: new Date('2026-12-01T12:00:00.000Z'), doNotFake: ['setTimeout', 'setInterval', 'setImmediate', 'clearTimeout', 'clearInterval', 'clearImmediate', 'nextTick', 'queueMicrotask'] });
  afterEach(() => jest.useRealTimers());

  it('sem programa ativo usa o mais recente como dono da linha (a tela mostra pela data)', async () => {
    today();
    const create = jest.fn(async () => ({ id: 'novo' }));
    const findFirst = jest.fn(async ({ where }: { where: Record<string, unknown> }) => (where.status === 'active' ? null : { id: 'plano-da-semana-passada' }));
    const prisma = { trainingPlan: { findFirst }, trainingSession: { create }, workoutCompletion: { create: jest.fn(async () => ({})), upsert: jest.fn(async () => ({})) }, user: { findUnique: jest.fn(async () => ({ name: 'Elton' })) } };
    const { service } = build(prisma);
    await service.addStudentExtraSession('u1', input as never).catch(() => undefined); // o que vem depois (feedback, aviso) usa outros servicos; o que importa aqui e' a sessao
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ planId: 'plano-da-semana-passada', origin: 'student_extra' }) }));
  });

  it('quem nunca teve programa recebe mensagem clara (e nada e criado)', async () => {
    today();
    const create = jest.fn();
    const prisma = { trainingPlan: { findFirst: jest.fn(async () => null) }, trainingSession: { create } };
    const { service } = build(prisma);
    await expect(service.addStudentExtraSession('u1', input as never)).rejects.toThrow(BadRequestException);
    await expect(service.addStudentExtraSession('u1', input as never)).rejects.toThrow(/nenhum programa/);
    expect(create).not.toHaveBeenCalled();
  });
});
