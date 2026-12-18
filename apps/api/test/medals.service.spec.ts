import { MedalsService } from '../src/medals/medals.service';
import { EvolutionMetricService } from '../src/evolution/evolution-metric.service';

// Sistema de Medalhas (30/09/2026) — lado de leitura (etapa 5). Confirma que progresso usa
// EXECUÇÃO REAL e que a regra de segurança do item 16 (não empurrar medalha muito acima da
// prescrição como "próximo objetivo") é aplicada corretamente, sem nunca decidir treino.

function trainingSession(overrides: Record<string, unknown> = {}) {
  return {
    id: 's-default',
    userId: 'aluno-1',
    scheduledDate: new Date('2026-08-03T00:00:00Z'),
    modality: 'corrida',
    structure: {},
    plan: { status: 'active' },
    completion: null,
    executionLinks: [],
    ...overrides,
  };
}

function buildService(opts: {
  trainingSessions?: unknown[];
  workoutCompletionCount?: number;
  weeklyCheckIns?: unknown[];
  reassessmentCount?: number;
  unlockedCodes?: string[];
  activePlan?: { id: string } | null;
  planSessions?: unknown[];
}) {
  const {
    trainingSessions = [],
    workoutCompletionCount = 0,
    weeklyCheckIns = [],
    reassessmentCount = 0,
    unlockedCodes = [],
    activePlan = null,
    planSessions = [],
  } = opts;

  const prisma = {
    trainingSession: {
      findMany: jest.fn().mockImplementation(({ where }: { where?: { planId?: string } } = {}) =>
        Promise.resolve(where?.planId ? planSessions : trainingSessions),
      ),
      findFirst: jest.fn().mockImplementation(() => {
        const withDistance = trainingSessions.filter((s: unknown) => (s as { completion?: { distanceKm?: number } }).completion?.distanceKm != null);
        const sorted = [...withDistance].sort(
          (a, b) => (b as { completion: { distanceKm: number } }).completion.distanceKm - (a as { completion: { distanceKm: number } }).completion.distanceKm,
        );
        return Promise.resolve(sorted[0] ?? null);
      }),
    },
    workoutCompletion: { count: jest.fn().mockResolvedValue(workoutCompletionCount) },
    weeklyCheckIn: { findMany: jest.fn().mockResolvedValue(weeklyCheckIns) },
    reassessment: { count: jest.fn().mockResolvedValue(reassessmentCount) },
    userAchievement: {
      findMany: jest.fn().mockResolvedValue(unlockedCodes.map((code) => ({ achievement: { code } }))),
    },
    userAchievementTransition: { findMany: jest.fn().mockResolvedValue([]) },
    trainingPlan: { findFirst: jest.fn().mockResolvedValue(activePlan) },
  };
  const evolutionMetric = new EvolutionMetricService({ trainingSession: { findMany: jest.fn().mockResolvedValue(trainingSessions) }, activityLog: { findMany: jest.fn().mockResolvedValue([]) } } as never);
  const medalEvaluation = { evaluateForUser: jest.fn().mockResolvedValue([]) };
  const service = new MedalsService(prisma as never, evolutionMetric, medalEvaluation as never);
  return { service, prisma, medalEvaluation };
}

describe('MedalsService.getSummary', () => {
  it('reavalia categorias de fechamento semanal ANTES de ler (nao existe cron dedicado)', async () => {
    const { service, medalEvaluation } = buildService({});
    await service.getSummary('aluno-1');
    expect(medalEvaluation.evaluateForUser).toHaveBeenCalledWith('aluno-1', 'week_closed');
  });

  it('leitura continua funcionando mesmo se a reavaliacao lazy falhar', async () => {
    const { service, medalEvaluation } = buildService({});
    medalEvaluation.evaluateForUser.mockRejectedValue(new Error('falhou'));
    await expect(service.getSummary('aluno-1')).resolves.toEqual(expect.objectContaining({ unlocked: [], progress: expect.any(Array) }));
  });
});

