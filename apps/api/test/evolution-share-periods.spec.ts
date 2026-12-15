import { buildWeekShare, mergeShareTotals, periodVolume, weekStartsBetween, type ShareTotals } from '../src/evolution/week-share';
import { PERIOD_OPTIONS, parseBrDate, periodCaption, periodRange, daysBetween } from '../../mobile/src/run/weekShareData';
import { buildMonthlyReport, renderMonthlyReportHtml, renderMonthlyReportText } from '../src/monthly-report/monthly-report';
import type { CurrentWeek } from '../src/evolution/summary-panel';

// segunda-feira
const monday = (iso: string) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
const ev = (key: string, date: string, id: string | null, durationMin: number | null = 60) => ({ eventKey: key, date, modality: 'corrida', distanceKm: 10, durationMin, providers: [], activityLogId: id, sessionId: null, linkOrigin: null }) as never;
const totalsOf = (executed: never[]): ShareTotals => ({ prescription: { executedEvents: executed }, extras: { events: [] }, pendingConfirmation: { events: [] }, total: { activityLogIds: [] } });

describe('resumo de evolucao por periodo', () => {
  it('junta semanas e fica so com os eventos dentro das datas (semana de borda)', () => {
    const merged = mergeShareTotals([totalsOf([ev('a', '2026-11-29', 'x'), ev('b', '2026-12-02', 'y')]), totalsOf([ev('c', '2026-12-08', 'z')])], '2026-12-01', '2026-12-14');
    expect(merged.prescription.executedEvents.map((e) => e.eventKey)).toEqual(['b', 'c']);
    expect(merged.total.activityLogIds).toEqual(['y', 'z']);
  });
  it('lista as segundas-feiras que tocam o periodo', () => {
    expect(weekStartsBetween('2026-12-01', '2026-12-14', monday)).toEqual(['2026-11-30', '2026-12-07', '2026-12-14']);
  });
  it('volume: semanas ate 14 barras, meses acima disso, sem zeros antes do primeiro treino', () => {
    const km = new Map<string, number>([['2026-12-02', 10], ['2026-12-09', 5]]);
    const weeks = periodVolume(km, '2026-11-01', '2026-12-14', monday);
    expect(weeks.unit).toBe('week');
    expect(weeks.weeks.map((w) => w.km)).toEqual([10, 5, 0]);
    const long = new Map<string, number>([['2026-01-10', 20], ['2026-06-10', 30]]);
    const months = periodVolume(long, '2026-01-01', '2026-12-14', monday);
    expect(months.unit).toBe('month');
    expect(months.weeks[0]).toEqual({ weekStart: '2026-01-01', km: 20 });
    expect(months.weeks.find((w) => w.weekStart === '2026-06-01')?.km).toBe(30);
  });
  it('FC: media ponderada pelo tempo e maior maxima; sem FC nada aparece', () => {
    const week = { weekStart: '2026-12-01', weekEnd: '2026-12-14', kmRealizados: 20, treinosPrescritos: 0, prescritosFeitos: 0, kmPrescritos: null } as CurrentWeek;
    const base = { totals: totalsOf([ev('a', '2026-12-02', 'x', 60), ev('b', '2026-12-03', 'y', 30), ev('c', '2026-12-04', 'z', 30)]), week, prescribed: [], volume: [] };
    const share = buildWeekShare({ ...base, activities: [
      { id: 'x', sport: 'corrida', providerMetrics: null, caloriesKcal: 600, attribution: null, avgHeartRateBpm: 150, maxHeartRateBpm: 170 },
      { id: 'y', sport: 'corrida', providerMetrics: null, caloriesKcal: null, attribution: null, avgHeartRateBpm: 120, maxHeartRateBpm: 182 },
      { id: 'z', sport: 'corrida', providerMetrics: null, caloriesKcal: null, attribution: null },
    ] });
    expect(share.heartRate).toEqual({ avg: 140, max: 182 });
    expect(buildWeekShare({ ...base, activities: [] }).heartRate).toEqual({ avg: null, max: null });
  });
});

