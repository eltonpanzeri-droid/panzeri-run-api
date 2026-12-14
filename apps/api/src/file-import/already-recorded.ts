import { canonicalModality } from '../activity-execution/canonical-modality';

// "Este treino ja' esta no Panzeri Run?" (13/12/2026). Um arquivo enviado e' sempre copia de algo gravado por um aparelho: se ja' ha registro do mesmo horario (de qualquer origem, inclusive um que o
// aluno excluiu), o arquivo nao entra. Cobre os dois casos de soma em dobro: o mesmo treino em dois formatos e o arquivo cuja duracao conta as pausas.
export const SAME_START_SECONDS = 180;
export const SAME_OVERLAP_RATIO = 0.6;
// Um registro muito mais curto (disparo falso do relogio) nao e' o mesmo treino, mesmo comecando junto. 0,5 ainda tolera pausas.
export const MIN_DURATION_RATIO = 0.5;

export const durationsComparable = (a: number | null, b: number | null): boolean => !a || !b || Math.min(a, b) / Math.max(a, b) >= MIN_DURATION_RATIO;

export interface RecordedSpan { startedAt: Date; durationSec: number | null; sport: string | null }

const family = (sport: string | null): string | null => {
  const value = canonicalModality(sport);
  if (!value || value === 'outra') return null;
  if (value === 'esteira') return 'corrida';
  return value === 'funcional' ? 'forca' : value;
};

export function alreadyRecorded(candidate: RecordedSpan, existing: RecordedSpan): boolean {
  const a = family(candidate.sport);
  const b = family(existing.sport);
  if (a && b && a !== b) return false;
  if (!durationsComparable(candidate.durationSec, existing.durationSec)) return false;
  const startDiff = Math.abs(candidate.startedAt.getTime() - existing.startedAt.getTime()) / 1000;
  if (startDiff <= SAME_START_SECONDS) return true;
  if (!candidate.durationSec || !existing.durationSec) return false;
  const endA = candidate.startedAt.getTime() + candidate.durationSec * 1000;
  const endB = existing.startedAt.getTime() + existing.durationSec * 1000;
  const overlap = (Math.min(endA, endB) - Math.max(candidate.startedAt.getTime(), existing.startedAt.getTime())) / 1000;
  return overlap / Math.min(candidate.durationSec, existing.durationSec) >= SAME_OVERLAP_RATIO;
}
