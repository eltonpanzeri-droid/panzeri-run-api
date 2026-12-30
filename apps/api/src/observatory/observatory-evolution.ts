import { round2 } from '../equipment/equipment-core';
import { REGION_GROUP_LABEL } from './observatory-facts';
import { VOLUME_BANDS, addDays, classify, daysBetween, painLevelMetrics, pooledPaceOf, reportMetrics, weekStartOf, type Band } from './observatory-core';
import { RUN_SEGMENTS, SEGMENT_IDS, SEGMENT_LABEL, segmentOf } from './observatory-segments';
import type { ObsEvolutionBy, ObsFilters, ObsPainReport, ObsParticipant, ObsTraining } from './observatory.types';

// Observatorio Panzeri Run, EVOLUCAO DA DOR (30/12/2026, ordem de Elton). Funcoes puras: serie semana a semana, somando as alunas do grupo escolhido (todas, por faixa de km semanal ou por faixa de pace).
// Cada serie traz DOIS vetores: `weekly` (so' a semana) e `cumulative` (acumulado desde o inicio do periodo, que e' como o restante do Observatorio suaviza a taxa). Semana sem denominador = null (lacuna, nunca zero).
// Descritivo: associacao nao e' causa. "Relatar dor" nunca e' ligado a um treino; por modalidade ele aparece como TAXA DE EXPOSICAO (relatos / 100 treinos da modalidade).

export interface EvoSeries { key: string; label: string; weekly: Array<number | null>; cumulative: Array<number | null> }
export interface EvoLocation { key: string; label: string; reports: number; count: EvoSeries; per100All: EvoSeries; per1000Km: EvoSeries; per100BySegment: EvoSeries[] }
export interface EvoGroupData {
  key: string; label: string; suppressed: boolean; participants: number | null;
  totals: { trainings: number; painTrainings: number; runKm: number; reports: number } | null;
  feedback: { painPer100: EvoSeries[]; levelPointsPer100: EvoSeries[]; meanLevelAmongPain: EvoSeries[]; painPer1000Km: EvoSeries[]; levelPointsPer1000Km: EvoSeries[] } | null;
  relatar: { count: EvoSeries; per100: EvoSeries[]; per1000Km: EvoSeries; notePointsPer1000Km: EvoSeries; meanNote: EvoSeries } | null;
  locations: EvoLocation[];
}
export interface PainEvolution { by: ObsEvolutionBy; weeks: string[]; note: string; groups: EvoGroupData[]; withoutGroup: number }

// Faixas de pace medio da aluna no periodo (segundos por km). (lo, hi]: o limite superior pertence a faixa de baixo.
export const PACE_BANDS: Band[] = [
  { id: 'p1', label: 'Até 5:00 min/km', lo: 0, hi: 300 }, { id: 'p2', label: '5:00 a 5:30 min/km', lo: 300, hi: 330 }, { id: 'p3', label: '5:30 a 6:00 min/km', lo: 330, hi: 360 },
  { id: 'p4', label: '6:00 a 6:30 min/km', lo: 360, hi: 390 }, { id: 'p5', label: '6:30 a 7:00 min/km', lo: 390, hi: 420 }, { id: 'p6', label: '7:00 a 7:30 min/km', lo: 420, hi: 450 },
  { id: 'p7', label: 'Acima de 7:30 min/km', lo: 450, hi: Infinity },
];
const MAX_LOCATIONS = 10;
const rate = (num: number, den: number, factor: number): number | null => (den > 0 ? round2((num / den) * factor) : null);
const SERIES_DEFS: Array<{ key: string; label: string; pick: (t: ObsTraining) => boolean; run: boolean }> = [
  { key: 'total', label: 'Todos os treinos', pick: () => true, run: false },
  { key: 'corridas', label: 'Corrida (prescrita e extra)', pick: (t) => RUN_SEGMENTS.has(segmentOf(t)), run: true },
  ...SEGMENT_IDS.map((id) => ({ key: id, label: SEGMENT_LABEL[id], pick: (t: ObsTraining) => segmentOf(t) === id, run: RUN_SEGMENTS.has(id) })),
];
const isRun = (t: ObsTraining) => RUN_SEGMENTS.has(segmentOf(t));
const regionsOf = (r: ObsPainReport) => (r.regions.length > 0 ? r.regions : ['nao_informado']);

