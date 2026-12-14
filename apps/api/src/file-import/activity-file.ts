import { gunzipSync } from 'node:zlib';
import { FitPoint, modalityFromFit, readFitActivity } from '../fit/fit-reader';
import { elevationGainFromRoute } from '../polar/polar-route';

// Leitor de arquivo de atividade enviado pelo aluno (13/12/2026, "Importar historico"): FIT, GPX e TCX, comprimidos ou nao. So' le o que o arquivo contem; campo ausente vira null, nunca zero.
// O arquivo original NAO e' guardado. GPX e TCX sao lidos sem interpretador XML generico (nada de entidades externas); toda varredura e' linear (arquivo malicioso nao trava o servidor).

export const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MAX_POINTS = 100_000;
const STORE_EVERY_SEC = 3; // historico de anos: guardar um ponto a cada 3 s basta para mapa, parciais e ritmo
const PAUSE_GAP_SEC = 30;

export type ImportFormat = 'fit' | 'gpx' | 'tcx';
export type ImportRejectCode = 'too_large' | 'unknown_format' | 'invalid_file' | 'no_activity' | 'multiple_activities' | 'implausible_date';

export class ActivityFileError extends Error {
  constructor(public readonly code: ImportRejectCode, message: string) {
    super(message);
    this.name = 'ActivityFileError';
  }
}

export interface ImportedActivity {
  format: ImportFormat;
  startedAt: Date;
  utcOffsetMinutes: number | null;
  durationSec: number | null;
  distanceMeters: number | null;
  modality: string;
  caloriesKcal: number | null;
  avgHeartRateBpm: number | null;
  maxHeartRateBpm: number | null;
  cadenceAvg: number | null;
  powerAvgWatts: number | null;
  elevationGainMeters: number | null;
  hasRoute: boolean;
  points: FitPoint[];
  // o arquivo nao diz a modalidade: foi usada a que o aluno escolheu; na conferencia de duplicidade conta como desconhecida
  modalityPresumed: boolean;
}

const within = (value: number | null, min: number, max: number): number | null => (value !== null && Number.isFinite(value) && value >= min && value <= max ? value : null);
const average = (values: number[]): number | null => (values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null);

function thin(points: FitPoint[]): FitPoint[] {
  const out: FitPoint[] = [];
  for (const point of points) if (out.length === 0 || point.offsetSec - out[out.length - 1].offsetSec >= STORE_EVERY_SEC) out.push(point);
  if (points.length > 0 && out[out.length - 1] !== points[points.length - 1]) out.push(points[points.length - 1]);
  return out;
}

// ---- leitura linear de blocos XML
function blocks(xml: string, tag: string): Array<{ attrs: string; body: string }> {
  const out: Array<{ attrs: string; body: string }> = [];
  const open = `<${tag}`;
  const close = `</${tag}>`;
  let from = 0;
  for (;;) {
    const start = xml.indexOf(open, from);
    if (start < 0) return out;
    const after = xml[start + open.length];
    if (after !== '>' && after !== '/' && after !== ' ' && after !== '\n' && after !== '\r' && after !== '\t') { from = start + open.length; continue; }
    const headEnd = xml.indexOf('>', start);
    if (headEnd < 0) return out;
    if (xml[headEnd - 1] === '/') { out.push({ attrs: xml.slice(start + open.length, headEnd - 1), body: '' }); from = headEnd + 1; }
    else {
      const end = xml.indexOf(close, headEnd);
      if (end < 0) return out;
      out.push({ attrs: xml.slice(start + open.length, headEnd), body: xml.slice(headEnd + 1, end) });
      from = end + close.length;
    }
    if (out.length > MAX_POINTS) throw new ActivityFileError('too_large', 'O arquivo tem pontos demais.');
  }
}

// Primeiro valor de um elemento, com ou sem prefixo de namespace (ex.: hr, gpxtpx:hr, ns3:Speed).
function textOf(xml: string, tag: string): string | null {
  const match = new RegExp(`<(?:[A-Za-z0-9]{1,20}:)?${tag}(?:\\s[^<>]{0,300})?>([^<]{0,200})<`).exec(xml);
  return match ? match[1].replace('<![CDATA[', '').trim() : null;
}
const numberOf = (xml: string, tag: string): number | null => {
  const text = textOf(xml, tag);
  if (text === null || text === '') return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
};
const attribute = (attrs: string, name: string): string | null => new RegExp(`\\b${name}\\s*=\\s*["']([^"']{0,100})["']`).exec(attrs)?.[1] ?? null;

