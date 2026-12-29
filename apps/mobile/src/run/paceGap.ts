// Frase direta da diferenca entre o ritmo feito e a faixa pedida (figurinha "Feito x prescrito em barras", 29/12/2026). Funcao pura: so' descreve os tres numeros do treino, nao decide nada.
// Ritmos em segundos por km: menor = mais rapido.
export function paceGapText(realized: number | null | undefined, fast: number | null | undefined, slow: number | null | undefined): string | null {
  if (realized == null || fast == null || slow == null) return null;
  if (realized < fast) return `${Math.round(fast - realized)} s/km mais rápido que a faixa`;
  if (realized > slow) return `${Math.round(realized - slow)} s/km mais lento que a faixa`;
  return 'Dentro da faixa pedida';
}
