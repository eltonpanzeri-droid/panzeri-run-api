// Historico de mudancas de dia de um treino prescrito (14/12/2026, caso Lorena: um treino ainda nao feito mudava de dia sem deixar rastro). So' acrescenta; a primeira entrada guarda o dia de origem.
// Informativo: nenhuma conta le este campo. `prescribedDate` continua sendo o que desfaz o vinculo.

export type DateChangeBy = 'student' | 'activity' | 'feedback' | 'unlink' | 'system';
export interface DateChange { from: string; to: string; by: DateChangeBy; at: string }

const MAX_CHANGES = 20;

export function readDateChanges(value: unknown): DateChange[] {
  if (!Array.isArray(value)) return [];
  return value.filter((c): c is DateChange => Boolean(c) && typeof c.from === 'string' && typeof c.to === 'string' && typeof c.by === 'string');
}

// `knownOrigin` = `prescribedDate`: treino movido ANTES deste historico existir nao tem entradas, e o dia de origem e' o prescrito, nao o dia atual.
export function appendDateChange(value: unknown, change: { from: string; to: string; by: DateChangeBy }, knownOrigin?: Date | null, now: Date = new Date()): DateChange[] {
  const before = readDateChanges(value);
  const origin = knownOrigin?.toISOString().slice(0, 10);
  if (before.length === 0 && origin && origin !== change.from) before.push({ from: origin, to: change.from, by: 'activity', at: now.toISOString() });
  const all = [...before, { ...change, at: now.toISOString() }];
  // o dia de origem (primeira entrada) nunca se perde
  return all.length > MAX_CHANGES ? [all[0], ...all.slice(all.length - MAX_CHANGES + 1)] : all;
}

// null = o treino esta' no dia em que foi criado (nunca saiu, ou voltou).
export function movedInfo(value: unknown, currentIso: string): { fromIsoDate: string; by: DateChangeBy; at: string } | null {
  const all = readDateChanges(value);
  if (all.length === 0 || all[0].from === currentIso) return null;
  const last = all[all.length - 1];
  return { fromIsoDate: all[0].from, by: last.by, at: last.at };
}
