import { belongsToPlanWeek, onlyVisibleSessions, pairPendingWithFeedback } from '../src/activity-execution/session-validity';

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

describe('treinos visiveis e km sem contar em dobro (16/12/2026)', () => {
  const prisma = {
    trainingPlan: {
      findMany: async () => [
        { id: 'velho', startDate: day('2026-07-27'), createdAt: day('2026-07-26') },
        { id: 'valido', startDate: day('2026-07-27'), createdAt: day('2026-07-27') },
      ],
    },
  };

  it('versao antiga da semana sem registro nao vira opcao; com registro continua', async () => {
    const sessions = [
      { id: 'a', planId: 'velho', completion: null, executionLinks: [] },
      { id: 'b', planId: 'velho', completion: { id: 'c1' }, executionLinks: [] },
      { id: 'c', planId: 'valido', completion: null, executionLinks: [] },
    ];
    expect((await onlyVisibleSessions(prisma, 'u', sessions)).map((s) => s.id)).toEqual(['b', 'c']);
  });

  it('semana de 27/07: o que ja esta no registro nao soma de novo, a corrida sem registro continua', () => {
    const feedback = [
      { id: 's1', isoDate: '2026-07-28', modality: 'corrida', distanceKm: 7.6 },
      { id: 's2', isoDate: '2026-07-30', modality: 'corrida', distanceKm: 14 },
    ];
    const pending = [
      { id: 'p1', isoDate: '2026-07-28', sport: 'corrida', distanceKm: 7.62 },
      { id: 'p2', isoDate: '2026-07-30', sport: 'corrida', distanceKm: 14.01 },
      { id: 'p3', isoDate: '2026-08-01', sport: 'corrida', distanceKm: 16.1 },
    ];
    const paired = new Set(pairPendingWithFeedback(feedback, pending).values());
    expect([...paired].sort()).toEqual(['p1', 'p2']);
  });

  it('distancias muito diferentes no mesmo dia sao esforcos diferentes', () => {
    const paired = pairPendingWithFeedback(
      [{ id: 's1', isoDate: '2026-07-28', modality: 'corrida', distanceKm: 14 }],
      [{ id: 'p1', isoDate: '2026-07-28', sport: 'corrida', distanceKm: 5 }],
    );
    expect(paired.size).toBe(0);
  });

  it('extra de junho preso ao programa de dezembro nao pertence aquela semana', () => {
    const planStart = day('2026-12-14');
    expect(belongsToPlanWeek({ origin: 'device_extra', scheduledDate: day('2026-06-07') }, planStart)).toBe(false);
    expect(belongsToPlanWeek({ origin: 'device_extra', scheduledDate: day('2026-12-20') }, planStart)).toBe(true);
    expect(belongsToPlanWeek({ origin: 'ai', scheduledDate: day('2026-06-07') }, planStart)).toBe(true);
  });
});
