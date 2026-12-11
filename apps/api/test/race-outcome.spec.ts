import { raceOutcome } from '../src/target-races/race-outcome';

const race = (iso: string, status = 'arquivada') => ({ raceDate: new Date(`${iso}T00:00:00.000Z`), status });
const TODAY = '2026-12-11';

describe('resultado da prova (feita / nao feita)', () => {
  it('prova passada com treino registrado: feita', () => {
    expect(raceOutcome(race('2026-11-15'), TODAY, [{ completionStatus: 'done', activeExecutionLinks: 0 }])).toBe('feita');
  });
  it('prova passada com atividade do relogio vinculada: feita', () => {
    expect(raceOutcome(race('2026-11-15'), TODAY, [{ completionStatus: null, activeExecutionLinks: 1 }])).toBe('feita');
  });
  it('prova passada sem nenhum registro: nao feita', () => {
    expect(raceOutcome(race('2026-10-10'), TODAY, [])).toBe('nao_feita');
  });
  it('registro "nao fiz" (missed) sem relogio: nao feita', () => {
    expect(raceOutcome(race('2026-10-10'), TODAY, [{ completionStatus: 'missed', activeExecutionLinks: 0 }])).toBe('nao_feita');
  });
  it('prova de hoje ou futura nao tem resultado ainda', () => {
    expect(raceOutcome(race('2026-12-11', 'em_andamento'), TODAY, [])).toBeNull();
    expect(raceOutcome(race('2027-05-01', 'em_andamento'), TODAY, [])).toBeNull();
  });
  it('marcada como concluida pela aluna: feita', () => {
    expect(raceOutcome(race('2026-11-15', 'concluida'), TODAY, [])).toBe('feita');
  });
});
