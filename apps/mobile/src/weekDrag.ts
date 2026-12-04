// Regras de arrastar um treino entre os dias da semana (04/12/2026). Funcoes puras. Datas em 'AAAA-MM-DD'.
// Mesmas regras do servidor: mesma semana; treino ja' feito nunca vai para o futuro; treino extra e treino "nao feito" nao mudam de dia.
export function isInWeek(iso: string, weekStartIso: string): boolean {
  const diff = (Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${weekStartIso}T00:00:00Z`)) / 86_400_000;
  return diff >= 0 && diff <= 6;
}

export function canMoveTo(params: { targetIso: string; currentIso: string; weekStartIso: string; todayIso: string; done: boolean }): boolean {
  if (params.targetIso === params.currentIso || !isInWeek(params.targetIso, params.weekStartIso)) return false;
  return !(params.done && params.targetIso > params.todayIso);
}

// Dia que esta' debaixo do dedo (coordenadas da janela).
export function dayAtY(rects: Array<{ iso: string; top: number; height: number }>, y: number): string | null {
  return rects.find((rect) => y >= rect.top && y < rect.top + rect.height)?.iso ?? null;
}
