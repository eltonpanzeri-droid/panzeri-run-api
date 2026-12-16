import { LongitudinalDynamicsService } from './longitudinal-dynamics.service';
import { MathLayerService } from './math-layer.service';
import { buildRecordTerms, buildWeeklyTerms } from './weekly-terms';

const math = new MathLayerService();
const dynamics = new LongitudinalDynamicsService(math);
const series = (values: number[]) => values.map((value, i) => ({ value, timestamp: new Date(Date.UTC(2026, 0, 5, 12) + i * 7 * 864e5) }));

describe('tendências semanais do gráfico de volume', () => {
  it('por registro: 3 em 7 dias; sem registros novos suficientes, segue o último conjunto válido', () => {
    const at = (day: number, value: number) => ({ value, timestamp: new Date(Date.UTC(2026, 0, day, 12)) });
    const points = buildRecordTerms([at(1, 3), at(3, 4), at(5, 5), at(40, 1), at(41, 1)], math, dynamics);
    expect(points.map((p) => p.short)).toEqual([null, null, 4, 4, 4]);
    expect(points[4].medium).toBeNull();
  });

  it('curto, médio e longo prazo só existem com semanas suficientes, e o longo cresce de 14 até 28', () => {
    const points = buildWeeklyTerms(series(Array.from({ length: 30 }, (_, i) => i + 1)), math, dynamics);
    expect(points[1]).toMatchObject({ short: null, medium: null, long: null });
    expect(points[2].short).toBe(2);
    expect(points[6].medium).toBe(4);
    expect(points[13]).toMatchObject({ longSize: 14, long: 7.5 });
    expect(points[29]).toMatchObject({ longSize: 28, long: 16.5 });
  });

  it('a faixa usa só semanas anteriores, das últimas 28, e muda quando o volume muda', () => {
    const points = buildWeeklyTerms(series([...Array(40).fill(20), ...Array(40).fill(50)]), math, dynamics);
    expect(points[3].bandLower).toBeNull();
    expect(points[40]).toMatchObject({ bandLower: 20, bandUpper: 20 });
    expect(points[79]).toMatchObject({ bandLower: 50, bandUpper: 50 });
  });
});
