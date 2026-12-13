import { declaredActivityFor, sportKey, sportLabel } from '../src/common/sport-label';

const schedule = { ownActivities: [{ activity: 'CrossFit', weekdays: [1, 3], time: '19:00', durationMin: 60, effort: 'forte' }], trainingTimes: [] };

describe('nome do esporte vindo do relogio', () => {
  it('usa o nome em texto e os codigos da Apple e do Health Connect', () => {
    expect(sportLabel({ sport: 'outra', providerMetrics: { detailedSportInfo: 'CROSSFIT' } })?.label).toBe('CrossFit');
    expect(sportKey({ sport: 'outra', providerMetrics: { activityType: { raw: 41 } } })).toBe('soccer');
    expect(sportKey({ sport: 'outra', providerMetrics: { exerciseType: { raw: 76 } } })).toBe('tennis');
    expect(sportKey({ sport: 'outra', providerMetrics: { detailedSportInfo: 'TABLE_TENNIS' } })).toBe('tabletennis');
  });

  it('sem sinal conhecido nao inventa nome', () => {
    expect(sportLabel({ sport: 'outra', providerMetrics: {} })).toBeNull();
  });

  it('reconhece a atividade declarada so no dia declarado', () => {
    const log = { sport: 'funcional', providerMetrics: {} };
    expect(declaredActivityFor(log, schedule, 1)).toBe('CrossFit');
    expect(declaredActivityFor(log, schedule, 2)).toBeNull();
  });

  it('corrida nunca e tratada como atividade por conta propria', () => {
    expect(declaredActivityFor({ sport: 'corrida', providerMetrics: {} }, schedule, 1)).toBeNull();
  });
});
