import 'reflect-metadata';
import { EvolutionMetricService } from '../src/evolution/evolution-metric.service';
import { buildCurrentWeek } from '../src/evolution/summary-panel';
import type { RawSessionData } from '../src/evolution/evolution.types';

// 18/12/2026 (ordem de Elton): a PRESCRICAO fica na semana e no dia programados; a EXECUCAO vai para o dia/semana em que o treino aconteceu.
// Caso: longao prescrito no domingo 13/12 (semana 07/12) e feito na segunda 14/12 (semana 14/12); o card foi para 14/12 e guarda prescribedDate 13/12.
const moved: RawSessionData = {
  sessionId: 'longao', scheduledDate: '2026-12-14', prescribedDate: '2026-12-13', modality: 'corrida', completionStatus: 'done', completionDate: '2026-12-14',
  perceivedEffort: 6, distanceKm: 22, plannedDistanceKm: 22, isExtra: false, isPrescribed: true, origin: null, hasActiveLink: true,
};
const statusOf = (s: RawSessionData) => (s.hasActiveLink || s.completionStatus === 'done' ? 'feita' as const : 'sem_registro' as const);

describe('prescrito na semana prescrita, feito na semana feita', () => {
  it('cartao da semana: o longao conta como PRESCRITO na semana 07/12 e como FEITO na semana 14/12', () => {
    const prescribedWeek = buildCurrentWeek([moved], [], '2026-12-10', statusOf);
    expect(prescribedWeek.weekStart).toBe('2026-12-07');
    expect(prescribedWeek.treinosPrescritos).toBe(1);
    expect(prescribedWeek.kmPrescritos).toBe(22);
    expect(prescribedWeek.treinosFeitos).toBe(0);

    const executedWeek = buildCurrentWeek([moved], [], '2026-12-17', statusOf);
    expect(executedWeek.weekStart).toBe('2026-12-14');
    expect(executedWeek.treinosPrescritos).toBe(0);
    expect(executedWeek.treinosFeitos).toBe(1);
  });

  it('treino nunca movido (sem prescribedDate) segue o dia do card', () => {
    const plain = { ...moved, prescribedDate: undefined };
    const week = buildCurrentWeek([plain], [], '2026-12-17', statusOf);
    expect(week.treinosPrescritos).toBe(1);
    expect(week.treinosFeitos).toBe(1);
  });

  it('volume semanal: prescritas/km prescrito/cumprimento na semana prescrita; km feito sem atividade, na semana feita', () => {
    const service = new EvolutionMetricService({} as never);
    const legacy = { ...moved, hasActiveLink: false, distanceKm: 20 };
    const weeks = (service as unknown as { buildWeeklyVolumes: (s: RawSessionData[], a: never[], t: string) => Array<{ weekStart: string; sessoesPrescritas: number; sessoesFeitas: number; kmPrescritos: number | null; kmTotal?: number; km?: number }> })
      .buildWeeklyVolumes([legacy], [], '2026-12-18');
    const w07 = weeks.find((w) => w.weekStart === '2026-12-07');
    const w14 = weeks.find((w) => w.weekStart === '2026-12-14');
    expect(w07?.sessoesPrescritas).toBe(1);
    expect(w07?.sessoesFeitas).toBe(1);
    expect(w07?.kmPrescritos).toBe(22);
    expect(w14?.sessoesPrescritas).toBe(0);
    expect(JSON.stringify(w14)).toContain('20');
  });

  it('aderencia por periodo usa o dia prescrito', () => {
    const service = new EvolutionMetricService({} as never);
    const summary = (service as unknown as { buildAdherenceSummary: (s: RawSessionData[], t: string, p: string) => { sessoesPrescritas: number; sessoesFeitas: number } })
      .buildAdherenceSummary([moved], '2026-12-14', 'all');
    // hoje = 14/12: o dia prescrito (13/12) ja passou, entao conta; pelo dia do card (14/12) ficaria de fora
    expect(summary.sessoesPrescritas).toBe(1);
    expect(summary.sessoesFeitas).toBe(1);
  });
});

describe('figurinhas e resumos de periodo usam o dia realizado', () => {
  it("com basis 'executed' o longao (prescrito 13/12, feito 14/12) conta na semana de 14/12", () => {
    const prescribedWeek = buildCurrentWeek([moved], [], '2026-12-10', statusOf, undefined, 'executed');
    expect(prescribedWeek.treinosPrescritos).toBe(0);
    const executedWeek = buildCurrentWeek([moved], [], '2026-12-17', statusOf, undefined, 'executed');
    expect(executedWeek.treinosPrescritos).toBe(1);
    expect(executedWeek.treinosFeitos).toBe(1);
  });
});
