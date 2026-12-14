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
  volume: { weeks: Array<{ weekStart: string; km: number }>; totalKm: number };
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

export type StickerId = 'timeHero' | 'kcalHero' | 'list' | 'strip' | 'cardThree' | 'full' | 'planned' | 'table' | 'volume' | 'timeSplit' | 'kcalSplit' | 'kmBadge' | 'timePill' | 'chipKm' | 'chipStrength' | 'chipTime' | 'chipKcal';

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
  { id: 'volume', label: 'Volume semanal', has: (d) => d.volume.weeks.length >= 2 && d.volume.totalKm > 0 },
  { id: 'kmBadge', label: 'Km', has: (d) => d.runKm > 0 },
  { id: 'timePill', label: 'Tempo', has: (d) => d.minutes > 0 },
  { id: 'chipKm', label: 'Selo km', has: (d) => d.runKm > 0 },
  { id: 'chipStrength', label: 'Selo força', has: (d) => strengthWorkouts(d) > 0 },
  { id: 'chipTime', label: 'Selo tempo', has: (d) => d.minutes > 0 },
  { id: 'chipKcal', label: 'Selo calorias', has: (d) => d.kcal != null },
];
