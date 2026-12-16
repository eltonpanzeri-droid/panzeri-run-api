import { RECORD_RULES, recordWindow } from '../training-intelligence/acute-chronic';
import type { DistanceMarks } from '../best-marks/best-marks';

// Resumo do historico do aluno (16/12/2026, desenho de Elton): SO' fatos, sempre com "de quando e'". Modulo puro. Ainda NAO e' entregue a nenhuma IA: serve para o
// treinador conferir como chegaria.

export interface HistoryRun { localDate: string; km: number; durationSec: number | null; avgHeartRateBpm: number | null }

const DAY = 86_400_000;
const at = (iso: string) => new Date(`${iso}T12:00:00Z`);
const br = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const num = (value: number) => (Math.round(value * 10) / 10).toLocaleString('pt-BR');
const pace = (secondsPerKm: number) => { const s = Math.round(secondsPerKm); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}/km`; };
const clock = (seconds: number) => { const s = Math.round(seconds); const h = Math.floor(s / 3600); const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0'); const ss = String(s % 60).padStart(2, '0'); return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`; };
const mondayOfIso = (iso: string) => { const d = at(iso); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };

export function ageText(iso: string, today: string): string {
  const days = Math.round((at(today).getTime() - at(iso).getTime()) / DAY);
  if (days <= 90) return 'recente';
  if (days < 365) return `há ${Math.floor(days / 30)} meses`;
  const years = Math.floor(days / 365);
  return `há ${years} ${years === 1 ? 'ano' : 'anos'}`;
}

