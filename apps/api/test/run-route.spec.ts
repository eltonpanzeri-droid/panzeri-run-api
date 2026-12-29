import { boundsOf, cardStats, cumulativeDistances, formatDurationSec, projectToBox, replayPosition, bearingDeg, replayCamera, replayStats, routeFromRecording, splitsFromRoute, pickPaceSplits, type RouteData, type RoutePoint } from '../../mobile/src/run/route';
import { applyPoints, finishRun, startRun } from '../../mobile/src/run/engine';
import type { TrackPoint } from '../../mobile/src/run/activity';
import { paceGapText } from '../../mobile/src/run/paceGap';

// 21/11/2026 — cartao de compartilhamento e replay: funcoes puras do percurso.
const base = (over: Partial<RouteData> = {}): RouteData => ({
  activityLogId: 'a1', provider: 'garmin', startedAt: '2026-10-23T22:14:00Z', utcOffsetMinutes: -180, sport: 'corrida', distanceKm: 5.06, durationSec: 1607, avgPaceSecondsKm: 318, elevationGainMeters: 36.4,
  attribution: 'Garmin Forerunner 265', points: [], ...over,
});

describe('textos do cartao', () => {
  it('distancia com virgula, tempo, ritmo, elevacao e a data no fuso de quem gravou', () => {
    expect(cardStats(base())).toEqual({ distance: '5,06', time: '26:47', pace: '5:18/km', elevation: '36 m', date: '23/10/2026' });
  });
  it('a data respeita o fuso do aparelho: treino as 23h30 de Brasilia nao vira o dia seguinte (UTC)', () => {
    expect(cardStats(base({ startedAt: '2026-10-24T02:30:00Z', utcOffsetMinutes: -180 })).date).toBe('23/10/2026');
    expect(cardStats(base({ startedAt: '2026-10-23T22:00:00Z', utcOffsetMinutes: 60 })).date).toBe('23/10/2026');
  });
  it('dado ausente aparece como "--", nunca como zero; horas quando passa de 60 minutos', () => {
    const empty = cardStats(base({ distanceKm: null, durationSec: null, avgPaceSecondsKm: null, elevationGainMeters: null }));
    expect(empty).toMatchObject({ distance: '--', time: '--', pace: '--', elevation: '--' });
    expect(formatDurationSec(3725)).toBe('01:02:05');
    expect(formatDurationSec(59)).toBe('00:59');
    expect(cardStats(base({ startedAt: 'lixo' })).date).toBe('');
  });
});

describe('enquadramento e replay', () => {
  const pts: RoutePoint[] = [{ t: 0, lat: -19.9, lon: -43.9, alt: null }, { t: 10, lat: -19.91, lon: -43.9, alt: null }, { t: 20, lat: -19.91, lon: -43.89, alt: null }];
  it('limites do percurso inteiro (do inicio ao fim, sem aparar)', () => {
    expect(boundsOf(pts)).toEqual({ minLat: -19.91, maxLat: -19.9, minLon: -43.9, maxLon: -43.89 });
    expect(boundsOf([])).toBeNull();
  });
  it('posicao no replay: interpola entre pontos, comeca no primeiro e termina no ultimo', () => {
    expect(replayPosition(pts, 0)).toMatchObject({ lat: -19.9, lon: -43.9, index: 0 });
    expect(replayPosition(pts, 1)).toMatchObject({ lat: -19.91, lon: -43.89 });
    const mid = replayPosition(pts, 0.25)!; // t = 5 s: metade do primeiro trecho
    expect(mid.lat).toBeCloseTo(-19.905, 6);
    expect(replayPosition(pts, -3)).toMatchObject({ lat: -19.9 });
    expect(replayPosition(pts, 7)).toMatchObject({ lat: -19.91, lon: -43.89 });
    expect(replayPosition([], 0.5)).toBeNull();
  });
  it('lacuna de sinal no replay: nao inventa deslocamento (fica no ultimo ponto conhecido)', () => {
    const gap: RoutePoint[] = [{ t: 0, lat: -19.9, lon: -43.9, alt: null }, { t: 100, lat: -19.95, lon: -43.9, alt: null }];
    expect(replayPosition(gap, 0.5)).toMatchObject({ lat: -19.9 });
  });
});

