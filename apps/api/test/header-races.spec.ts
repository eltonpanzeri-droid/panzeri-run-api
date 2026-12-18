import { headerRaceLabel, pickHeaderRaces } from '../../mobile/src/targetRace/headerRaces';

const race = (id: string, raceDate: string, priority: string, over: Record<string, unknown> = {}) => ({ id, name: `Prova ${id}`, raceDate, priority, status: 'em_andamento', ...over });

describe('pickHeaderRaces (cartao do topo, 18/12/2026)', () => {
  const today = '2026-12-18';
  it('principal = a mais proxima marcada como principal; proxima = a mais proxima de todas', () => {
    const { principal, next } = pickHeaderRaces([race('a', '2027-06-14', 'principal'), race('b', '2027-03-01', 'secundaria'), race('c', '2027-09-01', 'secundaria')], today);
    expect(principal?.id).toBe('a');
    expect(next?.id).toBe('b');
  });
  it('a proxima pode ser a propria principal (a linha continua aparecendo)', () => {
    const { principal, next } = pickHeaderRaces([race('a', '2027-05-30', 'principal')], today);
    expect(principal?.id).toBe('a');
    expect(next?.id).toBe('a');
  });
  it('ignora prova passada, concluida ou ja marcada como feita/nao feita', () => {
    const { principal, next } = pickHeaderRaces([race('x', '2026-11-01', 'principal'), race('y', '2027-01-10', 'principal', { status: 'concluida' }), race('z', '2027-02-01', 'principal', { outcome: 'feita' }), race('w', '2027-05-01', 'principal')], today);
    expect(principal?.id).toBe('w');
    expect(next?.id).toBe('w');
  });
  it('sem principal, a mais proxima aparece como proxima; sem provas, nada', () => {
    expect(pickHeaderRaces([race('s', '2027-02-01', 'secundaria')], today)).toEqual({ principal: null, next: expect.objectContaining({ id: 's' }) });
    expect(pickHeaderRaces([], today)).toEqual({ principal: null, next: null });
  });
  it('formata o rotulo com data brasileira', () => {
    expect(headerRaceLabel({ name: 'Maratona X', raceDate: '2027-06-14T00:00:00.000Z' })).toBe('Maratona X · 14/06/2027');
  });
});
