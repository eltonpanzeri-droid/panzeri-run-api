import { maskTime, parseTime, scheduleFromDraft } from '../../mobile/src/scheduleContext';

const slots = [{ weekday: 1, modality: 'corrida', label: 'Segunda · Corrida' }];

describe('rascunho das atividades na tela da rotina', () => {
  it('mascara e le o horario', () => {
    expect(maskTime('1930')).toBe('19:30');
    expect(maskTime('700')).toBe('7:00');
    expect(parseTime('7:00')).toBe('07:00');
    expect(parseTime('25:00')).toBeNull();
  });

  it('horario prescrito e opcional e some com o dia; atividade incompleta avisa', () => {
    expect(scheduleFromDraft({ own: [], times: { '1:corrida': '', '3:corrida': '07:00' } }, slots).data).toEqual({ ownActivities: [], trainingTimes: [] });
    expect(scheduleFromDraft({ own: [{ activity: 'CrossFit', weekdays: [1], time: '', duration: '60', effort: 'forte' }], times: {} }, slots).error).toMatch(/horário/);
  });
});
