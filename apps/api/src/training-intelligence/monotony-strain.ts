// Monotonia e strain semanais (16/12/2026, ordem de Elton), pela conta usual de Foster:
//   monotonia = média da carga diária da semana (7 dias) ÷ desvio-padrão dessa carga diária;
//   strain    = carga total da semana × monotonia.
// Decisão de Elton: dia sem treino registrado conta como descanso (carga zero). Semana sem nenhuma carga registrada não gera valor (nunca zero), e sem
// variação entre os dias (desvio zero) a monotonia não existe. O desvio é o amostral (n-1), como nas planilhas usuais. Descrição, sem faixa de risco.
export const MONOTONY_VARIABLE_ID = 'workout.weeklyMonotony';
export const STRAIN_VARIABLE_ID = 'workout.weeklyStrain';

export interface WeekMonotony { weekStart: string; monotony: number; strain: number; daysTrained: number }

const DAY_MS = 86_400_000;

export function weeklyMonotony(sessions: Array<{ date: string; load: number }>, weekStartOf: (date: string) => string): WeekMonotony[] {
  const weeks = new Map<string, number[]>();
  for (const s of sessions) {
    const weekStart = weekStartOf(s.date);
    const days = weeks.get(weekStart) ?? [0, 0, 0, 0, 0, 0, 0];
    const index = Math.round((Date.parse(`${s.date}T12:00:00Z`) - Date.parse(`${weekStart}T12:00:00Z`)) / DAY_MS);
    if (index < 0 || index > 6) continue;
    days[index] += s.load;
    weeks.set(weekStart, days);
  }
  const out: WeekMonotony[] = [];
  for (const [weekStart, days] of [...weeks].sort(([a], [b]) => a.localeCompare(b))) {
    const total = days.reduce((a, b) => a + b, 0);
    const mean = total / 7;
    const deviation = Math.sqrt(days.reduce((a, b) => a + (b - mean) ** 2, 0) / 6);
    if (total <= 0 || deviation === 0) continue;
    const monotony = mean / deviation;
    out.push({ weekStart, monotony: Math.round(monotony * 100) / 100, strain: Math.round(total * monotony), daysTrained: days.filter((d) => d > 0).length });
  }
  return out;
}
