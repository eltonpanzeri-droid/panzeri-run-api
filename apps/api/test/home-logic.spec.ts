import { buildWeekDayCells, pickTodaySession, medalsOfLastWeek, medalsInRange, parseBrDateToIso, formatDateBr, daysBefore, lastWeekRange, weekSummarySentence, HomeSessionLite } from '../../mobile/home/homeLogic';
import { recordCard, recordMedalsFrom, recordMedalsInRange, recordMedalsOfActivity } from '../../mobile/home/recordMedals';
import { medalsCard } from '../../mobile/src/run/achievementCard';

// "Sua semana" (04/10/2026): as bolinhas diarias liam so' WorkoutCompletion, enquanto os agregados
// (7/8 treinos, km) ja' reconheciam a execucao objetiva (ActivityLog + vinculo ativo). Caso real:
// sabado 03/10 corrida de 30 km pelo relogio, sem feedback, aparecia sem marca.

const WEEK = ['2026-09-28', '2026-09-29', '2026-09-30', '2026-10-01', '2026-10-02', '2026-10-03', '2026-10-04'];
const TODAY = '2026-10-04';

function session(id: string, isoDate: string, overrides: Partial<HomeSessionLite> = {}): HomeSessionLite {
  return { id, isoDate, title: 'Corrida', detail: '', modality: 'corrida', distanceKm: 10, durationMin: 60, structure: {}, completion: null, realized: null, ...overrides };
}

const cell = (cells: ReturnType<typeof buildWeekDayCells>, iso: string) => cells.find((c) => c.isoDate === iso)!;

describe('buildWeekDayCells — execucao objetiva', () => {
  it('A: sabado com execucao do relogio e sem feedback -> done (nao fica sem marca)', () => {
    const cells = buildWeekDayCells(WEEK, [session('s-sab', '2026-10-03', { realized: { activityLogId: 'act-1' } })], TODAY);
    expect(cell(cells, '2026-10-03').state).toBe('done');
    expect(cell(cells, '2026-10-03').target).toEqual({ kind: 'session', id: 's-sab' });
  });

  it('B: sexta nao realizada (missed explicito) continua missed, sem execucao objetiva', () => {
    const cells = buildWeekDayCells(WEEK, [session('s-sex', '2026-10-02', { completion: { status: 'missed' } })], TODAY);
    expect(cell(cells, '2026-10-02').state).toBe('missed');
  });

  it('B: dia passado sem feedback e sem execucao nao vira missed inventado', () => {
    const cells = buildWeekDayCells(WEEK, [session('s-qui', '2026-10-01')], TODAY);
    expect(cell(cells, '2026-10-01').state).toBe('rest');
  });

  it('feedback adjusted + execucao objetiva -> adjusted (feedback refina, nao nega)', () => {
    const cells = buildWeekDayCells(WEEK, [session('s', '2026-10-03', { completion: { status: 'adjusted' }, realized: { activityLogId: 'a' } })], TODAY);
    expect(cell(cells, '2026-10-03').state).toBe('adjusted');
  });

  it('execucao objetiva prevalece sobre completion missed contraditorio (vinculo ativo prova que aconteceu)', () => {
    const cells = buildWeekDayCells(WEEK, [session('s', '2026-10-03', { completion: { status: 'missed' }, realized: { activityLogId: 'a' } })], TODAY);
    expect(cell(cells, '2026-10-03').state).toBe('done');
  });

  it('C: atividade alternativa sozinha marca o dia como extra e abre a atividade, sem cumprir sessao prescrita', () => {
    const cells = buildWeekDayCells(WEEK, [], TODAY, [{ activityLogId: 'act-9', isoDate: '2026-10-02' }]);
    expect(cell(cells, '2026-10-02').state).toBe('extra');
    expect(cell(cells, '2026-10-02').target).toEqual({ kind: 'alternative', id: 'act-9' });
  });

  it('C: alternativa no mesmo dia de prescricao NAO realizada nao transforma a prescricao em cumprida', () => {
    const cells = buildWeekDayCells(
      WEEK,
      [session('s-sex', '2026-10-02', { completion: { status: 'missed' } })],
      TODAY,
      [{ activityLogId: 'act-9', isoDate: '2026-10-02' }],
    );
    expect(cell(cells, '2026-10-02').state).toBe('missed');
    expect(cell(cells, '2026-10-02').target).toEqual({ kind: 'session', id: 's-sex' });
  });

  it('D: dia com multiplas sessoes preserva o indicador (count) e abre a sessao prescrita', () => {
    const cells = buildWeekDayCells(
      WEEK,
      [session('forca', '2026-09-29', { modality: 'forca', completion: { status: 'done' } }), session('corrida', '2026-09-29', { realized: { activityLogId: 'a' } })],
      TODAY,
      [{ activityLogId: 'act-2', isoDate: '2026-09-29' }],
    );
    expect(cell(cells, '2026-09-29').count).toBe(3);
  });

  it('dia de descanso nao tem alvo de toque', () => {
    const cells = buildWeekDayCells(WEEK, [], TODAY);
    expect(cell(cells, '2026-09-29').target).toBeNull();
  });
});

