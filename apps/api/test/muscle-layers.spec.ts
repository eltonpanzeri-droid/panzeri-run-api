import * as fs from 'fs';
import * as path from 'path';
import { BODY_GROUPS } from '../../mobile/src/run/bodyMap';
import { BACK_LAYERS, FRONT_LAYERS, LAYERS_BY_GROUP, layerOpacities } from '../../mobile/src/run/muscleLayers';

const assetsRoot = path.join(__dirname, '../../mobile/assets/muscle-maps');

describe('mapa muscular em camadas', () => {
  it('todo grupo do Panzeri Run tem entrada e so aponta para camadas que existem', () => {
    for (const group of BODY_GROUPS) {
      const entry = LAYERS_BY_GROUP[group];
      expect(entry).toBeDefined();
      for (const id of entry.front) expect(FRONT_LAYERS as readonly string[]).toContain(id);
      for (const id of entry.back) expect(BACK_LAYERS as readonly string[]).toContain(id);
      expect(entry.front.length + entry.back.length).toBeGreaterThan(0);
    }
  });
  it('os arquivos existem para os dois sexos, nas duas vistas, com base e corrida', () => {
    for (const sex of ['male', 'female']) {
      for (const id of ['base', ...FRONT_LAYERS]) expect(fs.existsSync(path.join(assetsRoot, sex, 'front', `${id}.webp`))).toBe(true);
      for (const id of ['base', ...BACK_LAYERS]) expect(fs.existsSync(path.join(assetsRoot, sex, 'back', `${id}.webp`))).toBe(true);
      for (const id of ['base', 'active']) expect(fs.existsSync(path.join(assetsRoot, sex, 'running', `${id}.webp`))).toBe(true);
    }
  });
  it('o grupo mais trabalhado fica com opacidade 1 e os outros proporcionais', () => {
    const o = layerOpacities({ peito: 4, ombros: 2, triceps: 1 });
    expect(o.front.chest).toBe(1);
    expect(o.front.deltoid).toBe(0.62);
    expect(o.back.posterior_deltoid).toBe(0.62);
    expect(o.back.triceps).toBe(0.4);
    expect(o.front.abdominals).toBeUndefined();
  });
  it('sem exercicios conhecidos nada acende e o antebraco nunca acende', () => {
    expect(layerOpacities({})).toEqual({ front: {}, back: {} });
    const all = layerOpacities(Object.fromEntries(BODY_GROUPS.map((g) => [g, 1])));
    expect(all.front.forearm).toBeUndefined();
  });
  it('grupo que acende nas duas vistas usa o maior valor por camada', () => {
    const o = layerOpacities({ core: 3, panturrilha: 1 });
    expect(o.front.abdominals).toBe(1);
    expect(o.back.erectors).toBe(1);
    expect(o.back.soleus).toBe(0.4);
  });
});
