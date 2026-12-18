import { buildCalendarOverview } from '../src/coach/calendar-overview';

const session = (dateIso: string, over: Record<string, unknown> = {}) => ({
  dateIso, kind: 'prescrito' as const, status: 'feito' as const, modality: 'corrida', title: 'Corrida', planId: 'p1',
  distanceKm: 10, durationMin: 60, completedDistanceKm: null, completedDurationMin: null, perceivedEffort: 6, execution: null, ...over,
});
const activity = (dateIso: string, over: Record<string, unknown> = {}) => ({
  dateIso, provider: 'file_import', modality: 'corrida', distanceKm: 12.04, durationMin: 70, classification: 'alternative' as const, ...over,
});

describe('buildCalendarOverview (calendario de bolinhas, 18/12/2026)', () => {
  it('junta treinos do programa e atividades importadas, em ordem de data, com o historico de antes da entrada marcado', () => {
    const out = buildCalendarOverview({
      sessions: [session('2026-07-01')], activities: [activity('2010-05-02'), activity('2026-03-21', { distanceKm: 36.1 })], today: '2026-12-18', joinedAt: '2026-06-22',
    });
    expect(out.items.map((i) => i.date)).toEqual(['2010-05-02', '2026-03-21', '2026-07-01']);
    expect(out.items.map((i) => i.beforeJoin)).toEqual([true, true, false]);
    expect(out.items[1]).toMatchObject({ kind: 'fora_programa', status: 'feito', imported: true, distanceKm: 36.1, planId: null });
    expect(out.firstDate).toBe('2010-05-02');
    expect(out.firstAfterJoinDate).toBe('2026-07-01');
  });
  it('o primeiro dia depois da entrada ignora treino prescrito que nao aconteceu', () => {
    const out = buildCalendarOverview({
      sessions: [session('2026-06-23', { status: 'sem_registro' }), session('2026-06-25', { status: 'nao_feito' }), session('2026-06-30', { status: 'ajustado' })],
      activities: [], today: '2026-12-18', joinedAt: '2026-06-22',
    });
    expect(out.firstAfterJoinDate).toBe('2026-06-30');
  });
  it('usa o realizado antes do prescrito e a atividade ambigua vira "a confirmar"', () => {
    const out = buildCalendarOverview({
      sessions: [session('2026-08-01', { completedDistanceKm: 9.46, distanceKm: 10 }), session('2026-08-02', { distanceKm: 5, execution: { distanceKm: 5.04, durationMin: 31 } })],
      activities: [activity('2026-08-03', { classification: 'ambiguous', provider: 'polar' })], today: '2026-12-18', joinedAt: null,
    });
    expect(out.items[0].distanceKm).toBe(9.5);
    expect(out.items[1].distanceKm).toBe(5);
    expect(out.items[2]).toMatchObject({ status: 'a_confirmar', imported: false });
    expect(out.firstAfterJoinDate).toBeNull();
  });
  it('sem nenhum registro nao inventa datas', () => {
    expect(buildCalendarOverview({ sessions: [], activities: [], today: '2026-12-18', joinedAt: '2026-06-22' })).toMatchObject({ firstDate: null, firstAfterJoinDate: null, items: [] });
  });
});
