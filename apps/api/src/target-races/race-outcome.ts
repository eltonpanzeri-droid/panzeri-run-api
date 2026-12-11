// 11/12/2026 (pedido de Elton): a prova passada mostra se foi FEITA ou NAO FEITA (a "situacao" — em andamento/arquivada — e' outra coisa).
// So' fatos registrados: nada e' deduzido por formula. Prova ainda por acontecer nao tem resultado (null).
export type RaceOutcome = 'feita' | 'nao_feita' | null;

export interface RaceOutcomeSession {
  completionStatus: string | null; // WorkoutCompletion.status ('done' | 'adjusted' | 'missed'), null = sem registro manual
  activeExecutionLinks: number; // atividades (relogio etc.) vinculadas e confirmadas
}

export function raceOutcome(race: { raceDate: Date; status: string }, todayKey: string, sessions: RaceOutcomeSession[]): RaceOutcome {
  if (race.status === 'concluida') return 'feita'; // a propria aluna marcou como concluida
  if (race.raceDate.toISOString().slice(0, 10) >= todayKey) return null;
  const done = sessions.some((session) => session.activeExecutionLinks > 0 || (session.completionStatus !== null && session.completionStatus !== 'missed'));
  return done ? 'feita' : 'nao_feita';
}
