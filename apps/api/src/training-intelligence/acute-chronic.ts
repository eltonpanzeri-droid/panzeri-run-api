// Aguda × crônica (03/11/2026, ordem de Elton): para qualquer indicador numérico, compara a média das 7 observações MAIS RECENTES (aguda) com a média das 28 mais recentes (crônica). Mesma
// função de média móvel da camada longitudinal (MathLayerService.movingAverage), só com a janela de 28 que o padrão (7/21/60/200) não tinha. Descritiva: não define limite de risco, não diz se
// a mudança é boa ou ruim e não decide carga. O significado de "agudo acima/abaixo do crônico" em cada indicador vem do cadastro variable-reading-guide.ts (metodologia de Elton).
//
// Janelas por NÚMERO de registros (sessões, semanas, ciclos), independentemente do tempo que cobrem: a data de início e de fim de cada janela acompanha o resultado para quem lê saber o quanto
// "recente" realmente é. Indicadores diários/noturnos usam 7 e 28 DIAS corridos. A aguda está contida na crônica (as janelas se sobrepõem) e isso é dito no texto metodológico.
// "Quantidade suficiente" = as duas janelas completas (7 e 28 registros; ou janelas de dias que não começam antes do primeiro dado); senão nada é comparado e o motivo é explícito.

import { MathLayerService, SeriesPoint, WindowSpec } from './math-layer.service';
import { referenceUnitOf, type ReferenceUnit } from './reference-series';
import type { VariableDefinition } from './variable-registry';
import { readingFor, type ReadingGuideStatus } from './variable-reading-guide';

export const ACUTE_SIZE = 7;
export const CHRONIC_SIZE = 28;

// 16/12/2026 (regra de Elton): telas do aluno e agentes contam REGISTROS dentro de um prazo. Curto: 3 em 7 dias; medio: 7 em 21 dias; longo: 28 em 90 dias.
// Sem registros suficientes agora, vale a ultima janela que cumpriu a regra ("os anteriores como base"), sempre com as datas e sem chamar de atual.
export const RECORD_RULES = { short: { size: 3, days: 7 }, medium: { size: 7, days: 21 }, long: { size: 28, days: 90 } } as const;
const DAY_MS = 86_400_000;
export interface RecordWindow { value: number; size: number; days: number; start: Date; end: Date; current: boolean }
export function recordWindow(series: SeriesPoint[], rule: { size: number; days: number }, now: Date): RecordWindow | null {
  const sorted = [...series].filter((p) => p.timestamp.getTime() <= now.getTime() + DAY_MS).sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  for (let end = sorted.length - 1; end >= rule.size - 1; end -= 1) {
    const points = sorted.slice(end - rule.size + 1, end + 1);
    const first = points[0].timestamp;
    if (points[points.length - 1].timestamp.getTime() - first.getTime() >= rule.days * DAY_MS) continue;
    const current = end === sorted.length - 1 && now.getTime() - first.getTime() < rule.days * DAY_MS;
    return { value: points.reduce((sum, p) => sum + p.value, 0) / points.length, size: rule.size, days: rule.days, start: first, end: points[points.length - 1].timestamp, current };
  }
  return null;
}

export interface AcuteChronicWindow {
  value: number | null;
  n: number;
  size: number;
  windowStart: string | null;
  windowEnd: string | null;
  complete: boolean;
}

export type AcuteChronicDirection = 'acute_above' | 'acute_below' | 'equal' | 'insufficient';
export type AcuteVsHabitualRange = 'above' | 'below' | 'within' | 'no_reference';

export interface AcuteChronic {
  version: 1;
  unit: ReferenceUnit;
  windowKind: WindowSpec['kind'];
  acute: AcuteChronicWindow;
  chronic: AcuteChronicWindow;
  long?: AcuteChronicWindow;
  /** aguda − crônica (mesma unidade do indicador). Null sem janelas completas. */
  difference: number | null;
  /** (aguda − crônica) ÷ |crônica| × 100. Null sem janelas completas ou com crônica igual a zero. */
  relativeDifferencePct: number | null;
  direction: AcuteChronicDirection;
  /** Onde a média aguda fica em relação à faixa habitual do próprio aluno (P10–P90). Posição, não julgamento. */
  acuteVsHabitualRange: AcuteVsHabitualRange;
  /** Cadastro de leitura do indicador para a direção atual (null quando o indicador não tem cadastro ou a direção é 'equal'/'insufficient'). */
  reading: { text: string; status: ReadingGuideStatus } | null;
  note: string;
}

const NOTE =
  'Aguda = média dos 7 registros mais recentes; crônica = média dos 28 mais recentes (a aguda está contida na crônica). Compara o que vem acontecendo recentemente com o hábito mais longo do próprio aluno; descreve, não classifica em bom ou ruim.';

function windowOf(math: MathLayerService, series: SeriesPoint[], spec: WindowSpec): AcuteChronicWindow {
  const result = math.movingAverage(series, spec);
  return {
    value: result.value,
    n: result.n,
    size: spec.size,
    windowStart: result.windowStart ? result.windowStart.toISOString() : null,
    windowEnd: result.windowEnd ? result.windowEnd.toISOString() : null,
    complete: !result.isPartialWindow && result.n > 0,
  };
}

