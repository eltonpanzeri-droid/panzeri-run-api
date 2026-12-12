import { newRecordLines } from '../../mobile/home/weekRecords';

const distance = (label: string, localDate: string, ranking = 2) => ({ distanceId: label, label, meters: 1, best: { seconds: 1650, localDate }, ranking: Array(ranking).fill({}) });

describe('recordes da semana', () => {
  it('so conta recorde desta semana e com marca anterior', () => {
    const data = { marks: [distance('5 km', '2026-12-08'), distance('10 km', '2026-12-09', 1), distance('1 km', '2026-12-01')] } as never;
    expect(newRecordLines(data, '2026-12-07')).toEqual(['Novo recorde pessoal: 5 km em 27:30.']);
    expect(newRecordLines(null, '2026-12-07')).toEqual([]);
  });
});
