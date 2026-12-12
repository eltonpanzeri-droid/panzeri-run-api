import { isIndoorBike } from '../src/activity-execution/indoor-bike';

describe('bike indoor', () => {
  it('reconhece o sinal de cada origem', () => {
    expect(isIndoorBike({ sport: 'bike', providerMetrics: { isIndoor: true } })).toBe(true);
    expect(isIndoorBike({ sport: 'bike', providerMetrics: { exerciseType: { raw: 9 } } })).toBe(true);
    expect(isIndoorBike({ sport: 'bike', providerMetrics: { workoutTypeId: 61 } })).toBe(true);
    expect(isIndoorBike({ sport: 'bike', providerMetrics: { garmin: { activityType: 'INDOOR_CYCLING' } } })).toBe(true);
    expect(isIndoorBike({ sport: 'outra', providerMetrics: { detailedSportInfo: 'SPINNING' } })).toBe(true);
    expect(isIndoorBike({ sport: 'bike', providerMetrics: { coros: { sportRaw: 'Indoor Bike' } } })).toBe(true);
  });

  it('pedal de rua, outra modalidade ou sem informacao nao viram indoor', () => {
    expect(isIndoorBike({ sport: 'bike', providerMetrics: { isIndoor: false } })).toBe(false);
    expect(isIndoorBike({ sport: 'bike', providerMetrics: { exerciseType: { raw: 8 } } })).toBe(false);
    expect(isIndoorBike({ sport: 'bike', providerMetrics: { garmin: { activityType: 'ROAD_BIKING' } } })).toBe(false);
    expect(isIndoorBike({ sport: 'corrida', providerMetrics: { isIndoor: true } })).toBe(false);
    expect(isIndoorBike({ sport: 'bike', providerMetrics: null })).toBe(false);
  });
});
