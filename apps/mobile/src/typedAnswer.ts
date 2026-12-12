// 12/12/2026 — respostas numericas da entrevista digitadas no teclado (a roda de selecao travava; ver
// "erros persistentes/0014_Roda_De_Selecao_Trava.md"). O formato gravado e' o mesmo que a roda gravava.
// Devolve null enquanto o que foi digitado nao forma uma resposta valida. Testado em apps/api/test/typed-answer.spec.ts.
export type TypedKind = 'wheel_number' | 'wheel_pace' | 'wheel_duration_hms' | 'wheel_date';

/** Campos de cada tipo, na ordem em que aparecem na tela. */
export const TYPED_FIELDS: Record<TypedKind, string[]> = {
  wheel_number: [''],
  wheel_pace: ['min', 'seg'],
  wheel_duration_hms: ['horas', 'min', 'seg'],
  wheel_date: ['dd/mm/aaaa'],
};

export function typedParts(kind: TypedKind, value: unknown): string[] {
  const text = typeof value === 'string' || typeof value === 'number' ? String(value) : '';
  const parts = kind === 'wheel_pace' || kind === 'wheel_duration_hms' ? text.split(':') : [text];
  return TYPED_FIELDS[kind].map((_, index) => parts[index] ?? '');
}

export function typedValue(kind: TypedKind, parts: string[], min = 0, max = 999): string | null {
  if (parts.every((part) => !part)) return null;
  const numbers = parts.map((part) => Number(part || 0));
  const pad = (n: number) => String(n).padStart(2, '0');
  if (kind === 'wheel_number') return numbers[0] >= min && numbers[0] <= max ? String(numbers[0]) : null;
  if (kind === 'wheel_pace') {
    const [minutes, seconds] = numbers;
    return minutes >= 3 && minutes <= 14 && seconds <= 59 ? `${minutes}:${pad(seconds)}` : null;
  }
  if (kind === 'wheel_duration_hms') {
    const [hours, minutes, seconds] = numbers;
    return hours <= 99 && minutes <= 59 && seconds <= 59 && hours + minutes + seconds > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : null;
  }
  const match = parts[0].match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;
  const [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  const age = new Date().getFullYear() - year;
  return date.getUTCDate() === day && date.getUTCMonth() === month - 1 && age >= min && age <= max ? parts[0] : null;
}
