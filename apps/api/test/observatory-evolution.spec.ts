import { buildPhasedCycles } from '../src/menstrual-cycle/cycle-phases';
import { computeObservatory } from '../src/observatory/observatory-engine';
import { computePainEvolution } from '../src/observatory/observatory-evolution';
import { buildFactsFromRows, type RawActivity, type RawCompletion, type RawRows } from '../src/observatory/observatory-facts';
import { parseObservatoryFilters } from '../src/observatory/observatory-filters';
import type { ObsFacts, ObsFilters, ObsPainReport, ObsParticipant, ObsTraining } from '../src/observatory/observatory.types';

// 30/12/2026 (ordem de Elton): corte pela entrada no Panzeri Run, evolucao semanal da dor (todas as alunas, por faixa de km semanal e por pace) e ciclo agregado. Todos os numeros abaixo foram calculados a mao.

const filters = (over: Partial<ObsFilters> = {}): ObsFilters => ({ from: '2026-08-03', to: '2026-08-23', today: '2026-08-24', volumeBands: [], ageBands: [], strengthBands: [], sexes: [], mode: 'cross', groupBy: 'volume', includeZeroWeeks: false, minParticipants: 1, evolutionBy: 'all', ...over } as ObsFilters);

const act = (id: string, userId: string, startedAt: string, km: number | null): RawActivity => ({
  id, userId, provider: 'polar', startedAt: new Date(startedAt), utcOffsetMinutes: -180, durationSec: km ? Math.round(km * 330) : null, distanceMeters: km ? km * 1000 : null, sport: 'corrida',
  providerMetrics: {}, physicalIdentityStatus: 'unique', physicalEventId: null, physicalCanonicalActivityLogId: null, executionClassification: 'corresponding',
});
const comp = (id: string, userId: string, over: Partial<RawCompletion> = {}): RawCompletion => ({
  id, userId, sessionId: null, status: 'done', completedAt: new Date('2026-10-06T15:00:00Z'), distanceKm: null, durationMin: null, painFlag: null, perceivedEffort: null,
  session: { modality: 'corrida', origin: null, structure: {} }, ...over,
});
const win = { since: '2026-09-01', to: '2026-10-31' };

describe('corte pela entrada no Panzeri Run: historico importado de antes nao entra', () => {
  const users = [{ id: 'u1', birthDate: new Date('1980-05-01'), sex: 'F' }, { id: 'u2', birthDate: new Date('1980-05-01'), sex: 'F' }];
  const base = (over: Partial<RawRows> = {}): RawRows => ({ users, activities: [], completions: [], links: [], pains: [], ...over });

  it('atividade e registro manual de antes do primeiro treino prescrito ficam fora; os de depois entram; quem nunca recebeu treino fica de fora', async () => {
    const facts = await buildFactsFromRows(base({
      entryDates: new Map([['u1', '2026-10-05']]),
      activities: [
        act('a1', 'u1', '2026-10-01T10:00:00Z', 8), // antes da entrada: historico importado
        act('a2', 'u1', '2026-10-06T10:00:00Z', 5), // depois: entra
        act('a3', 'u2', '2026-10-06T10:00:00Z', 6), // u2 nunca recebeu treino prescrito: fora
      ],
      completions: [
        comp('c1', 'u1', { completedAt: new Date('2026-10-02T15:00:00Z'), distanceKm: 5 }), // registro antes da entrada: fora
        comp('c2', 'u1', { completedAt: new Date('2026-10-08T15:00:00Z'), distanceKm: 7 }), // depois: manual, entra
      ],
    }), async () => [], win);
    expect(facts.runEvents.map((e) => [e.day, e.km, e.source])).toEqual([['2026-10-06', 5, 'activity'], ['2026-10-08', 7, 'manual']]);
    expect(facts.quality.preEntryExcludedEvents).toBe(3); // a1, a3 e c1
    expect(facts.participants.find((p) => p.key === 'u1')?.entryDate).toBe('2026-10-05');
    expect(facts.participants.some((p) => p.key === 'u2')).toBe(false);
  });
  it('sem mapa de entradas (dados sinteticos) nada e cortado', async () => {
    const facts = await buildFactsFromRows(base({ activities: [act('a1', 'u1', '2026-10-01T10:00:00Z', 8)] }), async () => [], win);
    expect(facts.runEvents).toHaveLength(1);
    expect(facts.quality.preEntryExcludedEvents).toBe(0);
  });
  it('no dia da entrada o treino ja conta (corte e "antes de")', async () => {
    const facts = await buildFactsFromRows(base({ entryDates: new Map([['u1', '2026-10-06']]), activities: [act('a1', 'u1', '2026-10-06T10:00:00Z', 8)] }), async () => [], win);
    expect(facts.runEvents).toHaveLength(1);
  });
});

