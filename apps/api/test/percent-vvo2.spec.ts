import { percentLabel, percentOfVvo2FromText, percentOfVvo2Kmh } from '../../mobile/src/physicalTests/format';

describe('% da velocidade no VO₂máx (07/12/2026)', () => {
  it('calcula em km/h e em min/km', () => {
    expect(percentOfVvo2FromText('13,2', '15,5', 'kmh')?.percent).toBe(85.2);
    expect(percentOfVvo2FromText('4:30', '4:00', 'pace')?.percent).toBe(88.9);
    expect(percentLabel(85.2)).toBe('85,2%');
  });
  it('sem os dois dados, ou com valor impossivel, nao mostra numero', () => {
    expect(percentOfVvo2FromText('13', '', 'kmh')).toBeNull();
    expect(percentOfVvo2FromText('1', '15', 'kmh')).toBeNull();
    expect(percentOfVvo2Kmh(16, 15)).toBeNull();
  });
});
