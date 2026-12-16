import { buildHistorySummary } from '../src/history-summary/history-summary';
import { computeBestMarks } from '../src/best-marks/best-marks';

describe('resumo do historico: sempre diz de quando e (16/12/2026)', () => {
  const run = (localDate: string, km: number, minutes: number) => ({ localDate, km, durationSec: minutes * 60, avgHeartRateBpm: 150 });
  const mark = (id: string, localDate: string, meters: number, minutes: number) => ({ id, source: 'manual' as const, provider: null, startedAt: new Date(`${localDate}T12:00:00Z`), localDate, distanceMeters: meters, durationSec: minutes * 60, series: [] });
  const runs = [run('2023-05-07', 42.2, 240), run('2023-05-14', 5, 24), run('2026-11-10', 5, 28), run('2026-12-10', 12, 75)];
  const marks = computeBestMarks([mark('a', '2023-05-14', 5000, 24), mark('b', '2026-11-10', 5000, 28)] as never);
  const text = buildHistorySummary({ runs, marks, today: '2026-12-16', blocked: ['strava'] });

  it('marca antiga e recente lado a lado, com data e idade', () => {
    expect(text).toContain('5 km: 24:00 em 14/05/2023 (há 3 anos) | 28:00 em 10/11/2026');
    expect(text).toContain('De sempre: 42,2 km em 07/05/2023 (há 3 anos).');
    expect(text).toContain('Últimos 90 dias: 12 km.');
  });
  it('lacuna vira "sem registro", nunca zero, e o que a IA nao le fica dito', () => {
    expect(text).toContain('SEM REGISTRO');
    expect(text).toContain('Fontes que a IA não pode ler e ficaram de fora: strava.');
    expect(text).toContain('nunca houve 3 registros em 7 dias');
  });
  it('sem corridas nao inventa nada', () => {
    expect(buildHistorySummary({ runs: [], marks: [], today: '2026-12-16', blocked: [] })).toContain('Sem corridas registradas.');
  });
});
