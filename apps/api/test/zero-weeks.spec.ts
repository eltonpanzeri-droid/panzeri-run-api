import { missingWeekStarts } from '../src/training-intelligence/zero-weeks';

describe('missingWeekStarts (semana sem registro vale zero km)', () => {
  const now = new Date('2026-12-18T12:00:00Z'); // sexta; a semana em andamento comeca em 14/12

  it('lista as semanas paradas entre a primeira e a ultima semana completa', () => {
    expect(missingWeekStarts(['2026-11-02', '2026-11-23'], '2026-11-02', now)).toEqual(['2026-11-09', '2026-11-16', '2026-11-30', '2026-12-07']);
  });

  it('nao inventa semanas antes do primeiro registro nem inclui a semana em andamento', () => {
    const missing = missingWeekStarts(['2026-12-07'], '2026-12-07', now);
    expect(missing).toEqual([]);
    expect(missingWeekStarts([], '2026-12-14', now)).toEqual([]);
  });

  it('quem parou depois da ultima corrida tem zero ate a ultima semana completa', () => {
    expect(missingWeekStarts(['2026-11-23'], '2026-11-23', now)).toEqual(['2026-11-30', '2026-12-07']);
  });
});