describe('percurso do treino recem-gravado', () => {
  it('monta o mesmo formato do servidor, do primeiro ao ultimo ponto gravado', () => {
    const T0 = Date.parse('2026-11-21T09:00:00Z');
    const pts: TrackPoint[] = Array.from({ length: 30 }, (_, i) => ({ latitude: -19.93 + i * 3.7e-5, longitude: -44.05, altitude: 800, accuracy: 5, speed: 3, timestamp: T0 + i * 4000 }));
    const r = applyPoints(startRun({ runId: 'r1', now: T0 }), pts, T0 + 120_000);
    const done = finishRun(r.state, T0 + 120_000).state;
    const route = routeFromRecording(done, r.accepted, -180);
    expect(route).toMatchObject({ activityLogId: null, provider: 'panzeri_run', attribution: null, utcOffsetMinutes: -180 });
    expect(route.points).toHaveLength(30);
    expect(route.points[0].t).toBe(0);
    expect(route.points[29].t).toBe(116);
    expect(route.distanceKm).toBeGreaterThan(0.1);
    expect(route.avgPaceSecondsKm).toBeGreaterThan(0);
    expect(cardStats(route).date).toBe('21/11/2026');
  });
});

describe('desenho do percurso sem mapa', () => {
  it('cabe na caixa, mantem a proporcao e o norte para cima (latitude maior = y menor)', () => {
    const pts = [{ lat: -19.90, lon: -43.90 }, { lat: -19.91, lon: -43.90 }, { lat: -19.91, lon: -43.89 }];
    const out = projectToBox(pts, 300, 200, 10);
    for (const p of out) { expect(p.x).toBeGreaterThanOrEqual(9.999); expect(p.x).toBeLessThanOrEqual(290.001); expect(p.y).toBeGreaterThanOrEqual(9.999); expect(p.y).toBeLessThanOrEqual(190.001); }
    expect(out[0].y).toBeLessThan(out[1].y); // norte em cima
    expect(out[2].x).toBeGreaterThan(out[1].x); // leste a direita
    // proporcao: 0,01 grau de latitude x ~0,0094 de longitude (cos da latitude) -> quase quadrado
    const w = out[2].x - out[1].x; const h = out[1].y - out[0].y;
    expect(w / h).toBeGreaterThan(0.9);
    expect(w / h).toBeLessThan(1.0);
  });
  it('um ponto so ou lista vazia nao quebra', () => {
    expect(projectToBox([], 100, 100)).toEqual([]);
    const one = projectToBox([{ lat: -19.9, lon: -43.9 }], 100, 100);
    expect(one).toHaveLength(1);
    expect(Number.isFinite(one[0].x)).toBe(true);
  });
});

describe('relogio do replay (28/11/2026): tempo, distancia, ritmo e frequencia cardiaca acompanham o trajeto', () => {
  // 10 pontos, 1 a cada 30 s, 100 m por ponto (= 3:00/km a 5 min/km? 100 m em 30 s = 5:00/km); FC sobe de 120 a 165
  const pts: RoutePoint[] = Array.from({ length: 10 }, (_, i) => ({ t: i * 30, lat: -19.9 + i * 0.0009, lon: -43.9, alt: null, hr: 120 + i * 5, d: i * 100 }));
  const route = base({ distanceKm: 0.9, durationSec: 270, points: pts });
  it('comeca zerado e termina exatamente na distancia e no tempo do cartao', () => {
    expect(replayStats(route, 0)).toMatchObject({ elapsedSec: 0, distanceKm: 0, paceSecondsKm: null });
    expect(replayStats(route, 1)).toMatchObject({ elapsedSec: 270, distanceKm: 0.9 });
  });
  it('no meio: distancia e tempo proporcionais, ritmo do momento 5:00/km e a FC do ponto mais proximo', () => {
    const mid = replayStats(route, 0.5);
    expect(mid.elapsedSec).toBe(135);
    expect(mid.distanceKm).toBeCloseTo(0.45, 2);
    expect(mid.paceSecondsKm).toBe(300);
    expect(mid.heartRate).toBe(140); // t = 135 s, ponto mais perto: t = 120 (hr 140)... ou 150 (hr 145): 15 s de cada lado, vence o primeiro
  });
  it('sem FC no relogio fica null ("--"), nunca zero; FC de ponto distante (>15 s) nao vale', () => {
    const noHr = base({ distanceKm: 0.9, durationSec: 270, points: pts.map((p) => ({ ...p, hr: null })) });
    expect(replayStats(noHr, 0.5).heartRate).toBeNull();
    const sparse = base({ distanceKm: 0.9, durationSec: 270, points: pts.map((p, i) => ({ ...p, hr: i === 0 ? 120 : null })) });
    expect(replayStats(sparse, 0.9).heartRate).toBeNull();
  });
  it('sem distancia do relogio usa as coordenadas e ajusta o total para a distancia do cartao; ponto parado nao inventa ritmo', () => {
    const noD = base({ distanceKm: 1.0, durationSec: 270, points: pts.map((p) => ({ ...p, d: null })) });
    const cum = cumulativeDistances(noD);
    expect(cum[0]).toBe(0);
    expect(cum[cum.length - 1]).toBeCloseTo(1000, 3);
    const still = base({ distanceKm: 0.9, durationSec: 270, points: pts.map((p) => ({ ...p, lat: -19.9, d: 0 })) });
    expect(replayStats(still, 0.5).paceSecondsKm).toBeNull();
  });
  it('percurso com menos de 2 pontos nao quebra', () => {
    expect(replayStats(base({ points: [] }), 0.5)).toEqual({ elapsedSec: 0, distanceKm: null, paceSecondsKm: null, heartRate: null });
  });
});

