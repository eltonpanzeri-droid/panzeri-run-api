import React from 'react';
import Svg, { ClipPath, Defs, G, LinearGradient, Path, RadialGradient, Stop, Text as SvgText, TSpan, Image as SvgImage } from 'react-native-svg';
import { BRAND_SYMBOL_RATIO, BRAND_SYMBOL_URI } from './brandSymbol';
import { BODY_THEME, BODY_VIEWS_BY_SEX, BodyThemeName, BodyView, BodyViews, MuscleActivations, RUNNER_BY_SEX, levelOf, regionPath, sideValue } from './bodyMap';
import type { BodySex } from './bodySex';

// MuscleBodyMap (01/12/2026): mapa muscular do Panzeri Run, frente e costas. O desenho e' a ilustracao de referencia de Elton VETORIZADA (bodyArt.ts): contorno e regioes musculares independentes (direita e esquerda).
// Muda so' preenchimento, opacidade e brilho conforme o treino. `activations`: id da regiao (as duas laterais) ou id + '_d' / '_e' (so' um lado) -> participacao estimada 0..100 (nunca ativacao eletromiografica medida).
// Estados: 0 inativo, <=30 baixa, <=55 moderada, <=80 alta, acima disso principal (com brilho). Sem filtros de desfoque: o brilho e' um contorno largo e transparente, igual em todo aparelho.
// `showLogo` poe o simbolo oficial da marca (recolorido, nunca redesenhado) no topo.
function Figure({ views, view, activations, theme, gradientPrefix }: { views: BodyViews; view: BodyView; activations: MuscleActivations; theme: BodyThemeName; gradientPrefix: string }) {
  const t = BODY_THEME[theme];
  const { outline, regions } = views[view];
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

export function MuscleBodyMap({ activations, theme = 'dark', width, showLogo = false, idPrefix = 'mmap', sex = 'male' }: { activations: MuscleActivations; theme?: BodyThemeName; width: number; showLogo?: boolean; idPrefix?: string; sex?: BodySex }) {
  const t = BODY_THEME[theme];
  const views = BODY_VIEWS_BY_SEX[sex];
  if (!views) return null; // sem arte para esse sexo: nao mostra corpo de outro sexo
  const viewHeight = showLogo ? 590 : 556;
  const top = showLogo ? 52 : 14;
  return (
    <Svg width={width} height={(width * viewHeight) / 460} viewBox={`0 0 460 ${viewHeight}`} accessibilityLabel="Corpo de frente e de costas com os músculos trabalhados em destaque">
      <Defs>
        <LinearGradient id={`${idPrefix}-body`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={t.bodyTop} /><Stop offset="1" stopColor={t.bodyBottom} /></LinearGradient>
        <ClipPath id={`${idPrefix}-clip-front`}><Path d={views.front.outline} /></ClipPath>
        <ClipPath id={`${idPrefix}-clip-back`}><Path d={views.back.outline} /></ClipPath>
        <RadialGradient id={`${idPrefix}-lime`} cx="0.4" cy="0.35" r="0.8"><Stop offset="0" stopColor="#B1F700" /><Stop offset="0.45" stopColor={t.lime} /><Stop offset="1" stopColor={t.limeDeep} /></RadialGradient>
      </Defs>
      {showLogo ? (
        <>
          <SvgImage x={150} y={11} width={31 * BRAND_SYMBOL_RATIO} height={31} href={{ uri: BRAND_SYMBOL_URI }} />
          <SvgText x={198} y={34} fontWeight="800" fontStyle="italic" fontSize={22} fill="#FFFFFF">PANZERI <TSpan fill={t.lime}>RUN</TSpan></SvgText>
        </>
      ) : null}
      <G transform={`translate(10,${top})`}><Figure views={views} view="front" activations={activations} theme={theme} gradientPrefix={idPrefix} /></G>
      <G transform={`translate(250,${top})`}><Figure views={views} view="back" activations={activations} theme={theme} gradientPrefix={idPrefix} /></G>
    </Svg>
  );
}

// Corredor (cartao do Fortalecimento para corredores): a ilustracao de Elton vetorizada. Contorno e corpo translucido; os musculos acesos em verde-limao, com brilho em camada.
export function RunnerFigure({ theme, width, sex = 'male' }: { theme: BodyThemeName; width: number; sex?: BodySex }) {
  const t = BODY_THEME[theme];
  const art = RUNNER_BY_SEX[sex];
  if (!art) return null; // sem arte para esse sexo: nao mostra figura de outro sexo
  const height = (width * art.view.height) / art.view.width;
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${art.view.width} ${art.view.height}`} accessibilityLabel="Corredor em plena passada com os músculos das pernas e do tronco em destaque">
      <Defs>
        <LinearGradient id="runner-body" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={t.bodyTop} /><Stop offset="1" stopColor={t.bodyBottom} /></LinearGradient>
        <RadialGradient id="runner-lime" cx="0.4" cy="0.35" r="0.8"><Stop offset="0" stopColor="#B1F700" /><Stop offset="0.45" stopColor={t.lime} /><Stop offset="1" stopColor={t.limeDeep} /></RadialGradient>
        <ClipPath id="runner-clip"><Path d={art.outline} clipRule="evenodd" /></ClipPath>
      </Defs>
      <Path d={art.outline} fill="none" stroke={t.edge} strokeOpacity={t.edgeOpacity * 0.45} strokeWidth={5} strokeLinejoin="round" />
      <Path d={art.outline} fillRule="evenodd" fill="url(#runner-body)" fillOpacity={t.bodyOpacity + 0.1} stroke={t.edge} strokeOpacity={t.edgeOpacity} strokeWidth={1.4} strokeLinejoin="round" />
      <G clipPath="url(#runner-clip)">
        {art.regions.map((d, i) => <Path key={`g${i}`} d={d} fill="none" stroke={t.glow} strokeOpacity={0.28} strokeWidth={5} strokeLinejoin="round" />)}
        {art.regions.map((d, i) => <Path key={`l${i}`} d={d} fill="url(#runner-lime)" fillOpacity={0.95} stroke={t.lime} strokeWidth={0.8} strokeLinejoin="round" />)}
      </G>
    </Svg>
  );
}
