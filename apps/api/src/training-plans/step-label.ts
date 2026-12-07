// Rotulo de um trecho intervalado como o aluno e o relogio veem: no maximo 40 caracteres, cortado em palavra inteira.
export function shortStepLabel(label: string, max = 40): string {
  const text = label.replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max + 1);
  const space = cut.lastIndexOf(' ');
  return (space > 0 ? cut.slice(0, space) : text.slice(0, max)).replace(/[\s,;:.(-]+$/, '');
}
