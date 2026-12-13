// TrainingHistoryPolicy — fonte UNICA da data a partir da qual o historico de treino conta.
//
// Ate 13/12/2026 havia um corte em 01/08/2026, para esconder regeneracoes de teste feitas entre 22/06 e 01/08. Elton mandou retirar o corte (13/12/2026): o aluno vai poder trazer todo o
// historico dele, e a distorcao daquelas semanas de teste se dilui com o tempo. A data abaixo e' so' um piso tecnico, anterior a qualquer treino real, para nao mexer em cada consulta.

export const TRAINING_INTELLIGENCE_DATA_CUTOFF = new Date('2000-01-01T00:00:00Z');

/** true quando a data esta dentro do periodo considerado historico esportivo real (>= corte). */
export function isWithinValidTrainingHistory(date: Date): boolean {
  return date.getTime() >= TRAINING_INTELLIGENCE_DATA_CUTOFF.getTime();
}
