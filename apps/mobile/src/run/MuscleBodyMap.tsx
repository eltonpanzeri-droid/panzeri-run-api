import React from 'react';
import Svg, { ClipPath, Defs, G, Line, LinearGradient, Path, RadialGradient, Stop, Text as SvgText, TSpan } from 'react-native-svg';
import { BACK_OUTLINE, BODY_THEME, BODY_VIEWS, BRAND_SYMBOL, BodyThemeName, BodyView, FRONT_OUTLINE, MuscleActivations, RUNNER_GROUND_Y, RUNNER_PARTS, RUNNER_SPEED_LINES, levelOf, regionPath, sideValue } from './bodyMap';

// MuscleBodyMap (01/12/2026): mapa muscular do Panzeri Run, frente e costas. O desenho e' a ilustracao de referencia de Elton VETORIZADA (bodyArt.ts): contorno e regioes musculares independentes (direita e esquerda).
// Muda so' preenchimento, opacidade e brilho conforme o treino. `activations`: id da regiao (as duas laterais) ou id + '_d' / '_e' (so' um lado) -> participacao estimada 0..100 (nunca ativacao eletromiografica medida).
// Estados: 0 inativo, <=30 baixa, <=55 moderada, <=80 alta, acima disso principal (com brilho). Sem filtros de desfoque: o brilho e' um contorno largo e transparente, igual em todo aparelho.
// `showLogo` poe o simbolo oficial da marca (recolorido, nunca redesenhado) no topo.
function Figure({ view, activations, theme, gradientPrefix }: { view: BodyView; activations: MuscleActivations; theme: BodyThemeName; gradientPrefix: string }) {
  const t = BODY_THEME[theme];
  const { outline, regions } = BODY_VIEWS[view];
  const sides = regions.flatMap((region) => (['d', 'e'] as const).flatMap((side) => {
    const d = regionPath(region, side);
    return d ? [{ key: `${region.id}_${side}`, d, level: levelOf(sideValue(activations, region.id, side)) }] : [];
  }));
  return (
    <>
      <Path d={outline} fill="none" stroke={t.edge} strokeOpacity={t.edgeOpacity * 0.45} strokeWidth={6} strokeLinejoin="round" />
      <Path d={outline} fill={`url(#${gradientPrefix}-body)`} fillOpacity={t.bodyOpacity} stroke={t.edge} strokeOpacity={t.edgeOpacity} strokeWidth={1.6} strokeLinejoin="round" />
      <G clipPath={`url(#${gradientPrefix}-clip-${view})`}>
        {sides.filter((side) => side.level === 0).map((side) => <Path key={`i${side.key}`} d={side.d} fill={t.inactive} fillOpacity={t.inactiveOpacity} stroke={t.edge} strokeOpacity={0.22} strokeWidth={0.8} strokeLinejoin="round" />)}
        {sides.filter((side) => side.level >= 80).map((side) => <Path key={`g${side.key}`} d={side.d} fill="none" stroke={t.glow} strokeOpacity={side.level === 100 ? 0.3 : 0.16} strokeWidth={side.level === 100 ? 7 : 5} strokeLinejoin="round" />)}
        {sides.filter((side) => side.level > 0).map((side) => <Path key={`l${side.key}`} d={side.d} fill={`url(#${gradientPrefix}-lime)`} fillOpacity={side.level / 100} stroke={t.lime} strokeOpacity={Math.min(1, side.level / 100 + 0.2)} strokeWidth={0.9} strokeLinejoin="round" />)}
      </G>
    </>
  );
}

