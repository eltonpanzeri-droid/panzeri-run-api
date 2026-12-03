import { RouteData } from './route';

// Dados dos cartoes de compartilhar corrida (01/12/2026). Funcoes puras (testaveis fora do celular). So' usam o que o treino realmente tem: o que nao existe vira null (o cartao mostra "--"); nada e' estimado.
const WEEKDAYS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const pad = (n: number) => String(n).padStart(2, '0');

// Hora local de inicio, usando o fuso gravado no treino (o mesmo criterio da data do cartao).
function localStart(route: Pick<RouteData, 'startedAt' | 'utcOffsetMinutes'>): Date | null {
  const local = new Date(new Date(route.startedAt).getTime() + (route.utcOffsetMinutes ?? 0) * 60_000);
  return Number.isFinite(local.getTime()) ? local : null;
}

export function startClock(route: Pick<RouteData, 'startedAt' | 'utcOffsetMinutes'>): string | null {
  const local = localStart(route);
  return local ? `${pad(local.getUTCHours())}:${pad(local.getUTCMinutes())}` : null;
}

export function weekdayLabel(route: Pick<RouteData, 'startedAt' | 'utcOffsetMinutes'>): { weekday: string; dayMonth: string } | null {
  const local = localStart(route);
  if (!local) return null;
  return { weekday: WEEKDAYS[local.getUTCDay()], dayMonth: `${local.getUTCDate()} de ${MONTHS[local.getUTCMonth()]}.` };
}

// FC media dos pontos que tem frequencia cardiaca; sem nenhum ponto com FC, null (nunca 0).
export function averageHeartRate(route: Pick<RouteData, 'points'>): number | null {
  const values = route.points.map((point) => point.hr).filter((value): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0);
  return values.length > 0 ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : null;
}

// "5:13" a partir de segundos por km (arredondado); null/invalido = "--".
export function paceShort(sec: number | null | undefined): string {
  if (sec == null || !Number.isFinite(sec) || sec <= 0) return '--';
  const total = Math.round(sec);
  return `${Math.floor(total / 60)}:${pad(total % 60)}`;
}

// Caminho do trajeto em coordenadas de uma caixa width x height (sem mapa), mantendo a proporcao real do percurso. Pontos repetidos/colados sao descartados; menos de 2 pontos = null.
export function routeSketchPoints(points: Array<{ lat: number; lon: number }>, width: number, height: number, padding = 8, maxPoints = 240): Array<{ x: number; y: number }> | null {
  if (points.length < 2) return null;
  const meanLat = points.reduce((sum, p) => sum + p.lat, 0) / points.length;
  const kx = Math.cos((meanLat * Math.PI) / 180);
  const xs = points.map((p) => p.lon * kx);
  const ys = points.map((p) => -p.lat);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const spanX = maxX - minX, spanY = maxY - minY;
  if (spanX === 0 && spanY === 0) return null;
  const scale = Math.min((width - padding * 2) / (spanX || 1e-9), (height - padding * 2) / (spanY || 1e-9));
  const offX = (width - spanX * scale) / 2, offY = (height - spanY * scale) / 2;
  const step = Math.max(1, Math.ceil(points.length / maxPoints));
  const out: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < points.length; i += step) out.push({ x: offX + (xs[i] - minX) * scale, y: offY + (ys[i] - minY) * scale });
  const last = points.length - 1;
  if ((last % step) !== 0) out.push({ x: offX + (xs[last] - minX) * scale, y: offY + (ys[last] - minY) * scale });
  return out.length >= 2 ? out : null;
}

// Perfil de elevacao (altitude ao longo do treino) numa caixa width x height, so' com as altitudes que existem. Menos de 2 altitudes ou altitude constante = null (nada de linha reta inventada).
export function elevationProfilePoints(points: Array<{ alt: number | null }>, width: number, height: number, maxPoints = 120): Array<{ x: number; y: number }> | null {
  const alts = points.map((p) => p.alt).filter((value): value is number => typeof value === 'number' && Number.isFinite(value));
  if (alts.length < 2) return null;
  const min = Math.min(...alts), max = Math.max(...alts);
  if (max - min < 1) return null;
  const step = Math.max(1, Math.ceil(alts.length / maxPoints));
  const out: Array<{ x: number; y: number }> = [];
  const at = (index: number) => ({ x: (index / (alts.length - 1)) * width, y: height - 2 - ((alts[index] - min) / (max - min)) * (height - 6) });
  for (let i = 0; i < alts.length; i += step) out.push(at(i));
  if ((alts.length - 1) % step !== 0) out.push(at(alts.length - 1));
  return out;
}

