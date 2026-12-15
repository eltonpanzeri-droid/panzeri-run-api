import type { Prisma } from '@prisma/client';

// Restaurar feedback cancelado (15/12/2026, caso Duane). A copia guardada em WorkoutFeedbackVersion (reason 'cancelled_by_student') e' o WorkoutCompletion inteiro em JSON.
// Aqui ficam so' as regras puras: quais campos voltam, como as datas sao reconstruidas e como o resumo aparece ao treinador.

export const CANCELLED_REASON = 'cancelled_by_student';
/** Chave extra gravada no payload a partir de 15/12/2026 para o tenis usado (ShoeUsage sai junto com o feedback). */
export const SHOE_KEY = '_shoeId';

const DROP = ['id', 'user', 'session', 'userId', 'sessionId', 'shoeUsage', SHOE_KEY];

export interface RestoreRefs { nightlySleepLog: boolean; stressCheckin: boolean; contextEvent: boolean }

/** Dados para recriar o feedback. Vinculos opcionais so' voltam se o registro ligado ainda existe (senao o banco recusaria a chave). */
export function completionDataFromPayload(payload: unknown, userId: string, sessionId: string, refs: RestoreRefs): Prisma.WorkoutCompletionUncheckedCreateInput {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('payload_invalido');
  const source = payload as Record<string, unknown>;
  const data: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(source)) {
    if (DROP.includes(key) || value === undefined) continue;
    data[key] = value;
  }
  if (typeof data.completedAt === 'string') data.completedAt = new Date(data.completedAt);
  if (!(data.completedAt instanceof Date) || Number.isNaN(data.completedAt.getTime())) delete data.completedAt;
  if (!refs.nightlySleepLog) data.nightlySleepLogId = null;
  if (!refs.stressCheckin) data.stressCheckinId = null;
  if (!refs.contextEvent) data.firstObservationAfterGapEventId = null;
  if (data.details === null) delete data.details;
  return { ...data, userId, sessionId } as Prisma.WorkoutCompletionUncheckedCreateInput;
}

export function shoeIdFromPayload(payload: unknown): string | null {
  const value = payload && typeof payload === 'object' ? (payload as Record<string, unknown>)[SHOE_KEY] : null;
  return typeof value === 'string' && value ? value : null;
}

/** Resumo para a lista do painel: so' o que o treinador precisa para reconhecer o feedback (sem copiar o texto inteiro). */
export function summarizePayload(payload: unknown): { status: string | null; durationMin: number | null; distanceKm: number | null; perceivedEffort: number | null; hasNotes: boolean } {
  const p = (payload && typeof payload === 'object' ? payload : {}) as Record<string, unknown>;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  return {
    status: typeof p.status === 'string' ? p.status : null,
    durationMin: num(p.durationMin),
    distanceKm: num(p.distanceKm),
    perceivedEffort: num(p.perceivedEffort),
    hasNotes: typeof p.notes === 'string' && p.notes.trim().length > 0,
  };
}
