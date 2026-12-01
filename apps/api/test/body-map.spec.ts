import { gymExerciseLibrary } from '../src/training-plans/gym-exercise-library';
import { BACK_OUTLINE, BACK_REGIONS, BACK_REGIONS_FEMALE, FRONT_REGIONS_FEMALE, BODY_GROUPS, BODY_HEIGHT, BODY_WIDTH, FRONT_OUTLINE, FRONT_REGIONS, GROUP_REGIONS, RUNNER_OUTLINE, RUNNER_REGIONS, RUNNER_VIEW, activationsFromCounts, bodySvgString, groupParticipation, levelOf, mirrorPath, regionActivations, regionPath, sideValue } from '../../mobile/src/run/bodyMap';
import { BODY_VIEWS_BY_SEX, RUNNER_BY_SEX } from '../../mobile/src/run/bodyMap';
import { bodySexOf } from '../../mobile/src/run/bodySex';
import { GYM_EXERCISE_GROUP } from '../../mobile/src/run/gymGroups';
import { strengthShareData } from '../../mobile/src/run/strengthShare';

// 01/12/2026 — mapa muscular: corpo original em curvas, regioes independentes (direita/esquerda), 5 estados de intensidade. A tabela exercicio->grupo do aplicativo tem que ser IGUAL a biblioteca da API.
describe('tabela de grupos do aplicativo x biblioteca de exercicios', () => {
  it('todo exercicio da biblioteca esta na tabela, com o mesmo grupo (e nada sobra)', () => {
    for (const exercise of gymExerciseLibrary) expect(GYM_EXERCISE_GROUP[exercise.id]).toBe(exercise.group);
    expect(Object.keys(GYM_EXERCISE_GROUP).sort()).toEqual(gymExerciseLibrary.map((exercise) => exercise.id).sort());
  });
});

