import { typedParts, typedValue } from '../../mobile/src/typedAnswer';

// 12/12/2026 — relato do aluno Dante: a roda de altura travava em 151 e em 186.
describe('respostas digitadas da entrevista', () => {
  it('numero so vale dentro do intervalo da pergunta', () => {
    expect(typedValue('wheel_number', ['170'], 100, 220)).toBe('170');
    expect(typedValue('wheel_number', ['17'], 100, 220)).toBeNull();
    expect(typedValue('wheel_number', ['999'], 100, 220)).toBeNull();
    expect(typedValue('wheel_number', ['0'], 0, 300)).toBe('0');
    expect(typedValue('wheel_number', [''], 0, 300)).toBeNull();
  });

  it('ritmo, tempo e data saem no mesmo formato da roda antiga', () => {
    expect(typedValue('wheel_pace', ['6', '5'])).toBe('6:05');
    expect(typedValue('wheel_pace', ['1', '00'])).toBeNull();
    expect(typedValue('wheel_pace', ['16', '30'])).toBe('16:30');
    expect(typedValue('wheel_duration_hms', ['', '45', ''])).toBe('0:45:00');
    expect(typedValue('wheel_duration_hms', ['1', '75', '0'])).toBeNull();
    expect(typedValue('wheel_date', ['05/03/1990'], 10, 99)).toBe('05/03/1990');
    expect(typedValue('wheel_date', ['31/02/1990'], 10, 99)).toBeNull();
    expect(typedValue('wheel_date', ['05/03/19'], 10, 99)).toBeNull();
  });

  it('resposta ja gravada volta preenchida nos campos', () => {
    expect(typedParts('wheel_duration_hms', '1:05:09')).toEqual(['1', '05', '09']);
    expect(typedParts('wheel_pace', undefined)).toEqual(['', '']);
  });
});
