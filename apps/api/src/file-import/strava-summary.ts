import { modalityFromText } from './activity-file';

// Planilha activities.csv da exportacao do Strava (14/12/2026). Cabecalhos em ingles ou portugues; a coluna pode aparecer duas vezes (a segunda "Distance" e' em metros).
// NAO conferida com uma exportacao real: colunas nao reconhecidas fazem a planilha ser recusada, nunca adivinhada. Todas as colunas preenchidas sao guardadas.
export interface StravaRow {
  stravaId: string | null;
  startedAt: Date;
  modality: string;
  elapsedSec: number | null;
  movingSec: number | null;
  distanceMeters: number | null;
  elevationGain: number | null;
  calories: number | null;
  avgHeartRate: number | null;
  maxHeartRate: number | null;
  fileName: string | null;
  columns: Record<string, string>;
}

const MAX_ROWS = 20_000;

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length && rows.length <= MAX_ROWS; i += 1) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') { field += '"'; i += 1; } else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field); field = '';
      if (row.length > 1) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.length > 1) rows.push(row);
  return rows;
}

const norm = (value: string) => value.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/^﻿/, '').trim().toLowerCase();
const MONTHS: Record<string, number> = { jan: 0, fev: 1, feb: 1, mar: 2, abr: 3, apr: 3, mai: 4, may: 4, jun: 5, jul: 6, ago: 7, aug: 7, set: 8, sep: 8, out: 9, oct: 9, nov: 10, dez: 11, dec: 11 };

// As datas da exportacao vem em UTC. Ingles: "Dec 13, 2025, 10:22:01 AM"; portugues: "13 de dez. de 2025, 10:22:01" ou "13 dez 2025, 10:22:01".
export function stravaDate(text: string): Date | null {
  const value = norm(text);
  const english = /^([a-z]{3})[a-z]* (\d{1,2}), (\d{4}),? (\d{1,2}):(\d{2}):(\d{2})\s*(am|pm)?/.exec(value);
  const portuguese = /^(\d{1,2})(?: de)? ([a-z]{3})[a-z.]*(?: de)? (\d{4}),? (\d{1,2}):(\d{2}):(\d{2})/.exec(value);
  const [day, month, year, hour, minute, second, half] = english ? [english[2], english[1], english[3], english[4], english[5], english[6], english[7]] : portuguese ? [...portuguese.slice(1), undefined] : [];
  if (!year || MONTHS[month as string] === undefined) return null;
  let h = Number(hour);
  if (half) h = (h % 12) + (half === 'pm' ? 12 : 0);
  const date = new Date(Date.UTC(Number(year), MONTHS[month as string], Number(day), h, Number(minute), Number(second)));
  return Number.isFinite(date.getTime()) && date.getTime() > Date.UTC(2000, 0, 1) && date.getTime() < Date.now() + 86_400_000 ? date : null;
}

const HEADERS = {
  id: ['activity id', 'id da atividade'],
  date: ['activity date', 'data da atividade'],
  type: ['activity type', 'tipo de atividade'],
  elapsed: ['elapsed time', 'tempo decorrido'],
  moving: ['moving time', 'tempo de movimentacao', 'tempo em movimento'],
  distance: ['distance', 'distancia'],
  elevation: ['elevation gain', 'ganho de elevacao', 'ganho de altimetria'],
  calories: ['calories', 'calorias'],
  avgHr: ['average heart rate', 'frequencia cardiaca media'],
  maxHr: ['max heart rate', 'frequencia cardiaca maxima', 'frequencia cardiaca max.'],
  file: ['filename', 'nome do arquivo'],
};

export function readStravaSummary(csv: string): StravaRow[] | null {
  const [header, ...lines] = parseCsv(csv);
  if (!header) return null;
  const names = header.map(norm);
  const all = (key: keyof typeof HEADERS) => names.flatMap((name, index) => (HEADERS[key].includes(name) ? [index] : []));
  if (all('date').length === 0 || all('type').length === 0 || all('file').length === 0) return null;
  const out: StravaRow[] = [];
  for (const line of lines.slice(0, MAX_ROWS)) {
    // quando a coluna se repete, a ultima preenchida e' a precisa (distancia em metros, segundos inteiros)
    const pick = (key: keyof typeof HEADERS) => [...all(key)].reverse().map((i) => (line[i] ?? '').trim()).find((v) => v !== '') ?? null;
    const number = (key: keyof typeof HEADERS, min: number, max: number) => {
      const value = Number((pick(key) ?? '').replace(',', '.'));
      return pick(key) !== null && Number.isFinite(value) && value >= min && value <= max ? value : null;
    };
    const startedAt = stravaDate(pick('date') ?? '');
    if (!startedAt) continue;
    const distances = all('distance');
    const raw = number('distance', 0, 1_000_000);
    // uma coluna so': quilometros; duas: a segunda em metros
    const distanceMeters = raw === null || raw === 0 ? null : Math.round(distances.length > 1 ? raw : raw * 1000);
    const columns: Record<string, string> = {};
    header.forEach((name, index) => {
      const value = (line[index] ?? '').trim();
      if (value !== '') columns[columns[name] === undefined ? name : `${name} (${index})`] = value.slice(0, 2000);
    });
    const round = (value: number | null) => (value === null ? null : Math.round(value));
    out.push({
      stravaId: pick('id'), startedAt, modality: modalityFromText(pick('type'), 'outra'),
      elapsedSec: round(number('elapsed', 1, 172_800)), movingSec: round(number('moving', 1, 172_800)), distanceMeters,
      elevationGain: number('elevation', 0, 20_000), calories: round(number('calories', 1, 30_000)), avgHeartRate: round(number('avgHr', 30, 250)), maxHeartRate: round(number('maxHr', 30, 250)),
      fileName: pick('file'), columns,
    });
  }
  return out.length > 0 ? out : null;
}
