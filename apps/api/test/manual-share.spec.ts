import { manualRunRoute } from '../../mobile/src/manualShare';

describe('cartao de compartilhar de treino digitado a mao', () => {
  it('monta o cartao com os numeros informados, sem percurso', () => {
    const route = manualRunRoute({ isoDate: '2026-12-06', distanceKm: 8, durationMin: 48 });
    expect(route).toMatchObject({ distanceKm: 8, durationSec: 2880, avgPaceSecondsKm: 360, points: [], activityLogId: null });
    expect(route?.startedAt).toBe('2026-12-06T12:00:00.000Z');
  });
  it('bike digitada a mao: esporte bike e sem ritmo por km', () => {
    expect(manualRunRoute({ isoDate: '2026-12-06', distanceKm: 30, durationMin: 60, avgPaceSecondsKm: 120, sport: 'bike' })).toMatchObject({ sport: 'bike', distanceKm: 30, avgPaceSecondsKm: null });
  });
  it('sem distancia nem tempo nao ha cartao', () => {
    expect(manualRunRoute({ isoDate: '2026-12-06' })).toBeNull();
    expect(manualRunRoute({ isoDate: '2026-12-06', distanceKm: 0, durationMin: 0 })).toBeNull();
  });
  it('so tempo (sem distancia) tambem compartilha, sem ritmo', () => {
    expect(manualRunRoute({ isoDate: '2026-12-06', durationMin: 30 })).toMatchObject({ distanceKm: null, durationSec: 1800, avgPaceSecondsKm: null });
  });
});