// Semanas (segunda a domingo) do periodo, e series semana a semana + acumuladas sobre qualquer lista com `day`. Usadas pela evolucao da dor e pelo ciclo.
export function weeksOf(f: Pick<ObsFilters, 'from' | 'to'>): string[] {
  const out: string[] = [];
  for (let w = weekStartOf(f.from); w <= f.to; w = addDays(w, 7)) out.push(w);
  return out;
}
function bucketBy<T extends { day: string }>(weeks: string[], items: T[]): T[][] {
  const index = new Map(weeks.map((w, i) => [w, i]));
  const out: T[][] = weeks.map(() => []);
  for (const i of items) { const k = index.get(weekStartOf(i.day)); if (k != null) out[k].push(i); }
  return out;
}
export function seriesOver<T extends { day: string }>(weeks: string[], items: T[], key: string, label: string, fn: (items: T[]) => number | null): EvoSeries {
  const weekly: Array<number | null> = []; const cumulative: Array<number | null> = []; let acc: T[] = [];
  for (const b of bucketBy(weeks, items)) { weekly.push(fn(b)); acc = acc.concat(b); cumulative.push(fn(acc)); }
  return { key, label, weekly, cumulative };
}
export function pairSeriesOver(weeks: string[], ts: ObsTraining[], rs: ObsPainReport[], key: string, label: string, fn: (t: ObsTraining[], r: ObsPainReport[]) => number | null): EvoSeries {
  const tB = bucketBy(weeks, ts); const rB = bucketBy(weeks, rs);
  const weekly: Array<number | null> = []; const cumulative: Array<number | null> = []; let at: ObsTraining[] = []; let ar: ObsPainReport[] = [];
  weeks.forEach((_, i) => { weekly.push(fn(tB[i], rB[i])); at = at.concat(tB[i]); ar = ar.concat(rB[i]); cumulative.push(fn(at, ar)); });
  return { key, label, weekly, cumulative };
}
export const rateOf = rate;