function buildByRecords(
  series: SeriesPoint[],
  definition: Pick<VariableDefinition, 'variableId' | 'expectedFrequency'>,
  habitualRange: { lower: number | null; upper: number | null } | null | undefined,
  now: Date,
): AcuteChronic {
  // Indicador semanal: um registro por semana, entao o prazo em dias nao se aplica (3, 7 e 14/21/28 semanas).
  const weekly = definition.expectedFrequency === 'per_week';
  const longSize = weekly ? ([28, 21, 14].find((n) => series.length >= n) ?? 14) : RECORD_RULES.long.size;
  const toWindow = (size: number, days: number, mustBeCurrent: boolean): AcuteChronicWindow => {
    const found = recordWindow(series, { size, days: weekly ? 36_500 : days }, weekly && series.length ? new Date(Math.max(...series.map((p) => p.timestamp.getTime()))) : now);
    return { value: found?.value ?? null, n: found ? size : 0, size, windowStart: found ? found.start.toISOString() : null, windowEnd: found ? found.end.toISOString() : null, complete: found != null && (!mustBeCurrent || found.current) };
  };
  // A aguda precisa ser de agora; a comparacao pode usar os registros anteriores como base.
  const acute = toWindow(RECORD_RULES.short.size, RECORD_RULES.short.days, true);
  const chronic = toWindow(RECORD_RULES.medium.size, RECORD_RULES.medium.days, false);
  const long = toWindow(longSize, RECORD_RULES.long.days, false);
  const sufficient = acute.complete && chronic.complete && acute.value != null && chronic.value != null;
  const difference = sufficient ? (acute.value as number) - (chronic.value as number) : null;
  const relativeDifferencePct = difference != null && (chronic.value as number) !== 0 ? (100 * difference) / Math.abs(chronic.value as number) : null;
  const direction: AcuteChronicDirection = difference == null ? 'insufficient' : difference > 0 ? 'acute_above' : difference < 0 ? 'acute_below' : 'equal';
  let acuteVsHabitualRange: AcuteVsHabitualRange = 'no_reference';
  if (acute.complete && acute.value != null && habitualRange?.lower != null && habitualRange.upper != null) {
    acuteVsHabitualRange = acute.value > habitualRange.upper ? 'above' : acute.value < habitualRange.lower ? 'below' : 'within';
  }
  const reading = direction === 'acute_above' || direction === 'acute_below' ? readingFor(definition.variableId, direction) : null;
  const note = 'Curto = 3 registros dos ultimos 7 dias; medio = 7 registros em ate 21 dias; longo = 28 registros em ate 90 dias. Sem registros novos suficientes, medio e longo usam a ultima janela valida, com as datas.';
  return { version: 1, unit: 'registros', windowKind: 'observation_count', acute, chronic, long, difference, relativeDifferencePct, direction, acuteVsHabitualRange, reading, note };
}

export function buildAcuteChronic(
  math: MathLayerService,
  series: SeriesPoint[],
  definition: Pick<VariableDefinition, 'variableId' | 'expectedFrequency'>,
  habitualRange: { lower: number | null; upper: number | null } | null | undefined,
  // Aluno e agentes (16/12/2026): aguda = curto, cronica = medio, mais o longo. Sem a opcao (painel do treinador) segue 7 x 28.
  options: { recordRule?: boolean; now?: Date } = {},
): AcuteChronic {
  if (options.recordRule) return buildByRecords(series, definition, habitualRange, options.now ?? new Date());
  const unit = referenceUnitOf(definition);
  const kind: WindowSpec['kind'] = unit === 'dias' || unit === 'noites' ? 'calendar_days' : 'observation_count';
  const acute = windowOf(math, series, { kind, size: ACUTE_SIZE });
  const chronic = windowOf(math, series, { kind, size: CHRONIC_SIZE });
  const sufficient = acute.complete && chronic.complete && acute.value != null && chronic.value != null;

  const difference = sufficient ? (acute.value as number) - (chronic.value as number) : null;
  const relativeDifferencePct = difference != null && (chronic.value as number) !== 0 ? (100 * difference) / Math.abs(chronic.value as number) : null;
  const direction: AcuteChronicDirection = difference == null ? 'insufficient' : difference > 0 ? 'acute_above' : difference < 0 ? 'acute_below' : 'equal';

  let acuteVsHabitualRange: AcuteVsHabitualRange = 'no_reference';
  if (acute.value != null && habitualRange?.lower != null && habitualRange.upper != null) {
    acuteVsHabitualRange = acute.value > habitualRange.upper ? 'above' : acute.value < habitualRange.lower ? 'below' : 'within';
  }

  const reading = direction === 'acute_above' || direction === 'acute_below' ? readingFor(definition.variableId, direction) : null;
  return { version: 1, unit, windowKind: kind, acute, chronic, difference, relativeDifferencePct, direction, acuteVsHabitualRange, reading, note: NOTE };
}
