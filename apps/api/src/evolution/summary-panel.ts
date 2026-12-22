import { prescriptionDateOf } from './evolution.types';
import type { ISODate, RawRealizedActivity, RawSessionData } from './evolution.types';
import { weekStartOf } from '../common/weekly-volume';
import { canonicalModality } from '../activity-execution/canonical-modality';

// Painel de resumo da TELA INICIAL (14/11/2026, lista de Elton). Funções puras. Mesmas regras de "feita" e de km do restante da Evolução (uma matemática só):
//  - treino FEITO = vínculo ativo com atividade do relógio OU feedback done/adjusted (inclui extras); futuro e sem registro não contam;
//  - km realizado = atividades do relógio (corrida/esteira) + feedback manual sem atividade vinculada (o mesmo de buildWeeklyVolumes); nunca soma extras por cima;
//  - esteira = corrida (modalidade canônica).
// A SEMANA EM CURSO (incompleta) NUNCA entra nos números gerais (ordem de Elton, 14/11/2026): tudo vai até o domingo da última semana fechada. A semana em curso tem a sua própria seção (semanaAtual).
// Itens COM período: treinos feitos, treinos por modalidade, km percorridos, média de km por semana. Itens SEM período (sempre desde o início): semanas desde que entrou, semana com mais km,
// recorde de semanas ativas seguidas (cada semana com pelo menos um treino feito).
export interface PanelPeriod { from: ISODate | null; to: ISODate | null }

export interface CurrentWeek {
  weekStart: ISODate;
  weekEnd: ISODate;
  /** Dias que restam na semana, contando hoje. */
  diasRestantes: number;
  /** Todos os treinos feitos na semana (inclui extras que a aluna registrou). */
  treinosFeitos: number;
  porModalidade: Array<{ modality: string; count: number }>;
  /** Do programa (prescritos): quantos, quantos já feitos e quantos faltam. */
  treinosPrescritos: number;
  prescritosFeitos: number;
  treinosFaltam: number;
  extrasFeitos: number;
  /** Treinos DO PROGRAMA feitos em dia diferente do prescrito (22/12/2026, ordem de Elton). Separado de extra: o treino era do programa, so' mudou de dia. */
  feitosEmOutroDia: number;
  kmRealizados: number;
  kmPrescritos: number | null;
  /** Null quando a semana não tem km prescrito. Zero quando já passou do prescrito. */
  kmFaltam: number | null;
  kmAlemDoPrescrito: number;
}

export interface SummaryPanel {
  period: { from: ISODate | null; to: ISODate | null; isAll: boolean };
  /** Com período. */
  treinosFeitos: number;
  porModalidade: Array<{ modality: string; count: number }>;
  kmPercorridos: number;
  /** Km total do período ÷ semanas do período que tiveram km. */
  mediaKmPorSemana: number | null;
  semanasComKm: number;
  semanasNoPeriodo: number;
  /** Sem período (sempre desde o início, só semanas fechadas). */
  semanasDesdeQueEntrou: number;
  /** 16/12/2026: semanas desde o primeiro treino registrado (inclui o historico importado) e o dia em que entrou no Panzeri Run. */
  semanasDeHistorico: number;
  entrouEm: ISODate | null;
  desdeAEntrada: boolean;
  semanaComMaisKm: { km: number; weekStart: ISODate } | null;
  recordeSemanasAtivas: number;
  /** A semana em curso, separada dos números gerais. */
  semanaAtual: CurrentWeek;
}

export type SessionStatus = 'feita' | 'nao_feita' | 'sem_registro' | 'futura';

