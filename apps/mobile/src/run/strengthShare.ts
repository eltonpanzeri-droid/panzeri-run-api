import { BODY_GROUPS, BODY_GROUP_LABEL, BodyGroup, MuscleActivations, activationsFromCounts } from './bodyMap';
import { GYM_EXERCISE_GROUP } from './gymGroups';

// Dados do cartao de compartilhar da musculacao (01/12/2026). Funcao pura: conta quantos exercicios do treino tocam cada grupo muscular (pela biblioteca de exercicios) e soma series.
// Nao avalia o treino, nao calcula carga e nao inventa musculo: exercicio fora da biblioteca (sem id conhecido) simplesmente nao destaca nada.
export type ShareExercise = { id?: string; name: string; sets?: number; reps?: string | null };

export function strengthShareData(exercises: ShareExercise[]): { counts: Partial<Record<BodyGroup, number>>; activations: MuscleActivations; groups: BodyGroup[]; labels: string[]; totalSets: number; exerciseCount: number } {
  const counts: Partial<Record<BodyGroup, number>> = {};
  let totalSets = 0;
  for (const exercise of exercises) {
    totalSets += Number.isFinite(exercise.sets) ? Math.max(0, Math.round(exercise.sets as number)) : 0;
    const group = exercise.id ? GYM_EXERCISE_GROUP[exercise.id] : undefined;
    if (group) counts[group] = (counts[group] ?? 0) + 1;
  }
  const groups = BODY_GROUPS.filter((group) => (counts[group] ?? 0) > 0).sort((a, b) => (counts[b] ?? 0) - (counts[a] ?? 0));
  return { counts, activations: activationsFromCounts(counts), groups, labels: groups.map((group) => BODY_GROUP_LABEL[group]), totalSets, exerciseCount: exercises.length };
}
