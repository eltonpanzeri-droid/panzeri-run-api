import { EvolutionMetricService } from '../src/evolution/evolution-metric.service';

// Auditoria de 03/12/2026: gerar a semana nova arquiva a anterior; os treinos sem registro dela continuam prescritos.
const plan = (id: string, status: string, createdAt: string) => ({ id, status, startDate: new Date('2026-08-03T00:00:00Z'), createdAt: new Date(createdAt) });
const session = (id: string, day: string, km: number, p: ReturnType<typeof plan>, doneKm: number | null, modality = 'corrida') => ({
  id, scheduledDate: new Date(day + 'T00:00:00Z'), modality, distanceKm: km, structure: {}, origin: null, plan: p, executionLinks: [],
  completion: doneKm == null ? null : { status: 'done', completedAt: new Date(day + 'T12:00:00Z'), distanceKm: doneKm, perceivedEffort: null },
});
const service = (rows: unknown[]) => new EvolutionMetricService({ trainingSession: { findMany: async () => rows }, activityLog: { findMany: async () => [] } } as never);

describe('prescrito de semanas passadas', () => {
  const latest = plan('novo', 'archived', '2026-08-02T10:00:00Z');
  const old = plan('antigo', 'archived', '2026-08-01T10:00:00Z');
  const rows = [
    session('a', '2026-08-03', 11, latest, null), session('b', '2026-08-04', 11.4, latest, 11.4), session('c', '2026-08-05', 11, latest, null),
    session('x', '2026-08-06', 20, old, null), // versao substituida sem registro: nunca foi cumprida
  ];

  it('conta todos os treinos da ultima versao do programa e nao os da versao substituida', async () => {
    const [week] = (await service(rows).getSeries('aluna')).weeks;
    expect(week).toMatchObject({ sessoesPrescritas: 3, sessoesFeitas: 1, sessoesSemRegistro: 2, kmPrescritos: 33.4, kmPercorridos: 11.4 });
  });

  it('o filtro por modalidade nao promove uma versao substituida', async () => {
    const mixed = [session('f', '2026-08-03', 0, latest, null, 'forca'), session('x', '2026-08-06', 20, old, null)];
    expect((await service(mixed).getSeriesByModality('aluna', 'corrida')).weeks).toEqual([]);
  });
});