describe('MedalsService.getProgress — próxima conquista por categoria', () => {
  it('mostra o PRÓXIMO limiar nao conquistado, nunca o ja conquistado', async () => {
    const { service } = buildService({ workoutCompletionCount: 7, unlockedCodes: ['treinos_concluidos_1', 'treinos_concluidos_5'] });
    const progress = await service.getProgress('aluno-1');
    const treinos = progress.find((p) => p.category === 'treinos_concluidos');
    expect(treinos?.code).toBe('treinos_concluidos_10');
    expect(treinos?.currentValue).toBe(7);
  });

  it('categoria totalmente conquistada nao aparece em progress', async () => {
    const allTreinosCodes = ['treinos_concluidos_1', 'treinos_concluidos_5', 'treinos_concluidos_10', 'treinos_concluidos_25', 'treinos_concluidos_50', 'treinos_concluidos_100', 'treinos_concluidos_250', 'treinos_concluidos_500', 'treinos_concluidos_1000'];
    const { service } = buildService({ workoutCompletionCount: 2000, unlockedCodes: allTreinosCodes });
    const progress = await service.getProgress('aluno-1');
    expect(progress.find((p) => p.category === 'treinos_concluidos')).toBeUndefined();
  });
});

describe('MedalsService.getProgress — regra de segurança da prescrição (item 16/seção 16)', () => {
  it('sem plano ativo (sem prescricao pra comparar): nunca filtra, recommendedAsNextGoal fica null', async () => {
    const { service } = buildService({ activePlan: null });
    const progress = await service.getProgress('aluno-1');
    const volumeSemanal = progress.find((p) => p.category === 'volume_semanal');
    expect(volumeSemanal?.recommendedAsNextGoal).toBeNull();
  });

  it('limiar dentro de 1.5x da prescricao atual: recomendado', async () => {
    const { service } = buildService({
      activePlan: { id: 'plan-1' },
      planSessions: [{ distanceKm: 8 }, { distanceKm: 8 }], // 16km/semana prescritos
    });
    const progress = await service.getProgress('aluno-1');
    const volumeSemanal10 = progress.find((p) => p.category === 'volume_semanal'); // primeiro nao conquistado: 10km
    expect(volumeSemanal10?.threshold).toBe(10);
    expect(volumeSemanal10?.recommendedAsNextGoal).toBe(true); // 10 <= 16*1.5
  });

  it('limiar MUITO acima da prescricao atual: existe no catalogo mas nao e recomendado (nunca estimula excesso)', async () => {
    const { service } = buildService({
      activePlan: { id: 'plan-1' },
      planSessions: [{ distanceKm: 2 }], // 2km/semana prescritos — bem pouco
      unlockedCodes: ['volume_semanal_corrida_10km'], // ja passou dos 10km, proximo seria 20km
    });
    const progress = await service.getProgress('aluno-1');
    const volumeSemanal20 = progress.find((p) => p.category === 'volume_semanal');
    expect(volumeSemanal20?.threshold).toBe(20);
    expect(volumeSemanal20?.recommendedAsNextGoal).toBe(false); // 20 > 2*1.5=3
  });
});

describe('MedalsService.getProgress — sustentacao_volume usa streak ATUAL (nao o historico maximo)', () => {
  it('cada patamar aparece com sua propria proxima medalha e progresso independente', async () => {
    const { service } = buildService({});
    const progress = await service.getProgress('aluno-1');
    const sustentacao = progress.filter((p) => p.category === 'sustentacao_volume');
    expect(sustentacao).toHaveLength(6); // 6 patamares, cada um com sua propria "proxima"
  });
});

