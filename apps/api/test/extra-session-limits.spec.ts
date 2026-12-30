import { extraSessionMeasureError } from '../src/training-plans/extra-session-limits';

// 30/12/2026: o caso real foi 3.280 km e 2.201 min (3,28 km em 22:01 digitados nos campos de texto).
describe('treino extra: distância e tempo possíveis', () => {
  it('o registro absurdo que entrou em produção agora é recusado com mensagem clara', () => {
    expect(extraSessionMeasureError(3280, 2201)).toMatch(/Distância fora do possível/);
    expect(extraSessionMeasureError(3.28, 2201)).toMatch(/Tempo fora do possível/);
    expect(extraSessionMeasureError(3280, 22)).toMatch(/quilômetros/);
  });
  it('valores normais e ausentes passam (a aluna pode registrar só um dos dois ou nenhum)', () => {
    expect(extraSessionMeasureError(3.28, 22.017)).toBeNull();
    expect(extraSessionMeasureError(42.195, 600)).toBeNull();
    expect(extraSessionMeasureError(500, 1)).toBeNull();
    expect(extraSessionMeasureError(undefined, undefined)).toBeNull();
    expect(extraSessionMeasureError(null, null)).toBeNull();
    expect(extraSessionMeasureError(0, undefined)).toBeNull();
  });
  it('limites: acima de 500 km ou 600 min, negativo, zero minuto e valor que não é número são recusados', () => {
    expect(extraSessionMeasureError(500.01, undefined)).not.toBeNull();
    expect(extraSessionMeasureError(-1, undefined)).not.toBeNull();
    expect(extraSessionMeasureError(undefined, 600.01)).not.toBeNull();
    expect(extraSessionMeasureError(undefined, 0)).not.toBeNull();
    expect(extraSessionMeasureError(NaN, undefined)).not.toBeNull();
    expect(extraSessionMeasureError('10' as unknown, undefined)).not.toBeNull();
    expect(extraSessionMeasureError(undefined, Infinity)).not.toBeNull();
  });
});
