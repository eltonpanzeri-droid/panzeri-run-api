import React from 'react';
import Svg, { Circle, G, Line, Path } from 'react-native-svg';
import { BODY_THEME, BODY_VIEWS, BodyGroup, BodyThemeName, BodyView, LUNGE_FLOOR_Y, LUNGE_HEAD, LUNGE_SEGMENTS, SILHOUETTE } from './bodyMap';

// Desenho do corpo (frente e costas) do cartao da musculacao. Mesmas camadas do SVG de pre-visualizacao em bodyMap.ts: contorno, corpo translucido, musculos de fundo, brilho e musculos trabalhados em verde-limao.
// `intensity` = grupo -> 0..1 (so' quantos exercicios do treino tocam o grupo). Sem filtros de desfoque (nao existem no react-native-svg): o brilho e' um contorno largo e transparente.
function Figure({ view, intensity, theme }: { view: BodyView; intensity: Partial<Record<BodyGroup, number>>; theme: BodyThemeName }) {
  const t = BODY_THEME[theme];
  const { shapes, decor } = BODY_VIEWS[view];
  const lit = shapes.filter((shape) => (intensity[shape.group] ?? 0) > 0);
  const unlit = shapes.filter((shape) => !((intensity[shape.group] ?? 0) > 0));
  return (
    <>
      {SILHOUETTE.map((d, i) => <Path key={`e${i}`} d={d} fill="none" stroke={t.edge} strokeOpacity={t.edgeOpacity} strokeWidth={3} strokeLinejoin="round" />)}
      {SILHOUETTE.map((d, i) => <Path key={`b${i}`} d={d} fill={t.body} fillOpacity={t.bodyOpacity} />)}
      {decor.map((d, i) => <Path key={`d${i}`} d={d} fill={t.faint} fillOpacity={t.faintOpacity} stroke={t.edge} strokeOpacity={0.25} strokeWidth={1} />)}
      {unlit.map((shape, i) => <Path key={`u${i}`} d={shape.d} fill={t.faint} fillOpacity={t.faintOpacity} stroke={t.edge} strokeOpacity={0.25} strokeWidth={1} />)}
      {lit.map((shape, i) => <Path key={`g${i}`} d={shape.d} fill="none" stroke={t.glow} strokeOpacity={0.28 * (intensity[shape.group] ?? 0)} strokeWidth={7} strokeLinejoin="round" />)}
      {lit.map((shape, i) => <Path key={`l${i}`} d={shape.d} fill={t.lime} fillOpacity={intensity[shape.group] ?? 0} stroke={t.lime} strokeWidth={1.2} strokeLinejoin="round" />)}
    </>
  );
}

export function BodyMapSvg({ intensity, theme, width }: { intensity: Partial<Record<BodyGroup, number>>; theme: BodyThemeName; width: number }) {
  const height = (width * 540) / 460;
  return (
    <Svg width={width} height={height} viewBox="0 0 460 540" accessibilityLabel="Corpo de frente e de costas com os músculos trabalhados em destaque">
      <G transform="translate(10,10)"><Figure view="front" intensity={intensity} theme={theme} /></G>
      <G transform="translate(250,10)"><Figure view="back" intensity={intensity} theme={theme} /></G>
    </Svg>
  );
}

// Silhueta de afundo (cartao do Fortalecimento para corredores): mesma paleta do corpo; perna da frente e gluteo em verde-limao.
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
      {LUNGE_SEGMENTS.map((s, i) => <Line key={`b${i}`} x1={s.from[0]} y1={s.from[1]} x2={s.to[0]} y2={s.to[1]} stroke={t.body} strokeOpacity={body} strokeWidth={s.width} strokeLinecap="round" />)}
      <Circle cx={LUNGE_HEAD.cx} cy={LUNGE_HEAD.cy} r={LUNGE_HEAD.r} fill={t.body} fillOpacity={body} />
      {work.map((s, i) => <Line key={`g${i}`} x1={s.from[0]} y1={s.from[1]} x2={s.to[0]} y2={s.to[1]} stroke={t.glow} strokeOpacity={0.28} strokeWidth={s.width + 8} strokeLinecap="round" />)}
      {work.map((s, i) => <Line key={`l${i}`} x1={s.from[0]} y1={s.from[1]} x2={s.to[0]} y2={s.to[1]} stroke={t.lime} strokeOpacity={0.95} strokeWidth={s.width - 6} strokeLinecap="round" />)}
    </Svg>
  );
}