describe('desenho do corpo', () => {
  const numbers = (d: string) => (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  const allRegions = [...FRONT_REGIONS, ...BACK_REGIONS, ...FRONT_REGIONS_FEMALE, ...BACK_REGIONS_FEMALE];
  it('espelhar duas vezes devolve o caminho original e o eixo central fica fixo', () => {
    const d = 'M 130 92 C 146 88 165 96 167 116 L 100 84 Z';
    expect(mirrorPath(mirrorPath(d))).toBe(d);
    expect(mirrorPath('M 100 10 L 100 20')).toBe('M 100 10 L 100 20');
    expect(mirrorPath('M 130 92')).toBe('M 70 92');
  });
  it('cada vista tem um contorno continuo e fechado, dentro da figura', () => {
    for (const outline of [FRONT_OUTLINE, BACK_OUTLINE, BODY_VIEWS_BY_SEX.female!.front.outline, BODY_VIEWS_BY_SEX.female!.back.outline]) {
      expect(outline.startsWith('M ')).toBe(true);
      expect(outline.endsWith('Z')).toBe(true);
      expect(outline.match(/M/g)).toHaveLength(1);
      expect((outline.match(/C/g) ?? []).length).toBeGreaterThan(100); // curvas de Bezier tracadas da ilustracao, nao poligonos
      expect(/[LlHhVv]/.test(outline)).toBe(false);
    }
  });
  it('toda regiao e todo contorno cabe na figura; ids sao unicos por vista; so ha comandos absolutos', () => {
    for (const regions of [FRONT_REGIONS, BACK_REGIONS, FRONT_REGIONS_FEMALE, BACK_REGIONS_FEMALE]) {
      const ids = regions.map((region) => region.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
    const paths = [FRONT_OUTLINE, BACK_OUTLINE, ...[BODY_VIEWS_BY_SEX.female!.front.outline, BODY_VIEWS_BY_SEX.female!.back.outline]];
    for (const region of allRegions) for (const side of ['d', 'e'] as const) { const d = regionPath(region, side); if (d) paths.push(d); }
    for (const d of paths) {
      expect(/[a-z]/.test(d)).toBe(false);
      const values = numbers(d.replace(/[MLCZ]/g, ' '));
      expect(values.length % 2).toBe(0);
      for (let i = 0; i < values.length; i += 2) {
        expect(values[i]).toBeGreaterThanOrEqual(0);
        expect(values[i]).toBeLessThanOrEqual(BODY_WIDTH);
        expect(values[i + 1]).toBeGreaterThanOrEqual(0);
        expect(values[i + 1]).toBeLessThanOrEqual(BODY_HEIGHT);
      }
    }
  });
  it('as regioes acesas na referencia existem dos dois lados; lado direito fica a direita do centro e o esquerdo a esquerda', () => {
    for (const id of ['peitoral', 'deltoide', 'biceps', 'reto_abdominal_1', 'obliquos']) {
      const region = FRONT_REGIONS.find((r) => r.id === id)!;
      expect(region.d).toBeTruthy();
      expect(region.e).toBeTruthy();
    }
    const center = (d: string) => { const v = numbers(d.replace(/[MCZ]/g, ' ')); const xs = v.filter((_, i) => i % 2 === 0); return xs.reduce((a, b) => a + b, 0) / xs.length; };
    for (const region of [...FRONT_REGIONS, ...BACK_REGIONS]) {
      if (region.d && region.e) { expect(center(region.d)).toBeGreaterThan(center(region.e)); }
    }
  });
  it('todo grupo da biblioteca acende ao menos uma regiao que existe no desenho', () => {
    const drawn = new Set(allRegions.map((region) => region.id));
    for (const region of allRegions) expect(region.d ?? region.e).toBeTruthy();
    for (const group of BODY_GROUPS) {
      expect(GROUP_REGIONS[group].length).toBeGreaterThan(0);
      for (const id of GROUP_REGIONS[group]) expect(drawn.has(id)).toBe(true);
    }
    for (const exercise of gymExerciseLibrary) expect(GROUP_REGIONS[exercise.group].length).toBeGreaterThan(0);
  });
});

describe('intensidade em 5 estados', () => {
  it('levelOf: 0 inativo, ate 30 baixa, ate 55 moderada, ate 80 alta, acima principal; invalido vira inativo', () => {
    expect([0, -5, undefined, null, Number.NaN].map((v) => levelOf(v as number))).toEqual([0, 0, 0, 0, 0]);
    expect([1, 30, 31, 55, 56, 80, 81, 100].map(levelOf)).toEqual([30, 30, 55, 55, 80, 80, 100, 100]);
  });
  it('o grupo mais trabalhado e o principal (100) e os demais seguem a proporcao', () => {
    expect(groupParticipation({ peito: 4, ombros: 3, triceps: 2, biceps: 1 })).toEqual({ peito: 100, ombros: 80, triceps: 55, biceps: 30 });
    expect(groupParticipation({})).toEqual({});
    expect(groupParticipation({ costas: 1 })).toEqual({ costas: 100 });
  });
  it('regioes: um grupo acende as suas regioes; regiao tocada por dois grupos fica com o maior valor', () => {
    const a = regionActivations({ peito: 100, quadril: 30, gluteos: 80 });
    expect(a.peitoral).toBe(100);
    expect(a.gluteo_maximo).toBe(80);
    expect(a.adutores).toBe(30);
    expect(a.isquiotibiais).toBeUndefined();
  });
  it('lateralidade: o lado especifico vence o valor geral da regiao', () => {
    const a = { peitoral: 55, peitoral_e: 100 };
    expect(sideValue(a, 'peitoral', 'd')).toBe(55);
    expect(sideValue(a, 'peitoral', 'e')).toBe(100);
    const svg = bodySvgString({ gluteo_maximo_e: 100 });
    expect(mirrorPath('M 130 92')).toBe('M 70 92');
    expect(svg).toContain('fill-opacity="1"');
    expect(svg).toContain('stroke-width="7"');
    expect((bodySvgString({ peitoral: 30 }).match(/fill-opacity="0.3"/g) ?? []).length).toBe(2);
  });
  it('so destaca o que o treino toca: nada inventado fora dos grupos da biblioteca', () => {
    const a = activationsFromCounts({ peito: 2 });
    expect(Object.keys(a)).toEqual(['peitoral']);
    expect(activationsFromCounts({})).toEqual({});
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
    expect(data.activations.peitoral).toBe(100);
    expect(data.activations.latissimo).toBe(55);
  });
  it('exercicio sem id ou fora da biblioteca nao destaca musculo nenhum (nada e inventado)', () => {
    const data = strengthShareData([{ name: 'Exercicio livre', sets: 3 }, { id: 'nao-existe', name: 'X', sets: 2 }]);
    expect(data.groups).toEqual([]);
    expect(data.activations).toEqual({});
    expect(data.totalSets).toBe(5);
  });
  it('series ausentes ou invalidas contam zero', () => {
    expect(strengthShareData([{ id: chest.id, name: chest.name }, { id: chest.id, name: 'b', sets: Number.NaN }]).totalSets).toBe(0);
  });
});

describe('silhueta do corredor (Fortalecimento para corredores)', () => {
  it('a corredora tambem cabe na figura e e um caminho fechado de curvas', () => {
    const art = RUNNER_BY_SEX.female!;
    const nums = (d: string) => (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
    for (const d of [art.outline, ...art.regions]) {
      expect(d.startsWith('M ') && d.endsWith('Z')).toBe(true);
      expect(/[a-z]/.test(d)).toBe(false);
      const values = nums(d.replace(/[MCZ]/g, ' '));
      for (let i = 0; i < values.length; i += 2) {
        expect(values[i]).toBeGreaterThanOrEqual(0);
        expect(values[i]).toBeLessThanOrEqual(art.view.width);
        expect(values[i + 1]).toBeGreaterThanOrEqual(0);
        expect(values[i + 1]).toBeLessThanOrEqual(art.view.height);
      }
    }
  });
  const numbers = (d: string) => (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  it('contorno e musculos sao caminhos fechados de curvas, dentro da figura, sem comandos relativos', () => {
    expect(RUNNER_REGIONS.length).toBeGreaterThanOrEqual(10);
    expect((RUNNER_OUTLINE.match(/C/g) ?? []).length).toBeGreaterThan(80);
    for (const d of [RUNNER_OUTLINE, ...RUNNER_REGIONS]) {
      expect(d.startsWith('M ')).toBe(true);
      expect(d.endsWith('Z')).toBe(true);
      expect(/[a-z]/.test(d)).toBe(false);
      expect(/L/.test(d)).toBe(false);
      const values = numbers(d.replace(/[MCZ]/g, ' '));
      expect(values.length % 2).toBe(0);
      for (let i = 0; i < values.length; i += 2) {
        expect(values[i]).toBeGreaterThanOrEqual(0);
        expect(values[i]).toBeLessThanOrEqual(RUNNER_VIEW.width);
        expect(values[i + 1]).toBeGreaterThanOrEqual(0);
        expect(values[i + 1]).toBeLessThanOrEqual(RUNNER_VIEW.height);
      }
    }
  });
});

describe('versao da figura por sexo', () => {
  it('bodySexOf: so "Feminino" (qualquer caixa, com espacos) vira feminina; o resto cai na masculina', () => {
    expect(['Feminino', ' feminino ', 'FEMININO'].map(bodySexOf)).toEqual(['female', 'female', 'female']);
    expect(['Masculino', 'prefiro_nao_informar', '', null, undefined, 'outro'].map((v) => bodySexOf(v as string))).toEqual(['male', 'male', 'male', 'male', 'male', 'male']);
  });
  it('as duas artes existem e sao DIFERENTES (a feminina nunca e a masculina reaproveitada)', () => {
    expect(BODY_VIEWS_BY_SEX.male).not.toBeNull();
    expect(BODY_VIEWS_BY_SEX.female).not.toBeNull();
    expect(BODY_VIEWS_BY_SEX.female!.front.outline).not.toBe(BODY_VIEWS_BY_SEX.male!.front.outline);
    expect(BODY_VIEWS_BY_SEX.female!.back.outline).not.toBe(BODY_VIEWS_BY_SEX.male!.back.outline);
    expect(RUNNER_BY_SEX.male!.outline).not.toBe(RUNNER_BY_SEX.female!.outline);
    expect(RUNNER_BY_SEX.female!.regions.length).toBeGreaterThanOrEqual(10);
  });
  it('a arte feminina tem peito, abdomen, gluteo, coxa e panturrilha; ids do abdomen seguem o padrao', () => {
    const ids = new Set([...FRONT_REGIONS_FEMALE, ...BACK_REGIONS_FEMALE].map((region) => region.id));
    for (const id of ['peitoral', 'deltoide', 'biceps', 'reto_abdominal_1', 'reto_abdominal_4', 'obliquos', 'reto_femoral', 'tibial_anterior', 'deltoide_posterior', 'latissimo', 'triceps', 'gluteo_maximo', 'isquiotibiais', 'gastrocnemio']) expect(ids.has(id)).toBe(true);
  });
});
