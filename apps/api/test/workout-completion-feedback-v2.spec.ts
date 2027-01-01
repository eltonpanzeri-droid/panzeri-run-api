import { BadRequestException } from '@nestjs/common';
import { WorkoutCompletionsService, sleepDurationHoursEstimate, executionVsPrescribedLabel } from '../src/workout-completions/workout-completions.service';

// 24/09/2026 — regressao da reestruturacao do feedback individual de treino (16 perguntas, v2).
// Garante: (1) cliente v2 precisa preencher as perguntas novas; (2) cliente v1 (app antigo)
// continua funcionando sem elas; (3) as perguntas substituidas (satisfactionCapacidade/
// postWorkoutFeeling) deixam de ser exigidas quando o cliente e' v2, sem quebrar quem ainda envia
// a v1.
describe('WorkoutCompletionsService.upsert — validacao do feedback v2', () => {
  function buildService(overrides: { routineMismatchNote?: string | null } = {}) {
    const session = {
      id: 'session-1',
      userId: 'user-1',
      scheduledDate: new Date('2026-09-01T00:00:00.000Z'),
      title: 'Corrida leve',
      modality: 'corrida',
      routineMismatchNote: overrides.routineMismatchNote ?? null,
    };
    const prisma = {
      trainingSession: { findFirst: jest.fn().mockResolvedValue(session) },
      workoutCompletion: {
        findUnique: jest.fn().mockResolvedValue(null),
        upsert: jest.fn().mockImplementation(({ create }: any) => Promise.resolve({ id: 'completion-1', ...create })),
      },
      user: { findUnique: jest.fn().mockResolvedValue({ id: 'user-1', name: 'Aluna Teste', studentCode: 1 }), findMany: jest.fn().mockResolvedValue([]) },
      userNotification: { createMany: jest.fn().mockResolvedValue({ count: 0 }) },
      // 01/10/2026: sono/estresse passaram a resolver um registro compartilhado antes do completion.
      nightlySleepLog: {
        upsert: jest.fn().mockImplementation(({ create }: any) => Promise.resolve({ id: 'night-1', ...create })),
      },
      stressCheckin: {
        findFirst: jest.fn().mockResolvedValue(null),
        update: jest.fn().mockImplementation(({ data }: any) => Promise.resolve({ id: 'stress-1', ...data })),
        create: jest.fn().mockImplementation(({ data }: any) => Promise.resolve({ id: 'stress-1', ...data })),
      },
    };
    const config = { get: jest.fn().mockReturnValue('') };
    const studentProfile = { recordEvent: jest.fn().mockResolvedValue(undefined) };
    const telegram = { notifyCoach: jest.fn().mockResolvedValue(undefined) };
    const contextEvents = { linkFirstObservationIfPending: jest.fn().mockResolvedValue(undefined) };
    const service = new WorkoutCompletionsService(prisma as never, config as never, studentProfile as never, telegram as never, contextEvents as never, { record: jest.fn() } as never, { evaluateForUser: jest.fn().mockResolvedValue([]) } as never, { setUsage: jest.fn() } as never);
    return { service, prisma };
  }

  const baseDto = {
    sessionId: 'session-1',
    status: 'done' as const,
    perceivedEffort: 6,
    satisfactionElaboracao: 'gostei',
    painFlag: 'none',
  };

  it('exige todas as perguntas do bloco Sono quando o cliente e v2', async () => {
    const { service } = buildService();
    await expect(service.upsert('user-1', {
      ...baseDto,
      // Presenca de QUALQUER campo v2 (aqui, executionVsPrescribed) ja marca o cliente como v2.
      executionVsPrescribed: 3,
      postPhysicalFatigue: 2,
      postMentalFatigue: 2,
      emotionalExperienceDuring: 4,
      mentalStateChangePrePost: 4,
      preMentalFatigue: 2,
      // sleepDurationCategory/sleepScheduleIrregularity/sleepInterruption/sleepDifficulty faltando
    } as never)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('aceita um envio v2 completo com as 16 perguntas preenchidas', async () => {
    const { service, prisma } = buildService();
    const result = await service.upsert('user-1', {
      ...baseDto,
      preSleepQuality: 4,
      sleepDurationCategory: '7_a_8h',
      bedtimeShiftDirection: 'on_time' as const,
      wakeTimeShiftDirection: 'on_time' as const,
      sleepInterruption: 2,
      sleepDifficulty: 1,
      prePhysicalFatigue: 2,
      preMentalFatigue: 2,
      preStressLevel: 2,
      preMotivation: 4,
      executionVsPrescribed: 3,
      postPhysicalFatigue: 3,
      postMentalFatigue: 2,
      emotionalExperienceDuring: 4,
      mentalStateChangePrePost: 4,
    } as never);
    expect(result).toBeTruthy();
    expect(prisma.workoutCompletion.upsert).toHaveBeenCalledWith(expect.objectContaining({
      create: expect.objectContaining({ feedbackVersion: 2, sleepDurationCategory: '7_a_8h' }),
    }));
  });

  it('cliente v1 (app antigo, sem nenhum campo v2) continua funcionando normalmente', async () => {
    const { service, prisma } = buildService();
    const result = await service.upsert('user-1', {
      ...baseDto,
      preSleepQuality: 4,
      prePhysicalFatigue: 2,
      preStressLevel: 2,
      preMotivation: 4,
      satisfactionCapacidade: 'gostei',
      postWorkoutFeeling: 4,
    } as never);
    expect(result).toBeTruthy();
    expect(prisma.workoutCompletion.upsert).toHaveBeenCalledWith(expect.objectContaining({
      create: expect.objectContaining({ feedbackVersion: 1 }),
    }));
  });

  it('nao exige satisfactionCapacidade/postWorkoutFeeling (perguntas antigas) quando o cliente e v2', async () => {
    const { service } = buildService();
    await expect(service.upsert('user-1', {
      ...baseDto,
      preSleepQuality: 4,
      sleepDurationCategory: '7_a_8h',
      bedtimeShiftDirection: 'on_time' as const,
      wakeTimeShiftDirection: 'on_time' as const,
      sleepInterruption: 2,
      sleepDifficulty: 1,
      prePhysicalFatigue: 2,
      preMentalFatigue: 2,
      preStressLevel: 2,
      preMotivation: 4,
      executionVsPrescribed: 3,
      postPhysicalFatigue: 3,
      postMentalFatigue: 2,
      emotionalExperienceDuring: 4,
      mentalStateChangePrePost: 4,
      // satisfactionCapacidade e postWorkoutFeeling propositalmente ausentes
    } as never)).resolves.toBeTruthy();
  });
});

describe('sleepDurationHoursEstimate', () => {
  it('transcreve a categoria escolhida pro ponto medio em horas, sem interpretar como intensidade', () => {
    expect(sleepDurationHoursEstimate('menos_5h')).toBe(4.5);
    expect(sleepDurationHoursEstimate('7_a_8h')).toBe(7.5);
    expect(sleepDurationHoursEstimate('mais_9h')).toBe(9.5);
    expect(sleepDurationHoursEstimate(undefined)).toBeUndefined();
  });
});

describe('executionVsPrescribedLabel', () => {
  it('3 e o ponto de referencia (fez como prescrito), nao "neutro" nem "ruim"', () => {
    expect(executionVsPrescribedLabel(3)).toBe('Fez como prescrito');
    expect(executionVsPrescribedLabel(1)).toBe('Fez bem menos que o prescrito');
    expect(executionVsPrescribedLabel(5)).toBe('Fez bem mais que o prescrito');
  });
});

// 31/12/2026 (ordem de Elton): "Confirmar treino e pular feedback". O treino conta como feito, as respostas ficam VAZIAS (nunca zero) e o pulo fica registrado em feedbackSkippedAt.
describe('WorkoutCompletionsService.upsert: pular o feedback', () => {
  function build(previous: Record<string, unknown> | null = null) {
    const session = { id: 'session-1', userId: 'user-1', scheduledDate: new Date('2026-12-30T00:00:00.000Z'), title: 'Corrida leve', modality: 'corrida', routineMismatchNote: null };
    const prisma = {
      trainingSession: { findFirst: jest.fn().mockResolvedValue(session) },
      workoutCompletion: {
        findUnique: jest.fn().mockResolvedValue(previous),
        upsert: jest.fn().mockImplementation(({ create }: any) => Promise.resolve({ id: 'completion-1', ...create })),
      },
      user: { findUnique: jest.fn().mockResolvedValue({ id: 'user-1', name: 'Aluna Teste', studentCode: 1 }), findMany: jest.fn().mockResolvedValue([]) },
      userNotification: { createMany: jest.fn().mockResolvedValue({ count: 0 }) },
      nightlySleepLog: { upsert: jest.fn() },
      stressCheckin: { findFirst: jest.fn().mockResolvedValue(null), update: jest.fn(), create: jest.fn() },
    };
    const telegram = { notifyCoach: jest.fn().mockResolvedValue(undefined) };
    const service = new WorkoutCompletionsService(prisma as never, { get: jest.fn().mockReturnValue('') } as never, { recordEvent: jest.fn().mockResolvedValue(undefined) } as never, telegram as never, { linkFirstObservationIfPending: jest.fn().mockResolvedValue(undefined) } as never, { record: jest.fn() } as never, { evaluateForUser: jest.fn().mockResolvedValue([]) } as never, { setUsage: jest.fn() } as never);
    return { service, prisma, telegram };
  }
  const skipDto = { sessionId: 'session-1', status: 'done' as const, skipFeedback: true };

  it('confirma o treino sem nenhuma resposta: nada e inventado e o pulo fica registrado', async () => {
    const { service, prisma } = build();
    await expect(service.upsert('user-1', { ...skipDto } as never)).resolves.toBeTruthy();
    const { create } = prisma.workoutCompletion.upsert.mock.calls[0][0];
    expect(create.status).toBe('done');
    expect(create.feedbackSkippedAt).toBeInstanceOf(Date);
    for (const field of ['perceivedEffort', 'painFlag', 'painIntensity', 'preSleepQuality', 'sleepDurationCategory', 'preStressLevel', 'postPhysicalFatigue', 'satisfactionElaboracao', 'executionBehavior']) {
      expect(create[field]).toBeUndefined();
    }
    expect(prisma.nightlySleepLog.upsert).not.toHaveBeenCalled();
  });

  it('avisa o treinador no Telegram quando a aluna pula o feedback (uma vez so)', async () => {
    const { service, telegram } = build();
    await service.upsert('user-1', { ...skipDto } as never);
    await new Promise((resolve) => setImmediate(resolve));
    expect(telegram.notifyCoach).toHaveBeenCalledTimes(1);
    const text = String(telegram.notifyCoach.mock.calls[0][0]);
    expect(text).toContain('Feedback pulado');
    expect(text).toContain('Aluna Teste');
    expect(text).toContain('preferiu pular o feedback');
  });

  it('nao avisa quando o pulo chega sobre um feedback que ja estava respondido', async () => {
    const { service, telegram } = build({ id: 'c1', perceivedEffort: 7, painIntensity: null, completedAt: new Date('2026-12-30T12:00:00Z'), stressCheckinId: null });
    await service.upsert('user-1', { ...skipDto } as never);
    await new Promise((resolve) => setImmediate(resolve));
    expect(telegram.notifyCoach).not.toHaveBeenCalled();
  });

  it('sem a marca de pular, o feedback continua obrigatorio como antes', async () => {
    const { service } = build();
    await expect(service.upsert('user-1', { sessionId: 'session-1', status: 'done' } as never)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('pular so vale para "fiz como planejado": com ajustes ou nao feito, as regras de sempre continuam', async () => {
    const { service } = build();
    await expect(service.upsert('user-1', { sessionId: 'session-1', status: 'adjusted', skipFeedback: true } as never)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('pular nao apaga um feedback que a aluna ja tinha respondido de verdade', async () => {
    const { service, prisma } = build({ id: 'c1', perceivedEffort: 7, painIntensity: null, completedAt: new Date('2026-12-30T12:00:00Z'), stressCheckinId: null });
    await service.upsert('user-1', { ...skipDto } as never);
    expect(prisma.workoutCompletion.upsert.mock.calls[0][0].update.feedbackSkippedAt).toBeUndefined();
  });

  it('responder de verdade depois limpa a marca de pulo', async () => {
    const { service, prisma } = build({ id: 'c1', perceivedEffort: null, feedbackSkippedAt: new Date(), painIntensity: null, completedAt: new Date('2026-12-30T12:00:00Z'), stressCheckinId: null });
    await service.upsert('user-1', { sessionId: 'session-1', status: 'done', perceivedEffort: 6, satisfactionElaboracao: 'gostei', satisfactionCapacidade: 'ok', painFlag: 'none' } as never);
    expect(prisma.workoutCompletion.upsert.mock.calls[0][0].update.feedbackSkippedAt).toBeNull();
  });
});
