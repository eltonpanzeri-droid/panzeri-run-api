import { sportArt, swimMeters, swimPace } from '../../mobile/src/run/sportArt';

describe('figurinha por modalidade', () => {
  it('natacao de qualquer origem e bicicleta pelo tipo do relogio', () => {
    for (const sport of ['natacao', 'SWIMMING', 'open_water_swimming', 'LAP_SWIMMING']) expect(sportArt({ sport })).toBe('swim');
    expect(sportArt({ sport: 'bike', bikeKind: 'mountain' })).toBe('mountain');
    expect(sportArt({ sport: 'corrida' })).toBeNull();
  });

  it('crossfit pelo nome do relogio ou treino funcional', () => {
    expect(sportArt({ sport: 'outra', crossfit: true })).toBe('crossfit');
    expect(sportArt({ sport: 'funcional' })).toBe('crossfit');
    expect(sportArt({ sport: 'forca' })).toBeNull();
  });

  it('metros e ritmo por 100 m, sem inventar', () => {
    expect([swimMeters(1.5), swimPace(1.5, 1800)]).toEqual(['1.500', '2:00']);
    expect([swimMeters(null), swimPace(1.5, null), swimPace(0, 600)]).toEqual([null, null, null]);
  });
});
