import { normalizeScheduleContext, scheduleContextForPrompt } from '../src/common/schedule-context';

const crossfit = { activity: 'CrossFit', weekdays: [3, 1, 1], time: '19:00', durationMin: 60, effort: 'forte' };

describe('atividades por conta propria', () => {
  it('normaliza e descreve para a IA sem misturar com a rotina', () => {
    const data = { ownActivities: [crossfit], trainingTimes: [{ weekday: 1, modality: 'corrida', time: '07:00' }] };
    expect(normalizeScheduleContext(data)!.ownActivities[0].weekdays).toEqual([1, 3]);
    expect(scheduleContextForPrompt(data)!.atividadesPorContaPropria[0]).toMatchObject({ atividade: 'CrossFit', dias: ['segunda', 'quarta'], horario: '19:00' });
  });

  it('recusa entrada incompleta e nao envia nada quando vazio', () => {
    expect(normalizeScheduleContext({ ownActivities: [{ ...crossfit, time: '' }] })).toBeNull();
    expect(normalizeScheduleContext({ ownActivities: [{ ...crossfit, weekdays: [] }] })).toBeNull();
    expect(normalizeScheduleContext({ trainingTimes: [{ weekday: 1, modality: 'crossfit', time: '07:00' }] })).toBeNull();
    expect(scheduleContextForPrompt({ ownActivities: [], trainingTimes: [] })).toBeNull();
    expect(scheduleContextForPrompt(null)).toBeNull();
  });
});
