import { CoachService } from '../src/coach/coach.service';
import { completionDataFromPayload, shoeIdFromPayload, summarizePayload, SHOE_KEY } from '../src/coach/cancelled-feedback';

// 15/12/2026 (caso Duane): restaurar feedback cancelado pela aluna a partir da copia guardada.
const refs = { nightlySleepLog: false, stressCheckin: false, contextEvent: false };
const payload = { id: 'old', userId: 'u1', sessionId: 's1', completedAt: '2026-12-15T09:30:00.000Z', status: 'done', durationMin: 39, distanceKm: 5.5, perceivedEffort: 6, notes: 'foi bom', details: null, adjustmentReasons: [], nightlySleepLogId: 'n1', stressCheckinId: 'k1', firstObservationAfterGapEventId: 'e1', [SHOE_KEY]: 'shoe1', shoeUsage: { id: 'x' } };

describe('dados para recriar o feedback', () => {
  it('descarta id e relacoes, reconstroi a data e solta vinculos que nao existem mais', () => {
    const data = completionDataFromPayload(payload, 'u1', 's1', refs) as Record<string, unknown>;
    expect(data.id).toBeUndefined();
    expect(data.shoeUsage).toBeUndefined();
    expect(data[SHOE_KEY]).toBeUndefined();
    expect(data.completedAt).toEqual(new Date('2026-12-15T09:30:00.000Z'));
    expect(data).toMatchObject({ userId: 'u1', sessionId: 's1', status: 'done', durationMin: 39, notes: 'foi bom', nightlySleepLogId: null, stressCheckinId: null, firstObservationAfterGapEventId: null });
    expect('details' in data).toBe(false);
  });
  it('mantem os vinculos que ainda existem e recusa payload invalido', () => {
    const data = completionDataFromPayload(payload, 'u1', 's1', { nightlySleepLog: true, stressCheckin: true, contextEvent: true }) as Record<string, unknown>;
    expect(data).toMatchObject({ nightlySleepLogId: 'n1', stressCheckinId: 'k1', firstObservationAfterGapEventId: 'e1' });
    expect(() => completionDataFromPayload(null, 'u1', 's1', refs)).toThrow('payload_invalido');
    expect(() => completionDataFromPayload([1], 'u1', 's1', refs)).toThrow('payload_invalido');
  });
  it('tenis e resumo', () => {
    expect(shoeIdFromPayload(payload)).toBe('shoe1');
    expect(shoeIdFromPayload({})).toBeNull();
    expect(summarizePayload(payload)).toEqual({ status: 'done', durationMin: 39, distanceKm: 5.5, perceivedEffort: 6, hasNotes: true });
  });
});

type Row = Record<string, any>;
function makeCoach(over: Row = {}) {
  const state: Row = { created: [] as Row[], shoeUsage: [] as Row[], notes: [] as Row[] };
  const version = { id: 'v1', userId: 'u1', sessionId: 's1', reason: 'cancelled_by_student', createdAt: new Date('2026-12-15T10:00:00Z'), payload };
  const session = { id: 's1', userId: 'u1', scheduledDate: new Date('2026-12-15T12:00:00Z'), title: 'Corrida', modality: 'corrida', completion: null };
  const prisma: any = {
    workoutFeedbackVersion: { findMany: jest.fn(async () => [version]), findFirst: jest.fn(async ({ where }: Row) => (where.id === 'v1' && where.userId === 'u1' ? version : null)) },
    trainingSession: { findMany: jest.fn(async () => [{ ...session, ...(over.session ?? {}) }]), findFirst: jest.fn(async () => (over.noSession ? null : { ...session, ...(over.session ?? {}) })) },
    nightlySleepLog: { count: jest.fn(async () => 0) }, stressCheckin: { count: jest.fn(async () => 1) }, contextEvent: { count: jest.fn(async () => 0) },
    $transaction: async (fn: (tx: unknown) => unknown) => fn(prisma),
    workoutCompletion: { create: jest.fn(async ({ data }: Row) => { if (over.duplicate) throw Object.assign(new Error('unique'), { code: 'P2002' }); state.created.push(data); return { id: 'new' }; }) },
    shoe: { count: jest.fn(async () => (over.shoeGone ? 0 : 1)) },
    shoeUsage: { create: jest.fn(async ({ data }: Row) => { state.shoeUsage.push(data); }) },
    studentProfileEvent: { create: jest.fn(async ({ data }: Row) => { state.notes.push(data); }) },
  };
  const link: any = { recomputeAfterCorrection: jest.fn(async () => ({})) };
  const service = new (CoachService as any)(prisma, {}, {}, {}, {}, {}, {}, {}, {}, {}, {}, {}, {}, link) as CoachService;
  return { service, prisma, state, link };
}

describe('restaurar feedback cancelado (treinador)', () => {
  it('lista so o que ainda pode voltar', async () => {
    expect(await makeCoach().service.listCancelledFeedbacks('u1')).toEqual([expect.objectContaining({ versionId: 'v1', scheduledDate: '2026-12-15', title: 'Corrida', durationMin: 39, hadShoe: true })]);
    expect(await makeCoach({ session: { completion: { id: 'ja' } } }).service.listCancelledFeedbacks('u1')).toEqual([]);
  });
  it('recria o feedback, devolve o tenis, registra no prontuario e refaz a analise', async () => {
    const { service, state, link } = makeCoach();
    expect(await service.restoreCancelledFeedback('u1', 'v1', 'coach-1')).toMatchObject({ restored: true, sessionId: 's1', shoeRestored: true });
    expect(state.created[0]).toMatchObject({ userId: 'u1', sessionId: 's1', status: 'done', stressCheckinId: 'k1', nightlySleepLogId: null });
    expect(state.shoeUsage).toEqual([{ shoeId: 'shoe1', workoutCompletionId: 'new', userId: 'u1' }]);
    expect(state.notes[0].content).toContain('Feedback restaurado');
    expect(link.recomputeAfterCorrection).toHaveBeenCalledWith('u1', expect.any(Date), expect.objectContaining({ sessionIds: ['s1'], completionsChanged: true, origin: 'coach', affectedDates: ['2026-12-15'] }));
  });
  it('tenis apagado nao impede a restauracao', async () => {
    const { service, state } = makeCoach({ shoeGone: true });
    await service.restoreCancelledFeedback('u1', 'v1', 'c');
    expect(state.shoeUsage).toEqual([]);
  });
  it('recusa: treino ja com feedback, clique duplo (P2002), treino inexistente e versao de outra aluna', async () => {
    await expect(makeCoach({ session: { completion: { id: 'x' } } }).service.restoreCancelledFeedback('u1', 'v1', 'c')).rejects.toThrow('ja tem feedback');
    await expect(makeCoach({ duplicate: true }).service.restoreCancelledFeedback('u1', 'v1', 'c')).rejects.toThrow('ja tem feedback');
    await expect(makeCoach({ noSession: true }).service.restoreCancelledFeedback('u1', 'v1', 'c')).rejects.toThrow('nao existe mais');
    await expect(makeCoach().service.restoreCancelledFeedback('outra', 'v1', 'c')).rejects.toThrow('nao encontrado');
  });
});
