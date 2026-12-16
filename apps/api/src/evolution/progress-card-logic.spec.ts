import { ProgressWeek, bandPath, fillWeeks, labelIndices, smoothPath, weeksInRange } from '../../../mobile/home/progressLogic';

// Cartão "Volume semanal de treino" da tela inicial (16/12/2026): período e eixo.
const week = (weekStart: string, km: number | null): ProgressWeek => ({
  weekStart, sessoesPrescritas: 0, sessoesFeitas: 0, adherencePercent: null, kmPercorridos: km, kmPrescritos: null, kmExtras: null,
});

describe('cartão "Volume semanal de treino"', () => {
  it('semana sem registro continua no eixo, vazia, e semana futura não entra', () => {
    const weeks = fillWeeks([week('2026-12-14', 5), week('2026-11-30', 10), week('2026-12-21', 0)], '2026-12-16');
    expect(weeks.map((w) => [w.weekStart, w.kmPercorridos])).toEqual([['2026-11-30', 10], ['2026-12-07', null], ['2026-12-14', 5]]);
  });

  it('as datas escolhidas levam a semana inteira', () => {
    const weeks = fillWeeks([week('2025-12-29', 1), week('2026-01-19', 1)], '2026-12-16');
    expect(weeksInRange(weeks, '2026-01-07', '2026-01-12').map((w) => w.weekStart)).toEqual(['2026-01-05', '2026-01-12']);
  });

  it('os rótulos cabem na largura e sempre incluem a coluna mais recente', () => {
    const indices = [...labelIndices(52, 300)];
    expect(indices).toContain(51);
    expect(indices.length).toBeLessThanOrEqual(Math.floor(300 / 44));
  });

  it('a curva passa pelos pontos, o buraco interrompe o traço e a faixa fecha', () => {
    expect(smoothPath([{ x: 0, y: 1 }, null, { x: 2, y: 3 }])).toBe('M 0 1 M 2 3 ');
    expect(bandPath([{ x: 0, upper: 1, lower: 4 }, { x: 2, upper: 2, lower: 5 }])).toBe('M 0 1 C 1 1 1 2 2 2 L 2 5 C 1 5 1 4 0 4 Z');
    expect(bandPath([{ x: 0, upper: 1, lower: 4 }])).toBe('');
  });
});
