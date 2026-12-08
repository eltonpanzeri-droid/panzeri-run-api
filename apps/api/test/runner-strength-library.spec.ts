import { readFileSync } from 'fs';
import { join } from 'path';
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

describe('resumo enviado a IA', () => {
  it('todo exercicio tem um resumo curto', () => {
    for (const exercise of runnerStrengthExercises) {
      expect(exercise.summary.length).toBeGreaterThan(20);
      expect(exercise.summary.length).toBeLessThanOrEqual(180);
    }
  });

  it('o catalogo da semana e o do dia avulso levam o resumo', () => {
    const agent = readFileSync(join(__dirname, '../src/training-plans/prescription-agent.service.ts'), 'utf8');
    expect((agent.match(/resumo: exercise\.summary/g) ?? []).length).toBe(2);
  });
});
