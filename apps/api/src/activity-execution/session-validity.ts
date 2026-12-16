import { modalitiesCompatible } from './activity-compatibility';

// 16/12/2026 (relato de Elton, semanas de julho): uma semana gerada mais de uma vez deixa treinos de versoes antigas no banco, que o aluno nao ve.
// Eles apareciam como botoes repetidos em "Precisamos identificar esta atividade" e faziam o mesmo km contar duas vezes.

const DAY_MS = 86_400_000;

type PlanRow = { id: string; startDate: Date; createdAt: Date; planCode?: number | null };
type SessionRef = { planId?: string | null; completion?: unknown; executionLinks?: unknown[] };

/**
 * Treinos que o aluno realmente enxerga: os da versao mais recente de cada semana, mais os de versoes antigas que tenham registro ou atividade vinculada.
 */
export async function onlyVisibleSessions<S extends SessionRef>(prisma: unknown, userId: string, sessions: S[]): Promise<S[]> {
  if (sessions.length === 0) return sessions;
  const model = (prisma as { trainingPlan?: { findMany?: (args: unknown) => Promise<PlanRow[]> } }).trainingPlan;
  if (!model?.findMany) return sessions;
  const plans = (await model.findMany({ where: { userId }, select: { id: true, startDate: true, createdAt: true, planCode: true } })) ?? [];
  const latest = new Map<string, PlanRow>();
  for (const plan of plans) {
    const key = plan.startDate.toISOString().slice(0, 10);
    const current = latest.get(key);
    if (!current || plan.createdAt.getTime() > current.createdAt.getTime() || (plan.createdAt.getTime() === current.createdAt.getTime() && (plan.planCode ?? 0) > (current.planCode ?? 0))) latest.set(key, plan);
  }
  const known = new Set(plans.map((p) => p.id));
  const authoritative = new Set([...latest.values()].map((p) => p.id));
  return sessions.filter((s) => !s.planId || !known.has(s.planId) || authoritative.has(s.planId) || s.completion != null || (s.executionLinks?.length ?? 0) > 0);
}

/** Atividade "extra" materializada fora da semana do programa que a guarda (ex.: maratona de junho presa ao programa de dezembro) nao pertence aquela semana. */
export function belongsToPlanWeek(session: { origin?: string | null; scheduledDate?: Date | null }, planStart: Date): boolean {
  if (session.origin !== 'device_extra' && session.origin !== 'student_extra') return true;
  if (!session.scheduledDate) return true;
  const offset = session.scheduledDate.getTime() - planStart.getTime();
  return offset > -DAY_MS && offset < 7 * DAY_MS;
}

export interface FeedbackOnlySession {
  id: string;
  isoDate: string;
  modality: string;
  distanceKm: number | null;
}

export interface PendingActivityRef {
  id: string;
  isoDate: string;
  sport: string | null;
  distanceKm: number | null;
}

/**
 * Casa um treino que so' tem o registro do aluno (sem vinculo) com a atividade ainda "a confirmar" que e' o mesmo esforco: mesmo dia, mesma modalidade e
 * distancia parecida. Uma atividade por treino. Distancias bem diferentes = esforcos diferentes, os dois contam.
 */
export function pairPendingWithFeedback(sessions: FeedbackOnlySession[], activities: PendingActivityRef[]): Map<string, string> {
  const pairs: Array<{ sessionId: string; activityId: string; gap: number }> = [];
  for (const session of sessions) {
    for (const activity of activities) {
      if (activity.isoDate !== session.isoDate || !modalitiesCompatible(session.modality, activity.sport)) continue;
      let gap = 0;
      if (session.distanceKm != null && activity.distanceKm != null) {
        gap = Math.abs(session.distanceKm - activity.distanceKm);
        if (gap > Math.max(0.6, session.distanceKm * 0.15)) continue;
      }
      pairs.push({ sessionId: session.id, activityId: activity.id, gap });
    }
  }
  const bySession = new Map<string, string>();
  const used = new Set<string>();
  for (const pair of pairs.sort((a, b) => a.gap - b.gap)) {
    if (bySession.has(pair.sessionId) || used.has(pair.activityId)) continue;
    bySession.set(pair.sessionId, pair.activityId);
    used.add(pair.activityId);
  }
  return bySession;
}