describe('periodos do aplicativo', () => {
  it('calcula cada periodo a partir do dia local', () => {
    const today = '2026-12-15'; // terca
    expect(periodRange('thisWeek', today)).toEqual({ from: '2026-12-14', to: '2026-12-20' });
    expect(periodRange('lastWeek', today)).toEqual({ from: '2026-12-07', to: '2026-12-13' });
    expect(periodRange('thisMonth', today)).toEqual({ from: '2026-12-01', to: '2026-12-15' });
    expect(periodRange('lastMonth', today)).toEqual({ from: '2026-11-01', to: '2026-11-30' });
    expect(periodRange('last3m', today)).toEqual({ from: '2026-09-16', to: '2026-12-15' });
    expect(periodRange('last6m', today)).toEqual({ from: '2026-06-16', to: '2026-12-15' });
    expect(periodRange('thisYear', today)).toEqual({ from: '2026-01-01', to: '2026-12-15' });
    expect(daysBetween(periodRange('lastYear', today).from, today)).toBe(364);
    expect(PERIOD_OPTIONS.map((o) => o.kind)).toContain('custom');
  });
  it('mes passado em janeiro e fim de mes curto', () => {
    expect(periodRange('lastMonth', '2027-01-05')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(periodRange('last3m', '2026-05-31')).toEqual({ from: '2026-03-01', to: '2026-05-31' });
  });
  it('datas digitadas: valida e escreve o periodo pequeno da figurinha', () => {
    expect(parseBrDate('15/12/2026')).toBe('2026-12-15');
    expect(parseBrDate('31/02/2026')).toBeNull();
    expect(parseBrDate('1/2/2026')).toBeNull();
    expect(periodCaption('2026-12-01', '2026-12-15')).toBe('PERÍODO: 01/12/2026 A 15/12/2026');
  });
});

describe('relatorio mensal com calorias e frequencia cardiaca', () => {
  const rows = [
    { localDate: '2026-11-05', isRun: true, distanceMeters: 10000, durationSec: 3600, caloriesKcal: 700, avgHeartRateBpm: 150 },
    { localDate: '2026-11-07', isRun: true, distanceMeters: 5000, durationSec: 1800, caloriesKcal: 350, avgHeartRateBpm: 140 },
    { localDate: '2026-11-09', isRun: false, distanceMeters: null, durationSec: 3600, caloriesKcal: 300, avgHeartRateBpm: 110 },
    { localDate: '2026-11-10', isRun: false, distanceMeters: null, durationSec: 1800, caloriesKcal: null, avgHeartRateBpm: null },
  ];
  const data = buildMonthlyReport(rows, '2026-11', 'Ana', []);
  it('media ponderada pelo tempo; treino sem FC fica de fora', () => {
    expect(data.running.current.avgHeartRateBpm).toBe(147);
    expect(data.other.current.avgHeartRateBpm).toBe(110);
    expect(data.overall.current.avgHeartRateBpm).toBe(Math.round((150 * 3600 + 140 * 1800 + 110 * 3600) / 9000));
  });
  it('aparece no e-mail (HTML e texto) em resumo, corrida e outras modalidades', () => {
    const links = { appUrl: 'https://app', unsubscribeUrl: 'https://off' };
    const html = renderMonthlyReportHtml(data, links);
    const text = renderMonthlyReportText(data, links);
    expect((html.match(/FC média/g) ?? []).length).toBe(3);
    expect(text).toContain('FC média: 147 bpm');
    expect(text).toContain('Calorias: 1.050 kcal');
  });
  it('sem nenhum treino com FC a linha nao existe', () => {
    const none = buildMonthlyReport(rows.map((r) => ({ ...r, avgHeartRateBpm: null })), '2026-11', 'Ana', []);
    expect(renderMonthlyReportText(none, { appUrl: 'x', unsubscribeUrl: 'y' })).not.toContain('FC média');
  });
});