export function computePainEvolution(input: { trainings: ObsTraining[]; reports: ObsPainReport[]; participants: Map<string, ObsParticipant>; filters: ObsFilters }): PainEvolution {
  const f = input.filters;
  const min = f.minParticipants;
  const weeks: string[] = [];
  for (let w = weekStartOf(f.from); w <= f.to; w = addDays(w, 7)) weeks.push(w);
  const weekIndex = new Map(weeks.map((w, i) => [w, i]));
  const bucket = <T extends { day: string }>(items: T[]): T[][] => { const out: T[][] = weeks.map(() => []); for (const i of items) { const k = weekIndex.get(weekStartOf(i.day)); if (k != null) out[k].push(i); } return out; };
  // semana a semana e acumulado, com a MESMA funcao de calculo
  const mk = <T,>(buckets: T[][], key: string, label: string, fn: (items: T[]) => number | null): EvoSeries => {
    const weekly = buckets.map((b) => fn(b));
    const cumulative: Array<number | null> = []; let acc: T[] = [];
    for (const b of buckets) { acc = acc.concat(b); cumulative.push(fn(acc)); }
    return { key, label, weekly, cumulative };
  };

  // ── quem entra em cada grupo ──
  const trainings = input.trainings;
  const reports = input.reports;
  const everyone = new Set<string>([...trainings.map((t) => t.participant), ...reports.map((r) => r.participant)]);
  const runsOf = new Map<string, ObsTraining[]>();
  for (const t of trainings) if (isRun(t)) runsOf.set(t.participant, [...(runsOf.get(t.participant) ?? []), t]);
  const firstDay = new Map<string, string>();
  for (const t of trainings) { const cur = firstDay.get(t.participant); if (cur == null || t.day < cur) firstDay.set(t.participant, t.day); }
  const lastWeek = weekStartOf(f.to);
  const periodStart = weekStartOf(f.from);

  type Def = { key: string; label: string; members: Set<string> };
  const defs: Def[] = [];
  let withoutGroup = 0;
  if (f.evolutionBy === 'all') {
    defs.push({ key: 'all', label: 'Todas as alunas', members: everyone });
  } else if (f.evolutionBy === 'km') {
    const byBand = new Map<string, Set<string>>();
    for (const p of everyone) {
      const runs = runsOf.get(p);
      if (!runs || runs.length === 0) { withoutGroup += 1; continue; }
      const startDay = input.participants.get(p)?.entryDate ?? firstDay.get(p) ?? f.from;
      const start = weekStartOf(startDay) > periodStart ? weekStartOf(startDay) : periodStart;
      const weekCount = Math.max(1, Math.round(daysBetween(start, lastWeek) / 7) + 1); // semana sem corrida conta 0 km, a contar da entrada
      const km = runs.reduce((s, t) => s + (t.km != null && t.km > 0 ? t.km : 0), 0);
      const band = classify(round2(km / weekCount), VOLUME_BANDS);
      if (!band) { withoutGroup += 1; continue; }
      byBand.set(band.id, (byBand.get(band.id) ?? new Set()).add(p));
    }
    for (const band of VOLUME_BANDS) { const members = byBand.get(band.id); if (members && members.size > 0) defs.push({ key: band.id, label: `${band.label} por semana`, members }); }
  } else {
    const byBand = new Map<string, Set<string>>();
    for (const p of everyone) {
      const pace = pooledPaceOf(runsOf.get(p) ?? []);
      const band = pace ? classify(pace.secondsPerKm, PACE_BANDS) : null;
      if (!band) { withoutGroup += 1; continue; }
      byBand.set(band.id, (byBand.get(band.id) ?? new Set()).add(p));
    }
    for (const band of PACE_BANDS) { const members = byBand.get(band.id); if (members && members.size > 0) defs.push({ key: band.id, label: band.label, members }); }
  }

  const groups = defs.map((def): EvoGroupData => {
    const base = { key: def.key, label: def.label, participants: def.members.size };
    if (def.members.size < min) return { ...base, participants: null, suppressed: true, totals: null, feedback: null, relatar: null, locations: [] };
    const ts = trainings.filter((t) => def.members.has(t.participant));
    const rs = reports.filter((r) => def.members.has(r.participant));
    const tB = bucket(ts);
    const rB = bucket(rs);
    const runKmOf = (items: ObsTraining[]) => items.reduce((s, t) => s + (isRun(t) && t.km != null && t.km > 0 ? t.km : 0), 0);
    const feedback = {
      painPer100: SERIES_DEFS.map((d) => mk(tB, d.key, d.label, (items) => painLevelMetrics(items.filter(d.pick)).painPer100Trainings)),
      levelPointsPer100: SERIES_DEFS.map((d) => mk(tB, d.key, d.label, (items) => painLevelMetrics(items.filter(d.pick)).levelPointsPer100Trainings)),
      meanLevelAmongPain: SERIES_DEFS.map((d) => mk(tB, d.key, d.label, (items) => painLevelMetrics(items.filter(d.pick)).meanLevelAmongPain)),
      painPer1000Km: SERIES_DEFS.filter((d) => d.run).map((d) => mk(tB, d.key, d.label, (items) => painLevelMetrics(items.filter(d.pick)).painPer1000Km)),
      levelPointsPer1000Km: SERIES_DEFS.filter((d) => d.run).map((d) => mk(tB, d.key, d.label, (items) => painLevelMetrics(items.filter(d.pick)).levelPointsPer1000Km)),
    };
    // Relatar dor: contagem da semana, e taxas de EXPOSICAO sobre os treinos da mesma semana (ou do acumulado). Os dois baldes (treinos e relatos) andam juntos pelo indice da semana.
    const pairs = weeks.map((_, i) => ({ t: tB[i], r: rB[i] }));
    const mkPair = (key: string, label: string, fn: (t: ObsTraining[], r: ObsPainReport[]) => number | null): EvoSeries => {
      const weekly = pairs.map((p) => fn(p.t, p.r));
      const cumulative: Array<number | null> = []; let at: ObsTraining[] = []; let ar: ObsPainReport[] = [];
      for (const p of pairs) { at = at.concat(p.t); ar = ar.concat(p.r); cumulative.push(fn(at, ar)); }
      return { key, label, weekly, cumulative };
    };
    const relatar = {
      count: mkPair('count', 'Relatos de dor (Relatar dor)', (_t, r) => r.length),
      per100: SERIES_DEFS.map((d) => mkPair(d.key, d.label, (t, r) => rate(r.length, t.filter(d.pick).length, 100))),
      per1000Km: mkPair('per1000', 'Relatos a cada 1.000 km', (t, r) => rate(r.length, runKmOf(t), 1000)),
      notePointsPer1000Km: mkPair('notes1000', 'Soma das notas a cada 1.000 km', (t, r) => rate(reportMetrics(r).notePoints, runKmOf(t), 1000)),
      meanNote: mkPair('meanNote', 'Nota média dos relatos (1 a 10)', (_t, r) => reportMetrics(r).meanIntensity),
    };
    // Locais: os mais relatados do periodo; Relatar dor nao tem modalidade, entao "por modalidade" e' exposicao.
    const regionCount = new Map<string, number>();
    for (const r of rs) for (const key of regionsOf(r)) regionCount.set(key, (regionCount.get(key) ?? 0) + 1);
    const topRegions = [...regionCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, MAX_LOCATIONS);
    const locations = topRegions.map(([key, total]): EvoLocation => {
      const inRegion = (r: ObsPainReport) => regionsOf(r).includes(key);
      const label = REGION_GROUP_LABEL[key] ?? key;
      return {
        key, label, reports: total,
        count: mkPair('count', label, (_t, r) => r.filter(inRegion).length),
        per100All: mkPair('all', label, (t, r) => rate(r.filter(inRegion).length, t.length, 100)),
        per1000Km: mkPair('km', label, (t, r) => rate(r.filter(inRegion).length, runKmOf(t), 1000)),
        per100BySegment: SERIES_DEFS.filter((d) => d.key !== 'total').map((d) => mkPair(d.key, d.label, (t, r) => rate(r.filter(inRegion).length, t.filter(d.pick).length, 100))),
      };
    });
    return { ...base, suppressed: false, totals: { trainings: ts.length, painTrainings: painLevelMetrics(ts).painTrainings, runKm: round2(runKmOf(ts)), reports: rs.length }, feedback, relatar, locations };
  });

  const note = f.evolutionBy === 'km'
    ? 'Cada aluna fica na faixa da média de km de corrida por semana dela no período. A conta começa na semana em que ela recebeu o primeiro treino do Panzeri Run e semana sem corrida conta como 0 km. A faixa não muda de uma semana para outra.'
    : f.evolutionBy === 'pace'
      ? 'Cada aluna fica na faixa do pace médio dela no período (tempo total dividido pela distância total das corridas). Quem não tem corrida com distância e tempo válidos fica de fora. Menor pace = mais rápido.'
      : 'Todas as alunas somadas, treinos do período a partir da entrada de cada uma no Panzeri Run.';
  return { by: f.evolutionBy, weeks, note, groups, withoutGroup };
}
