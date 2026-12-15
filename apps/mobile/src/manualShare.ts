import type { RouteData } from './run/route';

// Cartao de compartilhar para treino SEM atividade do relogio (digitado a mao), 06/12/2026: monta os dados do cartao com o que a aluna informou. Sem percurso. Funcao pura.
export function manualRunRoute(params: { isoDate: string | null; completedAt?: string | null; distanceKm?: number | null; durationMin?: number | null; avgPaceSecondsKm?: number | null; sport?: 'corrida' | 'bike' }): RouteData | null {
  const distanceKm = params.distanceKm && params.distanceKm > 0 ? params.distanceKm : null;
  const durationSec = params.durationMin && params.durationMin > 0 ? Math.round(params.durationMin * 60) : null;
  if (!distanceKm && !durationSec) return null;
  const startedAt = params.completedAt || (params.isoDate ? `${params.isoDate}T12:00:00.000Z` : new Date().toISOString());
  return {
    activityLogId: null, provider: 'manual', startedAt, utcOffsetMinutes: null, sport: params.sport ?? 'corrida', distanceKm, durationSec,
    // bicicleta nao tem ritmo por km
    avgPaceSecondsKm: params.sport === 'bike' ? null : params.avgPaceSecondsKm ?? (distanceKm && durationSec ? durationSec / distanceKm : null),
    elevationGainMeters: null, attribution: null, sourceLabel: null, points: [],
  };
}
