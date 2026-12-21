import { runningExperienceText } from '../src/me/running-experience-label';

describe('runningExperienceText', () => {
  it('troca o codigo pela frase escolhida pela aluna', () => {
    expect(runningExperienceText('currently_lt_6m')).toBe('Corro atualmente, comecei há menos de 6 meses.');
    expect(runningExperienceText('currently_lt_3m')).toBe('Corro atualmente, comecei há menos de 3 meses.');
    expect(runningExperienceText('currently_lt_1y')).toBe('Corro atualmente, comecei há menos de 1 ano.');
    expect(runningExperienceText('currently_gt_1y')).toBe('Corro atualmente, comecei há mais de 1 ano.');
  });
  it('mantem o texto que ja vem legivel e nao quebra com vazio', () => {
    expect(runningExperienceText('Nunca tentei correr.')).toBe('Nunca tentei correr.');
    expect(runningExperienceText(undefined)).toBe('');
    expect(runningExperienceText(null)).toBe('');
  });
});