describe('evolucao da dor semana a semana (todas as alunas)', () => {
  // semanas: W1 03/08, W2 10/08, W3 17/08
  const tr = (participant: string, day: string, pain: number | null, km = 10, seconds = 3300): ObsTraining => ({
    participant, eventKey: `${participant}-${day}-${pain}`, day, group: 'corrida', segment: 'corrida', km, seconds, feedbackAnswered: true,
    pain: pain == null ? { origin: 'explicit_no_pain', level: null, timing: null, intensity: 0 } : { origin: 'reported_pain', level: null, timing: null, intensity: pain },
  });
  const trainings: ObsTraining[] = [
    tr('a', '2026-08-03', null), tr('b', '2026-08-04', 6), // W1: 2 treinos, 1 com dor (nota 6)
    tr('a', '2026-08-10', null), tr('a', '2026-08-11', 4), tr('a', '2026-08-12', null), // W2: 3 treinos, 1 com dor (nota 4)
    tr('a', '2026-08-17', null), tr('b', '2026-08-18', 8), // W3: 2 treinos, 1 com dor (nota 8)
  ];
  const reports: ObsPainReport[] = [
    { participant: 'a', day: '2026-08-05', intensity: 6, regions: ['joelho'] }, // W1
    { participant: 'a', day: '2026-08-12', intensity: 4, regions: ['joelho'] }, { participant: 'b', day: '2026-08-13', intensity: 8, regions: ['canela'] }, // W2
  ];
  const people = new Map<string, ObsParticipant>([['a', { key: 'a', birthDate: null, sex: 'F' }], ['b', { key: 'b', birthDate: null, sex: 'F' }]]);
  const evo = computePainEvolution({ trainings, reports, participants: people, filters: filters() });
  const g = evo.groups[0];
  const find = (list: Array<{ key: string; weekly: Array<number | null>; cumulative: Array<number | null> }>, key: string) => list.find((s) => s.key === key)!;

  it('uma unica faixa "Todas as alunas" com as tres semanas', () => {
    expect(evo.weeks).toEqual(['2026-08-03', '2026-08-10', '2026-08-17']);
    expect(evo.groups.map((x) => x.key)).toEqual(['all']);
    expect(g.totals).toEqual({ trainings: 7, painTrainings: 3, runKm: 70, reports: 3 });
  });
  it('relatos de dor por 100 treinos (feedback), todas as modalidades: semana e acumulado', () => {
    const s = find(g.feedback!.painPer100, 'total');
    expect(s.weekly).toEqual([50, 33.33, 50]); // 1/2, 1/3, 1/2
    expect(s.cumulative).toEqual([50, 40, 42.86]); // 1/2, 2/5, 3/7
  });
  it('intensidade por 100 treinos (todos os treinos) e nota media so dos treinos com dor', () => {
    expect(find(g.feedback!.levelPointsPer100, 'total').weekly).toEqual([300, 133.33, 400]); // 6/2, 4/3, 8/2 x 100
    expect(find(g.feedback!.levelPointsPer100, 'total').cumulative).toEqual([300, 200, 257.14]); // 6/2, 10/5, 18/7
    expect(find(g.feedback!.meanLevelAmongPain, 'total').weekly).toEqual([6, 4, 8]);
    expect(find(g.feedback!.meanLevelAmongPain, 'total').cumulative).toEqual([6, 5, 6]); // 6, 10/2, 18/3
  });
  it('dor a cada 1.000 km (so corrida) e intensidade a cada 1.000 km', () => {
    expect(find(g.feedback!.painPer1000Km, 'corridas').weekly).toEqual([50, 33.33, 50]); // 1/20, 1/30, 1/20 x 1000
    expect(find(g.feedback!.painPer1000Km, 'corridas').cumulative).toEqual([50, 40, 42.86]);
    expect(find(g.feedback!.levelPointsPer1000Km, 'corridas').weekly).toEqual([300, 133.33, 400]); // 6/20, 4/30, 8/20 x 1000
    expect(g.feedback!.painPer1000Km.map((s) => s.key)).toEqual(['corridas', 'corrida', 'extra_corrida']); // km so existe em corrida
  });
  it('por tipo de treino: a serie da corrida acompanha o total e os tipos sem treino ficam em branco (nunca zero)', () => {
    expect(find(g.feedback!.painPer100, 'corrida').weekly).toEqual([50, 33.33, 50]);
    expect(find(g.feedback!.painPer100, 'musculacao').weekly).toEqual([null, null, null]);
  });
  it('Relatar dor: contagem, por 100 treinos, por 1.000 km e nota media', () => {
    expect(g.relatar!.count.weekly).toEqual([1, 2, 0]);
    expect(g.relatar!.count.cumulative).toEqual([1, 3, 3]);
    expect(find(g.relatar!.per100, 'total').weekly).toEqual([50, 66.67, 0]); // 1/2, 2/3, 0/2
    expect(find(g.relatar!.per100, 'total').cumulative).toEqual([50, 60, 42.86]); // 1/2, 3/5, 3/7
    expect(g.relatar!.per1000Km.weekly).toEqual([50, 66.67, 0]); // 1/20, 2/30, 0/20 x 1000
    expect(g.relatar!.notePointsPer1000Km.weekly).toEqual([300, 400, 0]); // 6/20, 12/30, 0 x 1000
    expect(g.relatar!.meanNote.weekly).toEqual([6, 6, null]); // semana 3 sem relato: lacuna
  });
  it('cada local: contagem por semana, por 100 treinos, por 1.000 km e por modalidade (exposicao)', () => {
    expect(g.locations.map((l) => [l.key, l.reports])).toEqual([['joelho', 2], ['canela', 1]]);
    const joelho = g.locations[0];
    expect(joelho.count.weekly).toEqual([1, 1, 0]);
    expect(joelho.count.cumulative).toEqual([1, 2, 2]);
    expect(joelho.per100All.weekly).toEqual([50, 33.33, 0]); // 1/2, 1/3, 0/2
    expect(joelho.per1000Km.weekly).toEqual([50, 33.33, 0]); // 1/20, 1/30 x 1000
    expect(joelho.per100BySegment.find((s) => s.key === 'corrida')!.weekly).toEqual([50, 33.33, 0]);
    expect(joelho.per100BySegment.find((s) => s.key === 'musculacao')!.weekly).toEqual([null, null, null]);
    expect(g.locations[1].count.weekly).toEqual([0, 1, 0]);
  });
  it('privacidade: a resposta nao carrega id de aluna', () => {
    expect(JSON.stringify(evo)).not.toMatch(/"participant"|userId|birthDate/);
  });
});

