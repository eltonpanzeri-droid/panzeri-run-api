// Dados e textos das figurinhas "Resumo da semana" (14/12/2026). Funções puras. Os números vêm de GET /me/evolution/week-share; aqui nada é calculado além de somar o que já veio
// e escrever no formato brasileiro. Figurinha sem o dado não é oferecida (nunca aparece "0 kcal" ou "--" numa imagem que a aluna vai publicar).
export type WeekShareModality = { key: string; label: string; workouts: number; minutes: number; kcal: number | null };

export type WeekShare = {
  weekStart: string;
  weekEnd: string;
  workouts: number;
  minutes: number;
  kcal: number | null;
  kcalPerHour: number | null;
  runKm: number;
  modalities: WeekShareModality[];
  planned: { done: number; total: number; runKm: number | null; byModality: Array<{ key: string; label: string; done: number; total: number }> } | null;
  volume: { weeks: Array<{ weekStart: string; km: number }>; totalKm: number; unit?: 'week' | 'month' };
  heartRate?: { avg: number | null; max: number | null };
  source: string | null;
  warnings: { withoutDuration: number; withoutKcal: number };
};

export const thousands = (value: number) => String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const kmText = (value: number) => value.toFixed(1).replace('.', ',');
const two = (value: number) => String(value).padStart(2, '0');
/** 8h32min | 45min */
export const durationText = (minutes: number) => (minutes >= 60 ? `${Math.floor(minutes / 60)}h${two(minutes % 60)}min` : `${minutes}min`);
/** 8h32 | 45min */
export const durationShort = (minutes: number) => (minutes >= 60 ? `${Math.floor(minutes / 60)}h${two(minutes % 60)}` : `${minutes}min`);
/** 08:45 (horas:minutos) */
export const durationClock = (minutes: number) => `${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`;
export const plural = (count: number, one: string, many: string) => (count === 1 ? one : many);

export const strengthWorkouts = (data: WeekShare) => data.modalities.filter((m) => m.key === 'strength' || m.key === 'conditioning').reduce((total, m) => total + m.workouts, 0);

/** No máximo `limit` linhas; o que passar vira "Outros", para a soma continuar batendo com o total. */
export function topModalities(rows: WeekShareModality[], limit = 4): WeekShareModality[] {
  if (rows.length <= limit) return rows;
  const rest = rows.slice(limit - 1);
  return [...rows.slice(0, limit - 1), {
    key: 'other', label: 'Outros',
    workouts: rest.reduce((t, m) => t + m.workouts, 0),
    minutes: rest.reduce((t, m) => t + m.minutes, 0),
    kcal: rest.some((m) => m.kcal != null) ? rest.reduce((t, m) => t + (m.kcal ?? 0), 0) : null,
  }];
}

export type StickerId = 'timeHero' | 'kcalHero' | 'list' | 'strip' | 'cardThree' | 'full' | 'planned' | 'table' | 'volume' | 'timeSplit' | 'kcalSplit' | 'kmBadge' | 'timePill' | 'chipKm' | 'chipStrength' | 'chipTime' | 'chipKcal' | 'chipHr';

export const STICKERS: Array<{ id: StickerId; label: string; has: (data: WeekShare) => boolean }> = [
  { id: 'list', label: 'Resumo', has: (d) => d.workouts > 0 },
  { id: 'full', label: 'Completo', has: (d) => d.workouts > 0 },
  { id: 'table', label: 'Tabela', has: (d) => d.workouts > 0 },
  { id: 'planned', label: 'Feito x programa', has: (d) => d.planned != null && d.planned.done > 0 },
  { id: 'strip', label: 'Faixa', has: (d) => d.workouts > 0 && (d.runKm > 0 || d.minutes > 0 || d.kcal != null) },
  { id: 'cardThree', label: 'Cartão', has: (d) => d.workouts > 0 },
  { id: 'timeHero', label: 'Tempo grande', has: (d) => d.minutes > 0 },
  { id: 'kcalHero', label: 'Calorias grande', has: (d) => d.kcal != null },
  { id: 'timeSplit', label: 'Tempo por modalidade', has: (d) => d.minutes > 0 },
  { id: 'kcalSplit', label: 'Calorias por modalidade', has: (d) => d.kcal != null },
  { id: 'volume', label: 'Volume', has: (d) => d.volume.weeks.length >= 2 && d.volume.totalKm > 0 },
  { id: 'kmBadge', label: 'Km', has: (d) => d.runKm > 0 },
  { id: 'timePill', label: 'Tempo', has: (d) => d.minutes > 0 },
  { id: 'chipKm', label: 'Selo km', has: (d) => d.runKm > 0 },
  { id: 'chipStrength', label: 'Selo força', has: (d) => strengthWorkouts(d) > 0 },
  { id: 'chipTime', label: 'Selo tempo', has: (d) => d.minutes > 0 },
  { id: 'chipKcal', label: 'Selo calorias', has: (d) => d.kcal != null },
  { id: 'chipHr', label: 'Selo frequência cardíaca', has: (d) => d.heartRate?.avg != null },
];

