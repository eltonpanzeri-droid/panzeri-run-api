import FitParser from 'fit-file-parser';
import { summarizeFitExtras } from '../garmin/garmin-fit';
import { ImportFormat, unwrap } from './activity-file';

// "Guardar tudo" (14/12/2026): o que o arquivo traz alem dos campos comuns. So' copia; nao interpreta. Numero de serie do aparelho nao e' guardado (identificador sem uso).
// O arquivo original (quando autorizado) continua sendo a fonte completa; aqui fica o que da' para consultar sem reabrir o arquivo.
const scalars = (row: unknown): Record<string, unknown> => Object.fromEntries(Object.entries((row ?? {}) as Record<string, unknown>)
  .filter(([key, value]) => !/serial/i.test(key) && (typeof value === 'number' ? Number.isFinite(value) : typeof value === 'string' ? value.length <= 500 : typeof value === 'boolean' || value instanceof Date))
  .map(([key, value]) => [key, value instanceof Date ? value.toISOString() : value]));
const list = (value: unknown, max: number): Array<Record<string, unknown>> => (Array.isArray(value) ? value.slice(0, max).map(scalars) : []);

const textOf = (xml: string, tag: string): string | null => {
  const match = new RegExp(`<(?:[A-Za-z0-9]{1,20}:)?${tag}(?:\\s[^<>]{0,300})?>([^<]{0,500})<`).exec(xml);
  return match ? match[1].replace('<![CDATA[', '').trim() || null : null;
};
const numbers = (xml: string, tag: string): number[] => [...xml.matchAll(new RegExp(`<(?:[A-Za-z0-9]{1,20}:)?${tag}>([-0-9.]{1,12})<`, 'g'))].map((m) => Number(m[1])).filter(Number.isFinite);
const average = (values: number[]) => (values.length ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10 : null);
const clean = (row: Record<string, unknown>) => Object.fromEntries(Object.entries(row).filter(([, v]) => v !== null && v !== undefined));

export async function fileDetails(input: Buffer, format: ImportFormat): Promise<Record<string, unknown> | null> {
  try {
    const buffer = unwrap(input);
    if (format === 'fit') {
      const parser = new FitParser({ force: false, mode: 'list', speedUnit: 'm/s', lengthUnit: 'm' });
      const data = (await parser.parseAsync(Uint8Array.from(buffer).buffer)) as unknown as Record<string, unknown>;
      const sessions = list(data.sessions, 1);
      const start = (data.sessions as Array<{ start_time?: Date }> | undefined)?.[0]?.start_time?.getTime() ?? 0;
      const extras = summarizeFitExtras((Array.isArray(data.records) ? data.records : []) as Array<Record<string, unknown>>, (Array.isArray(data.laps) ? data.laps : []) as Array<Record<string, unknown>>, start);
      return { format, session: sessions[0] ?? null, laps: list(data.laps, 1000), devices: list(data.device_infos, 40), sport: data.sport ? scalars(data.sport) : null, workout: data.workout ? scalars(data.workout) : null, dynamics: extras.dynamics };
    }
    const xml = buffer.toString('utf8');
    if (format === 'gpx') {
      const head = xml.slice(0, 4000);
      return clean({ format, creator: /<gpx[^>]{0,500}\bcreator="([^"]{0,100})"/.exec(head)?.[1] ?? null, name: textOf(xml, 'name'), description: textOf(xml, 'desc'), comment: textOf(xml, 'cmt'), type: textOf(xml, 'type'), temperatureAvgC: average(numbers(xml, 'atemp')) });
    }
    return clean({
      format, notes: textOf(xml, 'Notes'), device: textOf(xml, 'Name'),
      lapSeconds: numbers(xml, 'TotalTimeSeconds').slice(0, 1000), lapDistancesMeters: [...xml.matchAll(/<Lap[\s>][\s\S]{0,600}?<DistanceMeters>([0-9.]{1,12})</g)].slice(0, 1000).map((m) => Number(m[1])),
      lapCalories: numbers(xml, 'Calories').slice(0, 1000), maximumSpeedsMs: numbers(xml, 'MaximumSpeed').slice(0, 1000),
    });
  } catch {
    return null; // os detalhes nunca derrubam a importacao
  }
}
