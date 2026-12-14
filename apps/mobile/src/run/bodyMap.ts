// Mapa muscular do Panzeri Run (01/12/2026): corpo humano estilizado, ARTE ORIGINAL em curvas de Bezier, frente e costas, com regioes musculares independentes (direita e esquerda) cujo preenchimento muda conforme o treino.
// Funcao pura e dados (sem React): serve ao aplicativo, a previa visual e aos testes. O desenho e' PERMANENTE; so' preenchimento, opacidade e brilho mudam. Nenhuma IA em tempo de execucao.
// Coordenadas locais: figura de 200 x 520, centro em x=100. So' comandos ABSOLUTOS (M L C Z), para o lado esquerdo sair do direito por espelhamento exato.
// Intensidade = PARTICIPACAO ESTIMADA pelos exercicios prescritos (quantos exercicios do treino tocam o grupo), nunca ativacao eletromiografica medida.

import { BODY_ART } from './bodyArt';
import { BODY_ART_FEMALE } from './bodyArtFemale';
import { RUNNER_ART_FEMALE } from './runnerArtFemale';
import { RUNNER_ART } from './runnerArt';
import type { BodySex } from './bodySex';

export type BodyGroup = 'quadriceps' | 'posterior' | 'gluteos' | 'panturrilha' | 'quadril' | 'peito' | 'costas' | 'ombros' | 'biceps' | 'triceps' | 'core';
export const BODY_GROUPS: BodyGroup[] = ['peito', 'costas', 'ombros', 'biceps', 'triceps', 'core', 'quadril', 'gluteos', 'quadriceps', 'posterior', 'panturrilha'];
export const BODY_GROUP_LABEL: Record<BodyGroup, string> = {
  peito: 'Peito', costas: 'Costas', ombros: 'Ombros', biceps: 'Bíceps', triceps: 'Tríceps', core: 'Abdômen e core', quadril: 'Quadril', gluteos: 'Glúteos', quadriceps: 'Quadríceps', posterior: 'Posterior da coxa', panturrilha: 'Panturrilha',
};

export const BODY_WIDTH = 200;
export const BODY_HEIGHT = 524;