export function MuscleBodyMap({ activations, theme = 'dark', width, showLogo = false, idPrefix = 'mmap' }: { activations: MuscleActivations; theme?: BodyThemeName; width: number; showLogo?: boolean; idPrefix?: string }) {
  const t = BODY_THEME[theme];
  const viewHeight = showLogo ? 590 : 556;
  const top = showLogo ? 52 : 14;
  return (
    <Svg width={width} height={(width * viewHeight) / 460} viewBox={`0 0 460 ${viewHeight}`} accessibilityLabel="Corpo de frente e de costas com os músculos trabalhados em destaque">
      <Defs>
        <LinearGradient id={`${idPrefix}-body`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={t.bodyTop} /><Stop offset="1" stopColor={t.bodyBottom} /></LinearGradient>
        <ClipPath id={`${idPrefix}-clip-front`}><Path d={FRONT_OUTLINE} /></ClipPath>
        <ClipPath id={`${idPrefix}-clip-back`}><Path d={BACK_OUTLINE} /></ClipPath>
        <RadialGradient id={`${idPrefix}-lime`} cx="0.4" cy="0.35" r="0.8"><Stop offset="0" stopColor="#E6FF8A" /><Stop offset="0.45" stopColor={t.lime} /><Stop offset="1" stopColor={t.limeDeep} /></RadialGradient>
      </Defs>
      {showLogo ? (
        <>
          <G transform="translate(150,6) scale(0.17)">{BRAND_SYMBOL.map((d) => <Path key={d} d={d} fill={t.lime} />)}</G>
          <SvgText x={198} y={34} fontWeight="800" fontStyle="italic" fontSize={22} fill="#FFFFFF">PANZERI <TSpan fill={t.lime}>RUN</TSpan></SvgText>
        </>
      ) : null}
      <G transform={`translate(10,${top})`}><Figure view="front" activations={activations} theme={theme} gradientPrefix={idPrefix} /></G>
      <G transform={`translate(250,${top})`}><Figure view="back" activations={activations} theme={theme} gradientPrefix={idPrefix} /></G>
    </Svg>
  );
}

// Corredor de lado (cartao do Fortalecimento para corredores): mesma paleta do corpo; pernas em verde-limao. Contorno por tras e preenchimento por cima, para as pecas formarem uma silhueta so.
export function RunnerFigure({ theme, width }: { theme: BodyThemeName; width: number }) {
  const t = BODY_THEME[theme];
  const height = (width * 290) / 300;
  return (
    <Svg width={width} height={height} viewBox="0 0 300 290" accessibilityLabel="Silhueta de um corredor com as pernas em destaque">
      <Defs>
        <LinearGradient id="runner-body" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={t.bodyTop} /><Stop offset="1" stopColor={t.bodyBottom} /></LinearGradient>
        <RadialGradient id="runner-lime" cx="0.4" cy="0.35" r="0.8"><Stop offset="0" stopColor="#E6FF8A" /><Stop offset="0.45" stopColor={t.lime} /><Stop offset="1" stopColor={t.limeDeep} /></RadialGradient>
      </Defs>
      {RUNNER_SPEED_LINES.map((line, i) => <Line key={`v${i}`} x1={line[0]} y1={line[1]} x2={line[2]} y2={line[3]} stroke={t.lime} strokeOpacity={0.55 - i * 0.12} strokeWidth={3} strokeLinecap="round" />)}
      <Line x1={24} y1={RUNNER_GROUND_Y} x2={282} y2={RUNNER_GROUND_Y} stroke={t.edge} strokeOpacity={0.5} strokeWidth={2} strokeLinecap="round" />
      {RUNNER_PARTS.map((p) => <Path key={`h${p.id}`} d={p.d} fill="none" stroke={t.edge} strokeOpacity={t.edgeOpacity * (p.far ? 0.3 : 0.45)} strokeWidth={6} strokeLinejoin="round" />)}
      {RUNNER_PARTS.map((p) => <Path key={`b${p.id}`} d={p.d} fill="url(#runner-body)" fillOpacity={t.bodyOpacity * (p.far ? 0.75 : 1) + 0.2} stroke={t.edge} strokeOpacity={t.edgeOpacity * (p.far ? 0.6 : 1)} strokeWidth={1.6} strokeLinejoin="round" />)}
      {RUNNER_PARTS.filter((p) => p.work).map((p) => <Path key={`g${p.id}`} d={p.d} fill="none" stroke={t.glow} strokeOpacity={p.far ? 0.12 : 0.28} strokeWidth={p.far ? 4 : 7} strokeLinejoin="round" />)}
      {RUNNER_PARTS.filter((p) => p.work).map((p) => <Path key={`l${p.id}`} d={p.d} fill="url(#runner-lime)" fillOpacity={p.far ? 0.55 : 0.95} stroke={t.lime} strokeOpacity={p.far ? 0.6 : 1} strokeWidth={0.9} strokeLinejoin="round" />)}
    </Svg>
  );
}
