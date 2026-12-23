// 23/12/2026 (aluna 0000057, Zepp): treino com muitos registros era recusado como "grande demais". Agora a serie e' afinada e o treino entra, com os totais vindos do resumo da sessao.
jest.mock('fit-file-parser', () => {
  const start = new Date('2026-12-23T16:00:00Z');
  const build = (n: number) => ({
    sessions: [{ start_time: start, timestamp: new Date(start.getTime() + 3600_000), total_timer_time: 3600, total_distance: 10_000, sport: 'running' }],
    records: Array.from({ length: n }, (_, i) => ({ timestamp: new Date(start.getTime() + i * 10), heart_rate: 150 })),
  });
  return { __esModule: true, default: class { async parseAsync() { return build((global as any).__FIT_RECORDS__ ?? 10); } } };
});
import { readFitActivity, FitReadError } from '../src/fit/fit-reader';

describe('leitor de FIT com muitos registros', () => {
  afterEach(() => { delete (global as any).__FIT_RECORDS__; });
  it('120 mil registros: afina a serie em vez de recusar, e avisa na nota', async () => {
    (global as any).__FIT_RECORDS__ = 120_000;
    const fit = await readFitActivity(Buffer.from([1]));
    expect(fit.points.length).toBeLessThanOrEqual(50_001);
    expect(fit.points.length).toBeGreaterThan(1000);
    expect(fit.notes.some((n) => n.startsWith('series_thinned'))).toBe(true);
    expect(fit.distanceMeters).toBe(10_000);
  });
  it('poucos registros: nada muda', async () => {
    (global as any).__FIT_RECORDS__ = 100;
    const fit = await readFitActivity(Buffer.from([1]));
    expect(fit.notes.some((n) => n.startsWith('series_thinned'))).toBe(false);
  });
  it('acima do teto de memoria (1 milhao) continua recusado como grande demais', async () => {
    (global as any).__FIT_RECORDS__ = 1_000_001;
    await expect(readFitActivity(Buffer.from([1]))).rejects.toMatchObject({ code: 'too_large' });
    expect(FitReadError).toBeDefined();
  });
});
