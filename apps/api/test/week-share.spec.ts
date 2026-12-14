import { buildWeekShare, closedWeeksKm, shareSportOf } from '../src/evolution/week-share';
import { buildWeeklyRealizedTotals, TotalsActivityInput, TotalsSessionInput } from '../src/activity-execution/weekly-realized-totals';
import type { CurrentWeek } from '../src/evolution/summary-panel';

const week = { weekStart: '2026-12-07', weekEnd: '2026-12-13', kmRealizados: 12, treinosPrescritos: 3, prescritosFeitos: 2, kmPrescritos: 20 } as CurrentWeek;
const activity = (id: string, sport: string, day: number, durationMin: number, distanceKm: number | null): TotalsActivityInput => ({
  activityLogId: id, sport, startedAt: new Date(`2026-12-0${day}T12:00:00Z`), utcOffsetMinutes: -180, durationMin, distanceKm, classification: 'alternative', provider: 'garmin',
});
const manual: TotalsSessionInput = { sessionId: 's1', scheduledDate: '2026-12-09', modality: 'forca', origin: null, status: 'performed', completionDurationMin: null };

describe('figurinhas do resumo da semana', () => {
  const totals = buildWeeklyRealizedTotals({ weekStartDate: '2026-12-07', sessions: [manual], activities: [activity('a', 'corrida', 8, 60, 12), activity('b', 'outra', 9, 30, null)] });
  const share = buildWeekShare({
    totals,
    week,
    activities: [
      { id: 'a', sport: 'corrida', providerMetrics: null, caloriesKcal: 700, attribution: 'Garmin Forerunner 265' },
      { id: 'b', sport: 'outra', providerMetrics: { activityType: { name: 'CrossFit' } }, caloriesKcal: null, attribution: null },
    ],
    prescribed: [{ modality: 'corrida', done: true }, { modality: 'forca', done: true }, { modality: 'corrida', done: false }],
    volume: [{ weekStart: '2026-11-30', km: 10.5 }, { weekStart: '2026-12-07', km: 3 }],
  });

  it('conta cada treino uma vez, separa o esporte do relógio e não inventa calorias nem duração', () => {
    expect(share.workouts).toBe(3);
    expect(share.minutes).toBe(90);
    expect(share.kcal).toBe(700);
    expect(share.kcalPerHour).toBe(700);
    expect(share.warnings).toEqual({ withoutDuration: 1, withoutKcal: 2 });
    expect(share.modalities.map((m) => [m.label, m.workouts, m.minutes, m.kcal])).toEqual(expect.arrayContaining([['Corrida', 1, 60, 700], ['CrossFit', 1, 30, null], ['Musculação', 1, 0, null]]));
    expect(share.source).toBe('Garmin Forerunner 265');
  });

  it('usa os km e o programa do cartão "Esta semana"', () => {
    expect(share.runKm).toBe(12);
    expect(share.planned).toMatchObject({ done: 2, total: 3, runKm: 20 });
    expect(share.planned?.byModality.map((m) => [m.label, m.done, m.total])).toEqual([['Corrida', 1, 2], ['Musculação', 1, 1]]);
    expect(share.volume.totalKm).toBe(13.5);
  });

  it('fortalecimento não vira musculação', () => expect(shareSportOf('fortalecimento_corredores', null).label).toBe('Fortalecimento'));

  it('gráfico só tem semanas fechadas e não começa antes do primeiro treino', () => {
    const out = closedWeeksKm(new Map([['2026-12-01', 5], ['2026-12-09', 8], ['2026-12-15', 30]]), '2026-12-14');
    expect(out).toEqual([{ weekStart: '2026-11-30', km: 5 }, { weekStart: '2026-12-07', km: 8 }]);
  });
});