describe('MedalsService.getUnlocked', () => {
  it('mostra a data em que a semana fechou e oculta concessões historicamente retraídas', async () => {
    const period = new Date('2026-09-07T00:00:00Z');
    const prisma = { userAchievement: { findMany: jest.fn().mockResolvedValue([
      { achievement: { code: 'volume_semanal_corrida_50km', category: 'volume_semanal', name: '50km', description: '', grau: 'ouro', unit: 'km' },
        unlockedAt: new Date('2026-10-01T00:00:00Z'), value: 50.2, periodStart: period, periodEnd: period, modality: 'corrida', evidence: { weekStart: '2026-09-07' } },
      { achievement: { code: 'volume_semanal_corrida_100km', category: 'volume_semanal', name: '100km', description: '', grau: 'ouro', unit: 'km' },
        unlockedAt: new Date('2026-10-01T00:00:00Z'), value: 100, periodStart: period, periodEnd: period, modality: 'corrida',
        evidence: { weekStart: '2026-09-07', _volumeReconciliation: { status: 'retracted' } } },
    ]) }, userAchievementTransition: { findMany: jest.fn().mockResolvedValue([]) }, user: { findUnique: jest.fn().mockResolvedValue({ createdAt: new Date('2026-06-22T00:00:00Z') }) } };
    const service = new MedalsService(prisma as never, {} as never, {} as never);
    const unlocked = await service.getUnlocked('aluno-1');
    expect(unlocked).toHaveLength(1);
    expect(unlocked[0].unlockedAt.toISOString()).toBe('2026-09-14T00:00:00.000Z');
    expect(unlocked[0].processedAt.toISOString()).toBe('2026-10-01T00:00:00.000Z');
  });

  it('devolve as medalhas conquistadas com os dados de evidencia/execucao real preservados', async () => {
    const unlockedAt = new Date('2026-09-01T00:00:00Z');
    const prisma = {
      userAchievement: {
        findMany: jest.fn().mockResolvedValue([
          {
            achievement: { code: 'distancia_unica_corrida_10km', category: 'distancia_unica', name: '10km numa corrida', description: 'd', grau: 'prata', unit: 'km' },
            unlockedAt,
            value: 10.4,
            periodStart: unlockedAt,
            periodEnd: unlockedAt,
            modality: 'corrida',
          },
        ]),
      },
      userAchievementTransition: { findMany: jest.fn().mockResolvedValue([]) },
      user: { findUnique: jest.fn().mockResolvedValue({ createdAt: new Date('2026-06-22T00:00:00Z') }) },
    };
    const service = new MedalsService(prisma as never, {} as never, { evaluateForUser: jest.fn() } as never);
    const unlocked = await service.getUnlocked('aluno-1');
    expect(unlocked).toEqual([
      expect.objectContaining({ code: 'distancia_unica_corrida_10km', value: 10.4, grau: 'prata' }),
    ]);
  });
});

describe('MedalsService.getUnlocked: data real da conquista (18/12/2026)', () => {
  const award = (code: string, category: string, periodStart: Date | null, periodEnd: Date | null) => ({
    achievement: { code, category, name: code, description: '', grau: 'ouro', unit: 'km' },
    unlockedAt: new Date('2026-12-16T12:00:00Z'), value: 36.1, periodStart, periodEnd, modality: 'corrida', evidence: {},
  });
  it('medalha de distancia vale o dia do treino, nao o do processamento, e avisa quando e anterior a entrada no Panzeri Run', async () => {
    const run = new Date('2026-03-21T00:00:00Z');
    const prisma = {
      userAchievement: { findMany: jest.fn().mockResolvedValue([award('distancia_unica_corrida_35km', 'distancia_unica', run, run)]) },
      userAchievementTransition: { findMany: jest.fn().mockResolvedValue([]) },
      user: { findUnique: jest.fn().mockResolvedValue({ createdAt: new Date('2026-06-22T00:00:00Z') }) },
    };
    const [medal] = await new MedalsService(prisma as never, {} as never, {} as never).getUnlocked('aluno-1');
    expect(medal.unlockedAt.toISOString()).toBe('2026-03-21T00:00:00.000Z');
    expect(medal.processedAt.toISOString()).toBe('2026-12-16T12:00:00.000Z');
    expect(medal.beforeJoin).toBe(true);
  });
  it('constancia e aderencia valem o dia em que a semana fechou; treino depois da entrada nao e historico', async () => {
    const monday = new Date('2026-11-30T00:00:00Z');
    const prisma = {
      userAchievement: { findMany: jest.fn().mockResolvedValue([award('constancia_semanas_16', 'constancia', null, monday), award('distancia_unica_corrida_30km', 'distancia_unica', new Date('2026-09-30T00:00:00Z'), new Date('2026-09-30T00:00:00Z'))]) },
      userAchievementTransition: { findMany: jest.fn().mockResolvedValue([]) },
      user: { findUnique: jest.fn().mockResolvedValue({ createdAt: new Date('2026-06-22T00:00:00Z') }) },
    };
    const unlocked = await new MedalsService(prisma as never, {} as never, {} as never).getUnlocked('aluno-1');
    const byCode = Object.fromEntries(unlocked.map((m) => [m.code, m]));
    expect(byCode.constancia_semanas_16.unlockedAt.toISOString()).toBe('2026-12-07T00:00:00.000Z');
    expect(byCode.distancia_unica_corrida_30km.beforeJoin).toBe(false);
  });
});