describe('pickTodaySession — execucao objetiva', () => {
  it('treino de hoje com execucao do relogio e sem feedback -> concluido', () => {
    const today = pickTodaySession([session('s', TODAY, { realized: { activityLogId: 'a' } })], TODAY);
    expect(today.state).toBe('done_as_planned');
  });
});

describe('Hoje: vários treinos, feedback e frase da semana (14/11/2026)', () => {
  it('com dois treinos hoje, mostra primeiro o que falta, avisa que há mais de um e o extra da aluna não conta como treino do dia', () => {
    const done = session('forca', TODAY, { realized: { activityLogId: 'a' }, completion: { status: 'done' } });
    const pending = session('corrida', TODAY);
    const extra = session('extra', TODAY, { structure: { type: 'extra', source: 'student' } });
    const out = pickTodaySession([done, pending, extra], TODAY);
    expect(out.session?.id).toBe('corrida');
    expect(out.state).toBe('not_done');
    expect(out.todayCount).toBe(2);
    expect(pickTodaySession([done, extra], TODAY).todayCount).toBe(1);
  });

  it('feedback: com registro = enviado; treino feito pelo relógio sem registro = falta o feedback', () => {
    expect(pickTodaySession([session('s', TODAY, { realized: { activityLogId: 'a' } })], TODAY).feedbackGiven).toBe(false);
    expect(pickTodaySession([session('s', TODAY, { realized: { activityLogId: 'a' }, completion: { status: 'done' } })], TODAY).feedbackGiven).toBe(true);
    expect(pickTodaySession([], TODAY)).toMatchObject({ state: 'rest_day', todayCount: 0, feedbackGiven: false });
  });

  it('frase da semana usa os mesmos números do cartão e muda conforme o andamento', () => {
    expect(weekSummarySentence(null)).toBeNull();
    expect(weekSummarySentence({ sessoesPrescritas: 0, sessoesFeitas: 0, sessoesNaoFeitas: 0 })).toBeNull();
    expect(weekSummarySentence({ sessoesPrescritas: 8, sessoesFeitas: 7, sessoesNaoFeitas: 0 })).toBe('Você está em dia: 7 de 8 treinos feitos.');
    expect(weekSummarySentence({ sessoesPrescritas: 8, sessoesFeitas: 8, sessoesNaoFeitas: 0 })).toBe('Semana completa: você fez todos os treinos.');
    expect(weekSummarySentence({ sessoesPrescritas: 4, sessoesFeitas: 0, sessoesNaoFeitas: 0 })).toBe('Sua semana está começando, com 4 treinos pela frente.');
    expect(weekSummarySentence({ sessoesPrescritas: 5, sessoesFeitas: 2, sessoesNaoFeitas: 1 })).toContain('Você fez 2 de 5 treinos até agora');
    expect(weekSummarySentence({ sessoesPrescritas: 5, sessoesFeitas: 3, sessoesNaoFeitas: 2 })).toBe('Você fez 3 de 5 treinos nesta semana.');
  });
});

describe('medalsOfLastWeek (card da tela inicial, 18/12/2026)', () => {
  const medal = (code: string, unlockedAt: string) => ({ code, category: 'constancia', name: code, description: '', grau: 'bronze', unit: null, unlockedAt, value: null });
  it('traz as medalhas entre a segunda da semana passada e a segunda desta semana, mais recentes primeiro', () => {
    // hoje: sexta 18/12/2026; semana passada: 07/12 a 13/12; segunda desta semana: 14/12
    const list = [medal('antiga', '2026-12-06T10:00:00Z'), medal('seg-passada', '2026-12-07T10:00:00Z'), medal('dom', '2026-12-13T20:00:00Z'), medal('seg-hoje', '2026-12-14T00:00:00Z'), medal('esta-semana', '2026-12-16T10:00:00Z')];
    expect(medalsOfLastWeek(list, '2026-12-18').map((m) => m.code)).toEqual(['seg-hoje', 'dom', 'seg-passada']);
  });
  it('sem medalhas na semana passada devolve lista vazia (o card some)', () => {
    expect(medalsOfLastWeek([medal('a', '2026-10-01T10:00:00Z')], '2026-12-18')).toEqual([]);
  });
});

