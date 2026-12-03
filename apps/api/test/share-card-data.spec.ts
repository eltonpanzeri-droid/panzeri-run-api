import { averageHeartRate, bodyEffortStats, elevationProfilePoints, exerciseLine, heartRateSummary, paceShort, routeSketchPoints, runEffort, startClock, watchNumbers, weekdayLabel } from '../../mobile/src/run/shareCardData';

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

  it('perfil de elevacao so existe com altitudes variando e fica dentro da caixa', () => {
    expect(elevationProfilePoints([{ alt: null }, { alt: 10 }], 100, 40)).toBeNull();
    expect(elevationProfilePoints([{ alt: 5 }, { alt: 5.2 }, { alt: 5 }], 100, 40)).toBeNull();
    const out = elevationProfilePoints([{ alt: 100 }, { alt: 120 }, { alt: null }, { alt: 110 }], 100, 40);
    expect(out).not.toBeNull();
    expect(out![0].x).toBe(0);
    expect(out![out!.length - 1].x).toBe(100);
    for (const point of out!) { expect(point.y).toBeGreaterThanOrEqual(0); expect(point.y).toBeLessThanOrEqual(40); }
    expect(out![1].y).toBeLessThan(out![0].y); // altitude maior = mais alto na caixa
  });

  it('numeros do relogio: so o que chegou, nunca zero nem o programado no lugar', () => {
    expect(watchNumbers(null)).toBeNull();
    expect(watchNumbers({ durationSec: null, caloriesKcal: 0, avgHeartRateBpm: null, maxHeartRateBpm: null })).toBeNull();
    const full = watchNumbers({ durationSec: 2850, caloriesKcal: 312, avgHeartRateBpm: 128, maxHeartRateBpm: 164 });
    expect(full).toEqual({ durationMin: 48, caloriesKcal: 312, avgHeartRateBpm: 128, maxHeartRateBpm: 164 });
    expect(bodyEffortStats(full).map((stat) => stat.value)).toEqual(['312', '128', '164']);
    expect(heartRateSummary(full)).toEqual({ value: '128 / 164', caption: 'FC média / máxima' });
    const onlyTime = watchNumbers({ durationSec: 1800 });
    expect(bodyEffortStats(onlyTime)).toEqual([]);
    expect(heartRateSummary(onlyTime)).toBeNull();
    expect(heartRateSummary(watchNumbers({ avgHeartRateBpm: 120 }))).toEqual({ value: '120', caption: 'FC média' });
  });

  it('esforco da corrida: resumo do relogio primeiro, FC dos pontos so se faltar, calorias nunca estimadas', () => {
    const points = [{ hr: 120 }, { hr: null }, { hr: 160 }];
    expect(runEffort(null, [])).toBeNull();
    expect(runEffort(null, points)).toEqual({ durationMin: null, caloriesKcal: null, avgHeartRateBpm: 140, maxHeartRateBpm: 160 });
    expect(runEffort({ caloriesKcal: 400, avgHeartRateBpm: 150 }, points)).toEqual({ durationMin: null, caloriesKcal: 400, avgHeartRateBpm: 150, maxHeartRateBpm: 160 });
  });
});
