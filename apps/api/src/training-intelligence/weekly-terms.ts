// Tendências semanais de curto, médio e longo prazo + faixa habitual, ponto a ponto, para o gráfico "Volume semanal de treino" (16/12/2026, pedido de Elton).
// Mesmas regras da tela Evolução: 3, 7 e 28 semanas (o longo cresce 14 -> 21 -> 28 conforme o histórico). Só semanas completas entram.
import { LongitudinalDynamicsService } from './longitudinal-dynamics.service';
import { MathLayerService, SeriesPoint } from './math-layer.service';
import { BAND_LIMITED_MIN } from './reference-series';
import { RECORD_RULES } from './acute-chronic';

export const WEEKLY_TERM_SIZES = { short: 3, medium: 7, long: [28, 21, 14] } as const;
/** A faixa do gráfico olha as 28 semanas ANTERIORES (o longo prazo), por isso acompanha a mudança das médias. */
export const WEEKLY_BAND_SIZE = 28;

export interface WeeklyTermPoint {
  timestamp: string;
  short: number | null;
  medium: number | null;
  long: number | null;
  longSize: number | null;
  bandLower: number | null;
  bandUpper: number | null;
}

const rounder = (decimals: number) => (v: number | null) => (v == null ? null : Math.round(v * 10 ** decimals) / 10 ** decimals);
const round1 = rounder(1);

/** Faixa habitual: P10-P90 das 28 observações anteriores ao ponto (mesma função do resto do servidor). */
function priorBand(series: SeriesPoint[], i: number, dynamics: LongitudinalDynamicsService, round = round1) {
  const prior = series.slice(Math.max(0, i - WEEKLY_BAND_SIZE), i);
  const range = prior.length >= BAND_LIMITED_MIN ? dynamics.habitualRange(prior, { kind: 'observation_count', size: WEEKLY_BAND_SIZE }) : null;
  return { bandLower: round(range?.lower ?? null), bandUpper: round(range?.upper ?? null) };
}

/**
 * Indicadores por registro (por treino, por dia, por noite): a regra de 3 registros em 7 dias, 7 em 21 e 28 em 90. Enquanto não há
 * registros novos suficientes, segue valendo o último conjunto que cumpriu o prazo.
 */
export function buildRecordTerms(observed: SeriesPoint[], math: MathLayerService, dynamics: LongitudinalDynamicsService): WeeklyTermPoint[] {
  const series = [...observed].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  const last: { short: number | null; medium: number | null; long: number | null } = { short: null, medium: null, long: null };
  return series.map((point, i) => {
    for (const key of ['short', 'medium', 'long'] as const) {
      const { size, days } = RECORD_RULES[key];
      if (i + 1 >= size && point.timestamp.getTime() - series[i - size + 1].timestamp.getTime() < days * 86_400_000) {
        last[key] = round1(math.periodMean(series.slice(i - size + 1, i + 1)).value);
      }
    }
    return { timestamp: point.timestamp.toISOString(), ...last, longSize: RECORD_RULES.long.size, ...priorBand(series, i, dynamics) };
  });
}

/** `decimals`: valores pequenos (monotonia) precisam de duas casas. */
export function buildWeeklyTerms(completed: SeriesPoint[], math: MathLayerService, dynamics: LongitudinalDynamicsService, decimals = 1): WeeklyTermPoint[] {
  const round = rounder(decimals);
  const series = [...completed].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  return series.map((point, i) => {
    const upto = series.slice(0, i + 1);
    const mean = (size: number | undefined) => (size && upto.length >= size ? round(math.periodMean(upto.slice(-size)).value) : null);
    const longSize = WEEKLY_TERM_SIZES.long.find((n) => upto.length >= n) ?? null;
    return {
      timestamp: point.timestamp.toISOString(),
      short: mean(WEEKLY_TERM_SIZES.short),
      medium: mean(WEEKLY_TERM_SIZES.medium),
      long: mean(longSize ?? undefined),
      longSize,
      ...priorBand(series, i, dynamics, round),
    };
  });
}