// espelha um caminho (so' comandos absolutos) em torno do eixo central x=100
export function mirrorPath(d: string): string {
  return d.replace(/(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g, (_match, x: string, y: string) => `${200 - Number(x)} ${y}`);
}

// ---------- Arte vetorizada (contorno e regioes) ----------
// O desenho vem da ilustracao de referencia de Elton, vetorizada (bodyArt.ts, gerado por apps/mobile/tools/body-art). Cada vista (frente e costas) tem o seu contorno e as suas regioes, direita e esquerda tracadas separadas.
export type MuscleRegion = { id: string; label: string; group: BodyGroup; d: string | null; e: string | null };
const asRegions = (list: typeof BODY_ART.front.regions): MuscleRegion[] => list.map((region) => ({ id: region.id, label: region.label, group: region.group as BodyGroup, d: region.d, e: region.e }));
export const FRONT_REGIONS: MuscleRegion[] = asRegions(BODY_ART.front.regions);
export const BACK_REGIONS: MuscleRegion[] = asRegions(BODY_ART.back.regions);
// versao FEMININA (ilustracao de Elton vetorizada): mesmas regioes onde a imagem as mostra; algumas (trapezio, eretores, soleo, antebraco) nao existem nessa arte
export const FRONT_REGIONS_FEMALE: MuscleRegion[] = asRegions(BODY_ART_FEMALE.front.regions);
export const BACK_REGIONS_FEMALE: MuscleRegion[] = asRegions(BODY_ART_FEMALE.back.regions);
export const FRONT_OUTLINE = BODY_ART.front.outline;
export const BACK_OUTLINE = BODY_ART.back.outline;
// caminho de uma regiao em um lado ('d' = direita da vista, 'e' = esquerda); null quando aquele lado nao existe no desenho
export const regionPath = (region: MuscleRegion, side: 'd' | 'e'): string | null => (side === 'd' ? region.d : region.e);

// Grupo da biblioteca de exercicios -> regioes que ele acende. 'quadril' (flexores/abdutores do quadril) acende glúteo médio e adutores.
export const GROUP_REGIONS: Record<BodyGroup, string[]> = {
  peito: ['peitoral'],
  costas: ['trapezio', 'latissimo'],
  ombros: ['deltoide', 'deltoide_posterior'],
  biceps: ['biceps'],
  triceps: ['triceps'],
  core: ['reto_abdominal_1', 'reto_abdominal_2', 'reto_abdominal_3', 'reto_abdominal_4', 'obliquos', 'eretores'],
  quadril: ['adutores'],
  gluteos: ['gluteo_maximo'],
  quadriceps: ['reto_femoral', 'vasto_lateral', 'vasto_medial'],
  posterior: ['isquiotibiais'],
  panturrilha: ['tibial_anterior', 'gastrocnemio', 'soleo'],
};

// ---------- Intensidade: 5 estados visuais ----------
export type MuscleLevel = 0 | 30 | 55 | 80 | 100; // opacidade do verde-limao em %
// valor 0..100 (participacao) -> estado visual mais proximo, por faixas
export function levelOf(value: number | undefined | null): MuscleLevel {
  if (value == null || !Number.isFinite(value) || value <= 0) return 0;
  if (value <= 30) return 30;
  if (value <= 55) return 55;
  if (value <= 80) return 80;
  return 100;
}
// ativacoes: id da regiao (as duas laterais) ou id + '_d' / '_e' (so' um lado) -> 0..100. A lateral especifica vence a geral.
export type MuscleActivations = Record<string, number | undefined>;
export const sideValue = (activations: MuscleActivations, id: string, side: 'd' | 'e'): number | undefined => activations[`${id}_${side}`] ?? activations[id];

// Contagem de exercicios por grupo -> participacao: o grupo mais trabalhado do treino e' o PRINCIPAL (100); os demais por proporcao (>=67% alto, >=34% moderado, abaixo baixo).
export function groupParticipation(counts: Partial<Record<BodyGroup, number>>): Partial<Record<BodyGroup, number>> {
  const max = Math.max(0, ...Object.values(counts).map((value) => value ?? 0));
  const out: Partial<Record<BodyGroup, number>> = {};
  if (max <= 0) return out;
  for (const group of BODY_GROUPS) {
    const count = counts[group] ?? 0;
    if (count <= 0) continue;
    const ratio = count / max;
    out[group] = ratio >= 1 ? 100 : ratio >= 0.67 ? 80 : ratio >= 0.34 ? 55 : 30;
  }
  return out;
}
// participacao por grupo -> ativacao por regiao (a regiao que mais de um grupo acende fica com o maior valor)
export function regionActivations(byGroup: Partial<Record<BodyGroup, number>>): MuscleActivations {
  const out: MuscleActivations = {};
  for (const group of BODY_GROUPS) {
    const value = byGroup[group] ?? 0;
    if (value <= 0) continue;
    for (const id of GROUP_REGIONS[group]) out[id] = Math.max(out[id] ?? 0, value);
  }
  return out;
}
// (compatibilidade com o cartao da musculacao) contagem -> ativacoes por regiao, direto
export const activationsFromCounts = (counts: Partial<Record<BodyGroup, number>>): MuscleActivations => regionActivations(groupParticipation(counts));

export const BODY_VIEWS = {
  front: { outline: FRONT_OUTLINE, regions: FRONT_REGIONS },
  back: { outline: BACK_OUTLINE, regions: BACK_REGIONS },
} as const;
export type BodyView = keyof typeof BODY_VIEWS;
export type BodyViews = typeof BODY_VIEWS;
// Arte por sexo: as duas sao ilustracoes de Elton vetorizadas. Se algum dia faltar a de um sexo (null), o cartao mostra so' o texto, nunca um corpo do outro sexo.
export const BODY_VIEWS_FEMALE: BodyViews = { front: { outline: BODY_ART_FEMALE.front.outline, regions: FRONT_REGIONS_FEMALE }, back: { outline: BODY_ART_FEMALE.back.outline, regions: BACK_REGIONS_FEMALE } };
export const BODY_VIEWS_BY_SEX: Record<BodySex, BodyViews | null> = { male: BODY_VIEWS, female: BODY_VIEWS_FEMALE };
export const regionGroupsInView = (view: BodyView): Set<BodyGroup> => new Set(BODY_VIEWS[view].regions.map((region) => region.group));

// ---------- Cores (identidade Panzeri Run) ----------
export const BODY_COLORS = { background: '#04142E', secondary: '#07365B', lime: '#B1F700', edge: '#8AC9E8', inactive: '#41617B' } as const;
export const BODY_THEME = {
  // com fundo: holograma azulado sobre azul-marinho
  dark: { bodyTop: '#4F86B8', bodyBottom: '#0E3E66', bodyOpacity: 0.42, edge: BODY_COLORS.edge, edgeOpacity: 0.9, inactive: BODY_COLORS.inactive, inactiveOpacity: 0.16, lime: BODY_COLORS.lime, limeDeep: '#132A54', glow: BODY_COLORS.lime },
  // sem fundo (figurinha sobre foto): contorno escuro para ler sobre qualquer imagem
  light: { bodyTop: '#8DB5DE', bodyBottom: '#4F7FB0', bodyOpacity: 0.6, edge: '#0B2745', edgeOpacity: 0.95, inactive: '#2A5C94', inactiveOpacity: 0.2, lime: BODY_COLORS.lime, limeDeep: '#132A54', glow: '#0B2745' },
} as const;
export type BodyThemeName = keyof typeof BODY_THEME;

// ATENCAO (14/12/2026): este desenho e a versao ANTERIOR da logo. Oficial: identidade-visual-panzeri-run/00-logo-oficial/.
// Simbolo anterior da marca (Triade Adaptativa, assets/brand/symbol-primary.svg), caminhos em viewBox 240 x 240. Recolorido, nunca redesenhado.
export const BRAND_SYMBOL: string[] = [
  'M39 28H79V83L39 101V28Z', 'M39 116L79 98V212H39V116Z', 'M100 28H140V118L100 136V28Z', 'M100 151L140 133V212H100V151Z', 'M161 28H201V96L161 114V28Z', 'M161 129L201 111V212H161V129Z',
];

// SVG completo (frente + costas) para previa e testes. `activations` por regiao (0..100). `idPrefix` evita choque de ids de gradiente quando ha varios SVGs na mesma pagina.
export function bodySvgString(activations: MuscleActivations, options: { theme?: BodyThemeName; background?: string; idPrefix?: string; showLogo?: boolean; sex?: BodySex } = {}): string {
  const t = BODY_THEME[options.theme ?? 'dark'];
  const views = BODY_VIEWS_BY_SEX[options.sex ?? 'male'] ?? BODY_VIEWS;
  const p = options.idPrefix ?? 'mb';
  const defs = `<defs><linearGradient id="${p}-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.bodyTop}"/><stop offset="1" stop-color="${t.bodyBottom}"/></linearGradient><clipPath id="${p}-clip-front"><path d="${views.front.outline}"/></clipPath><clipPath id="${p}-clip-back"><path d="${views.back.outline}"/></clipPath><radialGradient id="${p}-lime" cx="0.4" cy="0.35" r="0.8"><stop offset="0" stop-color="#B1F700"/><stop offset="0.45" stop-color="${t.lime}"/><stop offset="1" stop-color="${t.limeDeep}"/></radialGradient></defs>`;
  const layer = (name: BodyView, offsetX: number) => {
    const view = views[name];
    const draw = (cb: (d: string, level: MuscleLevel) => string) => view.regions.map((region) => (['d', 'e'] as const).map((side) => { const d = regionPath(region, side); return d ? cb(d, levelOf(sideValue(activations, region.id, side))) : ''; }).join('')).join('');
    return `<g transform="translate(${offsetX},${options.showLogo ? 52 : 14})">`
      + `<path d="${view.outline}" fill="none" stroke="${t.edge}" stroke-opacity="${t.edgeOpacity * 0.45}" stroke-width="6" stroke-linejoin="round"/>`
      + `<path d="${view.outline}" fill="url(#${p}-body)" fill-opacity="${t.bodyOpacity}" stroke="${t.edge}" stroke-opacity="${t.edgeOpacity}" stroke-width="1.6" stroke-linejoin="round"/>`
      + `<g clip-path="url(#${p}-clip-${name})">`
      + draw((d, level) => (level === 0 ? `<path d="${d}" fill="${t.inactive}" fill-opacity="${t.inactiveOpacity}" stroke="${t.edge}" stroke-opacity="0.22" stroke-width="0.8" stroke-linejoin="round"/>` : ''))
      + draw((d, level) => (level === 100 ? `<path d="${d}" fill="none" stroke="${t.glow}" stroke-opacity="0.3" stroke-width="7" stroke-linejoin="round"/>` : level >= 80 ? `<path d="${d}" fill="none" stroke="${t.glow}" stroke-opacity="0.16" stroke-width="5" stroke-linejoin="round"/>` : ''))
      + draw((d, level) => (level > 0 ? `<path d="${d}" fill="url(#${p}-lime)" fill-opacity="${level / 100}" stroke="${t.lime}" stroke-opacity="${Math.min(1, level / 100 + 0.2)}" stroke-width="0.9" stroke-linejoin="round"/>` : ''))
      + '</g></g>';
  };
  const logo = options.showLogo ? `<g transform="translate(150,6) scale(0.17)">${BRAND_SYMBOL.map((d) => `<path d="${d}" fill="${t.lime}"/>`).join('')}</g><text x="198" y="34" font-family="Arial" font-weight="800" font-style="italic" font-size="22" fill="#FFFFFF">PANZERI <tspan fill="${t.lime}">RUN</tspan></text>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 460 ${options.showLogo ? 590 : 556}" width="460" height="${options.showLogo ? 590 : 556}">${defs}${options.background ? `<rect width="460" height="600" fill="${options.background}"/>` : ''}${logo}${layer('front', 10)}${layer('back', 250)}</svg>`;
}

// ---------- CORREDOR (cartao do Fortalecimento para corredores) ----------
// A silhueta e os musculos acesos vem da ilustracao do corredor criada por Elton, VETORIZADA (runnerArt.ts, gerado por apps/mobile/tools/body-art). O desenho e' permanente; so' o brilho muda com o tema.
export const RUNNER_VIEW = { width: RUNNER_ART.width, height: RUNNER_ART.height };
export const RUNNER_OUTLINE = RUNNER_ART.outline;
export const RUNNER_REGIONS: string[] = RUNNER_ART.regions;
export type RunnerArt = { view: { width: number; height: number }; outline: string; regions: string[] };
export const RUNNER_BY_SEX: Record<BodySex, RunnerArt | null> = { male: { view: RUNNER_VIEW, outline: RUNNER_OUTLINE, regions: RUNNER_REGIONS }, female: { view: { width: RUNNER_ART_FEMALE.width, height: RUNNER_ART_FEMALE.height }, outline: RUNNER_ART_FEMALE.outline, regions: RUNNER_ART_FEMALE.regions } };