export function buildHistorySummary(input: { runs: HistoryRun[]; marks: DistanceMarks[]; today: string; blocked: readonly string[] }): string {
  const { today, marks } = input;
  const runs = [...input.runs].sort((a, b) => a.localDate.localeCompare(b.localDate));
  const out: string[] = [
    `HISTÓRICO DE CORRIDA (fatos registrados até ${br(today)}). Marca antiga mostra o que a pessoa já fez, não a forma atual. Período sem registro não significa parado.`,
    ...(input.blocked.length ? [`Fontes que a IA não pode ler e ficaram de fora: ${input.blocked.join(', ')}.`] : []),
  ];
  if (runs.length === 0) return [...out, 'Sem corridas registradas.'].join('\n');

  const km = (list: HistoryRun[]) => list.reduce((sum, r) => sum + r.km, 0);
  const weeks = new Map<string, HistoryRun[]>();
  for (const run of runs) weeks.set(mondayOfIso(run.localDate), [...(weeks.get(mondayOfIso(run.localDate)) ?? []), run]);
  const firstWeek = mondayOfIso(runs[0].localDate);
  const thisWeek = mondayOfIso(today);
  const totalWeeks = Math.round((at(thisWeek).getTime() - at(firstWeek).getTime()) / (7 * DAY)) + 1;
  out.push('', 'TODA A HISTÓRIA', `${runs.length} corridas, ${num(km(runs))} km, de ${br(runs[0].localDate)} a ${br(runs[runs.length - 1].localDate)}.`,
    `Média de ${num(km(runs) / weeks.size)} km por semana nas semanas com registro (${weeks.size} de ${totalWeeks} semanas).`);

  out.push('', 'POR ANO');
  for (const year of [...new Set(runs.map((r) => r.localDate.slice(0, 4)))]) {
    const list = runs.filter((r) => r.localDate.startsWith(year));
    out.push(`${year}: ${list.length} corridas, ${num(km(list))} km, maior distância ${num(Math.max(...list.map((r) => r.km)))} km.`);
  }

  // semanas fechadas (a atual fica fora)
  out.push('', 'COMO VEM TREINANDO (semanas fechadas)');
  for (const [label, size] of [['Curto', 3], ['Médio', 7], ['Longo', totalWeeks - 1 >= 28 ? 28 : totalWeeks - 1 >= 21 ? 21 : 14]] as const) {
    const keys = Array.from({ length: size }, (_, i) => new Date(at(thisWeek).getTime() - (i + 1) * 7 * DAY).toISOString().slice(0, 10));
    const withRuns = keys.filter((k) => weeks.has(k));
    const list = withRuns.flatMap((k) => weeks.get(k) as HistoryRun[]);
    out.push(withRuns.length === 0
      ? `${label} (${size} semanas): sem registro de corrida.`
      : `${label} (${size} semanas): ${num(km(list) / withRuns.length)} km e ${num(list.length / withRuns.length)} corridas por semana (${withRuns.length} de ${size} semanas com registro).`);
  }

  const now = new Date(`${today}T23:59:59Z`);
  const series = (value: (r: HistoryRun) => number | null) => runs.map((r) => ({ value: value(r), timestamp: at(r.localDate) })).filter((p): p is { value: number; timestamp: Date } => p.value != null);
  const windows = (title: string, points: Array<{ value: number; timestamp: Date }>, fmt: (v: number) => string) => {
    out.push('', title);
    for (const [label, rule] of [['Curto', RECORD_RULES.short], ['Médio', RECORD_RULES.medium], ['Longo', RECORD_RULES.long]] as const) {
      const found = recordWindow(points, rule, now);
      if (!found) { out.push(`${label}: nunca houve ${rule.size} registros em ${rule.days} dias.`); continue; }
      out.push(`${label}: ${fmt(found.value)} (${rule.size} corridas de ${br(found.start.toISOString().slice(0, 10))} a ${br(found.end.toISOString().slice(0, 10))}${found.current ? ', atual' : ', período anterior'}).`);
    }
  };
  // ritmo impossivel (menos de 2:30/km ou mais de 20:00/km) fica fora
  windows('RITMO MÉDIO (mistura treinos leves e fortes)', series((r) => (r.durationSec && r.km > 0 && r.durationSec / r.km >= 150 && r.durationSec / r.km <= 1200 ? r.durationSec / r.km : null)), pace);
  windows('FREQUÊNCIA CARDÍACA MÉDIA (só quando o relógio informou)', series((r) => r.avgHeartRateBpm), (v) => `${Math.round(v)} bpm`);

  const recentFrom = new Date(at(today).getTime() - 90 * DAY).toISOString().slice(0, 10);
  out.push('', 'MELHORES MARCAS (melhor de sempre | melhor dos últimos 90 dias)');
  for (const distance of marks) {
    if (!distance.best) continue;
    const recent = distance.ranking.find((mark) => mark.localDate >= recentFrom);
    out.push(`${distance.label}: ${clock(distance.best.seconds)} em ${br(distance.best.localDate)} (${ageText(distance.best.localDate, today)}) | ${recent ? `${clock(recent.seconds)} em ${br(recent.localDate)}` : 'sem marca nos últimos 90 dias'}`);
  }

  const longest = runs.reduce((a, b) => (b.km > a.km ? b : a));
  const recentRuns = runs.filter((r) => r.localDate >= recentFrom);
  out.push('', 'MAIORES DISTÂNCIAS', `De sempre: ${num(longest.km)} km em ${br(longest.localDate)} (${ageText(longest.localDate, today)}).`,
    recentRuns.length ? `Últimos 90 dias: ${num(Math.max(...recentRuns.map((r) => r.km)))} km.` : 'Últimos 90 dias: sem registro de corrida.');
  const marathons = runs.filter((r) => r.km >= 41.5);
  if (marathons.length) out.push(`Corridas de maratona ou mais: ${marathons.length}. Datas: ${marathons.slice(-10).map((r) => `${br(r.localDate)} (${num(r.km)} km)`).join(', ')}.`);

  const gaps: string[] = [];
  const dates = [...runs.map((r) => r.localDate), today];
  for (let i = 1; i < dates.length; i += 1) {
    const days = Math.round((at(dates[i]).getTime() - at(dates[i - 1]).getTime()) / DAY);
    if (days >= 28) gaps.push(`${br(dates[i - 1])} a ${br(dates[i])} (${days} dias)`);
  }
  if (gaps.length) out.push('', 'PERÍODOS DE 4 SEMANAS OU MAIS SEM REGISTRO DE CORRIDA', ...gaps.slice(-5));
  return out.join('\n');
}