describe('parciais por km do percurso (cartao "Ritmo por km", 01/12/2026)', () => {
  // 3,5 km em linha reta a velocidade constante: 1 km a cada 300 s (5:00/km), pontos a cada 30 s com distancia do relogio
  const pts: RoutePoint[] = Array.from({ length: 36 }, (_, i) => ({ t: i * 30, lat: -19.9 + (i * 100) * 0.000009, lon: -43.9, alt: null, hr: null, d: i * 100 }));
  const route = base({ distanceKm: 3.5, durationSec: 1050, points: pts });
  it('um km fecha a cada 300 s e a parcial final de 500 m entra com o ritmo proporcional', () => {
    const splits = splitsFromRoute(route);
    expect(splits.map((s) => [s.index, s.paceSecPerKm, s.partial])).toEqual([[1, 300, false], [2, 300, false], [3, 300, false], [4, 300, true]]);
    expect(splits[3].km).toBeCloseTo(0.5, 2);
  });
  it('km de ritmos diferentes saem separados (1o km a 5:00, 2o a 6:00)', () => {
    const slow: RoutePoint[] = [...Array.from({ length: 11 }, (_, i) => ({ t: i * 30, lat: -19.9 + i * 100 * 0.000009, lon: -43.9, alt: null, d: i * 100 })), ...Array.from({ length: 10 }, (_, i) => ({ t: 300 + (i + 1) * 36, lat: -19.9 + (1000 + (i + 1) * 100) * 0.000009, lon: -43.9, alt: null, d: 1000 + (i + 1) * 100 }))];
    const splits = splitsFromRoute(base({ distanceKm: 2, points: slow }));
    expect(splits.map((s) => s.paceSecPerKm)).toEqual([300, 360]);
  });
  it('percurso curto (menos de 100 m) ou sem pontos nao inventa parciais; parcial final abaixo de 100 m e descartada', () => {
    expect(splitsFromRoute(base({ points: [] }))).toEqual([]);
    expect(splitsFromRoute(base({ distanceKm: 0.05, points: pts.slice(0, 2) }))).toEqual([]);
    const justOver = Array.from({ length: 12 }, (_, i) => ({ t: i * 30, lat: -19.9 + i * 100 * 0.000009, lon: -43.9, alt: null, d: i * 100 }));
    expect(splitsFromRoute(base({ distanceKm: 1.1, points: justOver })).map((s) => s.partial)).toEqual([false, true]);
    const tiny = Array.from({ length: 11 }, (_, i) => ({ t: i * 30, lat: -19.9 + i * 100 * 0.000009, lon: -43.9, alt: null, d: i * 100 }));
    tiny.push({ t: 303, lat: -19.9 + 1050 * 0.000009, lon: -43.9, alt: null, d: 1050 } as never);
    expect(splitsFromRoute(base({ distanceKm: 1.05, points: tiny })).map((s) => s.partial)).toEqual([false]); // 50 m restantes nao viram parcial
  });
});

