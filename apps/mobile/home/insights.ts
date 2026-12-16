// Interpretacao textual DETERMINISTICA das series longitudinais (04/10/2026). Funcoes PURAS (sem
// React Native, sem LLM): traduzem em frases os calculos que o backend JA entrega
// (GET /me/observations/:variableId -> VariableSnapshotResponse: tendencia, media movel, faixa
// habitual, variabilidade). Nada e' recalculado aqui — so' selecao + redacao.
//
// Regras: nunca afirma causalidade; nunca nota/"bom/ruim"; escala original preservada (5 = mais do
// construto, nao "melhor"); evidencia insuficiente => frase de insuficiencia ou nenhuma frase.
// Home e telas de dominio usam ESTAS mesmas funcoes, para nunca contradizerem uma a outra.

// Classificacao da mudanca CALCULADA PELO MOTOR (ChangePattern, API): o app so' le e redige, nunca recalcula. 'side' e' numerico (acima/abaixo), nao melhora/piora.
export interface PatternLite {
  kind: 'stable' | 'isolated_oscillation' | 'recent_change' | 'sustained_change' | 'insufficient_data';
  side: 'above' | 'below' | null;
  ongoing?: boolean;
  windowDays?: number;
  run?: { days: number; spanDays: number } | null;
}

/** Contexto de cada observacao (so' o que a tela usa). numerator/denominator: aderencia semanal (treinos feitos ÷ feitos + nao feitos). */
export interface ObservationContextLite { modality?: string; activityLogId?: string; isPartialWeek?: boolean; numerator?: number | null; denominator?: number | null }

export interface AcuteChronicLite {
  unit: string;
  acute: { value: number | null; n: number; size: number; windowStart: string | null; windowEnd: string | null; complete: boolean };
  chronic: { value: number | null; n: number; size: number; windowStart: string | null; windowEnd: string | null; complete: boolean };
  short?: { value: number | null; n: number; size: number; complete: boolean };
  direction: 'acute_above' | 'acute_below' | 'equal' | 'insufficient';
}

export interface SnapshotLite {
  /** Curto, medio e longo prazo + faixa, ponto a ponto (GET /me/observations com reference=1). */
  terms?: import('./progressLogic').TermPoint[];
  variable: { id?: string; dataType?: string; constructLabel?: string; scale?: { min: number; max: number; unit?: string } };
  mathApplicable: boolean;
  current: number | null;
  movingAverages?: Record<string, { value: number | null; n: number; isPartialWindow?: boolean }> | null;
  movingAverageSeries?: Record<string, Array<{ timestamp: string; value: number | null }>> | null;
  baseline?: { value: number | null; n: number } | null;
  deviation?: { absoluteDeviation: number | null; relativeDeviation: number | null } | null;
  trend: Record<string, { direction: string; n?: number; pattern?: PatternLite | null }> | null;
  habitualRange?: { lower: number | null; upper: number | null; median: number | null; n: number; isPartialWindow?: boolean } | null;
  variabilityChange?: { direction: string } | null;
  persistence?: { currentlyOutsideHabitualRange: boolean | null; direction?: 'above' | 'below' | null } | null;
  observations: Array<{ timestamp: string; value: number | string; context?: ObservationContextLite | null }>;
  evidence: { n: number };
  /** Modalidades com dado (so' quando a variavel tem dimensao de modalidade). */
  availableModalities?: string[];
  /** Fontes de relogio com dado (variaveis nao comparaveis entre fontes), a principal primeiro; `label` e' o nome legivel. */
  availableSources?: Array<{ key: string; n: number; label?: string; lastObservationAt?: string | null }>;
  /** Serie de referencias do servidor (`?reference=1`): a MESMA do painel do treinador. Faixa e lado da faixa (neutro) de cada ponto. */
  reference?: { points: Array<{ timestamp: string; value?: number; priorN?: number; historicalMean?: { value: number | null; n: number }; movingAverages?: Record<string, { value: number | null; n: number; isPartialWindow?: boolean }>; signal?: 'above' | 'below' | 'within' | 'no_reference'; band: { lower: number | null; upper: number | null; median: number | null; n?: number; basis: 'individual' | 'limited' | 'none' } }> } | null;
  /** Aguda x cronica do servidor (7 x 28 registros mais recentes), so' com `?reference=1`. */
  acuteChronic?: AcuteChronicLite | null;
  /** Indicadores de execucao: dado ainda em atualizacao depois de uma correcao de atividade (devolvido so' em GET /me/observations/execution.*). */
  provisional?: { reason: string; sessions: number; since: string | null } | null;
}

// SUFICIENCIA DE EVIDENCIA pertence ao motor longitudinal, nunca a este arquivo. Sinais canonicos
// usados aqui (sem nenhum limite proprio de n):
//   - trend.direction === 'insufficient_data'  -> motor nao sustenta tendencia;
//   - persistence.currentlyOutsideHabitualRange === null -> motor nao sustenta faixa habitual
//     (sem observacoes / sem limites);
//   - variabilityChange.direction === 'insufficient_data' -> motor nao sustenta variabilidade.
// n e isPartialWindow vem do motor e sao apenas COMUNICADOS (transparencia), nunca usados como porta.

export interface Descriptor {
  /** Rotulo ja' capitalizado do que e' medido, ex.: "Qualidade do sono". */
  label: string;
  fmt: (v: number) => string;
}

