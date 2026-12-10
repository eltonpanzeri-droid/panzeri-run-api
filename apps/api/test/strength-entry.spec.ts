import { estimateStrengthMinutes, parseStrengthEntry } from '../src/training-plans/strength-entry';

describe('musculacao por exercicio', () => {
  it('le id|series|reps|pausa', () => {
    expect(parseStrengthEntry('agachamento|4|6-8|120')).toEqual({ id: 'agachamento', sets: 4, reps: '6-8', restSeconds: 120 });
  });

  it('so o id, ou valores fora do aceitavel, usam o padrao da sessao sem rejeitar', () => {
    expect(parseStrengthEntry('agachamento')).toEqual({ id: 'agachamento' });
    expect(parseStrengthEntry('agachamento|20||900')).toEqual({ id: 'agachamento' });
    expect(parseStrengthEntry('agachamento|3|10|60s')).toEqual({ id: 'agachamento', sets: 3, reps: '10', restSeconds: 60 });
  });

  it('conta 2 s por repeticao, pausas e 60 s entre exercicios (exemplo do treinador: 4 min por exercicio)', () => {
    const item = { sets: 3, reps: '10', restSeconds: 60 };
    expect(estimateStrengthMinutes([item])).toBe(3); // 3x20 + 2x60 = 180 s; os 60 s ate o proximo so' contam quando ha' proximo
    expect(estimateStrengthMinutes([item, item])).toBe(7); // 180 + 60 + 180
  });

  it('entende tempo e unilateral; sem como contar, nao inventa', () => {
    expect(estimateStrengthMinutes([{ sets: 2, reps: '30 s', restSeconds: 60 }])).toBe(2);
    expect(estimateStrengthMinutes([{ sets: 3, reps: '10 cada lado', restSeconds: 60 }])).toBe(4);
    expect(estimateStrengthMinutes([{ sets: 3, reps: 'até a falha', restSeconds: 60 }])).toBeNull();
    expect(estimateStrengthMinutes([])).toBeNull();
  });
});
