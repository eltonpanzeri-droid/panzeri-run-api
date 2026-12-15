import { isBeachTennis } from '../src/common/bike-kind';
import { SPORT_LABEL, sportArt, swimMeters, swimPace } from '../../mobile/src/run/sportArt';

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

describe('beach tennis', () => {
  it('reconhece tenis e beach tennis do relogio, nunca tenis de mesa', () => {
    expect(isBeachTennis({ sport: 'outro', providerMetrics: { activityType: { name: 'tennis', raw: 48 } } })).toBe(true);
    expect(isBeachTennis({ sport: 'outro', providerMetrics: { exerciseType: { raw: 76 } } })).toBe(true);
    expect(isBeachTennis({ sport: null, providerMetrics: { detailedSportInfo: 'BEACH_TENNIS' } })).toBe(true);
    expect(isBeachTennis({ sport: 'outro', providerMetrics: { detailedSportInfo: 'TABLE_TENNIS' } })).toBe(false);
    expect(isBeachTennis({ sport: 'corrida', providerMetrics: { detailedSportInfo: 'TENNIS' } })).toBe(false);
  });

  it('a figurinha segue o sinal do servidor', () => {
    expect(sportArt({ sport: 'outro', beachTennis: true })).toBe('beach');
    expect(SPORT_LABEL.beach).toBe('Beach Tennis');
  });

  it('bike digitada a mao comeca como ciclismo (a aluna escolhe o tipo na tela)', () => {
    expect(sportArt({ sport: 'bike' })).toBe('road');
    expect(sportArt({ sport: 'bike', bikeKind: 'indoor' })).toBe('indoor');
    expect(sportArt({ sport: 'corrida' })).toBeNull();
  });
});
