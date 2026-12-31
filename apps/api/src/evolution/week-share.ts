// Números das figurinhas "Resumo da semana" (14/12/2026, modelos de Elton). Função pura, sem banco e sem IA: recebe os totais da semana (cada evento físico contado uma vez,
// weekly-realized-totals), a semana do cartão "Esta semana" (summary-panel: prescritos, feitos e km) e o esporte de cada atividade. Nada é estimado: treino sem duração ou sem
// calorias fica fora daquela soma e é contado em `avisos`, para a tela dizer isso à aluna antes de compartilhar.
import type { WeeklyRealizedTotals } from '../activity-execution/weekly-realized-totals';
import { SportKey, sportKey, sportLabel } from '../common/sport-label';
import { canonicalModality } from '../activity-execution/canonical-modality';
import type { CurrentWeek } from './summary-panel';

export type ShareSportKey = SportKey | 'conditioning' | 'other';

export interface WeekShareModality { key: ShareSportKey; label: string; workouts: number; minutes: number; kcal: number | null }

export interface WeekShare {
  /** Primeiro e ultimo dia do periodo (semana, mes, ano ou datas livres). */
  weekStart: string;
  weekEnd: string;
  workouts: number;
  minutes: number;
  kcal: number | null;
  /** Calorias por hora, só sobre os treinos que têm as duas medidas. */
  kcalPerHour: number | null;
  runKm: number;
  modalities: WeekShareModality[];
  /** Null quando a semana não tem programa. */
  planned: { done: number; total: number; runKm: number | null; byModality: Array<{ key: ShareSportKey; label: string; done: number; total: number }> } | null;
  /** `unit`: cada barra e' uma semana ou, em periodos longos, um mes (weekStart = primeiro dia do mes). */
  volume: { weeks: Array<{ weekStart: string; km: number }>; totalKm: number; unit?: 'week' | 'month' };
  /** FC do relogio: media ponderada pelo tempo dos treinos que a tem e a maior maxima; null = nenhum treino com FC. */
  heartRate: { avg: number | null; max: number | null };
  /** Crédito exigido pelos fabricantes dos dados usados (vai escrito na figurinha). */
  source: string | null;
  warnings: { withoutDuration: number; withoutKcal: number };
}

export interface ShareActivity { id: string; sport: string | null; studentSport?: string | null; providerMetrics: unknown; caloriesKcal: number | null; attribution: string | null; avgHeartRateBpm?: number | null; maxHeartRateBpm?: number | null }

const LABEL: Partial<Record<ShareSportKey, string>> = { conditioning: 'Fortalecimento', other: 'Outros', bike: 'Ciclismo', tennis: 'Tênis / beach tênis' };
const round1 = (value: number) => Math.round(value * 10) / 10;

export function shareSportOf(modality: string, activity: ShareActivity | null): { key: ShareSportKey; label: string } {
  const canonical = canonicalModality(modality) ?? modality;
  if (canonical === 'fortalecimento_corredores') return { key: 'conditioning', label: 'Fortalecimento' };
  // o relógio distingue o esporte (CrossFit, tênis, futebol...); sem atividade vale a modalidade do treino
  const source = activity ? { sport: activity.sport, studentSport: activity.studentSport ?? null, providerMetrics: activity.providerMetrics } : { sport: canonical };
  const key: ShareSportKey = sportKey(source) ?? sportKey({ sport: canonical }) ?? 'other';
  return { key, label: LABEL[key] ?? sportLabel(source)?.label ?? sportLabel({ sport: canonical })?.label ?? 'Outros' };
}

/** So' o que o resumo le dos totais: serve para uma semana ou para varias somadas. */
export type ShareTotals = { prescription: { executedEvents: WeeklyRealizedTotals['prescription']['executedEvents'] }; extras: { events: WeeklyRealizedTotals['extras']['events'] }; pendingConfirmation: { events: WeeklyRealizedTotals['pendingConfirmation']['events'] }; total: { activityLogIds: string[] } };

export interface WeekShareInput {
  totals: ShareTotals;
  week: CurrentWeek;
  activities: ShareActivity[];
  /** Treinos do programa na semana. */
  prescribed: Array<{ modality: string; done: boolean }>;
  volume: Array<{ weekStart: string; km: number }>;
  volumeUnit?: 'week' | 'month';
}

