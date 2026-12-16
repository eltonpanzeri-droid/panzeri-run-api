import { weeklyMonotony } from './monotony-strain';

const monday = () => '2026-11-30';

describe('monotonia e strain semanais', () => {
  it('dia sem registro conta como descanso: média dos 7 dias sobre o desvio, e strain = carga da semana × monotonia', () => {
    const [week] = weeklyMonotony([{ date: '2026-11-30', load: 300 }, { date: '2026-12-02', load: 200 }, { date: '2026-12-02', load: 100 }, { date: '2026-12-05', load: 300 }], monday);
    // dias: 300,0,300,0,0,300,0 -> média 128,57; desvio amostral 160,36
    expect(week).toEqual({ weekStart: '2026-11-30', monotony: 0.8, strain: 722, daysTrained: 3 });
  });

  it('sem carga ou sem variação entre os dias não há valor', () => {
    expect(weeklyMonotony([], monday)).toEqual([]);
    const same = Array.from({ length: 7 }, (_, i) => ({ date: new Date(Date.UTC(2026, 10, 30 + i, 12)).toISOString().slice(0, 10), load: 100 }));
    expect(weeklyMonotony(same, monday)).toEqual([]);
  });
});
