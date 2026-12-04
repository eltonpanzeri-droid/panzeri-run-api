// Geometria da barra de rolagem desenhada (03/12/2026). Funcao pura: devolve null quando tudo cabe na tela (sem barra).
export function scrollBarGeometry(viewHeight: number, contentHeight: number, offset: number, minThumb = 36): { height: number; top: number } | null {
  if (!(viewHeight > 0) || !(contentHeight > viewHeight + 1)) return null;
  const height = Math.min(viewHeight, Math.max(minThumb, (viewHeight * viewHeight) / contentHeight));
  // O offset pode passar dos limites no efeito elastico do iPhone: a barra fica presa nas pontas.
  const progress = Math.max(0, Math.min(1, offset / (contentHeight - viewHeight)));
  return { height, top: progress * (viewHeight - height) };
}