export function capitalize(text: string): string {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

const TREND_WINDOW_LABEL: Record<string, string> = { short_21d: 'nas últimas 3 semanas', medium_60d: 'nos últimos 2 meses' };

export interface EnginePattern {
  kind: 'stable' | 'isolated_oscillation' | 'recent_change' | 'sustained_change';
  side: 'above' | 'below' | null;
  ongoing: boolean;
  windowKey: string;
  days: number | null;
  /** true = API antiga, sem `pattern`: vale so' a direcao e o texto antigo. */
  legacy: boolean;
}

/** Classificacao da mudanca pelo motor (janela curta; media se a curta nao sustenta). Null quando o motor nao sustenta nenhuma leitura. */
export function enginePattern(snapshot: SnapshotLite | null | undefined): EnginePattern | null {
  if (!snapshot || !snapshot.mathApplicable || !snapshot.trend) return null;
  for (const key of ['short_21d', 'medium_60d']) {
    const t = snapshot.trend[key];
    if (!t || t.direction === 'insufficient_data') continue;
    if (t.pattern) {
      if (t.pattern.kind === 'insufficient_data') continue;
      return { kind: t.pattern.kind, side: t.pattern.side, ongoing: t.pattern.ongoing === true, windowKey: key, days: t.pattern.windowDays ?? null, legacy: false };
    }
    if (t.direction === 'stable') return { kind: 'stable', side: null, ongoing: false, windowKey: key, days: null, legacy: true };
    if (t.direction === 'increasing' || t.direction === 'decreasing') return { kind: 'sustained_change', side: t.direction === 'increasing' ? 'above' : 'below', ongoing: false, windowKey: key, days: null, legacy: true };
  }
  return null;
}

const daysNote = (days: number | null) => (days ? ` (${days} ${days === 1 ? 'dia' : 'dias'} com registro no período)` : '');

/** Tendencia — a mesma frase usada na Home e nas telas de dominio. Null quando nao ha evidencia. */
export function trendSentence(snapshot: SnapshotLite | null | undefined, d: Descriptor): string | null {
  const p = enginePattern(snapshot);
  if (!p) return null;
  const when = TREND_WINDOW_LABEL[p.windowKey];
  if (p.legacy) {
    if (p.kind === 'stable') return `${d.label} permaneceu estável ${when}.`;
    return p.side === 'above' ? `${d.label} apresenta tendência de aumento ${when}.` : `${d.label} apresenta tendência de queda ${when}.`;
  }
  const side = p.side === 'below' ? 'abaixo' : 'acima';
  switch (p.kind) {
    case 'stable': return `${d.label}: registros próximos do seu padrão habitual ${when}${daysNote(p.days)}.`;
    case 'isolated_oscillation':
      return p.ongoing
        ? `${d.label}: o registro mais recente ficou fora do seu padrão habitual, ainda sem continuidade${daysNote(p.days)}.`
        : `${d.label}: houve registros fora do seu padrão habitual ${when}, seguidos de retorno aos valores anteriores${daysNote(p.days)}.`;
    case 'recent_change': return `${d.label}: os registros mais recentes estão ${side} do seu padrão habitual, mas ainda é cedo para afirmar que existe uma tendência sustentada${daysNote(p.days)}.`;
    default: return `${d.label}: ${when}, os registros permaneceram ${side} do padrão anterior, indicando uma mudança persistente${daysNote(p.days)}.`;
  }
}

/**
 * Veredito do MOTOR sobre o ultimo registro x faixa habitual individual. Quem decide se ha evidencia
 * e' o motor (persistence.currentlyOutsideHabitualRange === null => sem faixa sustentada); aqui so'
 * se le o resultado — nenhuma comparacao propria entre current e os limites.
 */
export function engineRangeVerdict(snapshot: SnapshotLite | null | undefined): { verdict: 'above' | 'below' | 'within'; lower: number; upper: number; n: number; isPartialWindow: boolean } | null {
  if (!snapshot || !snapshot.mathApplicable || snapshot.current == null) return null;
  const range = snapshot.habitualRange;
  const persistence = snapshot.persistence;
  if (!range || range.lower == null || range.upper == null || !persistence || persistence.currentlyOutsideHabitualRange == null) return null;
  const verdict = persistence.currentlyOutsideHabitualRange ? (persistence.direction === 'below' ? 'below' : 'above') : 'within';
  return { verdict, lower: range.lower, upper: range.upper, n: range.n, isPartialWindow: range.isPartialWindow === true };
}

/** Faixa habitual para desenhar no grafico — so' quando o motor a sustenta. */
export function habitualBand(snapshot: SnapshotLite | null | undefined): { lower: number; upper: number; label: string } | undefined {
  const v = engineRangeVerdict(snapshot);
  return v ? { lower: v.lower, upper: v.upper, label: 'faixa habitual' } : undefined;
}

function basisNote(n: number, isPartialWindow: boolean): string {
  return `calculada com ${n} registro${n === 1 ? '' : 's'}${isPartialWindow ? ', histórico ainda curto' : ''}`;
}

/** Ultimo valor x faixa habitual individual (P10-P90 da janela longa, calculada pelo motor). */
export function habitualRangeSentence(snapshot: SnapshotLite | null | undefined, d: Descriptor): string | null {
  const v = engineRangeVerdict(snapshot);
  if (!v || !snapshot || snapshot.current == null) return null;
  const faixa = `${d.fmt(v.lower)}–${d.fmt(v.upper)}, ${basisNote(v.n, v.isPartialWindow)}`;
  if (v.verdict === 'above') return `${d.label}: o último registro (${d.fmt(snapshot.current)}) ficou acima da sua faixa habitual (${faixa}).`;
  if (v.verdict === 'below') return `${d.label}: o último registro (${d.fmt(snapshot.current)}) ficou abaixo da sua faixa habitual (${faixa}).`;
  return `${d.label}: o último registro (${d.fmt(snapshot.current)}) está dentro da sua faixa habitual (${faixa}).`;
}

// Chips curtos dos cards da Home — MESMAS regras de evidencia das frases (nunca divergem).
export function trendChip(snapshot: SnapshotLite | null | undefined): string | null {
  const p = enginePattern(snapshot);
  if (!p) return null;
  if (p.kind === 'stable') return 'estável';
  if (p.kind === 'isolated_oscillation') return 'oscilação pontual';
  if (p.kind === 'recent_change') return 'mudança recente';
  return p.side === 'below' ? 'em queda' : 'em aumento';
}

export function rangeChip(snapshot: SnapshotLite | null | undefined): string | null {
  const v = engineRangeVerdict(snapshot);
  if (!v) return null;
  return v.verdict === 'above' ? 'acima da faixa habitual' : v.verdict === 'below' ? 'abaixo da faixa habitual' : 'na faixa habitual';
}

export function variabilitySentence(snapshot: SnapshotLite | null | undefined, d: Descriptor): string | null {
  const dir = snapshot?.variabilityChange?.direction;
  if (dir === 'increased') return `${d.label} está oscilando mais do que o habitual recentemente.`;
  if (dir === 'decreased') return `${d.label} está oscilando menos do que o habitual recentemente.`;
  return null;
}

/** Frases de uma variavel, sem repetir a mesma ideia: tendencia + faixa habitual + variabilidade. */
export function describeVariable(snapshot: SnapshotLite | null | undefined, d: Descriptor): string[] {
  if (!snapshot || snapshot.evidence.n === 0) return [];
  if (!snapshot.mathApplicable) return [];
  const out = [trendSentence(snapshot, d), habitualRangeSentence(snapshot, d), variabilitySentence(snapshot, d)].filter((s): s is string => s != null);
  if (out.length === 0) {
    return [`${d.label}: ainda não há evidência suficiente (${snapshot.evidence.n} registro${snapshot.evidence.n === 1 ? '' : 's'}) para indicar tendência ou faixa habitual.`];
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Volume — a partir das semanas que o backend ja' entrega (overview) + snapshot do volume.
// ---------------------------------------------------------------------------------------------

export interface WeekVolumeLite {
  weekStart: string;
  kmPercorridos: number | null;
  kmPrescritos: number | null;
  kmExtras: number | null;
}

const fmtKm = (v: number) => `${(Math.round(v * 10) / 10).toString().replace('.', ',')} km`;

function isCurrentWeek(weekStart: string, todayIso: string): boolean {
  const start = new Date(weekStart + 'T00:00:00Z').getTime();
  const today = new Date(todayIso + 'T00:00:00Z').getTime();
  return today >= start && today < start + 7 * 86400000;
}

export function volumeSentences(weeks: WeekVolumeLite[], todayIso: string, volumeSnapshot?: SnapshotLite | null): string[] {
  const out: string[] = [];
  const completed = weeks.filter((w) => !isCurrentWeek(w.weekStart, todayIso) && w.kmPercorridos != null).slice(-4);
  if (completed.length >= 1) {
    const avg = completed.reduce((s, w) => s + (w.kmPercorridos as number), 0) / completed.length;
    out.push(completed.length === 1
      ? `Na última semana completa com registro, você realizou ${fmtKm(avg)}.`
      : `Nas últimas ${completed.length} semanas completas com registro, seu volume médio foi de ${fmtKm(avg)} por semana.`);
  }
  const trend = trendSentence(volumeSnapshot, { label: 'O volume semanal realizado', fmt: fmtKm });
  if (trend) out.push(trend);

  const current = weeks.find((w) => isCurrentWeek(w.weekStart, todayIso));
  if (current && current.kmPercorridos != null) {
    if (current.kmPrescritos != null && current.kmPrescritos > 0) {
      const diff = current.kmPercorridos - current.kmPrescritos;
      const rel = Math.abs(diff) < 0.05 ? 'igual ao prescrito' : `${fmtKm(Math.abs(diff))} ${diff > 0 ? 'acima' : 'abaixo'} do prescrito`;
      out.push(`Nesta semana, até agora, você realizou ${fmtKm(current.kmPercorridos)} (prescrito: ${fmtKm(current.kmPrescritos)}) — ${rel}.`);
    } else {
      out.push(`Nesta semana, até agora, você realizou ${fmtKm(current.kmPercorridos)}.`);
    }
    const previous = completed[completed.length - 1];
    if (previous && previous.kmPercorridos != null) {
      const diff = current.kmPercorridos - previous.kmPercorridos;
      out.push(`A semana anterior fechou em ${fmtKm(previous.kmPercorridos)}${Math.abs(diff) < 0.05 ? ', igual ao acumulado desta semana' : ` (${fmtKm(Math.abs(diff))} ${diff > 0 ? 'a menos' : 'a mais'} que o acumulado desta semana até agora)`}.`);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Pace e cadencia (variaveis activity.* do motor).
// ---------------------------------------------------------------------------------------------

export function formatPaceSeconds(seconds: number): string {
  const total = Math.round(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}/km`;
}

/**
 * "Recente" = media movel de 21 dias (a mesma do motor). Compara com o ultimo treino sem julgar.
 * `unit` so' aparece quando ha' valor; sem valor valido nao ha' frase (nunca zero).
 */
export function recentVsLastSentences(
  snapshot: SnapshotLite | null | undefined,
  d: { noun: string; fmt: (v: number) => string; /** substantivo masculino (ritmo): "Seu ritmo médio", nao "Sua ritmo média" */ masculine?: boolean },
): string[] {
  if (!snapshot || !snapshot.mathApplicable || snapshot.current == null) return [];
  const mm = snapshot.movingAverages?.short_21d;
  const out: string[] = [];
  const poss = d.masculine ? 'seu' : 'sua';
  // A media movel de 21 dias e' do motor (value null = motor nao sustenta); n e' comunicado, nao usado como porta.
  if (mm && mm.value != null) {
    out.push(`${capitalize(poss)} ${d.noun} ${d.masculine ? 'médio' : 'média'} nas últimas 3 semanas (${mm.n} treino${mm.n === 1 ? '' : 's'}) é ${d.fmt(mm.value)}. No último treino registrado, foi ${d.fmt(snapshot.current)}.`);
  } else {
    out.push(`No último treino registrado, ${poss} ${d.noun} foi ${d.fmt(snapshot.current)}. Não há treinos suficientes nas últimas 3 semanas para uma média.`);
  }
  return out;
}

/** Variavel POR TREINO sem genero fixo (ex.: "o tempo dentro da faixa de ritmo prescrita"): media das ultimas 3 semanas (do motor) x ultimo treino. */
export function sessionMeanSentences(
  snapshot: SnapshotLite | null | undefined,
  d: { subject: string; fmt: (v: number) => string },
): string[] {
  if (!snapshot || !snapshot.mathApplicable || snapshot.current == null) return [];
  const mm = snapshot.movingAverages?.short_21d;
  if (mm && mm.value != null) {
    return [`Nas últimas 3 semanas (${mm.n} treino${mm.n === 1 ? '' : 's'}), ${d.subject} teve média de ${d.fmt(mm.value)}. No último treino com esse dado, foi ${d.fmt(snapshot.current)}.`];
  }
  return [`No último treino com esse dado, ${d.subject} foi ${d.fmt(snapshot.current)}. Não há treinos suficientes nas últimas 3 semanas para uma média.`];
}

// ---------------------------------------------------------------------------------------------
// Carga interna percebida (esforço × minutos, em UA) — GET /me/training-load (a mesma conta do painel do treinador, coach/training-load.ts). Aqui só se FORMATA o que o servidor devolve.
// Semana em andamento e semana cortada pelo período ficam fora do gráfico; semana sem nenhum treino com carga vira LACUNA (nunca zero: pode ser semana sem registro, nao semana sem treino).
// ---------------------------------------------------------------------------------------------

export interface LoadWindowLite { acuteLoad: number; chronicWeeklyAverage: number; ratio: number | null; sessionsInWindow: number; minSessions: number; note: string | null }

const uaText = (v: number) => `${String(Math.round(v * 10) / 10).replace('.', ',')} UA`;
const dayMonthOf = (isoDay: string) => `${isoDay.slice(8, 10)}/${isoDay.slice(5, 7)}`;

export function loadWindowSentences(w: LoadWindowLite): string[] {
  if (w.sessionsInWindow <= 0) return [w.note ?? 'Ainda não há carga registrada nos últimos 28 dias.'];
  const out = [`Carga dos últimos 7 dias (aguda): ${uaText(w.acuteLoad)}.`, `Média semanal dos últimos 28 dias (crônica): ${uaText(w.chronicWeeklyAverage)}.`];
  if (w.ratio != null) {
    out.push(`Razão aguda ÷ crônica: ${w.ratio.toFixed(2).replace('.', ',')}.`);
    if (w.note) out.push(w.note);
  } else {
    out.push(w.note ?? 'A razão ainda não existe: histórico insuficiente.');
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Indicadores SEMANAIS (training.* por semana): diferenca e razao realizado x prescrito. A semana em andamento esta na serie do servidor, marcada como parcial; ela NAO
// entra no grafico nem no texto ate terminar (uma razao de terca-feira nao e' comparavel com semanas fechadas). So' leitura: nenhuma conta de volume aqui.
// ---------------------------------------------------------------------------------------------

export function completeWeekPoints(snapshot: SnapshotLite | null | undefined): Array<{ timestamp: string; value: number; context: ObservationContextLite | null }> {
  if (!snapshot || !snapshot.mathApplicable) return [];
  return snapshot.observations
    .filter((o): o is typeof o & { value: number } => typeof o.value === 'number' && Number.isFinite(o.value) && o.context?.isPartialWeek !== true)
    .map((o) => ({ timestamp: o.timestamp, value: o.value, context: o.context ?? null }));
}

function dayMonth(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export interface WeeklyDescriptor {
  fmt: (v: number) => string;
  /** Resto da frase depois de "Na última semana completa (semana de dd/mm), ": ex. "você realizou 3 km a mais do que o prescrito". */
  lastLine: (v: number, context?: ObservationContextLite | null) => string;
}

export function weeklySentences(snapshot: SnapshotLite | null | undefined, d: WeeklyDescriptor): string[] {
  const weeks = completeWeekPoints(snapshot);
  if (!snapshot || weeks.length === 0) return ['Ainda não há semanas completas com este dado.'];
  const last = weeks[weeks.length - 1];
  const out = [`Na última semana completa (semana de ${dayMonth(last.timestamp)}), ${d.lastLine(last.value, last.context)}.`];
  const mm = snapshot.movingAverageSeries?.short_21d?.find((p) => p.timestamp === last.timestamp);
  if (mm && mm.value != null) out.push(`A média das últimas 3 semanas, até essa semana, é ${d.fmt(mm.value)}.`);
  const ref = snapshot.reference?.points.find((p) => p.timestamp === last.timestamp);
  if (ref && ref.band.basis !== 'none' && ref.band.lower != null && ref.band.upper != null && ref.signal && ref.signal !== 'no_reference') {
    const lado = ref.signal === 'above' ? 'acima da' : ref.signal === 'below' ? 'abaixo da' : 'dentro da';
    out.push(`Esse valor ficou ${lado} sua faixa habitual (${d.fmt(ref.band.lower)} a ${d.fmt(ref.band.upper)}${ref.band.basis === 'limited' ? ', histórico ainda curto' : ''}).`);
  } else {
    out.push('Ainda não há histórico suficiente para uma faixa habitual.');
  }
  if (snapshot.observations.some((o) => o.context?.isPartialWeek === true)) out.push('A semana em andamento fica de fora até terminar.');
  return out;
}

// ---------------------------------------------------------------------------------------------
// Dominios de "Como voce esta" — variaveis que PERTENCEM a cada dominio (nunca fundidas).
// ---------------------------------------------------------------------------------------------

// 'weekly' (02/11/2026): itens do check-in semanal que Elton listou em "Bem-estar" (resposta do corpo e motivacao). Nao aparece na Home (DOMAIN_ORDER la' e' fixo).
export type FeelingDomain = 'sleep' | 'readiness' | 'effort' | 'response' | 'weekly';

export interface DomainVariable {
  id: string;
  label: string;
  /** Texto de apoio do que "mais" significa (escala original, 5 = mais do construto). */
  scaleHint?: string;
  unit?: string;
  categorical?: boolean;
  /** Rotulo do eixo do grafico (quando a unidade nao deve aparecer junto ao numero). */
  axisLabel?: string;
  /** Formatacao do valor (ex.: minutos -> "7h30"). Sem ela: numero com 1 casa e a unidade. */
  format?: (v: number) => string;
}

// Horário de dormir/acordar (15/11/2026): relato em escala de -3 a +3 (positivo = mais cedo) e desvio do relógio em minutos (positivo = mais cedo).
const shiftScoreText = (v: number) => { const r = String(Math.round(v * 10) / 10).replace('.', ','); return v > 0 ? `+${r}` : r; };
const shiftMinutesText = (v: number) => `${v > 0 ? '+' : ''}${Math.round(v)} min`;
const thousands = (v: number) => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

export const FEELING_DOMAINS: Record<FeelingDomain, { title: string; subtitle: string; primary: string; variables: DomainVariable[] }> = {
  sleep: {
    title: 'Sono',
    subtitle: 'Como foram suas noites antes dos treinos.',
    primary: 'workout.preSleepQuality',
    variables: [
      { id: 'workout.preSleepQuality', label: 'Qualidade do sono', scaleHint: '1 = muito ruim · 5 = excelente' },
      { id: 'workout.sleepDurationHoursEstimate', label: 'Duração estimada do sono', unit: 'h' },
      { id: 'workout.sleepInterruption', label: 'Interrupções do sono', scaleHint: '1 = nada ou quase nada · 5 = extremamente' },
      { id: 'workout.sleepDifficulty', label: 'Dificuldade para pegar no sono', scaleHint: '1 = nenhuma · 5 = extrema' },
      { id: 'workout.bedtimeShiftScore', label: 'Horário de dormir (seu relato)', axisLabel: 'mais cedo (+) · mais tarde (−)', scaleHint: '0 = seu horário habitual · +3 = mais de 1 hora mais cedo · −3 = mais de 1 hora mais tarde', format: shiftScoreText },
      { id: 'workout.wakeTimeShiftScore', label: 'Horário de acordar (seu relato)', axisLabel: 'mais cedo (+) · mais tarde (−)', scaleHint: '0 = seu horário habitual · +3 = mais de 1 hora mais cedo · −3 = mais de 1 hora mais tarde', format: shiftScoreText },
    ],
  },
  readiness: {
    title: 'Prontidão pré-treino',
    subtitle: 'Como você chegou aos treinos.',
    primary: 'workout.prePhysicalFatigue',
    variables: [
      { id: 'workout.prePhysicalFatigue', label: 'Cansaço físico antes do treino', scaleHint: '1 = muito baixo · 5 = muito alto' },
      { id: 'workout.preMentalFatigue', label: 'Cansaço mental antes do treino', scaleHint: '1 = muito baixo · 5 = muito alto' },
      { id: 'workout.preStressLevel', label: 'Nível de estresse', scaleHint: '1 = muito baixo · 5 = muito alto' },
      { id: 'workout.stressEventFrequency', label: 'Frequência de momentos de estresse (últimas 24 h)', scaleHint: '1 = nenhuma vez · 5 = quase continuamente' },
      { id: 'workout.preMotivation', label: 'Vontade de treinar', scaleHint: '1 = muito baixa · 5 = muito alta' },
    ],
  },
  effort: {
    title: 'Percepção de esforço',
    subtitle: 'O esforço que você percebeu em cada treino (RPE, escala 1–10).',
    primary: 'workout.perceivedEffort',
    variables: [{ id: 'workout.perceivedEffort', label: 'Esforço percebido (RPE)', scaleHint: 'escala de 1 a 10' }],
  },
  response: {
    title: 'Resposta pós-treino',
    subtitle: 'Como seu corpo e sua cabeça responderam aos treinos.',
    primary: 'workout.postPhysicalFatigue',
    variables: [
      { id: 'workout.postPhysicalFatigue', label: 'Cansaço físico provocado pelo treino', scaleHint: '1 = muito pouco · 5 = extremamente' },
      { id: 'workout.postMentalFatigue', label: 'Cansaço mental provocado pelo treino', scaleHint: '1 = muito pouco · 5 = extremamente' },
      { id: 'workout.emotionalExperienceDuring', label: 'Experiência emocional durante o treino', scaleHint: '1 = muito mal · 5 = muito bem' },
      { id: 'workout.mentalStateChangePrePost', label: 'Mudança do estado mental (antes × depois)', scaleHint: '1 = muito pior · 5 = muito melhor' },
    ],
  },
  weekly: {
    title: 'Check-in da semana',
    subtitle: 'Como você termina cada semana de treinos.',
    primary: 'checkin.bodyResponseVsNormal',
    variables: [
      { id: 'checkin.bodyResponseVsNormal', label: 'Resposta do corpo comparada ao seu normal', scaleHint: '1 = muito pior · 3 = dentro do normal · 5 = muito melhor' },
      { id: 'checkin.postWeekMotivation', label: 'Vontade de continuar treinando (fim da semana)', scaleHint: '1 = muito baixa · 5 = muito alta' },
    ],
  },
};

const minutesAsHours = (minutes: number) => formatHours(minutes / 60);

/** Medidas do RELOGIO no Sono e recuperacao (variaveis wearable.* do servidor; fonte unica por vez, nunca misturadas). Fases e pontuacao sao estimativas do aparelho, nao medidas clinicas. */
export const WEARABLE_SLEEP_VARIABLES: DomainVariable[] = [
  { id: 'wearable.sleepDurationMin', label: 'Duração do sono medida pelo relógio', axisLabel: 'horas de sono (relógio)', format: minutesAsHours },
  { id: 'wearable.sleepDeepMin', label: 'Sono profundo (estimativa do relógio)', axisLabel: 'horas de sono profundo', format: minutesAsHours, scaleHint: 'As fases do sono são estimativas do aparelho, não medidas clínicas; cada marca calcula de um jeito.' },
  { id: 'wearable.sleepLightMin', label: 'Sono leve (estimativa do relógio)', axisLabel: 'horas de sono leve', format: minutesAsHours },
  { id: 'wearable.sleepRemMin', label: 'Sono REM (estimativa do relógio)', axisLabel: 'horas de sono REM', format: minutesAsHours },
  { id: 'wearable.sleepScore', label: 'Pontuação do sono (calculada pelo relógio)', unit: 'pontos', axisLabel: 'pontos (0 a 100)', scaleHint: 'Cada marca calcula a pontuação do seu jeito; compare só com o seu próprio histórico, na mesma fonte.' },
  { id: 'wearable.bedtimeDeviationMin', label: 'Horário de dormir (relógio)', axisLabel: 'minutos: mais cedo (+) · mais tarde (−)', format: shiftMinutesText },
  { id: 'wearable.wakeDeviationMin', label: 'Horário de acordar (relógio)', axisLabel: 'minutos: mais cedo (+) · mais tarde (−)', format: shiftMinutesText },
  { id: 'wearable.hrvLastNightAvg', label: 'Variabilidade da frequência cardíaca (HRV) da noite', axisLabel: 'HRV da noite (unidade da sua fonte)', scaleHint: 'A unidade e o método da HRV dependem do aparelho; compare só com o seu próprio histórico, na mesma fonte.' },
];

// Rotina do dia pelo relógio (15/11/2026): passos, calorias ativas e distância, na área Bem-estar e rotina.
export const WEARABLE_ROUTINE_VARIABLES: DomainVariable[] = [
  { id: 'wearable.dailySteps', label: 'Passos do dia (relógio)', axisLabel: 'passos por dia', format: (v) => `${thousands(v)} passos` },
  { id: 'wearable.dailyActiveKcal', label: 'Calorias ativas do dia (estimativa do relógio)', axisLabel: 'kcal por dia', format: (v) => `${thousands(v)} kcal` },
  { id: 'wearable.dailyDistanceKm', label: 'Distância do dia (relógio)', axisLabel: 'km por dia', format: (v) => `${String(Math.round(v * 10) / 10).replace('.', ',')} km` },
];

const SHIFT_LABELS: Record<string, string> = {
  much_earlier: 'Mais de 1h mais cedo',
  moderately_earlier: '30-60min mais cedo',
  slightly_earlier: 'Até 30min mais cedo',
  on_time: 'Próximo do horário habitual',
  slightly_later: 'Até 30min mais tarde',
  moderately_later: '30-60min mais tarde',
  much_later: 'Mais de 1h mais tarde',
};

export function shiftLabel(value: string): string {
  return SHIFT_LABELS[value] ?? value;
}

// ---------------------------------------------------------------------------------------------
// Narrativa dos quatro dominios (04/10/2026). Substitui a antiga "bateria de frases por variavel":
// recebe as MESMAS saidas do motor (tendencia, veredito de faixa habitual, variabilidade, ultimo
// valor) e monta um resumo curto, em portugues corrido. Nao calcula nada novo e nao decide
// evidencia: variavel sem tendencia/veredito/variabilidade sustentados pelo motor simplesmente nao
// entra na narrativa. n e limites exatos da faixa ficam nos graficos/detalhes, nao aqui.
//
// Prioridade (do mais relevante ao menos): 1) fora da faixa habitual, 2) tendencia/mudanca,
// 3) variabilidade, 4) estado atual, 5) fecho de estabilidade/faixa, 6) abertura. Padroes
// convergentes (varias variaveis na mesma direcao) viram UMA frase. Maximo de 4 frases: se passar,
// descartam-se as de menor prioridade. Descricao, nunca julgamento: "aumentou" nao vira "piorou".
// ---------------------------------------------------------------------------------------------

interface NarrativeSubject {
  /** Nucleo do sintagma, com artigo, ex.: "a qualidade". */
  core: string;
  /** Complemento comum que pode ser fatorado em grupo, ex.: " do sono". */
  suffix: string;
  plural?: boolean;
}

const NARRATIVE_SUBJECTS: Record<string, NarrativeSubject> = {
  'workout.preSleepQuality': { core: 'a qualidade', suffix: ' do sono' },
  'workout.sleepDurationHoursEstimate': { core: 'a duração', suffix: ' do sono' },
  'workout.sleepInterruption': { core: 'as interrupções', suffix: ' do sono', plural: true },
  'workout.sleepDifficulty': { core: 'a dificuldade para pegar no sono', suffix: '' },
  'workout.prePhysicalFatigue': { core: 'o cansaço físico', suffix: ' antes do treino' },
  'workout.preMentalFatigue': { core: 'o cansaço mental', suffix: ' antes do treino' },
  'workout.preStressLevel': { core: 'o estresse', suffix: '' },
  'workout.stressEventFrequency': { core: 'a frequência de momentos de estresse', suffix: '' },
  'checkin.bodyResponseVsNormal': { core: 'a resposta do corpo', suffix: ' aos treinos' },
  'checkin.postWeekMotivation': { core: 'a vontade de continuar treinando', suffix: '' },
  'workout.preMotivation': { core: 'a vontade de treinar', suffix: '' },
  'workout.perceivedEffort': { core: 'o esforço percebido', suffix: '' },
  'workout.postPhysicalFatigue': { core: 'o cansaço físico', suffix: ' provocado pelos treinos' },
  'workout.postMentalFatigue': { core: 'o cansaço mental', suffix: ' provocado pelos treinos' },
  'workout.emotionalExperienceDuring': { core: 'a experiência emocional', suffix: ' durante os treinos' },
  'workout.mentalStateChangePrePost': { core: 'a mudança do estado mental', suffix: ' após o exercício' },
};

const DOMAIN_TEXT: Record<FeelingDomain, { intro: string; subject: string }> = {
  sleep: { intro: 'Seu sono tem apresentado algumas mudanças nas últimas semanas.', subject: 'seu sono' },
  readiness: { intro: 'Você tem chegado aos treinos com algumas mudanças nas últimas semanas.', subject: 'como você tem chegado aos treinos' },
  effort: { intro: 'Seu esforço percebido tem apresentado mudanças nas últimas semanas.', subject: 'seu esforço percebido' },
  response: { intro: 'Sua resposta aos treinos apresentou mudanças nas últimas semanas.', subject: 'sua resposta aos treinos' },
  weekly: { intro: 'Seu check-in semanal apresentou mudanças nas últimas semanas.', subject: 'seu check-in semanal' },
};

function joinList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} e ${items[items.length - 1]}`;
}

function upperFirst(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Sintagma de um grupo: fatora o complemento comum ("a qualidade e a duração do sono"). */
function groupPhrase(ids: string[]): string {
  const subjects = ids.map((id) => NARRATIVE_SUBJECTS[id]);
  const commonSuffix = subjects[0].suffix;
  if (ids.length > 1 && commonSuffix && subjects.every((s) => s.suffix === commonSuffix)) {
    return `${joinList(subjects.map((s) => s.core))}${commonSuffix}`;
  }
  return joinList(subjects.map((s) => `${s.core}${s.suffix}`));
}

function isPluralGroup(ids: string[]): boolean {
  return ids.length > 1 || Boolean(NARRATIVE_SUBJECTS[ids[0]]?.plural);
}

function formatHours(hours: number): string {
  const totalMinutes = Math.round(hours * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, '0')}`;
}

function formatScaleValue(id: string, snapshot: SnapshotLite): string | null {
  if (snapshot.current == null) return null;
  if (id === 'workout.sleepDurationHoursEstimate') return formatHours(snapshot.current);
  const max = snapshot.variable.scale?.max;
  const value = String(Math.round(snapshot.current * 10) / 10).replace('.', ',');
  return max != null ? `${value}/${max}` : value;
}


interface NarrativeItem { priority: number; text: string }

export function domainSentences(domain: FeelingDomain, snapshots: Record<string, SnapshotLite | null | undefined>): string[] {
  const cfg = FEELING_DOMAINS[domain];
  const ids = cfg.variables.filter((v) => !v.categorical && NARRATIVE_SUBJECTS[v.id]).map((v) => v.id).filter((id) => (snapshots[id]?.evidence.n ?? 0) > 0);
  if (ids.length === 0) return [];

  const pat = new Map(ids.map((id) => [id, enginePattern(snapshots[id])] as const));
  const legacy = ids.some((id) => pat.get(id)?.legacy === true);
  const verdict = new Map(ids.map((id) => [id, engineRangeVerdict(snapshots[id])?.verdict ?? null] as const));
  const variability = new Map(ids.map((id) => [id, snapshots[id]?.variabilityChange?.direction ?? null] as const));

  const supported = ids.filter((id) => pat.get(id) != null || verdict.get(id) != null || variability.get(id) === 'increased' || variability.get(id) === 'decreased');
  if (supported.length === 0) {
    return [`Ainda não existem registros suficientes para identificar uma tendência confiável sobre ${DOMAIN_TEXT[domain].subject}.`];
  }

  const items: NarrativeItem[] = [];
  // sustentada (acima/abaixo do padrao anterior) | mudanca recente | oscilacao que voltou | estavel (inclui um unico registro fora, que ja' aparece no veredito de faixa)
  const increasing = ids.filter((id) => pat.get(id)?.kind === 'sustained_change' && pat.get(id)?.side !== 'below');
  const decreasing = ids.filter((id) => pat.get(id)?.kind === 'sustained_change' && pat.get(id)?.side === 'below');
  const recentUp = ids.filter((id) => pat.get(id)?.kind === 'recent_change' && pat.get(id)?.side !== 'below');
  const recentDown = ids.filter((id) => pat.get(id)?.kind === 'recent_change' && pat.get(id)?.side === 'below');
  const oscillating = ids.filter((id) => pat.get(id)?.kind === 'isolated_oscillation' && pat.get(id)?.ongoing !== true);
  const stable = ids.filter((id) => pat.get(id)?.kind === 'stable' || (pat.get(id)?.kind === 'isolated_oscillation' && pat.get(id)?.ongoing === true));
  const above = ids.filter((id) => verdict.get(id) === 'above');
  const below = ids.filter((id) => verdict.get(id) === 'below');
  const within = ids.filter((id) => verdict.get(id) === 'within');
  const hasSustained = increasing.length + decreasing.length > 0;
  const hasChange = hasSustained || recentUp.length + recentDown.length > 0;

  // 1) Fora da faixa habitual
  if (above.length + below.length > 0) {
    const parts: string[] = [];
    const withValue = (group: string[]) => {
      const v = group.length === 1 ? formatScaleValue(group[0], snapshots[group[0]] as SnapshotLite) : null;
      return v ? ` (${v})` : '';
    };
    if (above.length) parts.push(`${groupPhrase(above)} ${isPluralGroup(above) ? 'ficaram' : 'ficou'} acima do seu padrão habitual${withValue(above)}`);
    if (below.length) parts.push(`${groupPhrase(below)} ${isPluralGroup(below) ? 'ficaram' : 'ficou'} abaixo do seu padrão habitual${withValue(below)}`);
    const rest = within.length ? '; os demais valores recentes seguem dentro do padrão habitual' : '';
    items.push({ priority: 1, text: `No último registro, ${parts.join(' e ')}${rest}.` });
  }

  // 2) Tendencia — padroes convergentes numa unica frase
  const varIncreased = ids.filter((id) => variability.get(id) === 'increased');
  const varDecreased = ids.filter((id) => variability.get(id) === 'decreased');
  let variabilityMerged = false;
  if (hasSustained) {
    const clauses: Array<{ ids: string[]; verb: (plural: boolean) => string }> = [];
    const first = [...increasing, ...decreasing].sort((a, b) => ids.indexOf(a) - ids.indexOf(b))[0];
    const groups = first && decreasing.includes(first) ? [decreasing, increasing] : [increasing, decreasing];
    for (const g of groups) {
      if (g.length === 0) continue;
      const isInc = g === increasing;
      clauses.push({ ids: g, verb: (p) => (legacy ? `${p ? 'vêm' : 'vem'} ${isInc ? 'aumentando' : 'diminuindo'}` : `${p ? 'permaneceram' : 'permaneceu'} ${isInc ? 'acima' : 'abaixo'} do padrão anterior`) });
    }
    const written = clauses.map((c) => `${groupPhrase(c.ids)} ${c.verb(isPluralGroup(c.ids))}`);
    let sentence = legacy ? upperFirst(written.join(', enquanto ')) : `Ao longo das últimas semanas, ${written.join(', enquanto ')}, indicando uma mudança persistente`;
    if (stable.length) sentence += `; já ${groupPhrase(stable)} ${isPluralGroup(stable) ? 'permanecem estáveis' : 'permanece estável'}`;
    items.push({ priority: 2, text: `${sentence}.` });
    items.push({ priority: 6, text: DOMAIN_TEXT[domain].intro });
  } else if (stable.length > 0) {
    // Estabilidade predominante: tudo estavel. Variabilidade (se houver) vira ", mas ..." na mesma frase.
    const plural = isPluralGroup(stable);
    let sentence = `${upperFirst(groupPhrase(stable))} ${plural ? 'permanecem relativamente estáveis' : 'permanece relativamente estável'} nas últimas semanas`;
    if (varIncreased.length > 0 && varIncreased.every((id) => stable.includes(id)) && varDecreased.length === 0) {
      const sameSubject = varIncreased.length === stable.length;
      sentence += `, mas ${sameSubject ? '' : `${groupPhrase(varIncreased)} `}${isPluralGroup(varIncreased) ? 'têm oscilado' : 'tem oscilado'} mais do que o habitual`;
      variabilityMerged = true;
    }
    items.push({ priority: 2, text: `${sentence}.` });
  }

  // 2b) Mudanca recente (ainda sem persistencia) e oscilacao pontual com retorno — nunca descritas como tendencia
  const recentParts: string[] = [];
  if (recentUp.length) recentParts.push(`${groupPhrase(recentUp)} ${isPluralGroup(recentUp) ? 'ficaram' : 'ficou'} acima do seu padrão habitual`);
  if (recentDown.length) recentParts.push(`${groupPhrase(recentDown)} ${isPluralGroup(recentDown) ? 'ficaram' : 'ficou'} abaixo do seu padrão habitual`);
  if (recentParts.length) items.push({ priority: 2, text: `Nos registros mais recentes, ${recentParts.join(' e ')}, mas ainda é cedo para afirmar que existe uma tendência sustentada.` });
  if (oscillating.length) items.push({ priority: 2, text: `${upperFirst(groupPhrase(oscillating))} ${isPluralGroup(oscillating) ? 'tiveram' : 'teve'} registros fora do seu padrão habitual, seguidos de retorno aos valores anteriores.` });

  // 3) Variabilidade
  if (!variabilityMerged && (varIncreased.length > 0 || varDecreased.length > 0)) {
    const parts: string[] = [];
    if (varIncreased.length) parts.push(`${groupPhrase(varIncreased)} ${isPluralGroup(varIncreased) ? 'têm oscilado' : 'tem oscilado'} mais do que o habitual`);
    if (varDecreased.length) parts.push(`${groupPhrase(varDecreased)} ${isPluralGroup(varDecreased) ? 'têm oscilado' : 'tem oscilado'} menos do que o habitual`);
    items.push({ priority: 3, text: `${upperFirst(parts.join(', enquanto '))} recentemente.` });
  }

  // 4) Estado atual (valores mais recentes das variaveis relevantes)
  let currentCoversVerdict = false;
  if (domain === 'sleep') {
    const dur = snapshots['workout.sleepDurationHoursEstimate'];
    const qual = snapshots['workout.preSleepQuality'];
    const durText = dur && dur.current != null ? `dormiu cerca de ${formatHours(dur.current)}` : null;
    const qualText = qual && qual.current != null ? `avaliou a qualidade do sono em ${formatScaleValue('workout.preSleepQuality', qual)}` : null;
    const parts = [durText, qualText].filter((p): p is string => p != null);
    if (parts.length > 0) items.push({ priority: 4, text: `Na última noite registrada, você ${joinList(parts)}.` });
  } else if (domain === 'effort') {
    const snap = snapshots['workout.perceivedEffort'];
    const value = snap ? formatScaleValue('workout.perceivedEffort', snap) : null;
    if (value) {
      const tail = verdict.get('workout.perceivedEffort') === 'within' ? ', dentro da faixa que costuma aparecer nos seus treinos' : '';
      currentCoversVerdict = tail !== '';
      items.push({ priority: 4, text: `Seu último registro foi ${value}${tail}.` });
    }
  } else {
    const alreadyWithValue = [...above, ...below].length > 0 && [...above, ...below].length === 1 ? [...above, ...below] : [];
    const relevant = [...above, ...below, ...increasing, ...decreasing, ...recentUp, ...recentDown].filter((id, i, arr) => arr.indexOf(id) === i && !alreadyWithValue.includes(id)).slice(0, 2);
    const parts = relevant
      .map((id) => {
        const s = NARRATIVE_SUBJECTS[id];
        const v = formatScaleValue(id, snapshots[id] as SnapshotLite);
        return v ? `${s.core}${s.suffix} ${s.plural ? 'foram' : 'foi'} ${v}` : null;
      })
      .filter((p): p is string => p != null);
    if (parts.length > 0) items.push({ priority: 4, text: `No último registro, ${joinList(parts)}.` });
  }

  // 5) Fecho: valores recentes dentro do padrao habitual (so' se TODOS os comparaveis estiverem dentro)
  if (above.length + below.length === 0 && within.length > 0 && within.length === ids.filter((id) => verdict.get(id) != null).length && !currentCoversVerdict) {
    items.push({
      priority: 5,
      text: hasChange ? 'Apesar dessas mudanças, os valores mais recentes continuam dentro do seu padrão habitual.' : 'Os valores mais recentes estão dentro do seu padrão habitual.',
    });
  }

  // Limite de 4 frases: descarta as de menor prioridade (maior numero) primeiro; ordem final = prioridade,
  // exceto a abertura (priority 6) que, quando sobrevive, vem antes da frase de tendencia.
  const kept = [...items].sort((a, b) => a.priority - b.priority).slice(0, 4);
  const intro = kept.find((i) => i.priority === 6);
  const body = kept.filter((i) => i.priority !== 6);
  const ordered = intro ? [...body.filter((i) => i.priority < 2), intro, ...body.filter((i) => i.priority >= 2)] : body;
  return ordered.map((i) => i.text);
}

// Aguda x cronica em texto (03/11/2026). Os numeros vem do servidor (7 e 28 registros mais recentes; a aguda esta contida na cronica); aqui so' se escreve. Sem as duas janelas completas nao ha frase:
// ausencia de comparacao nunca e' tratada como 'igual'. Descreve; nao diz se a mudanca e' boa ou ruim.
const AC_UNIT_WORD: Record<string, string> = { registros: 'registros', semanas: 'semanas', ciclos: 'ciclos', dias: 'dias', noites: 'noites' };
export function acuteChronicSentence(snapshot: SnapshotLite | null | undefined, fmt: (v: number) => string): string | null {
  const ac = snapshot?.acuteChronic;
  if (!ac || ac.direction === 'insufficient' || ac.acute.value == null || ac.chronic.value == null) return null;
  const word = AC_UNIT_WORD[ac.unit] ?? 'registros';
  const side = ac.direction === 'acute_above' ? 'acima' : ac.direction === 'acute_below' ? 'abaixo' : 'igual';
  const short = ac.short?.complete && ac.short.value != null ? `nos últimos ${ac.short.size} ${word} é ${fmt(ac.short.value)}, ` : '';
  if (ac.unit === 'dias') return `Recente × hábito: a sua média ${short}nos últimos ${ac.acute.size} dias é ${fmt(ac.acute.value)} e nos últimos ${ac.chronic.size} dias é ${fmt(ac.chronic.value)} — a de ${ac.acute.size} dias está${side === 'igual' ? ' igual à' : ` ${side} da`} de ${ac.chronic.size} dias. É uma descrição do seu histórico, não um julgamento.`;
  return `Recente × hábito: a média dos ${ac.acute.size} ${word} mais recentes é ${fmt(ac.acute.value)} e a dos ${ac.chronic.size} mais recentes é ${fmt(ac.chronic.value)} — a média recente está ${side}${side === 'igual' ? ' à' : ' da'} do seu hábito. É uma descrição do seu histórico, não um julgamento.`;
}