describe('evolucao separada por faixa de km semanal e por pace', () => {
  const run = (participant: string, day: string, km: number | null, seconds: number | null): ObsTraining => ({
    participant, eventKey: `${participant}-${day}`, day, group: 'corrida', segment: 'corrida', km, seconds, feedbackAnswered: true, pain: { origin: 'explicit_no_pain', level: null, timing: null, intensity: 0 },
  });
  const gym = (participant: string, day: string): ObsTraining => ({ participant, eventKey: `${participant}-g-${day}`, day, group: 'forca', segment: 'musculacao', km: null, seconds: null, feedbackAnswered: true, pain: { origin: 'explicit_no_pain', level: null, timing: null, intensity: 0 } });
  const trainings: ObsTraining[] = [
    run('low', '2026-08-03', 10, 3300), // 10 km em 3 semanas = 3,33 km/sem: ate 20 km
    run('mid', '2026-08-03', 30, 9000), run('mid', '2026-08-10', 30, 9000), run('mid', '2026-08-17', 30, 9000), // 90 km em 3 semanas = 30 km/sem: 20 a 40 km
    gym('strength', '2026-08-04'), // so forca: sem corrida
  ];
  const people = new Map<string, ObsParticipant>(['low', 'mid', 'strength'].map((k) => [k, { key: k, birthDate: null, sex: 'F' }]));

  it('por km semanal: cada aluna na faixa da sua media; quem so faz forca fica fora e e contada', () => {
    const evo = computePainEvolution({ trainings, reports: [], participants: people, filters: filters({ evolutionBy: 'km' }) });
    expect(evo.groups.map((g) => [g.key, g.label, g.participants])).toEqual([['v1', 'Até 20 km por semana', 1], ['v2', '20 a 40 km por semana', 1]]);
    expect(evo.withoutGroup).toBe(1);
  });
  it('por km semanal: a conta comeca na entrada (semana sem corrida antes da entrada nao puxa a media para baixo)', () => {
    const late = new Map(people); late.set('mid', { key: 'mid', birthDate: null, sex: 'F', entryDate: '2026-08-17' });
    const evo = computePainEvolution({ trainings, reports: [], participants: late, filters: filters({ evolutionBy: 'km' }) });
    // 'mid' entrou na 3a semana: 90 km em 1 semana = 90 km/sem (60 a 90 km); sem a entrada seriam 30 km/sem
    expect(evo.groups.map((g) => g.key)).toEqual(['v1', 'v4']);
  });
  it('por pace medio: limite superior pertence a faixa de baixo; quem nao tem pace fica fora', () => {
    const paced: ObsTraining[] = [run('fast', '2026-08-03', 10, 3000), run('edge', '2026-08-03', 10, 3300), run('slow', '2026-08-03', 10, 4200), run('nopace', '2026-08-03', null, null)];
    const ppl = new Map<string, ObsParticipant>(['fast', 'edge', 'slow', 'nopace'].map((k) => [k, { key: k, birthDate: null, sex: 'F' }]));
    const evo = computePainEvolution({ trainings: paced, reports: [], participants: ppl, filters: filters({ evolutionBy: 'pace' }) });
    // fast = 300 s/km (5:00) cai em "Ate 5:00"; edge = 330 s/km (5:30) cai em "5:00 a 5:30"; slow = 420 s/km (7:00) cai em "6:30 a 7:00"
    expect(evo.groups.map((g) => [g.key, g.participants])).toEqual([['p1', 1], ['p2', 1], ['p5', 1]]);
    expect(evo.withoutGroup).toBe(1);
  });
  it('grupo com menos alunas que o piso fica suprimido, sem numeros', () => {
    const evo = computePainEvolution({ trainings, reports: [], participants: people, filters: filters({ evolutionBy: 'km', minParticipants: 2 }) });
    expect(evo.groups.every((g) => g.suppressed && g.feedback === null && g.participants === null)).toBe(true);
  });
});

