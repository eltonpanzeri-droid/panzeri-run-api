import React from 'react';
import Svg, { Circle, ClipPath, Defs, G, Line, LinearGradient, Path, RadialGradient, Stop, Text as SvgText, TSpan } from 'react-native-svg';
import { BACK_OUTLINE, BODY_THEME, BODY_VIEWS, BRAND_SYMBOL, BodyThemeName, BodyView, FRONT_OUTLINE, LUNGE_FLOOR_Y, LUNGE_HEAD, LUNGE_SEGMENTS, MuscleActivations, levelOf, regionPath, sideValue } from './bodyMap';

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

// Silhueta de afundo (cartao do Fortalecimento para corredores): mesma paleta do corpo; perna da frente em verde-limao.
export function LungeFigure({ theme, width }: { theme: BodyThemeName; width: number }) {
  const t = BODY_THEME[theme];
  const height = (width * 290) / 300;
  const body = Math.min(1, t.bodyOpacity + 0.25);
  const work = LUNGE_SEGMENTS.filter((segment) => segment.work);
  return (
    <Svg width={width} height={height} viewBox="0 0 300 290" accessibilityLabel="Silhueta de afundo com a perna da frente em destaque">
      <Line x1={20} y1={LUNGE_FLOOR_Y} x2={280} y2={LUNGE_FLOOR_Y} stroke={t.edge} strokeOpacity={0.5} strokeWidth={2} strokeLinecap="round" />
      {LUNGE_SEGMENTS.map((s, i) => <Line key={`e${i}`} x1={s.from[0]} y1={s.from[1]} x2={s.to[0]} y2={s.to[1]} stroke={t.edge} strokeOpacity={t.edgeOpacity} strokeWidth={s.width + 3} strokeLinecap="round" />)}
      <Circle cx={LUNGE_HEAD.cx} cy={LUNGE_HEAD.cy} r={LUNGE_HEAD.r + 1.5} fill={t.edge} fillOpacity={t.edgeOpacity} />
      {LUNGE_SEGMENTS.map((s, i) => <Line key={`b${i}`} x1={s.from[0]} y1={s.from[1]} x2={s.to[0]} y2={s.to[1]} stroke={t.bodyTop} strokeOpacity={body} strokeWidth={s.width} strokeLinecap="round" />)}
      <Circle cx={LUNGE_HEAD.cx} cy={LUNGE_HEAD.cy} r={LUNGE_HEAD.r} fill={t.bodyTop} fillOpacity={body} />
      {work.map((s, i) => <Line key={`g${i}`} x1={s.from[0]} y1={s.from[1]} x2={s.to[0]} y2={s.to[1]} stroke={t.glow} strokeOpacity={0.28} strokeWidth={s.width + 8} strokeLinecap="round" />)}
      {work.map((s, i) => <Line key={`l${i}`} x1={s.from[0]} y1={s.from[1]} x2={s.to[0]} y2={s.to[1]} stroke={t.lime} strokeOpacity={0.95} strokeWidth={s.width - 6} strokeLinecap="round" />)}
    </Svg>
  );
}
