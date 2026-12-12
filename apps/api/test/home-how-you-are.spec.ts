import { howYouAreSentence } from '../../mobile/home/weekHowYouAre';

const now = new Date('2026-12-08T18:00:00Z');
const recent = '2026-12-07T10:00:00Z';
const reading = (shortLevel: 'good' | 'middle' | 'poor' | null, verdict = 'stable') => ({ status: 'ok' as const, level: 'middle' as const, shortLevel, short: { verdict } });

describe('Esta semana: como a pessoa está (08/12/2026)', () => {
  it('diz o estado, sem falar de cálculo, semanas ou registros', () => {
    const out = [
      howYouAreSentence('workout.preSleepQuality', reading('good'), recent, now),
      howYouAreSentence('workout.prePhysicalFatigue', reading('middle', 'improved'), recent, now),
    ];
    expect(out).toEqual(['Seus relatos recentes mostram um sono bom.', 'Você tem chegado aos treinos com um cansaço moderado, e esse cansaço diminuiu nos últimos dias.']);
  });

  it('piora', () => {
    expect(howYouAreSentence('workout.preSleepQuality', reading('good', 'worsened'), recent, now)).toBe('Seus relatos recentes mostram um sono bom, mas piorou nos últimos dias.');
    expect(howYouAreSentence('workout.preSleepQuality', reading('poor', 'worsened'), recent, now)).toBe('Seus relatos recentes mostram um sono ruim e piorou nos últimos dias.');
  });

  it('sem leitura suficiente ou sem registro recente, não afirma nada', () => {
    expect(howYouAreSentence('workout.preSleepQuality', { status: 'insufficient', level: null, shortLevel: null, short: null }, recent, now)).toBeNull();
    expect(howYouAreSentence('workout.preSleepQuality', reading('good'), '2026-11-01T10:00:00Z', now)).toBeNull();
    expect(howYouAreSentence('workout.preSleepQuality', null, recent, now)).toBeNull();
  });
});
