import { appendDateChange, movedInfo } from '../src/activity-execution/date-change';

// Caso Lorena (14/12/2026): treino de quinta ainda nao feito foi para sexta sem deixar rastro.
describe('historico de mudanca de dia do treino', () => {
  const thursday = '2026-12-10';
  const friday = '2026-12-11';

  it('guarda de onde saiu, para onde foi e quem moveu', () => {
    const changes = appendDateChange(null, { from: thursday, to: friday, by: 'student' }, null, new Date('2026-12-11T12:00:00Z'));
    expect(movedInfo(changes, friday)).toEqual({ fromIsoDate: thursday, by: 'student', at: '2026-12-11T12:00:00.000Z' });
  });

  it('volta ao dia de origem apaga a marca, sem apagar o historico', () => {
    const back = appendDateChange(appendDateChange(null, { from: thursday, to: friday, by: 'student' }), { from: friday, to: thursday, by: 'student' });
    expect(movedInfo(back, thursday)).toBeNull();
    expect(back).toHaveLength(2);
  });

  it('o dia de origem sobrevive a muitas mudancas', () => {
    let changes = appendDateChange(undefined, { from: thursday, to: friday, by: 'student' });
    for (let i = 0; i < 40; i += 1) changes = appendDateChange(changes, { from: friday, to: friday, by: 'activity' });
    expect(changes).toHaveLength(20);
    expect(changes[0].from).toBe(thursday);
  });

  it('treino movido antes do historico existir usa o dia prescrito como origem', () => {
    const changes = appendDateChange(null, { from: friday, to: '2026-12-12', by: 'student' }, new Date(`${thursday}T00:00:00Z`));
    expect(movedInfo(changes, '2026-12-12')?.fromIsoDate).toBe(thursday);
    expect(movedInfo(appendDateChange(null, { from: friday, to: thursday, by: 'unlink' }, new Date(`${thursday}T00:00:00Z`)), thursday)).toBeNull();
  });

  it('treino antigo, sem historico, nao mostra marca', () => {
    expect(movedInfo(undefined, friday)).toBeNull();
    expect(movedInfo({ lixo: true }, friday)).toBeNull();
  });
});