export function buildWeekShare({ totals, week, activities, prescribed, volume, volumeUnit }: WeekShareInput): WeekShare {
  const byId = new Map(activities.map((a) => [a.id, a]));
  const events = [...totals.prescription.executedEvents, ...totals.extras.events, ...totals.pendingConfirmation.events];
  const rows = new Map<ShareSportKey, WeekShareModality>();
  let kcal = 0;
  let withKcal = 0;
  let rateKcal = 0;
  let rateMinutes = 0;
  let minutes = 0;
  let withoutDuration = 0;
  let hrWeighted = 0;
  let hrMinutes = 0;
  let hrMax = 0;
  const sources = new Set<string>();
  for (const event of events) {
    const activity = event.activityLogId ? byId.get(event.activityLogId) ?? null : null;
    const sport = shareSportOf(event.modality, activity);
    const row = rows.get(sport.key) ?? { key: sport.key, label: sport.label, workouts: 0, minutes: 0, kcal: null };
    row.workouts += 1;
    if (event.durationMin != null) { row.minutes += event.durationMin; minutes += event.durationMin; } else withoutDuration += 1;
    const calories = activity?.caloriesKcal ?? null;
    if (calories != null && calories > 0) {
      row.kcal = (row.kcal ?? 0) + calories;
      kcal += calories;
      withKcal += 1;
      if (event.durationMin) { rateKcal += calories; rateMinutes += event.durationMin; }
    }
    if (activity?.avgHeartRateBpm && activity.avgHeartRateBpm > 0 && event.durationMin) { hrWeighted += activity.avgHeartRateBpm * event.durationMin; hrMinutes += event.durationMin; }
    if (activity?.maxHeartRateBpm && activity.maxHeartRateBpm > hrMax) hrMax = activity.maxHeartRateBpm;
    if (activity?.attribution) sources.add(activity.attribution);
    rows.set(sport.key, row);
  }

  const planned = new Map<ShareSportKey, { key: ShareSportKey; label: string; done: number; total: number }>();
  for (const session of prescribed) {
    const sport = shareSportOf(session.modality, null);
    const row = planned.get(sport.key) ?? { ...sport, done: 0, total: 0 };
    row.total += 1;
    if (session.done) row.done += 1;
    planned.set(sport.key, row);
  }

  return {
    weekStart: week.weekStart,
    weekEnd: week.weekEnd,
    workouts: events.length,
    minutes: Math.round(minutes),
    kcal: withKcal > 0 ? Math.round(kcal) : null,
    kcalPerHour: rateMinutes > 0 ? Math.round((rateKcal / rateMinutes) * 60) : null,
    runKm: week.kmRealizados,
    modalities: [...rows.values()]
      .map((row) => ({ ...row, minutes: Math.round(row.minutes), kcal: row.kcal == null ? null : Math.round(row.kcal) }))
      .sort((a, b) => b.workouts - a.workouts || b.minutes - a.minutes),
    planned: week.treinosPrescritos > 0
      ? { done: week.prescritosFeitos, total: week.treinosPrescritos, runKm: week.kmPrescritos, byModality: [...planned.values()].sort((a, b) => b.total - a.total) }
      : null,
    volume: { weeks: volume, totalKm: round1(volume.reduce((total, item) => total + item.km, 0)), ...(volumeUnit ? { unit: volumeUnit } : {}) },
    heartRate: { avg: hrMinutes > 0 ? Math.round(hrWeighted / hrMinutes) : null, max: hrMax > 0 ? Math.round(hrMax) : null },
    source: sources.size > 0 ? [...sources].sort().join(' · ') : null,
    warnings: { withoutDuration, withoutKcal: events.length - withKcal },
  };
}

