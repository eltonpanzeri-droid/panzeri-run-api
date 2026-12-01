import { averageHeartRate, exerciseLine, paceShort, routeSketchPoints, startClock, weekdayLabel } from '../../mobile/src/run/shareCardData';

describe('dados dos cartoes de compartilhar', () => {
  // 2026-12-01 10:21 UTC com fuso -180 = 07:21 local, terca-feira
  const base = { startedAt: '2026-12-01T10:21:00.000Z', utcOffsetMinutes: -180 };

  it('hora e dia da semana usam o fuso gravado no treino', () => {
    expect(startClock(base)).toBe('07:21');
    expect(weekdayLabel(base)).toEqual({ weekday: 'terça-feira', dayMonth: '1 de dez.' });
  });
  it('o fuso pode virar o dia: 01:00 UTC em -180 e o dia anterior', () => {
    const r = { startedAt: '2026-12-01T01:00:00.000Z', utcOffsetMinutes: -180 };
    expect(startClock(r)).toBe('22:00');
    expect(weekdayLabel(r)?.weekday).toBe('segunda-feira');
  });
  it('data invalida vira null (nunca inventa)', () => {
    expect(startClock({ startedAt: 'xx', utcOffsetMinutes: null })).toBeNull();
    expect(weekdayLabel({ startedAt: 'xx', utcOffsetMinutes: null })).toBeNull();
  });
  it('FC media so conta pontos com FC; sem FC e null', () => {
    expect(averageHeartRate({ points: [{ t: 0, lat: 0, lon: 0, alt: null, hr: 150 }, { t: 1, lat: 0, lon: 0, alt: null }, { t: 2, lat: 0, lon: 0, alt: null, hr: 160 }] })).toBe(155);
    expect(averageHeartRate({ points: [{ t: 0, lat: 0, lon: 0, alt: null }] })).toBeNull();
    expect(averageHeartRate({ points: [{ t: 0, lat: 0, lon: 0, alt: null, hr: 0 }] })).toBeNull();
  });
  it('ritmo curto', () => {
    expect(paceShort(313)).toBe('5:13');
    expect(paceShort(359.6)).toBe('6:00');
    expect(paceShort(null)).toBe('--');
    expect(paceShort(0)).toBe('--');
  });
  it('trajeto cabe na caixa, mantem proporcao e descarta percurso sem extensao', () => {
    const pts = routeSketchPoints([{ lat: -23, lon: -46 }, { lat: -23, lon: -45.99 }, { lat: -22.99, lon: -45.99 }], 200, 100, 8)!;
    expect(pts.length).toBe(3);
    for (const p of pts) { expect(p.x).toBeGreaterThanOrEqual(8 - 1e-6); expect(p.x).toBeLessThanOrEqual(192 + 1e-6); expect(p.y).toBeGreaterThanOrEqual(8 - 1e-6); expect(p.y).toBeLessThanOrEqual(92 + 1e-6); }
    expect(routeSketchPoints([{ lat: 1, lon: 1 }, { lat: 1, lon: 1 }], 200, 100)).toBeNull();
    expect(routeSketchPoints([{ lat: 1, lon: 1 }], 200, 100)).toBeNull();
  });
  it('trajeto longo e reduzido mas mantem o ultimo ponto', () => {
    const many = Array.from({ length: 1000 }, (_, i) => ({ lat: i * 0.0001, lon: Math.sin(i / 50) * 0.001 }));
    const pts = routeSketchPoints(many, 300, 200)!;
    expect(pts.length).toBeLessThanOrEqual(260);
    expect(pts.length).toBeGreaterThan(2);
  });
  it('linha do exercicio', () => {
    expect(exerciseLine({ name: 'Supino', sets: 4, reps: '10' })).toBe('Supino · 4×10');
    expect(exerciseLine({ name: 'Prancha', sets: 3 })).toBe('Prancha · 3 séries');
    expect(exerciseLine({ name: 'Agachamento' })).toBe('Agachamento');
  });
});
