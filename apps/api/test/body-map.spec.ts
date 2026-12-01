import { gymExerciseLibrary } from '../src/training-plans/gym-exercise-library';
import { BACK_SHAPES, BODY_GROUPS, BODY_HEIGHT, BODY_WIDTH, FRONT_SHAPES, LUNGE_HEAD, LUNGE_SEGMENTS, SILHOUETTE, bodySvgString, groupIntensity, lungeSvgString, mirrorPath } from '../../mobile/src/run/bodyMap';
import { GYM_EXERCISE_GROUP } from '../../mobile/src/run/gymGroups';
import { strengthShareData } from '../../mobile/src/run/strengthShare';

// 01/12/2026 — cartao da musculacao: corpo original com os musculos do treino. A tabela exercicio->grupo do aplicativo tem que ser IGUAL a biblioteca da API.
describe('tabela de grupos do aplicativo x biblioteca de exercicios', () => {
  it('todo exercicio da biblioteca esta na tabela, com o mesmo grupo (e nada sobra)', () => {
    for (const exercise of gymExerciseLibrary) expect(GYM_EXERCISE_GROUP[exercise.id]).toBe(exercise.group);
    expect(Object.keys(GYM_EXERCISE_GROUP).sort()).toEqual(gymExerciseLibrary.map((exercise) => exercise.id).sort());
  });
});

describe('desenho do corpo', () => {
  const numbers = (d: string) => (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  it('espelhar duas vezes devolve o caminho original e o eixo central fica fixo', () => {
    const d = 'M 130 92 C 146 88 165 96 167 116 L 100 84 Z';
    expect(mirrorPath(mirrorPath(d))).toBe(d);
    expect(mirrorPath('M 100 10 L 100 20')).toBe('M 100 10 L 100 20');
    expect(mirrorPath('M 130 92')).toBe('M 70 92');
  });
  it('todo grupo da biblioteca tem desenho em ao menos uma vista, e toda forma cabe na figura', () => {
    const drawn = new Set([...FRONT_SHAPES, ...BACK_SHAPES].map((shape) => shape.group));
    for (const group of BODY_GROUPS) expect(drawn.has(group)).toBe(true);
    for (const exercise of gymExerciseLibrary) expect(drawn.has(exercise.group)).toBe(true);
    for (const d of [...SILHOUETTE, ...FRONT_SHAPES.map((s) => s.d), ...BACK_SHAPES.map((s) => s.d)]) {
      const values = numbers(d.replace(/[MLCZ]/g, ' '));
      expect(values.length % 2).toBe(0);
      for (let i = 0; i < values.length; i += 2) { expect(values[i]).toBeGreaterThanOrEqual(0); expect(values[i]).toBeLessThanOrEqual(BODY_WIDTH); expect(values[i + 1]).toBeGreaterThanOrEqual(0); expect(values[i + 1]).toBeLessThanOrEqual(BODY_HEIGHT); }
    }
  });
  it('so destaca o que o treino toca: intensidade entre 0,55 e 1 e grupo sem exercicio fica de fora', () => {
    const intensity = groupIntensity({ peito: 3, triceps: 1 });
    expect(intensity.peito).toBe(1);
    expect(intensity.triceps).toBeGreaterThan(0.55);
    expect(intensity.triceps).toBeLessThan(1);
    expect(intensity.costas).toBeUndefined();
    const svg = bodySvgString({ peito: 1 });
    expect(svg).toContain('fill-opacity="1"');
    expect(svg.startsWith('<svg')).toBe(true);
  });
});

describe('strengthShareData', () => {
  const chest = gymExerciseLibrary.find((e) => e.group === 'peito')!;
  const back = gymExerciseLibrary.find((e) => e.group === 'costas')!;
  it('conta exercicios por grupo, soma series e ordena do mais trabalhado ao menos', () => {
    const data = strengthShareData([{ id: chest.id, name: chest.name, sets: 4 }, { id: chest.id, name: chest.name, sets: 3 }, { id: back.id, name: back.name, sets: 3 }]);
    expect(data.counts).toEqual({ peito: 2, costas: 1 });
    expect(data.groups).toEqual(['peito', 'costas']);
    expect(data.labels).toEqual(['Peito', 'Costas']);
    expect(data.totalSets).toBe(10);
    expect(data.exerciseCount).toBe(3);
  });
  it('exercicio sem id ou fora da biblioteca nao destaca musculo nenhum (nada e inventado)', () => {
    const data = strengthShareData([{ name: 'Exercicio livre', sets: 3 }, { id: 'nao-existe', name: 'X', sets: 2 }]);
    expect(data.groups).toEqual([]);
    expect(data.intensity).toEqual({});
    expect(data.totalSets).toBe(5);
  });
  it('series ausentes ou invalidas contam zero', () => {
    expect(strengthShareData([{ id: chest.id, name: chest.name }, { id: chest.id, name: 'b', sets: Number.NaN }]).totalSets).toBe(0);
  });
});

describe('silhueta de afundo (Fortalecimento para corredores)', () => {
  it('todo segmento cabe na figura (300 x 290) e so a perna da frente e destacada', () => {
    for (const segment of LUNGE_SEGMENTS) {
      for (const [x, y] of [segment.from, segment.to]) { expect(x - segment.width / 2).toBeGreaterThanOrEqual(0); expect(x + segment.width / 2).toBeLessThanOrEqual(300); expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThanOrEqual(290); }
    }
    expect(LUNGE_HEAD.cx + LUNGE_HEAD.r).toBeLessThanOrEqual(300);
    expect(LUNGE_SEGMENTS.filter((segment) => segment.work)).toHaveLength(2);
    expect(lungeSvgString({ theme: 'light' }).startsWith('<svg')).toBe(true);
  });
});
