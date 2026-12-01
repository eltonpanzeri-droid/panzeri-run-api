import { BODY_GROUPS, BodyGroup, groupParticipation } from './bodyMap';

// Mapa muscular em CAMADAS (01/12/2026): imagem-base + uma camada transparente por musculo, feitas a partir das ilustracoes de Elton. Funcoes puras (testaveis fora do celular).
// Intensidade = estimativa pela quantidade de exercicios que tocam o grupo (nunca eletromiografia); vira opacidade da camada. So' musculos que existem nas camadas e que a biblioteca de exercicios conhece.
export const FRONT_LAYERS = ['chest', 'deltoid', 'biceps', 'forearm', 'abdominals', 'obliques', 'adductors', 'rectus_femoris', 'vastus_lateral', 'vastus_medial', 'tibialis_anterior'] as const;
export const BACK_LAYERS = ['trapezius', 'posterior_deltoid', 'latissimus', 'triceps', 'erectors', 'glutes', 'hamstrings', 'gastrocnemius', 'soleus'] as const;

// grupo muscular do Panzeri Run -> camadas que ele acende. O antebraco nao tem grupo na biblioteca de exercicios: nunca acende (nao inventamos musculo).
export const LAYERS_BY_GROUP: Record<BodyGroup, { front: readonly string[]; back: readonly string[] }> = {
  peito: { front: ['chest'], back: [] },
  costas: { front: [], back: ['trapezius', 'latissimus'] },
  ombros: { front: ['deltoid'], back: ['posterior_deltoid'] },
  biceps: { front: ['biceps'], back: [] },
  triceps: { front: [], back: ['triceps'] },
  core: { front: ['abdominals', 'obliques'], back: ['erectors'] },
  quadril: { front: ['adductors'], back: [] },
  gluteos: { front: [], back: ['glutes'] },
  quadriceps: { front: ['rectus_femoris', 'vastus_lateral', 'vastus_medial'], back: [] },
  posterior: { front: [], back: ['hamstrings'] },
  panturrilha: { front: ['tibialis_anterior'], back: ['gastrocnemius', 'soleus'] },
};

// participacao (30/55/80/100) -> opacidade da camada
export const OPACITY_BY_PARTICIPATION: Record<number, number> = { 30: 0.4, 55: 0.62, 80: 0.85, 100: 1 };

export function layerOpacities(counts: Partial<Record<BodyGroup, number>>): { front: Record<string, number>; back: Record<string, number> } {
  const byGroup = groupParticipation(counts);
  const out = { front: {} as Record<string, number>, back: {} as Record<string, number> };
  for (const group of BODY_GROUPS) {
    const value = byGroup[group];
    if (!value) continue;
    const opacity = OPACITY_BY_PARTICIPATION[value] ?? 1;
    for (const view of ['front', 'back'] as const) {
      for (const id of LAYERS_BY_GROUP[group][view]) out[view][id] = Math.max(out[view][id] ?? 0, opacity);
    }
  }
  return out;
}

// proporcao de cada vista (largura / altura) das imagens do pacote
export const BODY_VIEW_ASPECT = 320 / 805;
export const RUNNER_ASPECT = 950 / 1075;