const round1 = (v: number) => Math.round(v * 10) / 10;
const addDays = (iso: ISODate, days: number): ISODate => {
  const d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
const inRange = (date: ISODate, period: PanelPeriod) => (!period.from || date >= period.from) && (!period.to || date <= period.to);
const modalityOf = (raw: string) => {
  const modality = canonicalModality(raw) ?? raw;
  return modality === 'esteira' ? 'corrida' : modality;
};
const countByModality = (sessions: RawSessionData[]) => {
  const byModality = new Map<string, number>();
  for (const s of sessions) byModality.set(modalityOf(s.modality), (byModality.get(modalityOf(s.modality)) ?? 0) + 1);
  return [...byModality.entries()].map(([modality, count]) => ({ modality, count })).sort((a, b) => b.count - a.count);
};

/** Dia a dia: km de cada data (atividades + feedback manual sem vínculo), mesma regra de buildWeeklyVolumes. */
export function kmByDate(sessions: RawSessionData[], activities: RawRealizedActivity[], statusOf: (s: RawSessionData) => SessionStatus): Map<ISODate, number> {
  const out = new Map<ISODate, number>();
  const add = (date: ISODate, km: number) => out.set(date, (out.get(date) ?? 0) + km);
  for (const s of sessions) {
    if (statusOf(s) === 'feita' && !s.hasActiveLink && s.origin !== 'device_extra' && s.distanceKm != null) add(s.scheduledDate, s.distanceKm);
  }
  for (const a of activities) if (a.distanceKm != null) add(a.isoDate, a.distanceKm);
  return out;
}

export function longestActiveWeekStreak(activeWeeks: Set<ISODate>): number {
  let best = 0;
  for (const week of activeWeeks) {
    if (activeWeeks.has(addDays(week, -7))) continue; // só começa a contar no início de uma sequência
    let length = 1;
    while (activeWeeks.has(addDays(week, length * 7))) length += 1;
    if (length > best) best = length;
  }
  return best;
}

// `range` (15/12/2026, resumo de evolucao): janela livre no lugar da semana de `todayBR`; os mesmos calculos, so' que entre as duas datas.
export function buildCurrentWeek(sessions: RawSessionData[], activities: RawRealizedActivity[], todayBR: ISODate, statusOf: (s: RawSessionData) => SessionStatus, range?: { from: ISODate; to: ISODate }, basis: 'prescribed' | 'executed' = 'prescribed'): CurrentWeek {
  const weekStart = range?.from ?? weekStartOf(todayBR);
  const weekEnd = range?.to ?? addDays(weekStart, 6);
  const week = sessions.filter((s) => s.scheduledDate >= weekStart && s.scheduledDate <= weekEnd);
  const doneWeek = week.filter((s) => statusOf(s) === 'feita');
  // Prescrito conta na semana do dia PRESCRITO (mesmo que o card tenha ido para o dia feito); feito/extra/km realizado, na semana do dia feito (18/12/2026).
  // Figurinhas e resumos de periodo (`basis: 'executed'`, ordem de Elton 18/12/2026): tudo pelo dia REALIZADO, inclusive os prescritos.
  const prescribedDay = (s: RawSessionData) => (basis === 'executed' ? s.scheduledDate : prescriptionDateOf(s));
  const prescribed = sessions.filter((s) => s.isPrescribed && prescribedDay(s) >= weekStart && prescribedDay(s) <= weekEnd);
  const prescribedDone = prescribed.filter((s) => statusOf(s) === 'feita');
  let kmDone = 0;
  for (const [date, value] of kmByDate(sessions, activities, statusOf)) if (date >= weekStart && date <= weekEnd) kmDone += value;
  const kmPlanned = prescribed.reduce<number | null>((acc, s) => (s.plannedDistanceKm != null ? (acc ?? 0) + s.plannedDistanceKm : acc), null);
  const today = new Date(todayBR + 'T12:00:00Z').getTime();
  const end = new Date(weekEnd + 'T12:00:00Z').getTime();
  return {
    weekStart,
    weekEnd,
    diasRestantes: Math.max(0, Math.round((end - today) / 86_400_000) + 1),
    treinosFeitos: doneWeek.length,
    porModalidade: countByModality(doneWeek),
    treinosPrescritos: prescribed.length,
    prescritosFeitos: prescribedDone.length,
    treinosFaltam: Math.max(0, prescribed.length - prescribedDone.length),
    extrasFeitos: doneWeek.filter((s) => !s.isPrescribed).length,
    feitosEmOutroDia: doneWeek.filter((s) => s.isPrescribed && s.prescribedDate != null && s.prescribedDate !== s.scheduledDate).length,
    kmRealizados: round1(kmDone),
    kmPrescritos: kmPlanned != null ? round1(kmPlanned) : null,
    kmFaltam: kmPlanned != null ? round1(Math.max(0, kmPlanned - kmDone)) : null,
    kmAlemDoPrescrito: kmPlanned != null ? round1(Math.max(0, kmDone - kmPlanned)) : 0,
  };
}

/** Treino realizado que ainda nao tem sessao (atividade importada/do relogio de qualquer modalidade, sem vinculo e sem sessao sintetica). Conta como treino feito. */
export interface UnlinkedWorkout { isoDate: ISODate; modality: string }

export function buildSummaryPanel(allSessions: RawSessionData[], allActivities: RawRealizedActivity[], todayBR: ISODate, period: PanelPeriod, statusOf: (s: RawSessionData) => SessionStatus, allUnlinked: UnlinkedWorkout[] = [], scope: { joinedOn?: ISODate | null; sinceJoined?: boolean } = {}): SummaryPanel {
  // Dois recortes (16/12/2026, pedido de Elton): todo o historico, ou so' a partir da semana em que entrou no Panzeri Run.
  const joinedOn = scope.joinedOn ?? null;
  const cut = scope.sinceJoined && joinedOn ? weekStartOf(joinedOn) : null;
  const sessions = cut ? allSessions.filter((s) => s.scheduledDate >= cut) : allSessions;
  const activities = cut ? allActivities.filter((a) => a.isoDate >= cut) : allActivities;
  const unlinked = cut ? allUnlinked.filter((u) => u.isoDate >= cut) : allUnlinked;
  // Só semanas FECHADAS: o corte é o domingo antes da semana em curso.
  const lastClosed = addDays(weekStartOf(todayBR), -1);
  const effective: PanelPeriod = { from: period.from, to: period.to && period.to < lastClosed ? period.to : lastClosed };
  const done = sessions.filter((s) => statusOf(s) === 'feita' && s.scheduledDate <= lastClosed);

  // ---- com período
  const doneInPeriod = done.filter((s) => inRange(s.scheduledDate, effective));
  // 15/12/2026 (ordem de Elton): todo o historico conta, inclusive treinos de antes do Panzeri Run (importados, sem sessao). Cada um conta uma vez, em qualquer modalidade.
  const unlinkedInPeriod = unlinked.filter((u) => u.isoDate <= lastClosed && inRange(u.isoDate, effective));
  const km = kmByDate(sessions, activities, statusOf);
  let kmTotal = 0;
  const weeksWithKm = new Set<ISODate>();
  for (const [date, value] of km) {
    if (!inRange(date, effective) || date > lastClosed) continue;
    kmTotal += value;
    if (value > 0) weeksWithKm.add(weekStartOf(date));
  }

  // ---- sem período (desde o início, só semanas fechadas)
  const weekKm = new Map<ISODate, number>();
  for (const [date, value] of km) if (date <= lastClosed) weekKm.set(weekStartOf(date), (weekKm.get(weekStartOf(date)) ?? 0) + value);
  let best: SummaryPanel['semanaComMaisKm'] = null;
  for (const [weekStart, value] of weekKm) if (value > 0 && (!best || value > best.km)) best = { km: round1(value), weekStart };

  const activeWeeks = new Set<ISODate>();
  for (const s of done) activeWeeks.add(weekStartOf(s.scheduledDate));
  for (const u of unlinked) if (u.isoDate <= lastClosed) activeWeeks.add(weekStartOf(u.isoDate));
  for (const [date, value] of km) if (value > 0 && date <= lastClosed) activeWeeks.add(weekStartOf(date));

  const allDates = [...sessions.map((s) => s.scheduledDate), ...activities.map((a) => a.isoDate), ...unlinked.map((u) => u.isoDate)].filter((d) => d <= lastClosed).sort();
  const weeksFrom = (date: ISODate | undefined) => {
    if (!date) return 0;
    const first = new Date(weekStartOf(date) + 'T12:00:00Z').getTime();
    const last = new Date(weekStartOf(lastClosed) + 'T12:00:00Z').getTime();
    return Math.max(0, Math.round((last - first) / (7 * 86_400_000)) + 1);
  };
  const historyWeeks = weeksFrom(allDates[0]);
  // 18/12/2026 (regra de Elton): semana sem registro e' semana de zero km; a media divide pelas semanas do periodo, nao so' pelas que tiveram km.
  const periodEnd = effective.to ?? lastClosed;
  const periodStart = effective.from ?? allDates[0];
  const weeksInPeriod = periodStart && periodStart <= periodEnd
    ? Math.max(1, Math.round((new Date(weekStartOf(periodEnd) + 'T12:00:00Z').getTime() - new Date(weekStartOf(periodStart) + 'T12:00:00Z').getTime()) / (7 * 86_400_000)) + 1)
    : 0;
  const weeksSince = joinedOn ? weeksFrom(joinedOn) : historyWeeks;

  return {
    period: { from: effective.from, to: effective.to, isAll: !period.from && !period.to },
    treinosFeitos: doneInPeriod.length + unlinkedInPeriod.length,
    porModalidade: countByModality([...doneInPeriod, ...unlinkedInPeriod.map((u) => ({ modality: u.modality }) as RawSessionData)]),
    kmPercorridos: round1(kmTotal),
    mediaKmPorSemana: weeksInPeriod > 0 && kmTotal > 0 ? round1(kmTotal / weeksInPeriod) : null,
    semanasComKm: weeksWithKm.size,
    semanasNoPeriodo: weeksInPeriod,
    semanasDesdeQueEntrou: weeksSince,
    semanasDeHistorico: historyWeeks,
    entrouEm: joinedOn,
    desdeAEntrada: Boolean(cut),
    semanaComMaisKm: best,
    recordeSemanasAtivas: longestActiveWeekStreak(activeWeeks),
    semanaAtual: buildCurrentWeek(sessions, activities, todayBR, statusOf),
  };
}
