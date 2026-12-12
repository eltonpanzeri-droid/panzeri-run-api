import { buildWeekStory, WeekStoryInput } from '../src/evolution/week-story';
import type { RawSessionData } from '../src/evolution/evolution.types';
import type { SessionStatus } from '../src/evolution/summary-panel';

// Hoje: sabado 12/12/2026 (semana em curso comeca em 07/12).
const session = (date: string, over: Partial<RawSessionData> = {}): RawSessionData => ({ sessionId: date, scheduledDate: date, modality: 'corrida', completionStatus: 'done', completionDate: date, perceivedEffort: null, distanceKm: 10, plannedDistanceKm: 10, isExtra: false, isPrescribed: true, origin: null, hasActiveLink: false, ...over });
const statusOf = (s: RawSessionData): SessionStatus => (s.completionStatus === 'done' ? 'feita' : 'sem_registro');
const run = (input: Partial<WeekStoryInput>) => buildWeekStory({ sessions: [], activities: [], todayBR: '2026-12-12', since: '2026-09-07', statusOf, pain: [], ...input });
const mondays = (from: string, count: number) => Array.from({ length: count }, (_, i) => new Date(Date.parse(`${from}T12:00:00Z`) + i * 7 * 86_400_000).toISOString().slice(0, 10));

describe('Esta semana: texto de longo prazo e destaques', () => {
  const weeks = mondays('2026-09-07', 13).map((date) => session(date));

  it('adesao e volume usam so semanas fechadas', () => {
    const out = run({ sessions: [...weeks, session('2026-12-07', { distanceKm: 8 })] });
    expect(out[0]).toBe('Nas últimas 4 semanas, você fez 4 de 4 treinos do programa: adesão muito boa. Correu 40 km, dentro do volume programado (40 km).');
    expect(out[1]).toContain('está estável: média de 10 km por semana');
    expect(out).toHaveLength(2);
  });

  it('destaques: semana e corrida recorde, marco de km e de treinos, dor que sumiu', () => {
    const before = mondays('2026-09-07', 13).map((date) => session(date, { distanceKm: 35, sessionId: date }));
    const nine = before.slice(0, 9);
    const out = run({ sessions: [...before, session('2026-12-07', { distanceKm: 50.6 })], pain: [{ date: '2026-12-02', pain: true }, { date: '2026-12-07', pain: false }] });
    expect(out).toContain('Esta já é a semana em que você mais correu com a gente: 50,6 km.');
    expect(out).toContain('Você fez a sua maior corrida já registrada: 50,6 km.');
    expect(out).toContain('Você chegou a 500 km corridos com a gente!'.replace('500', '500'));
    expect(out.some((line) => line.includes('Ótimo sinal'))).toBe(true);
    expect(run({ sessions: [...nine, session('2026-12-07')] })).toContain('Você completou 10 treinos de corrida com a gente!');
  });

  it('sem historico ou sem resposta na semana, nao afirma nada', () => {
    expect(run({ since: '2026-12-09' })).toEqual([]);
    expect(run({ pain: [{ date: '2026-12-02', pain: true }] })).toEqual([]);
  });
});
