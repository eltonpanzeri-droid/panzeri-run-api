import { intensityRange, timeInIntensity, weeklyIntensity } from '../src/physiology/intensity-distribution';

const run = (speeds: Array<number | null>, step = 10) => speeds.map((speedKmh, i) => ({ offsetSec: i * step, speedKmh }));

describe('proporcao de intensidade por zona', () => {
  it('separa o tempo por L1 e L2 e ignora parado e buraco na serie', () => {
    expect(timeInIntensity(run([9, 11, 14, 1, null, 9]), 10, 13)).toEqual({ lightSec: 10, moderateSec: 10, intenseSec: 10 });
    expect(timeInIntensity(run([9, 9], 120), 10, 13)).toEqual({ lightSec: 0, moderateSec: 0, intenseSec: 0 });
  });

  it('so semanas encerradas desde 01/08/2026', () => {
    expect(intensityRange('2026-08-19')).toEqual({ from: '2026-08-03', to: '2026-08-17' });
    expect(intensityRange('2026-12-13')).toEqual({ from: '2026-09-14', to: '2026-12-07' });
  });

  it('agrupa por semana e conta so corrida com ritmo', () => {
    const result = weeklyIntensity([{ day: '2026-12-01', points: run([9, 9]) }, { day: '2026-12-02', points: [] }], 10, 13);
    expect(result.runsWithPace).toBe(1);
    expect(result.weeks).toEqual([{ weekStart: '2026-11-30', runs: 1, lightSec: 10, moderateSec: 0, intenseSec: 0 }]);
  });
});