describe('camera do replay em 3D (01/12/2026)', () => {
  const origin = { lat: -19.9, lon: -43.9 };
  it('a direcao entre dois pontos: norte 0, leste 90, sul 180, oeste 270', () => {
    expect(Math.round(bearingDeg(origin, { lat: -19.89, lon: -43.9 }))).toBe(0);
    expect(Math.round(bearingDeg(origin, { lat: -19.9, lon: -43.89 }))).toBe(90);
    expect(Math.round(bearingDeg(origin, { lat: -19.91, lon: -43.9 }))).toBe(180);
    expect(Math.round(bearingDeg(origin, { lat: -19.9, lon: -43.91 }))).toBe(270);
  });
  it('segue a direcao dos proximos 15 s: corrida para o norte aponta 0; depois da curva para o leste aponta 90', () => {
    // t 0..60 s: 1 ponto a cada 5 s; ate 30 s para o norte, depois para o leste
    const pts: RoutePoint[] = Array.from({ length: 13 }, (_, i) => (i <= 6 ? { t: i * 5, lat: origin.lat + i * 0.00005, lon: origin.lon, alt: null } : { t: i * 5, lat: origin.lat + 6 * 0.00005, lon: origin.lon + (i - 6) * 0.00005, alt: null }));
    expect(Math.round(replayCamera(pts, 0.1)!.heading!)).toBe(0); // t = 6 s: ainda indo para o norte
    expect(Math.round(replayCamera(pts, 0.8)!.heading!)).toBe(90); // t = 48 s: so' leste pela frente
  });
  it('a media suaviza: perto da curva a direcao fica entre as duas, nunca gira de uma vez', () => {
    const pts: RoutePoint[] = Array.from({ length: 13 }, (_, i) => (i <= 6 ? { t: i * 5, lat: origin.lat + i * 0.00005, lon: origin.lon, alt: null } : { t: i * 5, lat: origin.lat + 6 * 0.00005, lon: origin.lon + (i - 6) * 0.00005, alt: null }));
    const heading = replayCamera(pts, 0.4)!.heading!; // t = 24 s: 6 s de norte e 9 s de leste pela frente
    expect(heading).toBeGreaterThan(20);
    expect(heading).toBeLessThan(80);
  });
  it('parado (pontos a menos de 2 m) ou no fim do percurso nao define direcao: heading null (quem chama mantem a ultima)', () => {
    const still: RoutePoint[] = Array.from({ length: 6 }, (_, i) => ({ t: i * 5, lat: origin.lat, lon: origin.lon, alt: null }));
    expect(replayCamera(still, 0.5)!.heading).toBeNull();
    const run: RoutePoint[] = Array.from({ length: 6 }, (_, i) => ({ t: i * 5, lat: origin.lat + i * 0.0001, lon: origin.lon, alt: null }));
    expect(replayCamera(run, 1)!.heading).toBeNull();
    expect(replayCamera([], 0.5)).toBeNull();
  });
});

describe('parciais do cartao "Ritmo por km" e frase do "Feito x prescrito" (29/12/2026, relato de Elton)', () => {
  // 10 km em linha reta, pontos a cada 100 m. Cada ponto leva `secPerPoint` segundos.
  const track = (secPerPoint: number, points = 101): RoutePoint[] => Array.from({ length: points }, (_, i) => ({ t: i * secPerPoint, lat: -19.9 + (i * 100) * 0.000009, lon: -43.9, alt: null, hr: null, d: i * 100 }));
  it('prefere as parciais do servidor (serie completa) e converte os campos', () => {
    const route = base({ distanceKm: 3.2, durationSec: 1000, points: track(5, 33) });
    const out = pickPaceSplits(route, [
      { kmIndex: 1, isPartial: false, distanceKm: 1, durationSec: 334, paceSecondsKm: 334 },
      { kmIndex: 2, isPartial: false, distanceKm: 1, durationSec: 340, paceSecondsKm: 340 },
      { kmIndex: 3, isPartial: true, distanceKm: 0.2, durationSec: 67, paceSecondsKm: 335 },
    ]);
    expect(out.map((s) => [s.index, s.km, s.seconds, s.paceSecPerKm, s.partial])).toEqual([[1, 1, 334, 334, false], [2, 1, 340, 340, false], [3, 0.2, 67, 335, true]]);
  });
  it('percurso cujo tempo fecha com o do treino continua valendo (sem servidor)', () => {
    // 10 km a 5:34/km = 3340 s: pontos a cada 33,4 s
    const route = base({ distanceKm: 10, durationSec: 3340, points: track(33.4) });
    const out = pickPaceSplits(route, undefined);
    expect(out).toHaveLength(10);
    expect(out[0].paceSecPerKm).toBe(334);
  });
  it('caso do Elton: GPS cobre so 15 min de um treino de 56 min, a distancia esticada dava 1:30/km; agora nao desenha', () => {
    // pontos so cobrem 928 s mas a distancia total e a do treino (10,17 km em 3401 s)
    const partial = base({ distanceKm: 10.17, durationSec: 3401, points: track(9.2) });
    expect(splitsFromRoute(partial)[0].paceSecPerKm).toBeLessThan(120); // o defeito: ritmo impossivel
    expect(pickPaceSplits(partial, undefined)).toEqual([]);
    expect(pickPaceSplits(partial, [])).toEqual([]);
  });
  it('frase da diferenca do ritmo feito contra a faixa pedida', () => {
    expect(paceGapText(334, 335, 350)).toBe('1 s/km mais rápido que a faixa');
    expect(paceGapText(361, 335, 350)).toBe('11 s/km mais lento que a faixa');
    expect(paceGapText(340, 335, 350)).toBe('Dentro da faixa pedida');
    expect(paceGapText(335, 335, 350)).toBe('Dentro da faixa pedida');
    expect(paceGapText(350, 335, 350)).toBe('Dentro da faixa pedida');
    expect(paceGapText(null, 335, 350)).toBeNull();
    expect(paceGapText(340, null, 350)).toBeNull();
  });
});