// Nome do local do treino: "Contagem – MG". O endereco vem do geocodificador do proprio aparelho (a partir do ponto de partida do percurso); sem cidade, null (nunca um local inventado).
const UF_BY_STATE: Record<string, string> = {
  acre: 'AC', alagoas: 'AL', amapa: 'AP', amazonas: 'AM', bahia: 'BA', ceara: 'CE', 'distrito federal': 'DF', 'espirito santo': 'ES', goias: 'GO', maranhao: 'MA', 'mato grosso': 'MT', 'mato grosso do sul': 'MS',
  'minas gerais': 'MG', para: 'PA', paraiba: 'PB', parana: 'PR', pernambuco: 'PE', piaui: 'PI', 'rio de janeiro': 'RJ', 'rio grande do norte': 'RN', 'rio grande do sul': 'RS', rondonia: 'RO', roraima: 'RR',
  'santa catarina': 'SC', 'sao paulo': 'SP', sergipe: 'SE', tocantins: 'TO',
};
const plain = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
export function formatPlace(address: { city?: string | null; subregion?: string | null; region?: string | null; isoCountryCode?: string | null } | null | undefined): string | null {
  if (!address) return null;
  const city = (address.city || address.subregion || '').trim();
  if (!city) return null;
  const region = (address.region || '').trim();
  if (!region) return city;
  const uf = /^[A-Za-z]{2}$/.test(region) ? region.toUpperCase() : address.isoCountryCode === 'BR' || !address.isoCountryCode ? UF_BY_STATE[plain(region)] : null;
  return `${city} – ${uf ?? region}`;
}

// Exercicio da lista do cartao de forca: "Supino reto · 4×10". Sem series, mostra so' o nome; reps vem como texto (ex.: "8-12", "40s").
export function exerciseLine(exercise: { name: string; sets?: number; reps?: string | null }): string {
  const sets = Number.isFinite(exercise.sets) && (exercise.sets as number) > 0 ? Math.round(exercise.sets as number) : null;
  const reps = exercise.reps?.toString().trim() || null;
  if (sets && reps) return `${exercise.name} · ${sets}×${reps}`;
  if (sets) return `${exercise.name} · ${sets} séries`;
  return exercise.name;
}

// Numeros do cartao de forca (03/12/2026, caso real: cartao publicado antes de sincronizar mostrou o tempo programado como se fosse o feito). Duas fontes que NUNCA se misturam:
// 'watch' = o que o relogio registrou; 'planned' = o tempo do programa (sem relogio sincronizado). Dado que o relogio nao mandou fica de fora (nunca zero, nunca o programado no lugar).
export type WatchNumbers = { durationMin: number | null; caloriesKcal: number | null; avgHeartRateBpm: number | null; maxHeartRateBpm: number | null };

const positive = (value: number | null | undefined): number | null => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.round(value) : null);

export function watchNumbers(summary: { durationSec?: number | null; caloriesKcal?: number | null; avgHeartRateBpm?: number | null; maxHeartRateBpm?: number | null } | null | undefined): WatchNumbers | null {
  if (!summary) return null;
  const numbers: WatchNumbers = {
    durationMin: positive(summary.durationSec != null ? summary.durationSec / 60 : null),
    caloriesKcal: positive(summary.caloriesKcal),
    avgHeartRateBpm: positive(summary.avgHeartRateBpm),
    maxHeartRateBpm: positive(summary.maxHeartRateBpm),
  };
  return Object.values(numbers).some((value) => value != null) ? numbers : null;
}

// Calorias e frequencia cardiaca do relogio, so' o que existe.
export function bodyEffortStats(watch: WatchNumbers | null): Array<{ key: 'kcal' | 'avg' | 'max'; value: string; label: string }> {
  if (!watch) return [];
  const out: Array<{ key: 'kcal' | 'avg' | 'max'; value: string; label: string }> = [];
  if (watch.caloriesKcal != null) out.push({ key: 'kcal', value: String(watch.caloriesKcal), label: 'CALORIAS' });
  if (watch.avgHeartRateBpm != null) out.push({ key: 'avg', value: String(watch.avgHeartRateBpm), label: 'FC MÉDIA' });
  if (watch.maxHeartRateBpm != null) out.push({ key: 'max', value: String(watch.maxHeartRateBpm), label: 'FC MÁXIMA' });
  return out;
}

// Linha unica de frequencia cardiaca (cartao com foto, onde cabem poucas linhas).
export function heartRateSummary(watch: WatchNumbers | null): { value: string; caption: string } | null {
  if (!watch) return null;
  const { avgHeartRateBpm: avg, maxHeartRateBpm: max } = watch;
  if (avg != null && max != null) return { value: `${avg} / ${max}`, caption: 'FC média / máxima' };
  if (avg != null) return { value: String(avg), caption: 'FC média' };
  if (max != null) return { value: String(max), caption: 'FC máxima' };
  return null;
}

// Calorias e FC de uma corrida: o resumo do relogio manda; sem FC no resumo, vale a FC dos pontos do percurso (gravacao do Panzeri Run). Calorias so' do resumo (nunca estimadas).
export function runEffort(summary: Parameters<typeof watchNumbers>[0], points: Array<{ hr?: number | null }>): WatchNumbers | null {
  const base = watchNumbers(summary);
  const hr = points.map((point) => positive(point.hr)).filter((value): value is number => value != null);
  const numbers: WatchNumbers = {
    durationMin: base?.durationMin ?? null,
    caloriesKcal: base?.caloriesKcal ?? null,
    avgHeartRateBpm: base?.avgHeartRateBpm ?? (hr.length > 0 ? Math.round(hr.reduce((sum, value) => sum + value, 0) / hr.length) : null),
    maxHeartRateBpm: base?.maxHeartRateBpm ?? (hr.length > 0 ? hr.reduce((top, value) => Math.max(top, value), 0) : null),
  };
  return Object.values(numbers).some((value) => value != null) ? numbers : null;
}
