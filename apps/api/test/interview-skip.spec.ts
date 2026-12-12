import { keysAnsweredInQuickIntake } from '../../mobile/src/interviewSkip';

// 12/12/2026 — relato do aluno Dante: a pergunta de marcar varias passava sozinha na primeira escolha e o "Voltar" caia no comeco.
describe('perguntas puladas na entrevista completa', () => {
  it('nao esconde nada de quem nunca passou pelas 5 perguntas rapidas, mesmo depois de responder', () => {
    expect(keysAnsweredInQuickIntake({ personal_name: 'Aluno' })).toEqual([]);
    expect(keysAnsweredInQuickIntake({ objective: 'Completar 5 km', quick_main_barrier: ['tempo'], quick_expectations: ['x'] })).toEqual([]);
  });

  it('esconde so o que veio respondido das 5 perguntas rapidas', () => {
    expect(keysAnsweredInQuickIntake({ quick_current_stage: 'alguns_km', objective: 'Completar 5 km', quick_main_barrier: ['tempo'] }))
      .toEqual(['objective', 'quick_main_barrier']);
  });
});
