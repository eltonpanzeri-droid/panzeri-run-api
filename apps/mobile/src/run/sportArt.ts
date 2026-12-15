// Figurinhas proprias por modalidade (12/12/2026, Elton): tipos de bicicleta (vem do relogio) e natacao (piscina, aguas abertas ou generica).
export type SportArt = 'road' | 'indoor' | 'mountain' | 'swim' | 'crossfit' | 'beach';

// CrossFit: quando o relogio diz o nome, ou no treino "funcional" (a maioria dos relogios nao tem a opcao CrossFit).
export function sportArt(route: { bikeKind?: 'road' | 'indoor' | 'mountain' | null; sport?: string | null; crossfit?: boolean; beachTennis?: boolean }): SportArt | null {
  if (route.bikeKind) return route.bikeKind;
  // Bike digitada a mao (15/12/2026): sem relogio nao ha como saber o tipo; comeca como ciclismo e a aluna escolhe na tela de compartilhar.
  if (route.sport === 'bike') return 'road';
  if (route.beachTennis) return 'beach';
  if (route.crossfit || route.sport === 'funcional') return 'crossfit';
  return /nata|swim/i.test(route.sport ?? '') ? 'swim' : null;
}

export const SPORT_LABEL: Record<SportArt, string> = { road: 'Ciclismo', indoor: 'Bike Indoor', mountain: 'Mountain Bike', swim: 'Natação', crossfit: 'CrossFit', beach: 'Beach Tennis' };

// Natacao: distancia em metros e ritmo medio por 100 m (dos totais do treino). Sem distancia ou tempo, nao mostra.
export function swimMeters(distanceKm: number | null): string | null {
  return distanceKm && distanceKm > 0 ? String(Math.round(distanceKm * 1000)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') : null;
}

export function swimPace(distanceKm: number | null, durationSec: number | null): string | null {
  if (!distanceKm || distanceKm <= 0 || !durationSec) return null;
  const seconds = Math.round(durationSec / (distanceKm * 10));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
