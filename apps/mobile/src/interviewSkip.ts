// 12/12/2026 — perguntas que a entrevista completa pula porque ja foram respondidas nas antigas "5 perguntas rapidas".
// A decisao vale sobre o que JA ESTAVA respondido quando a entrevista foi aberta, nunca sobre a resposta que a pessoa acabou de dar:
// se a pergunta sumisse ao ser respondida, a tela avancava sozinha (sem deixar marcar mais de uma) e o "Voltar" caia no comeco.
// Testado em apps/api/test/interview-skip.spec.ts.
const QUICK_INTAKE_ONLY_KEYS = ['quick_current_stage', 'quick_has_target_race'];
const ASKED_IN_QUICK_INTAKE = ['objective', 'quick_main_barrier', 'quick_expectations'];

/** Chaves a esconder, calculadas uma unica vez, com as respostas carregadas do servidor. */
export function keysAnsweredInQuickIntake(loaded: Record<string, unknown>): string[] {
  if (!QUICK_INTAKE_ONLY_KEYS.some((key) => loaded[key] !== undefined)) return [];
  return ASKED_IN_QUICK_INTAKE.filter((key) => loaded[key] !== undefined);
}
