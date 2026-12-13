// Proporcao de intensidade por zona (pedido de Elton, 10/12; feita em 13/12/2026). SO' descreve o que foi corrido, comparando a velocidade ponto a ponto com o L1 e o L2 atuais do aluno:
// leve = abaixo de L1 (Z1 e Z2), moderado = entre L1 e L2 (Z3), intenso = acima de L2 (Z4 a Z6). Nao ha' meta nem julgamento, e nada aqui entra na prescricao.
export const INTENSITY_FIRST_DAY = '2026-08-01';
export const INTENSITY_MAX_WEEKS = 12;
const MAX_GAP_SEC = 30; // buraco maior que isso na serie (pausa, falha do relogio) nao conta tempo
const MOVING_KMH = 3; // parado nao e' intensidade leve

export interface IntensityPoint { offsetSec: number; speedKmh: number | null }
export interface IntensityRun { day: string; points: IntensityPoint[] }
export interface IntensityBuckets { lightSec: number; moderateSec: number; intenseSec: number }
export interface IntensityWeek extends IntensityBuckets { weekStart: string; runs: number }

const addDays = (day: string, days: number) => new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
export const mondayOf = (day: string) => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));

// Semanas ja' encerradas desde 01/08/2026 (a semana atual fica de fora), no maximo as ultimas 12.
export function intensityRange(today: string): { from: string; to: string } {
  const to = mondayOf(today); // exclusivo
  const firstMonday = mondayOf(addDays(INTENSITY_FIRST_DAY, 6));
  const oldest = addDays(to, -7 * INTENSITY_MAX_WEEKS);
  return { from: oldest > firstMonday ? oldest : firstMonday, to };
}

export function timeInIntensity(points: IntensityPoint[], l1Kmh: number, l2Kmh: number): IntensityBuckets {
  const out = { lightSec: 0, moderateSec: 0, intenseSec: 0 };
  for (let i = 0; i + 1 < points.length; i += 1) {
    const speed = points[i].speedKmh;
    const gap = points[i + 1].offsetSec - points[i].offsetSec;
    if (speed == null || speed < MOVING_KMH || gap <= 0 || gap > MAX_GAP_SEC) continue;
    if (speed < l1Kmh) out.lightSec += gap;
    else if (speed <= l2Kmh) out.moderateSec += gap;
    else out.intenseSec += gap;
  }
  return out;
}

export function weeklyIntensity(runs: IntensityRun[], l1Kmh: number, l2Kmh: number): { weeks: IntensityWeek[]; runsWithPace: number } {
  const weeks = new Map<string, IntensityWeek>();
  let runsWithPace = 0;
  for (const run of runs) {
    const time = timeInIntensity(run.points, l1Kmh, l2Kmh);
    if (time.lightSec + time.moderateSec + time.intenseSec === 0) continue;
    runsWithPace += 1;
    const weekStart = mondayOf(run.day);
    const week = weeks.get(weekStart) ?? { weekStart, runs: 0, lightSec: 0, moderateSec: 0, intenseSec: 0 };
    week.runs += 1;
    week.lightSec += time.lightSec; week.moderateSec += time.moderateSec; week.intenseSec += time.intenseSec;
    weeks.set(weekStart, week);
  }
  return { weeks: [...weeks.values()].sort((a, b) => b.weekStart.localeCompare(a.weekStart)), runsWithPace };
}
