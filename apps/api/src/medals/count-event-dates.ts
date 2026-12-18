// Data em que uma medalha POR CONTAGEM de fato aconteceu (18/12/2026): a data do N-esimo evento (o 100o treino, o 12o check-in...), nunca a do processamento.
// So' exibicao: nao grava nada. As medalhas por contagem guardam o total no momento da concessao, nao a data do evento; por isso ela e' derivada na leitura.

export const COUNT_MEDAL_CATEGORIES = ['treinos_concluidos', 'feedbacks', 'checkins', 'reavaliacoes'] as const;

/** N-esima data (1 = a primeira) de uma lista ja ordenada; null se ainda nao ha N eventos. */
export function nthEventDate(sortedDates: Date[], n: number | null | undefined): Date | null {
  if (n == null || !Number.isFinite(n) || n < 1) return null;
  return sortedDates[Math.ceil(n) - 1] ?? null;
}

export const sortDates = (dates: Date[]): Date[] => [...dates].sort((a, b) => a.getTime() - b.getTime());
