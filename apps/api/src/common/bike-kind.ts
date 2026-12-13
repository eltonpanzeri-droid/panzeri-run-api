// Tipo de bicicleta para a figurinha (12/12/2026, Elton). Indoor e mountain bike so' com sinal EXPLICITO do relogio; os demais pedais (estrada, urbano,
// passeio, ou relogio que nao distingue) sao "ciclismo".
export type BikeKind = 'road' | 'indoor' | 'mountain';

const WAHOO_INDOOR_IDS = new Set([12, 49, 61, 68]); // BIKING_INDOOR, _CYCLING_CLASS, _TRAINER, _VIRTUAL (documentacao Wahoo, conferida em 12/12/2026)
const WAHOO_MOUNTAIN_ID = 13; // BIKING_MOUNTAIN
const INDOOR_NAME = /(INDOOR|STATIONARY)[ _-]?(CYCL|BIK)|(CYCL|BIK)\w*[ _-](INDOOR|STATIONARY)|\bSPINNING\b|VIRTUAL[ _-]?RIDE/i;
const MOUNTAIN_NAME = /MOUNTAIN[ _-]?(BIK|CYCL)|(BIK|CYCL)\w*[ _-]MOUNTAIN|(^|[ _-])MTB($|[ _-])/i;

const asRecord = (value: unknown): Record<string, unknown> => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {});

// Nome de esporte que o relogio manda em texto (Polar, Garmin, Zepp, COROS).
export const sportNames = (metrics: Record<string, unknown>): string[] =>
  [metrics.detailedSportInfo, asRecord(metrics.garmin).activityType, asRecord(metrics.zepp).activityType, asRecord(metrics.zepp).sportRaw, asRecord(metrics.coros).sportType, asRecord(metrics.coros).sportRaw]
    .filter((name): name is string => typeof name === 'string');

// Beach tennis: os relogios quase nunca tem essa opcao e registram como "tenis" (decisao de 12/12/2026: tenis tambem vale). Tenis de mesa fica de fora.
export function isBeachTennis(log: { sport?: string | null; providerMetrics?: unknown }): boolean {
  if (['corrida', 'forca', 'caminhada', 'natacao', 'bike'].includes(log.sport ?? '')) return false;
  const metrics = asRecord(log.providerMetrics);
  const apple = asRecord(metrics.activityType);
  if (apple.raw === 48 || asRecord(metrics.exerciseType).raw === 76) return true; // Apple Saude e Health Connect: tenis
  return [...sportNames(metrics), apple.name].some((name) => typeof name === 'string' && /tennis|t[eê]nis/i.test(name) && !/table|mesa/i.test(name));
}

// CrossFit so' quando o relogio diz o nome (figurinha de CrossFit; o "funcional" generico e' tratado na tela).
export function isCrossfit(log: { providerMetrics?: unknown }): boolean {
  return sportNames(asRecord(log.providerMetrics)).some((name) => /cross[ _-]?fit/i.test(name));
}

export function bikeKind(log: { sport?: string | null; providerMetrics?: unknown }): BikeKind | null {
  if (['corrida', 'forca', 'caminhada', 'natacao'].includes(log.sport ?? '')) return null;
  const metrics = asRecord(log.providerMetrics);
  const names = sportNames(metrics);
  const wahooId = typeof metrics.workoutTypeId === 'number' ? metrics.workoutTypeId : null;
  if (
    (log.sport === 'bike' && metrics.isIndoor === true) // Apple Saude
    || asRecord(metrics.exerciseType).raw === 9 // Health Connect: BIKING_STATIONARY
    || (wahooId !== null && WAHOO_INDOOR_IDS.has(wahooId))
    || names.some((name) => INDOOR_NAME.test(name))
  ) return 'indoor';
  if (wahooId === WAHOO_MOUNTAIN_ID || names.some((name) => MOUNTAIN_NAME.test(name))) return 'mountain';
  return log.sport === 'bike' ? 'road' : null;
}