describe('MedalsService.getUnlocked: data do evento das medalhas por contagem (18/12/2026)', () => {
  const award = (code: string, category: string, threshold: number) => ({
    achievement: { code, category, name: code, description: '', grau: 'bronze', unit: null, threshold },
    unlockedAt: new Date('2026-12-16T12:00:00Z'), value: 159, periodStart: null, periodEnd: null, modality: null, evidence: {},
  });
  const dayRow = (iso: string) => ({ session: { scheduledDate: new Date(`${iso}T00:00:00Z`) } });

  it('o 100o treino vale o dia do 100o treino, nao o do processamento', async () => {
    const days = Array.from({ length: 120 }, (_, i) => dayRow(new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10)));
    const prisma = {
      userAchievement: { findMany: jest.fn().mockResolvedValue([award('treinos_concluidos_100', 'treinos_concluidos', 100), award('treinos_concluidos_999', 'treinos_concluidos', 999)]) },
      userAchievementTransition: { findMany: jest.fn().mockResolvedValue([]) },
      user: { findUnique: jest.fn().mockResolvedValue({ createdAt: new Date('2026-06-22T00:00:00Z') }) },
      workoutCompletion: { findMany: jest.fn().mockResolvedValue(days) },
    };
    const unlocked = await new MedalsService(prisma as never, {} as never, {} as never).getUnlocked('aluno-1');
    const byCode = Object.fromEntries(unlocked.map((m) => [m.code, m]));
    expect(byCode.treinos_concluidos_100.unlockedAt.toISOString()).toBe('2026-04-10T00:00:00.000Z');
    expect(byCode.treinos_concluidos_100.beforeJoin).toBe(true);
    // sem N eventos nao ha data de evento: cai na de processamento
    expect(byCode.treinos_concluidos_999.unlockedAt.toISOString()).toBe('2026-12-16T12:00:00.000Z');
  });
  it('check-ins pulados nao contam e o check-in vale o dia em que a semana fechou; reavaliacao vale o dia em que foi concluida', async () => {
    const prisma = {
      userAchievement: { findMany: jest.fn().mockResolvedValue([award('checkins_2', 'checkins', 2), award('reavaliacoes_1', 'reavaliacoes', 1)]) },
      userAchievementTransition: { findMany: jest.fn().mockResolvedValue([]) },
      user: { findUnique: jest.fn().mockResolvedValue({ createdAt: new Date('2026-06-22T00:00:00Z') }) },
      weeklyCheckIn: { findMany: jest.fn().mockResolvedValue([
        { checkinVersion: 2, checkinSkipped: false, elaborationSatisfaction: null, weekStartDate: new Date('2026-10-05T00:00:00Z') },
        { checkinVersion: 2, checkinSkipped: true, elaborationSatisfaction: null, weekStartDate: new Date('2026-10-12T00:00:00Z') },
        { checkinVersion: 1, checkinSkipped: false, elaborationSatisfaction: 0, weekStartDate: new Date('2026-10-19T00:00:00Z') },
        { checkinVersion: 2, checkinSkipped: false, elaborationSatisfaction: null, weekStartDate: new Date('2026-10-26T00:00:00Z') },
      ]) },
      reassessment: { findMany: jest.fn().mockResolvedValue([{ completedAt: new Date('2026-09-15T10:00:00Z') }]) },
    };
    const unlocked = await new MedalsService(prisma as never, {} as never, {} as never).getUnlocked('aluno-1');
    const byCode = Object.fromEntries(unlocked.map((m) => [m.code, m]));
    expect(byCode.checkins_2.unlockedAt.toISOString()).toBe('2026-11-02T00:00:00.000Z');
    expect(byCode.reavaliacoes_1.unlockedAt.toISOString()).toBe('2026-09-15T10:00:00.000Z');
  });
  it('se a consulta da data do evento falhar, a tela nao cai: vale a data de processamento', async () => {
    const prisma = {
      userAchievement: { findMany: jest.fn().mockResolvedValue([award('treinos_concluidos_5', 'treinos_concluidos', 5)]) },
      userAchievementTransition: { findMany: jest.fn().mockResolvedValue([]) },
      user: { findUnique: jest.fn().mockResolvedValue({ createdAt: new Date('2026-06-22T00:00:00Z') }) },
      workoutCompletion: { findMany: jest.fn().mockRejectedValue(new Error('db')) },
    };
    const [medal] = await new MedalsService(prisma as never, {} as never, {} as never).getUnlocked('aluno-1');
    expect(medal.unlockedAt.toISOString()).toBe('2026-12-16T12:00:00.000Z');
  });
});
