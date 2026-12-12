// Velocidade media SOMENTE da bicicleta indoor (12/12/2026, Elton: a figurinha mostra tempo, distancia e velocidade). Corrida continua sempre em min/km.
export function bikeSpeed(distanceKm: number, durationSec: number): { value: string; unit: string } {
  return { value: (distanceKm / (durationSec / 3600)).toFixed(1).replace('.', ','), unit: 'km/h' };
}
