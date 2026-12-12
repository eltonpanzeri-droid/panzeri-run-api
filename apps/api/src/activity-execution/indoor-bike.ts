// Bike indoor (12/12/2026, figurinha de Elton): reconhece a bicicleta em ambiente fechado pelo que CADA relogio informa. Sem sinal explicito, nao e'
// indoor (nunca adivinha): pedal de rua nao recebe a figurinha.
const WAHOO_INDOOR_BIKE_IDS = new Set([12, 49, 61, 68]); // BIKING_INDOOR, _CYCLING_CLASS, _TRAINER, _VIRTUAL (documentacao Wahoo, conferida em 12/12/2026)
const INDOOR_BIKE_NAME = /(INDOOR|STATIONARY)[ _-]?(CYCL|BIK)|(CYCL|BIK)\w*[ _-](INDOOR|STATIONARY)|\bSPINNING\b|VIRTUAL[ _-]?RIDE/i;

const asRecord = (value: unknown): Record<string, unknown> => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {});

export function isIndoorBike(log: { sport?: string | null; providerMetrics?: unknown }): boolean {
  if (['corrida', 'forca', 'caminhada', 'natacao'].includes(log.sport ?? '')) return false;
  const metrics = asRecord(log.providerMetrics);
  if (log.sport === 'bike' && metrics.isIndoor === true) return true; // Apple Saude
  if (asRecord(metrics.exerciseType).raw === 9) return true; // Health Connect: BIKING_STATIONARY
  if (typeof metrics.workoutTypeId === 'number' && WAHOO_INDOOR_BIKE_IDS.has(metrics.workoutTypeId)) return true;
  const garmin = asRecord(metrics.garmin);
  const zepp = asRecord(metrics.zepp);
  const coros = asRecord(metrics.coros);
  return [metrics.detailedSportInfo, garmin.activityType, zepp.activityType, zepp.sportRaw, coros.sportType, coros.sportRaw]
    .some((name) => typeof name === 'string' && INDOOR_BIKE_NAME.test(name));
}
