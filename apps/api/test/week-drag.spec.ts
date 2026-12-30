import { setAppScrollLocked, subscribeAppScrollLocked } from '../../mobile/src/appScroll';
import { canMoveTo, dayAtY } from '../../mobile/src/weekDrag';
import { declaredExecutionDay, sessionWeekday } from '../src/activity-execution/executed-date-move';

const base = { currentIso: '2026-12-04', weekStartIso: '2026-11-30', todayIso: '2026-12-04' };

describe('arrastar treino entre os dias', () => {
  it('treino feito na sexta pode ir para quinta (dia que ja passou), nunca para o futuro nem para outra semana', () => {
    expect(canMoveTo({ ...base, targetIso: '2026-12-03', done: true })).toBe(true);
    expect(canMoveTo({ ...base, targetIso: '2026-12-05', done: true })).toBe(false);
    expect(canMoveTo({ ...base, targetIso: '2026-11-29', done: true })).toBe(false);
    expect(canMoveTo({ ...base, targetIso: '2026-12-04', done: true })).toBe(false);
    expect(canMoveTo({ ...base, targetIso: '2026-12-05', done: false })).toBe(true);
  });

  it('acha o dia debaixo do dedo', () => {
    const rects = [{ iso: '2026-12-03', top: 100, height: 200 }, { iso: '2026-12-04', top: 300, height: 200 }];
    expect(dayAtY(rects, 150)).toBe('2026-12-03');
    expect(dayAtY(rects, 300)).toBe('2026-12-04');
    expect(dayAtY(rects, 90)).toBeNull();
  });

  it('dia da semana segue a convencao do sistema: domingo = 0', () => {
    expect(sessionWeekday(new Date('2026-12-03T00:00:00Z'))).toBe(4); // quinta
    expect(sessionWeekday(new Date('2026-12-06T00:00:00Z'))).toBe(0); // domingo
  });
});

describe('Data realizada do formulario', () => {
  const form = { status: 'done', sessionDay: '2026-12-04', today: '2026-12-04', isExtra: false };

  it('data escolhida pela aluna move o treino', () => {
    expect(declaredExecutionDay({ ...form, completedAt: '2026-12-03T12:00:00.000Z' })).toBe('2026-12-03');
  });

  it('o HOJE preenchido sozinho pelo app antigo nao move o treino', () => {
    expect(declaredExecutionDay({ ...form, sessionDay: '2026-12-03', completedAt: '2026-12-04T12:00:00.000Z' })).toBeNull();
    expect(declaredExecutionDay({ ...form, sessionDay: '2026-12-03', completedAt: '2026-12-04T12:00:00.000Z', chosen: true })).toBe('2026-12-04');
  });

  it('reenvio sem mexer na data, dia futuro, nao feito e treino extra nao movem', () => {
    expect(declaredExecutionDay({ ...form, completedAt: '2026-12-02T12:00:00.000Z', previousCompletedAt: new Date('2026-12-02T12:00:00Z') })).toBeNull();
    expect(declaredExecutionDay({ ...form, completedAt: '2026-12-05T12:00:00.000Z', chosen: true })).toBeNull();
    expect(declaredExecutionDay({ ...form, status: 'missed', completedAt: '2026-12-03T12:00:00.000Z' })).toBeNull();
    expect(declaredExecutionDay({ ...form, isExtra: true, completedAt: '2026-12-03T12:00:00.000Z' })).toBeNull();
  });
});

describe('trava da rolagem enquanto arrasta o treino', () => {
  it('avisa quem escuta so quando o estado muda e para de avisar depois de sair', () => {
    const seen: boolean[] = [];
    const stop = subscribeAppScrollLocked((locked) => seen.push(locked));
    setAppScrollLocked(true);
    setAppScrollLocked(true);
    setAppScrollLocked(false);
    stop();
    setAppScrollLocked(true);
    setAppScrollLocked(false);
    expect(seen).toEqual([true, false]);
  });
});
