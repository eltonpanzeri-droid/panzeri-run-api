import { intensityRange, timeInIntensity, weeklyIntensity, periodFor } from '../src/physiology/intensity-distribution';
import { zoneTimeline } from '../src/physiology/operational-reference';

const run = (speeds: Array<number | null>, step = 10) => speeds.map((speedKmh, i) => ({ offsetSec: i * step, speedKmh }));

describe('proporcao de intensidade por zona', () => {
  it('separa o tempo nas seis zonas, com a Z2 em cima do L1, e ignora parado e buraco na serie', () => {
    // L1 10, L2 13, VO2 15: Z1 < 9,5; Z2 ate 10,5; Z3 ate 13; Z4 ate 14,55; Z5 ate 15,45; Z6 acima.
    expect(timeInIntensity(run([9, 10.4, 12, 14, 15, 16, 1, null, 9]), 10, 13, 15)).toEqual({ lightSec: 20, moderateSec: 10, intenseSec: 30, zones: [10, 10, 10, 10, 10, 10] });
    expect(timeInIntensity(run([9, 9], 120), 10, 13, 15).zones).toEqual([0, 0, 0, 0, 0, 0]);
    expect(timeInIntensity(run([16, 16]), 10, 13, null).zones).toEqual([0, 0, 0, 10, 0, 0]);
  });

  it('so semanas encerradas, as ultimas 12', () => {
    expect(intensityRange('2026-08-19')).toEqual({ from: '2026-05-25', to: '2026-08-17' });
    expect(intensityRange('2026-12-13')).toEqual({ from: '2026-09-14', to: '2026-12-07' });
  });

  it('cada corrida e lida com as zonas do proprio dia: referencia nova nao muda o que ja passou', () => {
    const periods = [{ from: '2026-11-01', l1: 10, l2: 13, vvo2: 15 }, { from: '2026-12-03', l1: 12, l2: 14, vvo2: 16 }];
    const result = weeklyIntensity([{ day: '2026-12-01', points: run([11, 11]) }, { day: '2026-12-02', points: [] }, { day: '2026-12-03', points: run([11, 11]) }], periods);
    expect(result.runsWithPace).toBe(2);
    expect(result.weeks).toEqual([{ weekStart: '2026-11-30', runs: 2, lightSec: 10, moderateSec: 10, intenseSec: 0, zones: [10, 0, 10, 0, 0, 0] }]);
    expect(periodFor(periods, '2026-09-20').l1).toBe(10); // antes da primeira referencia nao havia outra
  });

  it('a linha do tempo usa o dia em que a referencia entrou (Brasilia) e junta versoes sem mudanca', () => {
    const row = (version: number, createdAt: string, l1: number) => ({ version, source: 'tests', createdAt: new Date(createdAt), justification: '', payload: { indicators: [{ key: 'l1_speed_kmh', value: l1 }, { key: 'l2_speed_kmh', value: 13 }], zones: null } }) as never;
    expect(zoneTimeline([row(3, '2026-12-10T15:00:00Z', 11), row(2, '2026-11-20T12:00:00Z', 10), row(1, '2026-11-02T02:00:00Z', 10)])).toEqual([
      { from: '2026-11-01', l1: 10, l2: 13, vvo2: null },
      { from: '2026-12-10', l1: 11, l2: 13, vvo2: null },
    ]);
  });
});