describe('medalsInRange / parseBrDateToIso / formatDateBr (tela de medalhas por periodo, 18/12/2026)', () => {
  const medal = (code: string, unlockedAt: string) => ({ code, category: 'constancia', name: code, description: '', grau: 'bronze', unit: null, unlockedAt, value: null });
  it('filtra pelo periodo, inclusive nas pontas, mais recentes primeiro', () => {
    const list = [medal('a', '2026-12-01T10:00:00Z'), medal('b', '2026-12-10T10:00:00Z'), medal('c', '2026-12-18T23:00:00Z'), medal('d', '2026-11-30T10:00:00Z')];
    expect(medalsInRange(list, '2026-12-01', '2026-12-18').map((m) => m.code)).toEqual(['c', 'b', 'a']);
  });
  it('le datas digitadas e recusa as impossiveis', () => {
    expect(parseBrDateToIso('21/03/2026')).toBe('2026-03-21');
    expect(parseBrDateToIso('31/02/2026')).toBeNull();
    expect(parseBrDateToIso('2026-03-21')).toBeNull();
  });
  it('formata a data completa e calcula dias antes', () => {
    expect(formatDateBr('2026-03-21T12:00:00Z')).toBe('21/03/2026');
    expect(daysBefore('2026-12-18', 30)).toBe('2026-11-18');
  });
});

describe('medalhas de recorde pessoal (18/12/2026)', () => {
  const best = (seconds: number, localDate: string, activityId: string, source: 'device' | 'manual' | 'test' = 'device') => ({
    distanceId: 'x', seconds, paceSecondsKm: 300, extraMeters: 0, activityId, startedAt: `${localDate}T10:00:00Z`, localDate, runMeters: null, windowStartMeters: null, windowEndMeters: null,
    source, provider: null, method: 'whole' as const, timeBasis: 'duration' as const,
  });
  const entry = (distanceId: string, label: string, meters: number, b: ReturnType<typeof best> | null) => ({ distanceId, label, meters, best: b, ranking: b ? [b] : [] });
  const data = {
    marks: [entry('1km', '1 km', 1000, best(260, '2012-05-01', 'a1')), entry('5km', '5 km', 5000, best(1450, '2026-12-16', 'a2')), entry('10km', '10 km', 10000, null), entry('marathon', 'Maratona', 42195, best(14400, '2026-03-21', 'a3', 'manual'))],
    selfReported: [], notes: [],
  };

  it('uma medalha por distancia COM marca, com a data real do treino (historico importado incluido) e grau pela distancia', () => {
    const list = recordMedalsFrom(data as never);
    expect(list.map((m) => m.code)).toEqual(['recorde_pessoal_1km', 'recorde_pessoal_5km', 'recorde_pessoal_marathon']);
    expect(list[0].localDate).toBe('2012-05-01');
    expect(list[0].grau).toBe('bronze');
    expect(list[2].grau).toBe('lendaria');
    expect(list[2].sourceLabel).toBe('registro manual');
    expect(recordMedalsFrom(null)).toEqual([]);
  });
  it('filtra por periodo e acha o recorde que veio de uma atividade', () => {
    const list = recordMedalsFrom(data as never);
    expect(recordMedalsInRange(list, '2026-12-14', '2026-12-20').map((m) => m.distanceId)).toEqual(['5km']);
    expect(recordMedalsOfActivity(list, 'a3').map((m) => m.distanceId)).toEqual(['marathon']);
    expect(recordMedalsOfActivity(list, null)).toEqual([]);
    expect(recordMedalsOfActivity(list, 'nao-existe')).toEqual([]);
  });
  it('cartao de recorde e cartao de conquistas (limite de 8 e "+N")', () => {
    const [first] = recordMedalsFrom(data as never);
    expect(recordCard(first)).toMatchObject({ kind: 'record', distanceLabel: '1 km', time: '4:20', dateLabel: '01/05/2012' });
    const many = Array.from({ length: 11 }, (_, i) => ({ name: `M${i}`, grau: 'ouro', dateLabel: '01/12/2026' }));
    const card = medalsCard({ caption: 'Última semana', medals: many });
    expect(card).toMatchObject({ kind: 'medals', extraCount: 3 });
    expect((card as { medals: unknown[] }).medals).toHaveLength(8);
  });
  it('semana passada inteira, de segunda a domingo', () => {
    expect(lastWeekRange('2026-12-18')).toEqual({ from: '2026-12-07', to: '2026-12-13' });
    expect(lastWeekRange('2026-12-14')).toEqual({ from: '2026-12-07', to: '2026-12-13' });
  });
});
