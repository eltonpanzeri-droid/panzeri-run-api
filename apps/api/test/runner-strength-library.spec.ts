import { runnerStrengthExercises } from '../src/training-plans/runner-strength-library';

describe('catalogo de fortalecimento para corredores', () => {
  it('nao repete id nem video', () => {
    const ids = runnerStrengthExercises.map((exercise) => exercise.id);
    const videos = runnerStrengthExercises.map((exercise) => exercise.videoUrl);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(videos).size).toBe(videos.length);
  });

  it('todo id cabe no limite aceito na resposta da IA (60 caracteres)', () => {
    for (const exercise of runnerStrengthExercises) expect(exercise.id.length).toBeLessThanOrEqual(60);
  });

  it('o exercicio com impacto leva o aviso de quando evitar', () => {
    expect(runnerStrengthExercises.find((exercise) => exercise.id === 'aterrissando-unilateral-saltos')?.caution).toMatch(/dor/);
  });
});
