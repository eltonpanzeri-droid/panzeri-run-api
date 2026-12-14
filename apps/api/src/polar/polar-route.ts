// Percurso GPS da Polar (19/11/2026, ordem de Elton; a licenca da AccessLink nao proibe GPS, mas exige autorizacao explicita da aluna). PARTE PURA: le o arquivo GPX que a AccessLink devolve
// (GET .../exercises/{id}/gpx) e devolve os pontos prontos para a serie temporal. Nao acessa rede nem banco. Valores fora do mundo real sao descartados; pontos demais sao reduzidos.
export interface PolarRoutePoint { offsetSec: number; latitude: number; longitude: number; elevationMeters: number | null }

export const POLAR_ROUTE_MAX_POINTS = 3000;
const POINT = /<trkpt\b([^>]*)>([\s\S]*?)<\/trkpt>/gi;
const attr = (attrs: string, name: string): number | null => {
  const match = new RegExp(`\\b${name}\\s*=\\s*"([^"]+)"`, 'i').exec(attrs);
  const value = match ? Number(match[1]) : NaN;
  return Number.isFinite(value) ? value : null;
};
const tag = (body: string, name: string): string | null => {
  const match = new RegExp(`<${name}>([^<]+)</${name}>`, 'i').exec(body);
  return match ? match[1].trim() : null;
};

// `startedAt` = inicio da atividade no Panzeri Run; o deslocamento de cada ponto e' contado dele (segundos inteiros, nunca negativo).
export function parsePolarGpx(gpx: string, startedAt: Date): PolarRoutePoint[] {
  if (typeof gpx !== 'string' || gpx.length === 0 || gpx.length > 20_000_000) return [];
  const raw: PolarRoutePoint[] = [];
  for (const match of gpx.matchAll(POINT)) {
    const latitude = attr(match[1], 'lat');
    const longitude = attr(match[1], 'lon');
    const timeText = tag(match[2], 'time');
    const time = timeText ? Date.parse(timeText) : NaN;
    if (latitude === null || longitude === null || !Number.isFinite(time)) continue;
    if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180 || (latitude === 0 && longitude === 0)) continue;
    const eleText = tag(match[2], 'ele');
    const ele = eleText === null ? NaN : Number(eleText);
    raw.push({ offsetSec: Math.max(0, Math.round((time - startedAt.getTime()) / 1000)), latitude, longitude, elevationMeters: Number.isFinite(ele) && ele > -500 && ele < 9000 ? ele : null });
  }
  // um ponto por segundo no maximo (o primeiro de cada segundo)
  const seen = new Set<number>();
  const unique = raw.filter((point) => (seen.has(point.offsetSec) ? false : (seen.add(point.offsetSec), true))).sort((a, b) => a.offsetSec - b.offsetSec);
  if (unique.length <= POLAR_ROUTE_MAX_POINTS) return unique;
  const step = unique.length / POLAR_ROUTE_MAX_POINTS;
  const reduced: PolarRoutePoint[] = [];
  for (let i = 0; i < POLAR_ROUTE_MAX_POINTS; i += 1) reduced.push(unique[Math.floor(i * step)]);
  if (reduced[reduced.length - 1] !== unique[unique.length - 1]) reduced[reduced.length - 1] = unique[unique.length - 1];
  return reduced;
}

export const polarRouteEnabled = (env: { get<T = string>(key: string): T | undefined } | NodeJS.ProcessEnv = process.env): boolean => {
  const value = typeof (env as { get?: unknown }).get === 'function' ? (env as { get(key: string): string | undefined }).get('POLAR_ROUTE_ENABLED') : (env as NodeJS.ProcessEnv).POLAR_ROUTE_ENABLED;
  return value?.trim().toLowerCase() === 'true';
};

// Ganho de elevacao do percurso (metros subidos), usado so' quando o arquivo do relogio nao traz o total. Suaviza a altitude numa janela curta e so' conta uma subida depois que ela passa de
// ELEVATION_STEP_METERS desde o ultimo ponto baixo: a oscilacao do GPS deixa de virar subida (13/12/2026: um 30 km de 120 m aparecia como 502 m). E' a UNICA informacao do percurso que segue
// para a IA (ordem de Elton, 19/11/2026): as coordenadas nunca saem do Panzeri Run para a IA. Sem altitude suficiente (menos de 10 pontos) devolve null: ausencia nunca vira zero.
export const ELEVATION_SMOOTH_SECONDS = 5;
export const ELEVATION_STEP_METERS = 3;

export function elevationGainFromRoute(points: PolarRoutePoint[]): number | null {
  const known = points.filter((point): point is PolarRoutePoint & { elevationMeters: number } => point.elevationMeters !== null);
  if (known.length < 10) return null;
  // Janela deslizante (tempo linear): muitos pontos com o mesmo horario nao podem travar o servidor.
  const total = [0];
  for (const point of known) total.push(total[total.length - 1] + point.elevationMeters);
  let low0 = 0;
  let high = 0;
  const smooth = known.map((point, index) => {
    while (point.offsetSec - known[low0].offsetSec > ELEVATION_SMOOTH_SECONDS) low0 += 1;
    if (high <= index) high = index + 1;
    while (high < known.length && known[high].offsetSec - point.offsetSec <= ELEVATION_SMOOTH_SECONDS) high += 1;
    return (total[high] - total[low0]) / (high - low0);
  });
  let gain = 0;
  let low = smooth[0];
  for (const value of smooth) {
    if (value - low >= ELEVATION_STEP_METERS) { gain += value - low; low = value; }
    else if (value < low) low = value;
  }
  return Math.round(gain);
}
