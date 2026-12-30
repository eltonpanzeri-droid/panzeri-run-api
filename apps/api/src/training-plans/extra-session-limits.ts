// Treino extra registrado pela aluna (POST /training-plans/extra-session): distância e tempo digitados em campo de texto livre.
// 30/12/2026: uma aluna registrou 3.280 km em 2.201 min (queria 3,28 km em 22:01) e o endpoint não validava nada, enquanto o feedback comum
// (`upsert-workout-completion.dto.ts`) já limita a 500 km e 600 min. Mesmos limites aqui: só impossibilidade física, nunca prescrição.
// Valor ausente é permitido (a aluna pode registrar só um dos dois).
export const EXTRA_SESSION_MAX_KM = 500;
export const EXTRA_SESSION_MAX_MIN = 600;

export function extraSessionMeasureError(distanceKm: unknown, durationMin: unknown): string | null {
  if (distanceKm != null) {
    if (typeof distanceKm !== 'number' || !Number.isFinite(distanceKm) || distanceKm < 0 || distanceKm > EXTRA_SESSION_MAX_KM) {
      return `Distância fora do possível (de 0 a ${EXTRA_SESSION_MAX_KM} km). Digite em quilômetros, por exemplo 3,28 para 3 km e 280 metros.`;
    }
  }
  if (durationMin != null) {
    if (typeof durationMin !== 'number' || !Number.isFinite(durationMin) || durationMin < 1 || durationMin > EXTRA_SESSION_MAX_MIN) {
      return `Tempo fora do possível (de 1 a ${EXTRA_SESSION_MAX_MIN} minutos). Digite em minutos, por exemplo 22 para 22 minutos.`;
    }
  }
  return null;
}
