// Corpo humano estilizado, ARTE ORIGINAL do Panzeri Run (01/12/2026), para o cartao de compartilhar da musculacao: frente e costas, corpo translucido azulado e os grupos musculares trabalhados em verde-limao.
// Funcao pura e dados (sem React), para testar e para o mesmo desenho servir ao aplicativo e a pre-visualizacoes. Cada grupo e' o mesmo da biblioteca de exercicios (gym-exercise-library.ts).
// Coordenadas locais: figura de 200 x 520, centro em x=100. So' comandos ABSOLUTOS (M L C Z), para o lado esquerdo sair do direito por espelhamento exato.

export type BodyGroup = 'quadriceps' | 'posterior' | 'gluteos' | 'panturrilha' | 'quadril' | 'peito' | 'costas' | 'ombros' | 'biceps' | 'triceps' | 'core';
export const BODY_GROUPS: BodyGroup[] = ['peito', 'costas', 'ombros', 'biceps', 'triceps', 'core', 'quadril', 'gluteos', 'quadriceps', 'posterior', 'panturrilha'];
export const BODY_GROUP_LABEL: Record<BodyGroup, string> = {
  peito: 'Peito', costas: 'Costas', ombros: 'Ombros', biceps: 'Bíceps', triceps: 'Tríceps', core: 'Abdômen e core', quadril: 'Quadril', gluteos: 'Glúteos', quadriceps: 'Quadríceps', posterior: 'Posterior da coxa', panturrilha: 'Panturrilha',
};

export const BODY_WIDTH = 200;
export const BODY_HEIGHT = 520;

