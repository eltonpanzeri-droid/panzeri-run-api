import { withEffectiveExecution } from '../src/activity-execution/effective-execution';

const link = (meters: number | null, seconds: number | null) => ({ activityLog: { id: 'a', distanceMeters: meters, durationSec: seconds, provider: 'POLAR' } });

describe('regra unica do que foi feito', () => {
  it('relogio vinculado vale mais que o digitado, mesmo em "nao fiz"', () => {
    const out = withEffectiveExecution({ completion: { status: 'missed', distanceKm: 11, durationMin: 69, avgPaceSecondsKm: 376 }, executionLinks: [link(4900, 1800)] });
    expect(out.completion).toMatchObject({ status: 'done', distanceKm: 4.9, durationMin: 30, avgPaceSecondsKm: 367 });
  });

  it('treino apenas no relogio conta como feito', () => {
    expect(withEffectiveExecution({ completion: null, executionLinks: [link(5000, 1950)] }).completion).toMatchObject({ status: 'done', distanceKm: 5 });
  });

  it('"nao fiz" sem relogio nao carrega numero nenhum', () => {
    const out = withEffectiveExecution({ completion: { status: 'missed', distanceKm: 3.5, durationMin: 23, avgPaceSecondsKm: 394 }, executionLinks: [] });
    expect(out.completion).toMatchObject({ status: 'missed', distanceKm: null, durationMin: null, avgPaceSecondsKm: null });
  });

  it('sem relogio e sem registro continua sem registro', () => {
    expect(withEffectiveExecution({ completion: null, executionLinks: [] }).completion).toBeNull();
  });
});
