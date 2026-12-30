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

  it('aceita hora cheia sem os dois pontos (caso real: aluna digitou so "14")', () => {
    expect(parseTime('14')).toBe('14:00');
    expect(parseTime('7')).toBe('07:00');
    expect(parseTime('0')).toBe('00:00');
    expect(parseTime('23')).toBe('23:00');
    expect(parseTime('24')).toBeNull();
    expect(parseTime('')).toBeNull();
    expect(parseTime('abc')).toBeNull();
    const ok = scheduleFromDraft({ own: [{ activity: 'Pilates', weekdays: [2], time: '14', duration: '60', effort: 'leve' }], times: {} }, slots);
    expect(ok.error).toBeNull();
    expect(ok.data?.ownActivities[0].time).toBe('14:00');
  });

  it('a mensagem de erro aponta a atividade e o campo que falta', () => {
    const result = scheduleFromDraft({ own: [{ activity: 'Pilates', weekdays: [2], time: '', duration: '60', effort: 'leve' }], times: {} }, slots);
    expect(result.error).toContain('Pilates');
    expect(result.error).toContain('o horário');
    expect(result.error).not.toContain('os dias');
    expect(result.error).not.toContain('o esforço');
  });
});
