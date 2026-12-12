import { anyAvailableDayIsFuture, addDays, computeShouldRollToNextWeek, firstPlanGenerationOptions } from '../src/training-plans/training-plans.service';

// 12/12/2026 — aluno Dante: rotina de segunda a sabado, primeira geracao no sabado de manha criou a semana seguinte.
const monday = new Date('2026-12-07T00:00:00Z');
const saturday = new Date('2026-12-12T00:00:00Z');
const routine = [1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday }));
const rolls = (today: Date, countToday: boolean) => computeShouldRollToNextWeek({
  hasFutureDayThisWeek: anyAvailableDayIsFuture(routine, monday, countToday ? addDays(today, -1) : today),
  hasReferenceDateOverride: false, hasActivePlan: false, isPastWeeklyRelease: false,
});

describe('primeira prescricao', () => {
  it('no sabado, incluindo hoje, fica na semana corrente; sem hoje, libera a seguinte', () => {
    expect(rolls(saturday, true)).toBe(false);
    expect(rolls(saturday, false)).toBe(true);
  });

  it('inclui hoje quando o aplicativo nao pergunta; respeita o "nao"', () => {
    const saturdayMorning = new Date('2026-12-12T14:06:00Z');
    expect(firstPlanGenerationOptions(saturdayMorning)).toEqual({ firstPlan: true, allowToday: true, generateFrom: '2026-12-12' });
    expect(firstPlanGenerationOptions(saturdayMorning, false)).toEqual({ firstPlan: true, allowToday: false, generateFrom: '2026-12-13' });
  });

  it('usa o dia de Brasilia e, de domingo ao meio-dia em diante, segue a regra da semana seguinte', () => {
    expect(firstPlanGenerationOptions(new Date('2026-12-13T01:00:00Z')).generateFrom).toBe('2026-12-12');
    expect(firstPlanGenerationOptions(new Date('2026-12-13T14:59:00Z')).allowToday).toBe(true);
    expect(firstPlanGenerationOptions(new Date('2026-12-13T15:00:00Z'))).toEqual({ firstPlan: true, allowToday: false, generateFrom: null });
  });
});
