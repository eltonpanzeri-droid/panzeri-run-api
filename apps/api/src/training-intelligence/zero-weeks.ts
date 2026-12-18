// Semana sem nenhum registro de treino e' semana de ZERO km (regra de Elton, 18/12/2026): ninguem adivinha o que nao foi registrado (relogio, importacao ou registro a mao).
// Vale entre a primeira semana com registro e a ultima semana COMPLETA; antes do primeiro registro nada e' inventado e a semana em andamento fica de fora.
const DAY_MS = 86_400_000;

/** Segundas-feiras (ISO, YYYY-MM-DD) sem registro entre `firstWeek` e a ultima semana completa antes de `now`. */
export function missingWeekStarts(presentWeeks: Iterable<string>, firstWeek: string, now: Date = new Date()): string[] {
  const present = new Set(presentWeeks);
  const todayMonday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  todayMonday.setUTCDate(todayMonday.getUTCDate() - ((todayMonday.getUTCDay() + 6) % 7));
  const missing: string[] = [];
  for (let t = new Date(`${firstWeek}T00:00:00Z`).getTime(); t < todayMonday.getTime(); t += 7 * DAY_MS) {
    const iso = new Date(t).toISOString().slice(0, 10);
    if (!present.has(iso)) missing.push(iso);
  }
  return missing;
}