// ---- Periodos do "Resumo de evolucao" (15/12/2026): datas ISO (AAAA-MM-DD) do dia LOCAL do aparelho. Funcoes puras.
export type PeriodKind = 'thisWeek' | 'lastWeek' | 'thisMonth' | 'lastMonth' | 'last3m' | 'last6m' | 'thisYear' | 'lastYear' | 'custom';
export const PERIOD_OPTIONS: Array<{ kind: PeriodKind; label: string }> = [
  { kind: 'thisWeek', label: 'Esta semana' }, { kind: 'lastWeek', label: 'Semana passada' }, { kind: 'thisMonth', label: 'Mês atual' }, { kind: 'lastMonth', label: 'Mês passado' },
  { kind: 'last3m', label: 'Últimos 3 meses' }, { kind: 'last6m', label: 'Últimos 6 meses' }, { kind: 'thisYear', label: 'Este ano' }, { kind: 'lastYear', label: 'Um ano' }, { kind: 'custom', label: 'Escolher datas' },
];
export const MAX_PERIOD_DAYS = 400;
const noon = (iso: string) => new Date(`${iso}T12:00:00Z`);
const iso = (date: Date) => date.toISOString().slice(0, 10);
export const addDaysIso = (value: string, days: number) => { const d = noon(value); d.setUTCDate(d.getUTCDate() + days); return iso(d); };
function addMonthsIso(value: string, months: number): string {
  const d = noon(value);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0, 12)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return iso(d);
}
const mondayOf = (value: string) => addDaysIso(value, -((noon(value).getUTCDay() + 6) % 7));

/** `today` = dia local do aparelho. O servidor corta o fim em "hoje". */
export function periodRange(kind: Exclude<PeriodKind, 'custom'>, today: string): { from: string; to: string } {
  switch (kind) {
    case 'thisWeek': return { from: mondayOf(today), to: addDaysIso(mondayOf(today), 6) };
    case 'lastWeek': return { from: addDaysIso(mondayOf(today), -7), to: addDaysIso(mondayOf(today), -1) };
    case 'thisMonth': return { from: `${today.slice(0, 7)}-01`, to: today };
    case 'lastMonth': { const first = addMonthsIso(`${today.slice(0, 7)}-01`, -1); return { from: first, to: addDaysIso(`${today.slice(0, 7)}-01`, -1) }; }
    case 'last3m': return { from: addDaysIso(addMonthsIso(today, -3), 1), to: today };
    case 'last6m': return { from: addDaysIso(addMonthsIso(today, -6), 1), to: today };
    case 'thisYear': return { from: `${today.slice(0, 4)}-01-01`, to: today };
    case 'lastYear': return { from: addDaysIso(today, -364), to: today };
  }
}

const brDate = (value: string) => `${value.slice(8, 10)}/${value.slice(5, 7)}/${value.slice(0, 4)}`;
/** Texto pequeno que vai em cada figurinha. */
export const periodCaption = (from: string, to: string) => `PERÍODO: ${brDate(from)} A ${brDate(to)}`;

/** dd/mm/aaaa digitado -> AAAA-MM-DD; null se invalido. */
export function parseBrDate(text: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text.trim());
  if (!m) return null;
  const value = `${m[3]}-${m[2]}-${m[1]}`;
  const d = noon(value);
  return Number.isNaN(d.getTime()) || iso(d) !== value ? null : value;
}
export const daysBetween = (from: string, to: string) => Math.round((noon(to).getTime() - noon(from).getTime()) / 86_400_000);