function parseTime(text: string | null): number | null {
  if (!text) return null;
  const ms = Date.parse(text);
  return Number.isFinite(ms) ? ms : null;
}

const metersBetween = (a: [number, number], b: [number, number]): number => {
  const rad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * rad;
  const dLon = (b[1] - a[1]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLon / 2) ** 2;
  return 12_742_000 * Math.asin(Math.min(1, Math.sqrt(h)));
};

interface RawPoint { ms: number; lat: number | null; lon: number | null; ele: number | null; hr: number | null; cadence: number | null; power: number | null; distance: number | null; speedMs: number | null }

// Monta a serie (distancia, velocidade) e o tempo em movimento: intervalo longo SEM deslocamento e' pausa e nao conta.
function assemble(raw: RawPoint[]) {
  if (raw.length > MAX_POINTS) throw new ActivityFileError('too_large', 'O arquivo tem pontos demais.');
  // um ponto por horario
  const sorted = [...new Map(raw.map((point) => [point.ms, point])).values()].sort((a, b) => a.ms - b.ms);
  const startMs = sorted[0].ms;
  const points: FitPoint[] = [];
  let total = 0;
  let movingSec = 0;
  let previous: RawPoint | null = null;
  let lastPosition: [number, number] | null = null;
  let hasDistance = false;
  for (const p of sorted) {
    const lat = within(p.lat, -90, 90);
    const lon = within(p.lon, -180, 180);
    const position: [number, number] | null = lat !== null && lon !== null && !(lat === 0 && lon === 0) ? [lat, lon] : null;
    const gap = previous ? (p.ms - previous.ms) / 1000 : 0;
    const step = position && lastPosition ? metersBetween(lastPosition, position) : null;
    const before = total;
    const fromDevice = within(p.distance, 0, 1_000_000);
    if (fromDevice !== null) { total = Math.max(total, fromDevice); hasDistance = true; }
    else if (step !== null && gap > 0 && step / gap <= 12.5) { total += step; hasDistance = true; }
    const moved = total - before;
    const paused = gap > PAUSE_GAP_SEC && moved / gap < 0.5;
    if (previous && !paused) movingSec += gap;
    const speedMs = p.speedMs ?? (previous && gap > 0 && !paused && hasDistance ? moved / gap : null);
    const speed = within(speedMs, 0, 12.5);
    points.push({
      offsetSec: Math.round((p.ms - startMs) / 100) / 10,
      distanceMeters: hasDistance ? Math.round(total * 10) / 10 : null,
      speedKmh: speed === null ? null : Math.round(speed * 3.6 * 100) / 100,
      heartRateBpm: within(p.hr, 30, 250),
      cadenceSpm: within(p.cadence, 1, 255),
      powerWatts: within(p.power, 0, 2500),
      elevationMeters: within(p.ele, -500, 9000),
      latitude: position?.[0] ?? null,
      longitude: position?.[1] ?? null,
    });
    previous = p;
    if (position) lastPosition = position;
  }
  return { startMs, points, distanceMeters: hasDistance ? Math.round(total) : null, movingSec: movingSec > 0 ? Math.round(movingSec) : null };
}

function summarize(points: FitPoint[], isRunning: boolean) {
  const hr = points.flatMap((p) => (p.heartRateBpm === null ? [] : [p.heartRateBpm]));
  const cadence = points.flatMap((p) => (p.cadenceSpm === null ? [] : [p.cadenceSpm]));
  const power = points.flatMap((p) => (p.powerWatts === null ? [] : [p.powerWatts]));
  return {
    avgHeartRateBpm: average(hr),
    maxHeartRateBpm: hr.length ? Math.round(hr.reduce((a, b) => Math.max(a, b), 0)) : null,
    // a cadencia de corrida nos arquivos costuma ser de uma perna e a unidade nao e' confirmada (mesma regra do leitor FIT): nao grava
    cadenceAvg: isRunning ? null : average(cadence),
    powerAvgWatts: average(power),
  };
}

const saysNothing = (text: string | null): boolean => ['', 'other'].includes((text ?? '').trim().toLowerCase());

