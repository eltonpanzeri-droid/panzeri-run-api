// Data em que a conquista de fato aconteceu (18/12/2026, pedido de Elton): a do treino/semana que a gerou, nunca a do processamento (importar historico processa tudo no dia da importacao).
// Semana/mes: vale o dia em que o periodo fechou. Categorias por contagem (treinos, feedbacks, check-ins, reavaliacoes) nao guardam a data: null.
export function earnedDateOfAward(category: string, code: string, periodStart: Date | null, periodEnd: Date | null): Date | null {
  const weekClosed = (monday: Date) => new Date(monday.getTime() + 7 * 86_400_000);
  if (category === 'volume_semanal' && periodStart) return weekClosed(periodStart);
  if ((category === 'sustentacao_volume' || category === 'constancia' || category === 'aderencia') && periodEnd) return weekClosed(periodEnd);
  if ((category === 'distancia_unica' || category === 'acumulado') && periodEnd) return periodEnd;
  if (category === 'retomada' && code === 'retomada_voltei' && periodEnd) return periodEnd;
  if (category === 'volume_mensal' && periodStart) return new Date(Date.UTC(periodStart.getUTCFullYear(), periodStart.getUTCMonth() + 1, 1));
  return null;
}

// Categorias cuja data e' o fechamento do periodo (a segunda ou o dia 1 seguinte): a semana [inicio, fim) as recebe em (inicio, fim].
const CLOSING = new Set(['volume_semanal', 'volume_mensal', 'sustentacao_volume', 'constancia', 'aderencia']);

/** Medalhas conquistadas DE VERDADE na semana que comeca em `from` (7 dias). Sem data conhecida, fica de fora (nunca usa a data do processamento). */
export function earnedInWeek<T extends { periodStart?: Date | null; periodEnd?: Date | null; achievement: { category: string; code: string; name: string } }>(awards: T[], from: Date, to: Date): T[] {
  return awards.filter((award) => {
    const at = earnedDateOfAward(award.achievement.category, award.achievement.code, award.periodStart ?? null, award.periodEnd ?? null)?.getTime();
    if (at == null) return false;
    return CLOSING.has(award.achievement.category) ? at > from.getTime() && at <= to.getTime() : at >= from.getTime() && at < to.getTime();
  });
}
