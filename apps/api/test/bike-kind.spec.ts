import { bikeKind } from '../src/common/bike-kind';

describe('tipo de bicicleta para a figurinha', () => {
  it('reconhece indoor pelo sinal de cada origem', () => {
    for (const providerMetrics of [{ isIndoor: true }, { exerciseType: { raw: 9 } }, { workoutTypeId: 61 }, { garmin: { activityType: 'INDOOR_CYCLING' } }, { coros: { sportRaw: 'Indoor Bike' } }]) {
      expect(bikeKind({ sport: 'bike', providerMetrics })).toBe('indoor');
    }
    expect(bikeKind({ sport: 'outra', providerMetrics: { detailedSportInfo: 'SPINNING' } })).toBe('indoor');
  });

  it('reconhece mountain bike', () => {
    for (const providerMetrics of [{ workoutTypeId: 13 }, { garmin: { activityType: 'MOUNTAIN_BIKING' } }, { detailedSportInfo: 'MOUNTAIN_BIKING' }, { zepp: { sportRaw: 'MTB' } }, { garmin: { activityType: 'E_BIKE_MOUNTAIN' } }]) {
      expect(bikeKind({ sport: 'bike', providerMetrics })).toBe('mountain');
    }
  });

  it('estrada, urbano ou relogio que nao distingue: ciclismo; outra modalidade: nada', () => {
    for (const providerMetrics of [{ isIndoor: false }, { exerciseType: { raw: 8 } }, { garmin: { activityType: 'ROAD_BIKING' } }, { detailedSportInfo: 'MOUNTAINEERING' }, null]) {
      expect(bikeKind({ sport: 'bike', providerMetrics })).toBe('road');
    }
    expect(bikeKind({ sport: 'outra', providerMetrics: null })).toBeNull();
    expect(bikeKind({ sport: 'corrida', providerMetrics: { isIndoor: true } })).toBeNull();
  });
});