describe('filtro evolutionBy e ciclo agregado', () => {
  it('evolutionBy: km e pace validos; qualquer outro valor vira "all"', () => {
    expect(parseObservatoryFilters({ evolutionBy: 'km' }, '2026-10-24').evolutionBy).toBe('km');
    expect(parseObservatoryFilters({ evolutionBy: 'pace' }, '2026-10-24').evolutionBy).toBe('pace');
    expect(parseObservatoryFilters({ evolutionBy: 'lixo' }, '2026-10-24').evolutionBy).toBe('all');
    expect(parseObservatoryFilters({}, '2026-10-24').evolutionBy).toBe('all');
  });
  it('ciclo: "todas" soma natural e hormonal, e a evolucao semanal por fase fecha com o total da fase', () => {
    const cycles = buildPhasedCycles([{ start: new Date('2026-08-03T00:00:00Z'), end: new Date('2026-08-07T00:00:00Z') }, { start: new Date('2026-08-31T00:00:00Z'), end: null }], null);
    const MONDAY0 = Date.UTC(2026, 7, 3);
    const runs = (key: string) => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((w): ObsTraining => ({
      participant: key, eventKey: `${key}-${w}`, day: new Date(MONDAY0 + w * 7 * 86_400_000).toISOString().slice(0, 10), group: 'corrida', segment: 'corrida', km: 8, seconds: 2640, feedbackAnswered: true, pain: { origin: 'explicit_no_pain', level: null, timing: null, intensity: 0 },
    }));
    const participants: ObsParticipant[] = [{ key: 'n', birthDate: '1985-01-01', sex: 'F', cycle: { cycles, hormonal: false } }, { key: 'h', birthDate: '1985-01-01', sex: 'F', cycle: { cycles, hormonal: true } }];
    const trainings = [...runs('n'), ...runs('h')];
    const runEvents = trainings.map((t) => ({ participant: t.participant, eventKey: t.eventKey, day: t.day, km: t.km, seconds: t.seconds, source: 'activity' as const, isExtra: false, feedbackAnswered: true, pain: { origin: 'explicit_no_pain' as const, intensity: 0 } }));
    const facts: ObsFacts = { dataset: 'synthetic', dataAsOf: new Date().toISOString(), participants, runEvents, strengthEvents: [], trainings, painReports: [], scheduled: [], quality: { stravaExcludedEvents: 0, ambiguousIdentityEvents: 0, unevaluatedIdentityEvents: 0, invalidDistanceEvents: 0, duplicateManualEvents: 0, painConflicts: 0 } };
    const c = computeObservatory(facts, filters({ from: '2026-08-03', to: '2026-10-25', today: '2026-10-26' })).insights!.cycle;
    expect(c.participantsWithCycle).toBe(2);
    for (const phase of ['menstruacao', 'folicular', 'ovulatoria', 'lutea']) {
      const t = (g: typeof c.all) => g.phases.find((x) => x.phase === phase)!.row.data!.trainings;
      expect(t(c.all)).toBe(t(c.natural) + t(c.hormonal));
      const series = c.all.weekly.trainings.find((s) => s.key === phase)!;
      expect(series.cumulative[series.cumulative.length - 1]).toBe(t(c.all)); // a ultima semana acumulada fecha com o total da fase
    }
    expect(c.all.weekly.weeks).toHaveLength(12);
  });
});
