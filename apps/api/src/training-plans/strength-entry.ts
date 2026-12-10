// Musculacao por exercicio (10/12/2026, Elton). Funcoes PURAS.
// A IA escreve cada item de exerciseIds como "id|series|repeticoes|pausaEmSegundos". Assim o FORMATO da resposta nao muda (um campo novo no schema ja' derrubou a geracao
// por "compiled grammar is too large"). O que vier ausente ou fora do aceitavel cai no valor padrao da sessao: nunca rejeita a resposta.

export interface StrengthEntry { id: string; sets?: number; reps?: string; restSeconds?: number }

export function parseStrengthEntry(raw: string): StrengthEntry {
  const [id = '', sets = '', reps = '', rest = ''] = String(raw).split('|').map((part) => part.trim());
  const entry: StrengthEntry = { id };
  if (/^\d+$/.test(sets) && Number(sets) >= 1 && Number(sets) <= 6) entry.sets = Number(sets);
  if (reps && reps.length <= 40) entry.reps = reps;
  const pause = /^(\d+)\s*s?$/i.exec(rest);
  if (pause && Number(pause[1]) >= 15 && Number(pause[1]) <= 300) entry.restSeconds = Number(pause[1]);
  return entry;
}

const SECONDS_PER_REP = 2;
const SECONDS_BETWEEN_EXERCISES = 60;

// Segundos de UMA serie a partir do texto das repeticoes: numero, faixa, "30 s", "1 min", "10 cada lado". Texto que nao da' para contar = null.
function secondsPerSet(reps: string): number | null {
  const text = reps.toLowerCase();
  const match = /(\d+(?:[.,]\d+)?)(?:\s*(?:-|–|a|até|ate)\s*(\d+(?:[.,]\d+)?))?/.exec(text);
  if (!match) return null;
  const low = Number(match[1].replace(',', '.'));
  const value = match[2] ? (low + Number(match[2].replace(',', '.'))) / 2 : low;
  const after = text.slice(match.index + match[0].length).trim();
  const base = /^(s\b|seg)/.test(after) ? value : /^(min)/.test(after) ? value * 60 : value * SECONDS_PER_REP;
  return /cada|por (lado|perna|bra)|unilateral/.test(text) ? base * 2 : base;
}

/** Tempo estimado do treino montado (orientacao do treinador, 03/12/2026): 2 s por repeticao + pausas entre as series + 60 s entre exercicios. Se algum exercicio nao der para contar, null (nao chuta). */
export function estimateStrengthMinutes(exercises: unknown): number | null {
  if (!Array.isArray(exercises) || exercises.length === 0) return null;
  let total = 0;
  for (const item of exercises as Array<Record<string, unknown> | null>) {
    const sets = Number(item?.sets);
    const rest = Number(item?.restSeconds);
    const work = typeof item?.reps === 'string' || typeof item?.reps === 'number' ? secondsPerSet(String(item.reps)) : null;
    if (!Number.isFinite(sets) || sets < 1 || !Number.isFinite(rest) || rest < 0 || work === null) return null;
    total += sets * work + (sets - 1) * rest;
  }
  total += (exercises.length - 1) * SECONDS_BETWEEN_EXERCISES;
  return Math.round(total / 60);
}
