// Proporcao de intensidade por zona (pedido de Elton, 10/12; refeita em 14/12/2026). SO' descreve o que foi corrido, comparando a velocidade ponto a ponto com os limiares
// que valiam NO DIA de cada corrida (Z1 a Z6). Nao ha' meta nem julgamento, e nada aqui entra na prescricao.
import { zoneBounds } from './physiology-models';
import type { ZonePeriod } from './operational-reference';

export const INTENSITY_MAX_WEEKS = 12;
const MAX_GAP_SEC = 30; // buraco maior que isso na serie (pausa, falha do relogio) nao conta tempo
const MOVING_KMH = 3; // parado nao e' intensidade leve

export interface IntensityPoint { offsetSec: number; speedKmh: number | null }
export interface IntensityRun { day: string; points: IntensityPoint[] }
// `zones` = segundos em Z1..Z6. lightSec (Z1+Z2), moderateSec (Z3) e intenseSec (Z4 a Z6) seguem para as versoes do aplicativo ja' publicadas.
export interface IntensityBuckets { lightSec: number; moderateSec: number; intenseSec: number; zones: number[] }
export interface IntensityWeek extends IntensityBuckets { weekStart: string; runs: number }

const addDays = (day: string, days: number) => new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
export const mondayOf = (day: string) => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));

// Ultimas 12 semanas ja' encerradas (a semana atual fica de fora).
export function intensityRange(today: string): { from: string; to: string } {
  const to = mondayOf(today); // exclusivo
  return { from: addDays(to, -7 * INTENSITY_MAX_WEEKS), to };
}

const emptyBuckets = (): IntensityBuckets => ({ lightSec: 0, moderateSec: 0, intenseSec: 0, zones: [0, 0, 0, 0, 0, 0] });

export function timeInIntensity(points: IntensityPoint[], l1Kmh: number, l2Kmh: number, vvo2Kmh: number | null): IntensityBuckets {
  const out = emptyBuckets();
  const { z2Low, z2High, z5High, z5Low } = zoneBounds(l1Kmh, l2Kmh, vvo2Kmh);
  for (let i = 0; i + 1 < points.length; i += 1) {
    const speed = points[i].speedKmh;
    const gap = points[i + 1].offsetSec - points[i].offsetSec;
    if (speed == null || speed < MOVING_KMH || gap <= 0 || gap > MAX_GAP_SEC) continue;
    // Sem a velocidade no VO2max, tudo acima do L2 fica na Z4.
    const zone = speed < z2Low ? 0 : speed <= z2High ? 1 : speed <= l2Kmh ? 2 : z5Low == null || speed < z5Low ? 3 : speed <= z5High! ? 4 : 5;
    out.zones[zone] += gap;
    if (zone <= 1) out.lightSec += gap; else if (zone === 2) out.moderateSec += gap; else out.intenseSec += gap;
  }
  return out;
}

export function periodFor(periods: ZonePeriod[], day: string): ZonePeriod {
  return [...periods].reverse().find((period) => period.from <= day) ?? periods[0];
}

export function weeklyIntensity(runs: IntensityRun[], periods: ZonePeriod[]): { weeks: IntensityWeek[]; runsWithPace: number } {
  const weeks = new Map<string, IntensityWeek>();
  let runsWithPace = 0;
  for (const run of runs) {
    const { l1, l2, vvo2 } = periodFor(periods, run.day);
    const time = timeInIntensity(run.points, l1, l2, vvo2);
    if (time.zones.every((sec) => sec === 0)) continue;
    runsWithPace += 1;
    const weekStart = mondayOf(run.day);
    const week = weeks.get(weekStart) ?? { weekStart, runs: 0, ...emptyBuckets() };
    week.runs += 1;
    week.lightSec += time.lightSec; week.moderateSec += time.moderateSec; week.intenseSec += time.intenseSec;
    week.zones = week.zones.map((sec, i) => sec + time.zones[i]);
    weeks.set(weekStart, week);
  }
  return { weeks: [...weeks.values()].sort((a, b) => b.weekStart.localeCompare(a.weekStart)), runsWithPace };
}