/** Km das últimas semanas FECHADAS (até `count`), sem inventar zeros antes do primeiro treino. */
export function closedWeeksKm(kmByDay: Map<string, number>, currentWeekStart: string, count = 10): Array<{ weekStart: string; km: number }> {
  const shift = (iso: string, days: number) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); };
  const first = [...kmByDay.keys()].sort()[0];
  const out: Array<{ weekStart: string; km: number }> = [];
  for (let back = count; back >= 1; back -= 1) {
    const weekStart = shift(currentWeekStart, -7 * back);
    if (!first || shift(weekStart, 6) < first) continue;
    let km = 0;
    for (let day = 0; day < 7; day += 1) km += kmByDay.get(shift(weekStart, day)) ?? 0;
    out.push({ weekStart, km: round1(km) });
  }
  return out;
}

/**
 * Grafico de volume quando o periodo e' UMA semana (28/12/2026, ordem de Elton: na segunda-feira "Semana passada" mostrava a semana retrasada como ultimo ponto).
 * Semana ja fechada: ela e' o ultimo ponto do grafico. Semana em curso: so' as fechadas antes dela (a atual ainda esta aberta).
 */
export function weeklyVolumeUpTo(kmByDay: Map<string, number>, selectedWeekStart: string, currentWeekStart: string, count = 10): Array<{ weekStart: string; km: number }> {
  const next = new Date(`${selectedWeekStart}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 7);
  return closedWeeksKm(kmByDay, selectedWeekStart < currentWeekStart ? next.toISOString().slice(0, 10) : selectedWeekStart, count);
}

/** Limite do periodo livre: cada semana pede varias leituras ao banco; mais que isso deixaria o pedido lento. */
export const MAX_SHARE_PERIOD_DAYS = 400;

const shiftIso = (iso: string, days: number) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); };

/** Segundas-feiras das semanas que tocam o periodo. */
export function weekStartsBetween(from: string, to: string, weekStartOf: (iso: string) => string): string[] {
  const out: string[] = [];
  for (let start = weekStartOf(from); start <= to; start = shiftIso(start, 7)) out.push(start);
  return out;
}

/** Junta os totais de varias semanas, ficando so' com os eventos DENTRO do periodo (semana de borda pode ter dias fora). Cada evento pertence a uma unica semana, entao nada e' contado duas vezes. */
export function mergeShareTotals(list: ShareTotals[], from: string, to: string): ShareTotals {
  const inside = <T extends { date: string }>(events: T[]) => events.filter((event) => event.date >= from && event.date <= to);
  const executed = list.flatMap((item) => inside(item.prescription.executedEvents));
  const extras = list.flatMap((item) => inside(item.extras.events));
  const pending = list.flatMap((item) => inside(item.pendingConfirmation.events));
  const ids = [...new Set([...executed, ...extras, ...pending].map((event) => event.activityLogId).filter((id): id is string => id != null))];
  return { prescription: { executedEvents: executed }, extras: { events: extras }, pendingConfirmation: { events: pending }, total: { activityLogIds: ids } };
}

/** Barras de km do periodo: por semana (ate' 14) ou por mes. Sem zeros inventados antes do primeiro treino. */
export function periodVolume(kmByDay: Map<string, number>, from: string, to: string, weekStartOf: (iso: string) => string): { weeks: Array<{ weekStart: string; km: number }>; unit: 'week' | 'month' } {
  const first = [...kmByDay.keys()].filter((day) => day >= from && day <= to).sort()[0];
  if (!first) return { weeks: [], unit: 'week' };
  const starts = weekStartsBetween(first, to, weekStartOf);
  const sumDays = (start: string, end: string) => { let km = 0; for (let day = start; day <= end; day = shiftIso(day, 1)) km += kmByDay.get(day) ?? 0; return round1(km); };
  if (starts.length <= 14) return { weeks: starts.map((start) => ({ weekStart: start < first ? first : start, km: sumDays(start < from ? from : start, shiftIso(start, 6) > to ? to : shiftIso(start, 6)) })), unit: 'week' };
  const months = new Map<string, number>();
  for (let day = first; day <= to; day = shiftIso(day, 1)) { const km = kmByDay.get(day) ?? 0; if (km > 0 || months.has(day.slice(0, 7))) months.set(day.slice(0, 7), (months.get(day.slice(0, 7)) ?? 0) + km); else months.set(day.slice(0, 7), 0); }
  return { weeks: [...months.entries()].map(([month, km]) => ({ weekStart: `${month}-01`, km: round1(km) })), unit: 'month' };
}