export function modalityFromText(text: string | null, fallback: string): string {
  const value = (text ?? '').trim().toLowerCase();
  if (value === '' || value === 'other') return fallback;
  if (value === '9' || /run|corrida|treadmill|esteira/.test(value)) return 'corrida';
  if (value === '1' || /bik|cycl|ride|pedal/.test(value)) return 'bike';
  if (value === '10' || /walk|hik|caminhada/.test(value)) return 'caminhada';
  if (/swim|natacao/.test(value)) return 'natacao';
  if (/strength|weight|muscula/.test(value)) return 'forca';
  return 'outra';
}

function parseGpx(xml: string, fallback: string): Omit<ImportedActivity, 'utcOffsetMinutes'> {
  const tracks = blocks(xml, 'trk');
  if (tracks.length === 0) throw new ActivityFileError('no_activity', 'O GPX não tem um percurso registrado.');
  const raw: RawPoint[] = [];
  for (const track of tracks) {
    for (const point of blocks(track.body, 'trkpt')) {
      const ms = parseTime(textOf(point.body, 'time'));
      if (ms === null) continue;
      raw.push({
        ms, lat: Number(attribute(point.attrs, 'lat') ?? NaN), lon: Number(attribute(point.attrs, 'lon') ?? NaN),
        ele: numberOf(point.body, 'ele'), hr: numberOf(point.body, 'hr'), cadence: numberOf(point.body, 'cad'), power: numberOf(point.body, 'power') ?? numberOf(point.body, 'PowerInWatts'), distance: null, speedMs: numberOf(point.body, 'speed'),
      });
    }
  }
  if (raw.length < 2) throw new ActivityFileError('no_activity', 'O GPX não tem horários: parece um percurso planejado, não um treino feito.');
  const series = assemble(raw);
  const type = textOf(tracks[0].body, 'type');
  const modality = modalityFromText(type, fallback);
  return {
    modalityPresumed: saysNothing(type),
    format: 'gpx', startedAt: new Date(series.startMs), durationSec: series.movingSec, distanceMeters: series.distanceMeters, modality,
    caloriesKcal: null, ...summarize(series.points, modality === 'corrida'),
    elevationGainMeters: elevationGainFromRoute(series.points as never), hasRoute: series.points.some((p) => p.latitude !== null), points: series.points,
  };
}

function parseTcx(xml: string, fallback: string): Omit<ImportedActivity, 'utcOffsetMinutes'> {
  const activities = blocks(xml, 'Activity');
  if (activities.length === 0) throw new ActivityFileError('no_activity', 'O TCX não tem um treino registrado.');
  if (activities.length > 1) throw new ActivityFileError('multiple_activities', 'O arquivo tem mais de um treino. Envie um arquivo por treino.');
  const activity = activities[0];
  const laps = blocks(activity.body, 'Lap');
  let timer = 0;
  let lapDistance = 0;
  let calories = 0;
  for (const lap of laps) {
    const track = lap.body.indexOf('<Track');
    const head = track < 0 ? lap.body : lap.body.slice(0, track);
    timer += numberOf(head, 'TotalTimeSeconds') ?? 0;
    lapDistance += numberOf(head, 'DistanceMeters') ?? 0;
    calories += numberOf(head, 'Calories') ?? 0;
  }
  const raw: RawPoint[] = [];
  for (const point of blocks(activity.body, 'Trackpoint')) {
    const ms = parseTime(textOf(point.body, 'Time'));
    if (ms === null) continue;
    const hrBlock = blocks(point.body, 'HeartRateBpm')[0];
    raw.push({
      ms, lat: numberOf(point.body, 'LatitudeDegrees'), lon: numberOf(point.body, 'LongitudeDegrees'), ele: numberOf(point.body, 'AltitudeMeters'),
      hr: hrBlock ? numberOf(hrBlock.body, 'Value') : null, cadence: numberOf(point.body, 'Cadence') ?? numberOf(point.body, 'RunCadence'), power: numberOf(point.body, 'Watts'),
      distance: numberOf(point.body, 'DistanceMeters'), speedMs: numberOf(point.body, 'Speed'),
    });
  }
  const startMs = parseTime(textOf(activity.body, 'Id')) ?? parseTime(laps[0] ? attribute(laps[0].attrs, 'StartTime') : null);
  const series = raw.length >= 2 ? assemble(raw) : null;
  const begin = series?.startMs ?? startMs;
  if (begin === null || begin === undefined) throw new ActivityFileError('no_activity', 'O TCX não tem horário do treino.');
  const modality = modalityFromText(attribute(activity.attrs, 'Sport'), fallback);
  const points = series?.points ?? [];
  return {
    modalityPresumed: saysNothing(attribute(activity.attrs, 'Sport')),
    format: 'tcx', startedAt: new Date(begin), durationSec: timer > 0 ? Math.round(timer) : series?.movingSec ?? null,
    distanceMeters: lapDistance > 0 ? Math.round(lapDistance) : series?.distanceMeters ?? null, modality,
    caloriesKcal: within(calories > 0 ? calories : null, 0, 30_000), ...summarize(points, modality === 'corrida'),
    elevationGainMeters: elevationGainFromRoute(points as never), hasRoute: points.some((p) => p.latitude !== null), points,
  };
}

