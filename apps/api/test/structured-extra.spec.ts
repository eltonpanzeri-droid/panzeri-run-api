import { BadRequestException } from '@nestjs/common';
import { isStudentStructuredSession, sanitizeStructuredExtra } from '../src/training-plans/structured-extra';
import { TrainingPlansService } from '../src/training-plans/training-plans.service';
import { wearSessionsOf, type WearSessionRow } from '../src/wear/wear-week';

// 01/12/2026 — "Estruturar treino extra": a estrutura enviada pela aluna e' conferida e normalizada no servidor; so' a sessao montada por ela vai ao relogio.
const cont = (over: Record<string, unknown> = {}) => ({ label: 'Aquecimento', distanceValue: 2, distanceUnit: 'km', durationType: 'distance', paceRange: '6:00 a 6:30', ...over });
const inter = (over: Record<string, unknown> = {}) => ({ repeatCount: 5, steps: [{ label: 'Forte', distanceValue: 400, distanceUnit: 'm', paceRange: '4:30 a 4:50' }, { label: 'Leve', distanceValue: 200, distanceUnit: 'm', paceRange: null }], ...over });

describe('sanitizeStructuredExtra', () => {
  it('normaliza blocos continuos e intervalados em km e soma o volume (2 km + 5 x 0,6 km + 1,5 km = 6,5 km)', () => {
    const r = sanitizeStructuredExtra({ blocks: [cont(), inter(), cont({ label: 'Desaquecimento', distanceValue: '1,5', paceRange: '' })] });
    expect(r).toMatchObject({ ok: true, distanceKm: 6.5 });
    if (!r.ok) throw new Error('esperava ok');
    expect(r.structure).toMatchObject({ type: 'run', source: 'student' });
    expect(r.structure.blocks[1]).toMatchObject({ repeatCount: 5, steps: [{ distanceValue: 0.4, distanceUnit: 'km', paceRange: '4:30 a 4:50' }, { distanceValue: 0.2, paceRange: null }] });
    expect(r.structure.blocks[2]).toMatchObject({ distanceValue: 1.5, paceRange: null });
  });

  it('recusa com mensagem clara: sem blocos, distancia ruim, repeticao invalida, ritmo invertido ou fora do formato, blocos demais', () => {
    const msg = (input: unknown) => { const r = sanitizeStructuredExtra(input); return r.ok ? '' : r.message; };
    expect(msg({})).toMatch(/pelo menos um bloco/);
    expect(msg({ blocks: [cont({ distanceValue: 0 })] })).toMatch(/Bloco 1: informe a distância/);
    expect(msg({ blocks: [inter({ repeatCount: 0 })] })).toMatch(/repetições/);
    expect(msg({ blocks: [inter({ repeatCount: 2.5 })] })).toMatch(/repetições/);
    expect(msg({ blocks: [cont({ paceRange: '6:30 a 5:30' })] })).toMatch(/ritmo/i);
    expect(msg({ blocks: [cont({ paceRange: 'rápido' })] })).toMatch(/ritmo/i);
    expect(msg({ blocks: [{ repeatCount: 3, steps: [{ distanceValue: 1, distanceUnit: 'km' }] }] })).toMatch(/trecho forte e uma recuperação/);
    expect(msg({ blocks: Array.from({ length: 21 }, () => cont()) })).toMatch(/no máximo 20/);
  });

  it('so a sessao montada pela aluna e estruturada: extra comum, atividade do relogio e prescricao da IA nao', () => {
    expect(isStudentStructuredSession({ origin: 'student_extra', structure: { type: 'run', source: 'student', blocks: [] } })).toBe(true);
    expect(isStudentStructuredSession({ origin: 'student_extra', structure: { type: 'extra', source: 'student' } })).toBe(false);
    expect(isStudentStructuredSession({ origin: 'device_extra', structure: { type: 'run', source: 'student' } })).toBe(false);
    expect(isStudentStructuredSession({ origin: null, structure: { type: 'run', blocks: [] } })).toBe(false);
  });
});

describe('Wear OS: a lista do relogio inclui o treino montado pela aluna e continua sem os extras comuns', () => {
  const row = (id: string, origin: string | null, structure: unknown): WearSessionRow => ({ id, scheduledDate: new Date('2026-12-02T00:00:00Z'), weekday: 3, modality: 'corrida', title: id, durationMin: null, distanceKm: 6, structure, origin, completionStatus: null } as unknown as WearSessionRow);
  it('filtra pela origem e pela marca', () => {
    const out = wearSessionsOf([
      row('montado', 'student_extra', { type: 'run', source: 'student', blocks: [{ durationType: 'distance', distanceValue: 6, distanceUnit: 'km', paceRange: '5:30 a 6:00' }] }),
      row('registro', 'student_extra', { type: 'extra' }), row('relogio', 'device_extra', { type: 'extra' }), row('ia', 'agent', { type: 'run', blocks: [] }),
    ]);
    expect(out.map((s) => s.id).sort()).toEqual(['ia', 'montado']);
  });
});

describe('TrainingPlansService.createStructuredExtraSession', () => {
  const noop = {} as never;
  const build = (prisma: unknown) => new TrainingPlansService(prisma as never, noop, noop, noop, noop, noop, noop, noop, noop, noop, noop, noop, noop, noop, noop);
  const today = () => jest.useFakeTimers({ now: new Date('2026-12-01T12:00:00.000Z'), doNotFake: ['setTimeout', 'setInterval', 'setImmediate', 'clearTimeout', 'clearInterval', 'clearImmediate', 'nextTick', 'queueMicrotask'] });
  afterEach(() => jest.useRealTimers());
  const structure = { blocks: [cont(), inter()] };

  it('cria a sessao de corrida como extra da aluna, no programa ativo, com a distancia somada e a marca source=student', async () => {
    today();
    const create = jest.fn(async () => ({ id: 's-novo' }));
    const prisma = { trainingPlan: { findFirst: jest.fn(async () => ({ id: 'plano-ativo' })) }, trainingSession: { create } };
    const out = await build(prisma).createStructuredExtraSession('u1', { date: '2026-12-03', title: 'Meu tiro', structure });
    expect(out).toEqual({ sessionId: 's-novo', isoDate: '2026-12-03', distanceKm: 5 }); // 2 + 5 x 0,6
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ planId: 'plano-ativo', userId: 'u1', origin: 'student_extra', modality: 'corrida', title: 'Meu tiro', distanceKm: 5, weekday: 4, structure: expect.objectContaining({ type: 'run', source: 'student' }) }) }));
  });

  it('recusa: data passada ou alem de 7 dias, sem programa ativo, estrutura invalida (nada e criado)', async () => {
    today();
    const create = jest.fn();
    const withPlan = build({ trainingPlan: { findFirst: jest.fn(async () => ({ id: 'p' })) }, trainingSession: { create } });
    await expect(withPlan.createStructuredExtraSession('u1', { date: '2026-11-30', structure })).rejects.toThrow(/hoje até os próximos 7 dias/);
    await expect(withPlan.createStructuredExtraSession('u1', { date: '2026-12-08', structure })).rejects.toThrow(/hoje até os próximos 7 dias/);
    await expect(withPlan.createStructuredExtraSession('u1', { date: '2026-12-02', structure: { blocks: [] } })).rejects.toThrow(BadRequestException);
    const noPlan = build({ trainingPlan: { findFirst: jest.fn(async () => null) }, trainingSession: { create } });
    await expect(noPlan.createStructuredExtraSession('u1', { date: '2026-12-02', structure })).rejects.toThrow(/Gere o treino da semana/);
    expect(create).not.toHaveBeenCalled();
  });
});