// espelha um caminho (so' comandos absolutos) em torno do eixo central x=100
export function mirrorPath(d: string): string {
  return d.replace(/(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g, (_match, x: string, y: string) => `${200 - Number(x)} ${y}`);
}
const both = (d: string): string[] => [d, mirrorPath(d)];

// Silhueta: cabeca, pescoco, tronco, bracos, maos, pernas e pes (as pecas se sobrepoem de proposito: desenhadas juntas formam um corpo so').
const head = 'M 100 12 C 113 12 121 23 121 36 C 121 50 112 60 100 60 C 88 60 79 50 79 36 C 79 23 87 12 100 12 Z';
const neck = 'M 90 56 L 110 56 L 114 80 L 86 80 Z';
const torso = 'M 52 96 C 56 82 80 78 90 76 L 110 76 C 120 78 144 82 148 96 C 150 124 142 150 134 180 C 130 196 128 206 128 216 C 130 232 138 244 138 260 L 62 260 C 62 244 70 232 72 216 C 72 206 70 196 66 180 C 58 150 50 124 52 96 Z';
const upperArm = 'M 146 90 C 162 92 172 108 172 130 C 172 152 168 170 164 186 L 143 186 C 146 154 148 126 142 102 Z';
const foreArm = 'M 164 184 C 170 200 174 224 176 250 L 156 254 C 152 230 146 206 143 184 Z';
const hand = 'M 156 252 L 176 248 C 182 262 182 276 175 286 C 165 290 157 278 156 252 Z';
const thigh = 'M 101 250 C 126 246 144 260 142 296 C 140 326 137 346 131 366 L 106 366 C 104 326 101 288 101 250 Z';
const lowerLeg = 'M 106 362 L 131 362 C 134 402 129 446 125 492 L 110 492 C 108 446 105 402 106 362 Z';
const foot = 'M 110 488 L 125 488 C 129 500 133 508 131 514 L 108 514 C 106 506 108 496 110 488 Z';
export const SILHOUETTE: string[] = [head, neck, torso, ...both(upperArm), ...both(foreArm), ...both(hand), ...both(thigh), ...both(lowerLeg), ...both(foot)];

export type BodyShape = { group: BodyGroup; d: string };
const shapes = (group: BodyGroup, ...paths: string[]): BodyShape[] => paths.map((d) => ({ group, d }));

// FRENTE
const pec = 'M 101 100 C 118 95 140 99 142 117 C 142 132 127 141 112 139 C 103 137 101 122 101 100 Z';
const absRow = (top: number, bottom: number, outer: number): string => `M 101 ${top} L ${outer} ${top + 1} L ${outer} ${bottom} L 101 ${bottom} Z`;
const absBlocks = [absRow(146, 162, 119), absRow(166, 182, 120), absRow(186, 202, 120), 'M 101 206 L 119 206 L 115 230 L 101 232 Z'];
const oblique = 'M 124 148 C 133 164 133 194 126 218 L 122 208 C 125 184 125 166 124 148 Z';
const frontDelt = 'M 130 92 C 146 88 165 96 167 116 C 167 130 157 138 150 133 C 143 122 137 105 130 92 Z';
const bicepsFront = 'M 150 142 C 160 140 167 152 165 176 C 163 184 153 184 149 179 C 149 160 146 150 150 142 Z';
const hipFront = 'M 128 244 C 139 248 143 262 141 274 C 135 268 129 258 128 244 Z';
const quadFront = 'M 104 258 C 123 254 138 268 138 296 C 136 322 132 340 126 354 C 115 354 108 348 106 328 C 104 302 104 280 104 258 Z';
const shin = 'M 111 370 C 121 370 126 376 126 396 C 126 426 122 446 120 466 L 113 466 C 111 436 109 406 111 370 Z';
// so' enfeite (nunca destacado): da' ar de corpo musculoso ao fundo azulado
const foreArmFront = 'M 160 192 C 168 206 171 226 172 246 L 160 248 C 155 230 150 210 148 192 Z';
const trapFront = 'M 90 78 L 100 84 L 98 98 L 83 93 Z';

export const FRONT_SHAPES: BodyShape[] = [
  ...shapes('peito', ...both(pec)),
  ...shapes('core', ...absBlocks, ...absBlocks.map(mirrorPath), ...both(oblique)),
  ...shapes('ombros', ...both(frontDelt)),
  ...shapes('biceps', ...both(bicepsFront)),
  ...shapes('quadril', ...both(hipFront)),
  ...shapes('quadriceps', ...both(quadFront)),
  ...shapes('panturrilha', ...both(shin)),
];
export const FRONT_DECOR: string[] = [...both(foreArmFront), ...both(trapFront)];

// COSTAS
const trap = 'M 92 78 L 108 78 C 124 84 136 92 130 102 C 120 108 108 114 100 130 C 92 114 80 108 70 102 C 64 92 76 84 92 78 Z';
const lat = 'M 132 112 C 141 128 139 168 124 200 C 115 200 108 190 106 168 C 112 146 126 132 132 112 Z';
const rearDelt = frontDelt;
const tricepsBack = 'M 150 104 C 162 104 169 118 167 148 C 165 164 155 168 148 162 C 146 142 146 120 150 104 Z';
const lumbar = 'M 92 200 L 108 200 L 112 236 L 88 236 Z';
const glute = 'M 101 236 C 124 228 144 238 142 264 C 138 282 112 282 101 266 Z';
const hamstring = 'M 104 286 C 123 284 138 296 136 324 C 134 344 130 354 124 358 C 114 358 109 346 107 326 C 105 310 104 296 104 286 Z';
const calf = 'M 109 368 C 126 366 134 380 132 404 C 130 428 126 444 122 458 C 114 444 109 418 107 394 C 107 382 107 374 109 368 Z';
const foreArmBack = foreArmFront;

export const BACK_SHAPES: BodyShape[] = [
  ...shapes('costas', trap, ...both(lat)),
  ...shapes('ombros', ...both(rearDelt)),
  ...shapes('triceps', ...both(tricepsBack)),
  ...shapes('core', lumbar),
  ...shapes('gluteos', ...both(glute)),
  ...shapes('posterior', ...both(hamstring)),
  ...shapes('panturrilha', ...both(calf)),
];
export const BACK_DECOR: string[] = [...both(foreArmBack)];

export const BODY_VIEWS = {
  front: { shapes: FRONT_SHAPES, decor: FRONT_DECOR },
  back: { shapes: BACK_SHAPES, decor: BACK_DECOR },
} as const;
export type BodyView = keyof typeof BODY_VIEWS;

// Grupos que aparecem em cada vista (para a legenda do cartao dizer so' o que se ve).
export const groupsInView = (shapesOfView: BodyShape[]): Set<BodyGroup> => new Set(shapesOfView.map((shape) => shape.group));

// Intensidade 0.55 (aparece 1 vez) a 1 (mais exercicios do grupo): so' conta quantos exercicios da sessao tocam cada grupo, nunca "carga" nem juizo de treino.
export function groupIntensity(counts: Partial<Record<BodyGroup, number>>): Partial<Record<BodyGroup, number>> {
  const max = Math.max(1, ...Object.values(counts).map((value) => value ?? 0));
  const out: Partial<Record<BodyGroup, number>> = {};
  for (const group of BODY_GROUPS) {
    const count = counts[group] ?? 0;
    if (count > 0) out[group] = 0.55 + 0.45 * (count / max);
  }
  return out;
}

// Cores do cartao: 'dark' = com fundo azul-marinho; 'light' = sem fundo (figurinha), com contorno mais forte para ler sobre qualquer foto.
export const BODY_THEME = {
  dark: { body: '#5B86B4', bodyOpacity: 0.34, edge: '#9CC3EE', edgeOpacity: 0.85, faint: '#1B3F6B', faintOpacity: 0.55, lime: '#B8F23A', glow: '#B8F23A' },
  light: { body: '#7DA6D3', bodyOpacity: 0.55, edge: '#0B2745', edgeOpacity: 0.9, faint: '#2A5C94', faintOpacity: 0.5, lime: '#B8F23A', glow: '#0B2745' },
} as const;
export type BodyThemeName = keyof typeof BODY_THEME;

// Simbolo oficial da marca (Triade Adaptativa, assets/brand/symbol-primary.svg), caminhos em viewBox 240 x 240.
export const BRAND_SYMBOL: string[] = [
  'M39 28H79V83L39 101V28Z', 'M39 116L79 98V212H39V116Z', 'M100 28H140V118L100 136V28Z', 'M100 151L140 133V212H100V151Z', 'M161 28H201V96L161 114V28Z', 'M161 129L201 111V212H161V129Z',
];

// SVG completo (frente + costas) para pre-visualizacao e testes. `intensity` = grupo -> 0..1.
export function bodySvgString(intensity: Partial<Record<BodyGroup, number>>, options: { theme?: BodyThemeName; background?: string } = {}): string {
  const t = BODY_THEME[options.theme ?? 'dark'];
  const layer = (name: BodyView, offsetX: number) => {
    const view = BODY_VIEWS[name];
    const lit = view.shapes.filter((shape) => (intensity[shape.group] ?? 0) > 0);
    const unlit = view.shapes.filter((shape) => !((intensity[shape.group] ?? 0) > 0));
    return `<g transform="translate(${offsetX},20)">`
      + SILHOUETTE.map((d) => `<path d="${d}" fill="none" stroke="${t.edge}" stroke-opacity="${t.edgeOpacity}" stroke-width="3" stroke-linejoin="round"/>`).join('')
      + SILHOUETTE.map((d) => `<path d="${d}" fill="${t.body}" fill-opacity="${t.bodyOpacity}"/>`).join('')
      + [...view.decor.map((d) => ({ d })), ...unlit].map((shape) => `<path d="${shape.d}" fill="${t.faint}" fill-opacity="${t.faintOpacity}" stroke="${t.edge}" stroke-opacity="0.25" stroke-width="1"/>`).join('')
      + lit.map((shape) => `<path d="${shape.d}" fill="none" stroke="${t.glow}" stroke-opacity="${0.28 * (intensity[shape.group] ?? 0)}" stroke-width="7" stroke-linejoin="round"/>`).join('')
      + lit.map((shape) => `<path d="${shape.d}" fill="${t.lime}" fill-opacity="${intensity[shape.group] ?? 0}" stroke="${t.lime}" stroke-width="1.2" stroke-linejoin="round"/>`).join('')
      + '</g>';
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 460 560" width="460" height="560">${options.background ? `<rect width="460" height="560" fill="${options.background}"/>` : ''}${layer('front', 10)}${layer('back', 250)}</svg>`;
}

// AFUNDO (cartao do Fortalecimento para corredores, 01/12/2026): silhueta de lado, ARTE ORIGINAL feita de segmentos com ponta redonda. `work` = perna da frente e gluteo, que ficam em verde-limao.
// viewBox 0 0 300 290. Dados puros; o aplicativo e a pre-visualizacao desenham do mesmo jeito.
export type LungeSegment = { from: [number, number]; to: [number, number]; width: number; work: boolean };
export const LUNGE_HEAD = { cx: 152, cy: 46, r: 21 };
export const LUNGE_FLOOR_Y = 268;
export const LUNGE_SEGMENTS: LungeSegment[] = [
  { from: [152, 84], to: [148, 156], width: 34, work: false }, // tronco
  { from: [152, 96], to: [182, 126], width: 17, work: false }, // braco
  { from: [182, 126], to: [152, 152], width: 15, work: false }, // antebraco (mao no quadril)
  { from: [148, 160], to: [212, 182], width: 32, work: true }, // coxa da frente
  { from: [212, 182], to: [208, 246], width: 22, work: true }, // canela da frente
  { from: [208, 246], to: [238, 252], width: 14, work: false }, // pe da frente
  { from: [146, 160], to: [104, 238], width: 28, work: false }, // coxa de tras
  { from: [104, 238], to: [58, 232], width: 19, work: false }, // canela de tras
  { from: [58, 232], to: [46, 256], width: 13, work: false }, // pe de tras (ponta no chao)
];

export function lungeSvgString(options: { theme?: BodyThemeName; background?: string } = {}): string {
  const t = BODY_THEME[options.theme ?? 'dark'];
  const line = (s: LungeSegment, color: string, opacity: number, extra = 0) => `<line x1="${s.from[0]}" y1="${s.from[1]}" x2="${s.to[0]}" y2="${s.to[1]}" stroke="${color}" stroke-opacity="${opacity}" stroke-width="${s.width + extra}" stroke-linecap="round"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 290" width="300" height="290">${options.background ? `<rect width="300" height="290" fill="${options.background}"/>` : ''}`
    + `<line x1="20" y1="${LUNGE_FLOOR_Y}" x2="280" y2="${LUNGE_FLOOR_Y}" stroke="${t.edge}" stroke-opacity="0.5" stroke-width="2" stroke-linecap="round"/>`
    + LUNGE_SEGMENTS.map((s) => line(s, t.edge, t.edgeOpacity, 3)).join('')
    + `<circle cx="${LUNGE_HEAD.cx}" cy="${LUNGE_HEAD.cy}" r="${LUNGE_HEAD.r + 1.5}" fill="${t.edge}" fill-opacity="${t.edgeOpacity}"/>`
    + LUNGE_SEGMENTS.map((s) => line(s, t.body, Math.min(1, t.bodyOpacity + 0.25))).join('')
    + `<circle cx="${LUNGE_HEAD.cx}" cy="${LUNGE_HEAD.cy}" r="${LUNGE_HEAD.r}" fill="${t.body}" fill-opacity="${Math.min(1, t.bodyOpacity + 0.25)}"/>`
    + LUNGE_SEGMENTS.filter((s) => s.work).map((s) => line(s, t.glow, 0.28, 8)).join('')
    + LUNGE_SEGMENTS.filter((s) => s.work).map((s) => line(s, t.lime, 0.95, -6)).join('')
    + '</svg>';
}