export function unwrap(buffer: Buffer): Buffer {
  if (buffer.length === 0) throw new ActivityFileError('invalid_file', 'Arquivo vazio.');
  if (buffer.length > MAX_FILE_BYTES) throw new ActivityFileError('too_large', 'Arquivo grande demais.');
  if (buffer[0] !== 0x1f || buffer[1] !== 0x8b) return buffer;
  try {
    return gunzipSync(buffer, { maxOutputLength: MAX_FILE_BYTES });
  } catch {
    throw new ActivityFileError('invalid_file', 'Arquivo comprimido inválido ou grande demais.');
  }
}

// `timezoneOffsetMinutes` = fuso do aparelho que esta enviando (minutos em relacao ao UTC), usado so' quando o arquivo nao informa o proprio fuso.
export async function readActivityFile(input: Buffer, options: { timezoneOffsetMinutes: number | null; fallbackModality: string; now?: Date }): Promise<ImportedActivity> {
  const buffer = unwrap(input);
  let parsed: ImportedActivity;
  if (buffer.length > 12 && buffer.toString('latin1', 8, 12) === '.FIT') {
    let fit: Awaited<ReturnType<typeof readFitActivity>>;
    try {
      fit = await readFitActivity(buffer);
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === 'multiple_sessions') throw new ActivityFileError('multiple_activities', 'O arquivo tem mais de um esporte no mesmo treino e ainda não é aceito.');
      if (code === 'no_session' || code === 'no_start_time') throw new ActivityFileError('no_activity', 'O arquivo FIT não tem um treino registrado.');
      throw new ActivityFileError('invalid_file', 'Arquivo FIT inválido ou corrompido.');
    }
    const modality = fit.modality === 'outra' && !fit.sportRaw.sport ? options.fallbackModality : modalityFromFit(fit.sportRaw.sport, fit.sportRaw.subSport);
    parsed = { ...fit, format: 'fit', modality, modalityPresumed: !fit.sportRaw.sport, utcOffsetMinutes: fit.utcOffsetMinutes ?? options.timezoneOffsetMinutes };
  } else {
    const xml = buffer.toString('utf8');
    const head = xml.slice(0, 2000);
    if (head.includes('<gpx')) parsed = { ...parseGpx(xml, options.fallbackModality), utcOffsetMinutes: options.timezoneOffsetMinutes };
    else if (head.includes('<TrainingCenterDatabase')) parsed = { ...parseTcx(xml, options.fallbackModality), utcOffsetMinutes: options.timezoneOffsetMinutes };
    else throw new ActivityFileError('unknown_format', 'Formato não reconhecido. São aceitos arquivos FIT, GPX e TCX.');
  }
  const now = (options.now ?? new Date()).getTime();
  const start = parsed.startedAt.getTime();
  if (start < Date.UTC(2000, 0, 1) || start > now + 24 * 3600_000) throw new ActivityFileError('implausible_date', 'A data do treino no arquivo não é possível.');
  const durationSec = within(parsed.durationSec, 1, 48 * 3600);
  const distanceMeters = within(parsed.distanceMeters, 1, 1_000_000);
  if (durationSec === null && distanceMeters === null) throw new ActivityFileError('no_activity', 'O arquivo não tem duração nem distância.');
  return { ...parsed, durationSec, distanceMeters, points: thin(parsed.points) };
}
