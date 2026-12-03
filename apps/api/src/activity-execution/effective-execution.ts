import { completedMetrics, type LinkedActivityLike } from '../coach/objective-execution';

// REGRA UNICA do que a aluna FEZ (Elton, 03/12/2026), para tudo que le o registro de um treino:
//  1. relogio vinculado ao treino: valem os numeros dele e o treino conta como feito (mesmo sem registro, ou com "nao fiz");
//  2. sem relogio: vale so' o que a aluna informou em treino feito/ajustado (campo vazio = desconhecido, nunca o programado);
//  3. "nao fiz": nenhum numero;
//  4. sem relogio e sem registro: sem registro.
// Atividade do relogio ainda SEM vinculo nao entra aqui: aguarda a aluna dizer se corresponde a um treino ou e' extra.
// Aplicar DEPOIS do filtro de consentimento de IA (neutralize*ForAi), para provedor bloqueado nunca reaparecer. Nada e' gravado.
type EffectiveInput = {
  completion?: { status?: string | null; durationMin?: number | null; distanceKm?: number | null; avgPaceSecondsKm?: number | null; details?: unknown } | null;
  executionLinks?: LinkedActivityLike[] | null;
};

export function withEffectiveExecution<S extends EffectiveInput>(session: S): S {
  const completion = session.completion ?? null;
  const linked = (session.executionLinks ?? []).length > 0;
  if (!linked && !completion) return session;
  if (!linked && completion?.status === 'missed') {
    return { ...session, completion: { ...completion, durationMin: null, distanceKm: null, avgPaceSecondsKm: null } };
  }
  if (!linked) return session;
  const metrics = completedMetrics(session);
  return {
    ...session,
    completion: {
      details: {},
      ...(completion ?? {}),
      status: completion?.status === 'adjusted' ? 'adjusted' : 'done',
      durationMin: metrics.completedDurationMin,
      distanceKm: metrics.completedDistanceKm,
      avgPaceSecondsKm: metrics.completedPaceSecondsKm,
    },
  };
}

export const withEffectiveExecutionAll = <S extends EffectiveInput>(sessions: S[]): S[] => sessions.map((session) => withEffectiveExecution(session));

export const withEffectiveExecutionPlans = <S extends EffectiveInput, P extends { sessions: S[] }>(plans: P[]): P[] =>
  plans.map((plan) => ({ ...plan, sessions: withEffectiveExecutionAll(plan.sessions) }));
