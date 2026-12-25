import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { Text } from '../PtText';
import { ActivityDetailSegment, formatPace, paceChartData } from '../activityDetail';

// Figurinhas do grafico "feito x prescrito" (22/12/2026, ordem de Elton; exemplo dele: cabecalho com a marca, tipo do treino e distancia, estrutura, curva do ritmo sobre a faixa prescrita, blocos e faixa-alvo).
// Quatro niveis de informacao, todos em estilo de grafico: COMPLETO (o do exemplo), MEDIO, MINI e BLOCOS (barras do feito contra a faixa de cada bloco).
// Nada e' inventado: so' o que o treino tem (curva do ritmo, faixa de cada bloco, tempos). A curva e' agrupada em pontos medios so' para desenhar sem serrilhado.
const LIME = '#B1F700';
const NAVY = '#071827';
const PANEL = '#0B2A4A';
const WHITE = '#FFFFFF';
const MUTED = '#CBD5E1';
const GRID = 'rgba(203,213,225,0.28)';

export type PaceGraphLevel = 'full' | 'medium' | 'mini' | 'blocks';
export type PaceGraphData = {
  chart: ReturnType<typeof paceChartData>;
  segments: ActivityDetailSegment[];
  title: string | null;
  distanceKm: number | null;
  durationSec: number | null;
  avgPaceSec: number | null;
  avgHeartRate: number | null;
  estimated: boolean;
};

const km = (value: number | null) => (value == null ? '--' : value.toFixed(2).replace('.', ','));
const durationText = (sec: number | null) => {
  if (sec == null) return '--';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.round(sec % 60);
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
};

type Block = { label: string; startKm: number; endKm: number; fast: number | null; slow: number | null; realized: number | null; count: number };
// Blocos para os quadros: ate 4 segmentos aparecem como estao; acima disso, primeiro e ultimo ficam e o meio vira "parte principal".
function toBlocks(segments: ActivityDetailSegment[]): Block[] {
  const one = (seg: ActivityDetailSegment): Block => ({ label: seg.label, startKm: seg.startKm, endKm: seg.endKm, fast: seg.paceFastSecondsKm, slow: seg.paceSlowSecondsKm, realized: seg.realized?.paceSecondsKm ?? null, count: 1 });
  if (segments.length <= 4) return segments.map(one);
  const first = segments[0];
  const last = segments[segments.length - 1];
  const middle = segments.slice(1, -1);
  const fasts = middle.map((seg) => seg.paceFastSecondsKm).filter((v): v is number => v != null);
  const slows = middle.map((seg) => seg.paceSlowSecondsKm).filter((v): v is number => v != null);
  let dist = 0;
  let time = 0;
  for (const seg of middle) {
    if (seg.realized && seg.realized.distanceKm > 0 && seg.realized.durationSec > 0) { dist += seg.realized.distanceKm; time += seg.realized.durationSec; }
  }
  return [one(first), { label: 'Parte principal', startKm: middle[0].startKm, endKm: middle[middle.length - 1].endKm, fast: fasts.length ? Math.min(...fasts) : null, slow: slows.length ? Math.max(...slows) : null, realized: dist > 0 ? time / dist : null, count: middle.length }, one(last)];
}

// Grafico: ritmo (mais rapido no alto) sobre as faixas prescritas, com o limite dos blocos e a numeracao quando ha mais de um.
function PaceSvg({ chart, width, height, numbers, showAxis = true }: { chart: PaceGraphData['chart']; width: number; height: number; numbers: boolean; showAxis?: boolean }) {
  const real = chart.points.filter((p): p is { x: number; y: number } => p.y != null);
  if (real.length < 2) return <View style={{ width, height }} />;
  const left = showAxis ? 38 : 6;
  const right = 6;
  const top = numbers ? 24 : 10;
  const bottom = showAxis ? 20 : 8;
  const plotW = width - left - right;
  const plotH = height - top - bottom;
  // agrupa em ate ~120 pontos (media de cada grupo)
  const bucket = Math.max(1, Math.ceil(real.length / 120));
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < real.length; i += bucket) {
    const part = real.slice(i, i + bucket);
    pts.push({ x: part.reduce((s, p) => s + p.x, 0) / part.length, y: part.reduce((s, p) => s + p.y, 0) / part.length });
  }
  const ys = real.map((p) => p.y).sort((a, b) => a - b);
  let lo = ys[Math.floor(ys.length * 0.03)];
  let hi = ys[Math.min(ys.length - 1, Math.floor(ys.length * 0.97))];
  const bands = (chart.bands ?? []).filter((b) => b.yFast != null && b.ySlow != null);
  for (const b of bands) { lo = Math.min(lo, b.yFast as number); hi = Math.max(hi, b.ySlow as number); }
  const pad = Math.max(6, (hi - lo) * 0.08);
  lo -= pad; hi += pad;
  const xMin = pts[0].x;
  const xMax = pts[pts.length - 1].x;
  const sx = (x: number) => left + ((x - xMin) / Math.max(xMax - xMin, 1e-6)) * plotW;
  const sy = (y: number) => top + ((Math.min(hi, Math.max(lo, y)) - lo) / (hi - lo)) * plotH; // menor valor (mais rapido) no alto
  const path = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${sx(p.x).toFixed(1)} ${sy(p.y).toFixed(1)}`).join(' ');
  const yTicks = [lo + pad, (lo + hi) / 2, hi - pad].map((v) => Math.round(v / 5) * 5);
  const xStep = xMax - xMin > 12 ? 4 : xMax - xMin > 6 ? 2 : 1;
  const xTicks: number[] = [];
  for (let x = Math.ceil(xMin / xStep) * xStep; x <= xMax; x += xStep) xTicks.push(x);
  return (
    <Svg width={width} height={height}>
      {showAxis ? yTicks.map((v) => (
        <React.Fragment key={`y${v}`}>
          <Line x1={left} x2={left + plotW} y1={sy(v)} y2={sy(v)} stroke={GRID} strokeWidth={1} />
          <SvgText x={left - 5} y={sy(v) + 3.5} fontSize={10} fill={MUTED} textAnchor="end">{formatPace(v)}</SvgText>
        </React.Fragment>
      )) : null}
      {bands.map((b, i) => (
        <React.Fragment key={`b${i}`}>
          <Rect x={sx(b.from)} y={sy(b.yFast as number)} width={Math.max(2, sx(b.to) - sx(b.from))} height={Math.max(3, sy(b.ySlow as number) - sy(b.yFast as number))} fill={LIME} opacity={0.2} />
          <Line x1={sx(b.from)} x2={sx(b.to)} y1={sy(b.yFast as number)} y2={sy(b.yFast as number)} stroke={LIME} strokeWidth={1.2} strokeDasharray="4 3" />
          <Line x1={sx(b.from)} x2={sx(b.to)} y1={sy(b.ySlow as number)} y2={sy(b.ySlow as number)} stroke={LIME} strokeWidth={1.2} strokeDasharray="4 3" />
        </React.Fragment>
      ))}
      {(chart.boundaries ?? []).map((x) => <Line key={`bd${x}`} x1={sx(x)} x2={sx(x)} y1={top} y2={top + plotH} stroke={LIME} strokeWidth={1} strokeDasharray="3 3" opacity={0.7} />)}
      {numbers ? bands.map((b, i) => (
        <React.Fragment key={`n${i}`}>
          <Circle cx={(sx(b.from) + sx(b.to)) / 2} cy={11} r={8} fill={LIME} />
          <SvgText x={(sx(b.from) + sx(b.to)) / 2} y={14.5} fontSize={10} fontWeight="bold" fill={NAVY} textAnchor="middle">{b.shortLabel ?? String(i + 1)}</SvgText>
        </React.Fragment>
      )) : null}
      <Path d={path} stroke={WHITE} strokeWidth={2.2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      {showAxis ? xTicks.map((x) => <SvgText key={`x${x}`} x={sx(x)} y={height - 5} fontSize={10} fill={MUTED} textAnchor="middle">{x}{x === xTicks[xTicks.length - 1] ? ` ${chart.xLabel}` : ''}</SvgText>) : null}
    </Svg>
  );
}

const Brand = ({ small }: { small?: boolean }) => (
  <View style={styles.brand}>
    <Image source={require('../../assets/brand/oficial/simbolo.png')} style={small ? { width: 20, height: 18 } : { width: 30, height: 27 }} resizeMode="contain" />
    <Text style={[styles.brandText, small && { fontSize: 13 }]}>PANZERI <Text style={{ color: LIME }}>RUN</Text></Text>
  </View>
);

// A figurinha so' aparece quando o treino tem faixa prescrita e curva do ritmo (a tela decide). Com fundo: quadro azul-marinho; sem fundo: transparente com a curva e os textos com sombra.
export const PaceGraphCard = React.forwardRef<View, { level: PaceGraphLevel; clear: boolean; data: PaceGraphData }>(function PaceGraphCard({ level, clear, data }, ref) {
  const blocks = toBlocks(data.segments);
  const shadow = clear ? styles.shadow : undefined;
  const frame = [styles.card, clear ? styles.cardClear : styles.cardDark, level === 'mini' && styles.cardMini];
  const faster = blocks.map((b) => b.fast).filter((v): v is number => v != null);
  const slower = blocks.map((b) => b.slow).filter((v): v is number => v != null);
  const targetText = faster.length && slower.length ? `${formatPace(Math.min(...faster))} a ${formatPace(Math.max(...slower))} min/km` : null;
  const many = (data.chart.bands ?? []).length > 1;
  const sourceNote = data.estimated ? <Text style={[styles.note, shadow]}>Ritmo estimado pelo GPS</Text> : null;

  if (level === 'mini') {
    return (
      <View ref={ref} collapsable={false} style={frame}>
        <Brand small />
        <View style={[styles.panel, clear && styles.panelClear]}><PaceSvg chart={data.chart} width={236} height={86} numbers={false} showAxis={false} /></View>
        <View style={styles.rowBetween}>
          <Text style={[styles.miniKm, shadow]}>{km(data.distanceKm)} <Text style={styles.unit}>km</Text></Text>
          <Text style={[styles.miniPace, shadow]}>{data.avgPaceSec ? formatPace(data.avgPaceSec) : '--'} <Text style={styles.unit}>min/km</Text></Text>
        </View>
        {sourceNote}
      </View>
    );
  }

  if (level === 'blocks') {
    // barras: faixa prescrita (verde-limao, clara) com um marcador branco no ritmo feito
    const all = blocks.flatMap((b) => [b.fast, b.slow, b.realized]).filter((v): v is number => v != null);
    const lo = Math.min(...all) - 8;
    const hi = Math.max(...all) + 8;
    const BAR = 250;
    const at = (v: number) => ((hi - v) / (hi - lo)) * BAR; // mais rapido a direita
    return (
      <View ref={ref} collapsable={false} style={frame}>
        <View style={styles.rowBetween}><Brand small /><Text style={[styles.tag, shadow]}>FEITO × PRESCRITO</Text></View>
        {data.title ? <Text style={[styles.title, shadow]} numberOfLines={1}>{data.title}</Text> : null}
        {blocks.map((b) => (
          <View key={`${b.label}-${b.startKm}`} style={{ gap: 3 }}>
            <View style={styles.rowBetween}>
              <Text style={[styles.blockName, shadow]} numberOfLines={1}>{b.count > 1 ? `${b.label} (${b.count} blocos)` : b.label}</Text>
              <Text style={[styles.blockKm, shadow]}>{km(b.endKm - b.startKm)} km</Text>
            </View>
            <Svg width={BAR + 8} height={22}>
              <Rect x={4} y={9} width={BAR} height={4} rx={2} fill="rgba(203,213,225,0.28)" />
              {b.fast != null && b.slow != null ? <Rect x={4 + at(b.slow)} y={5} width={Math.max(3, at(b.fast) - at(b.slow))} height={12} rx={3} fill={LIME} opacity={0.55} /> : null}
              {b.realized != null ? <Circle cx={4 + at(b.realized)} cy={11} r={6} fill={WHITE} stroke={NAVY} strokeWidth={2} /> : null}
            </Svg>
            <Text style={[styles.blockPace, shadow]}>
              {b.realized != null ? `Feito ${formatPace(b.realized)}` : 'Sem ritmo medido'}{b.fast != null && b.slow != null ? `  ·  Prescrito ${formatPace(b.fast)}–${formatPace(b.slow)}` : ''}
            </Text>
          </View>
        ))}
        <Text style={[styles.note, shadow]}>Barra verde = faixa prescrita · bolinha = ritmo feito (min/km)</Text>
      </View>
    );
  }

  if (level === 'medium') {
    return (
      <View ref={ref} collapsable={false} style={frame}>
        <View style={styles.rowBetween}><Brand small /><Text style={[styles.tag, shadow]} numberOfLines={1}>{data.title ?? 'Treino'}</Text></View>
        <Text style={[styles.hugeKm, shadow]}>{km(data.distanceKm)} <Text style={styles.unitBig}>km</Text></Text>
        <View style={[styles.panel, clear && styles.panelClear]}><PaceSvg chart={data.chart} width={292} height={150} numbers={many} /></View>
        <View style={styles.statsRow}>
          <View><Text style={[styles.statLabel, shadow]}>TEMPO</Text><Text style={[styles.statValue, shadow]}>{durationText(data.durationSec)}</Text></View>
          <View><Text style={[styles.statLabel, shadow]}>RITMO MÉDIO</Text><Text style={[styles.statValue, shadow]}>{data.avgPaceSec ? formatPace(data.avgPaceSec) : '--'}</Text></View>
          {data.avgHeartRate ? <View><Text style={[styles.statLabel, shadow]}>FC MÉD</Text><Text style={[styles.statValue, shadow]}>{data.avgHeartRate}</Text></View> : null}
        </View>
        <Text style={[styles.note, shadow]}>Faixa verde = ritmo prescrito</Text>
        {sourceNote}
      </View>
    );
  }

  // full: igual ao exemplo de Elton
  return (
    <View ref={ref} collapsable={false} style={[frame, { width: 340 }]}>
      <View style={styles.rowBetween}><Brand /><Text style={[styles.tag, shadow]} numberOfLines={1}>{data.title ?? 'Treino'}</Text></View>
      <View style={styles.headRow}>
        <Text style={[styles.hugeKm, shadow]}>{km(data.distanceKm)} <Text style={styles.unitBig}>km</Text></Text>
        {blocks.length > 1 ? (
          <View style={styles.structureBox}>
            <Text style={styles.structureTitle}>Estrutura do treino</Text>
            <Text style={styles.structureText}>{blocks.map((b) => (b.count > 1 ? `${b.count} blocos` : `${km(b.endKm - b.startKm)} km`)).join(' + ')}</Text>
          </View>
        ) : null}
      </View>
      <View style={[styles.panel, clear && styles.panelClear]}>
        <Text style={styles.panelTitle}>Ritmo (min/km) · mais rápido no alto</Text>
        <PaceSvg chart={data.chart} width={308} height={190} numbers={many} />
      </View>
      {blocks.length > 1 ? (
        <View style={styles.blocksRow}>
          {blocks.map((b) => (
            <View key={`${b.label}-${b.startKm}`} style={styles.blockBox}>
              <Text style={styles.blockBoxTitle} numberOfLines={1}>{b.label}</Text>
              <Text style={styles.blockBoxKm}>{km(b.endKm - b.startKm)} km</Text>
              {b.realized != null ? <Text style={styles.blockBoxPace}>Feito {formatPace(b.realized)}</Text> : null}
              {b.fast != null && b.slow != null ? <Text style={styles.blockBoxPlan}>Prescrito {formatPace(b.fast)}–{formatPace(b.slow)}</Text> : null}
            </View>
          ))}
        </View>
      ) : null}
      {targetText ? (
        <View style={styles.targetBox}>
          <Text style={styles.targetLabel}>Faixa-alvo do treino</Text>
          <Text style={styles.targetValue}>{targetText}</Text>
        </View>
      ) : null}
      {sourceNote}
    </View>
  );
});

const styles = StyleSheet.create({
  card: { width: 340, borderRadius: 20, padding: 16, gap: 10 },
  cardMini: { width: 268, padding: 14 },
  cardDark: { backgroundColor: NAVY, borderWidth: 1, borderColor: '#1E3A5F' },
  cardClear: { backgroundColor: 'transparent' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  brandText: { color: WHITE, fontSize: 16, fontWeight: '800', fontStyle: 'italic', letterSpacing: 1 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  tag: { color: LIME, fontSize: 12, fontWeight: '800', letterSpacing: 0.8, flexShrink: 1, textAlign: 'right' },
  title: { color: '#E2E8F0', fontSize: 14, fontWeight: '700' },
  hugeKm: { color: WHITE, fontSize: 44, fontWeight: '800' },
  unitBig: { fontSize: 20, fontWeight: '800' },
  unit: { fontSize: 12, fontWeight: '800', color: MUTED },
  miniKm: { color: WHITE, fontSize: 24, fontWeight: '800' },
  miniPace: { color: WHITE, fontSize: 18, fontWeight: '800' },
  panel: { backgroundColor: PANEL, borderRadius: 14, padding: 6, borderWidth: 1, borderColor: LIME },
  panelClear: { backgroundColor: 'rgba(6,18,43,0.62)' },
  panelTitle: { color: MUTED, fontSize: 11, fontWeight: '700', paddingHorizontal: 6, paddingTop: 4 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  statLabel: { color: MUTED, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  statValue: { color: WHITE, fontSize: 20, fontWeight: '800' },
  note: { color: MUTED, fontSize: 10, fontWeight: '700', textAlign: 'center' },
  structureBox: { flexShrink: 1, borderWidth: 1.5, borderColor: LIME, borderRadius: 12, paddingVertical: 6, paddingHorizontal: 10, gap: 2, backgroundColor: PANEL },
  structureTitle: { color: WHITE, fontSize: 12, fontWeight: '800' },
  structureText: { color: LIME, fontSize: 13, fontWeight: '800' },
  blocksRow: { flexDirection: 'row', gap: 6 },
  blockBox: { flex: 1, borderWidth: 1.5, borderColor: '#2D5A8A', borderRadius: 10, backgroundColor: PANEL, padding: 7, gap: 1, alignItems: 'center' },
  blockBoxTitle: { color: WHITE, fontSize: 12, fontWeight: '800' },
  blockBoxKm: { color: MUTED, fontSize: 11, fontWeight: '700' },
  blockBoxPace: { color: LIME, fontSize: 12, fontWeight: '800' },
  blockBoxPlan: { color: MUTED, fontSize: 10, fontWeight: '700' },
  targetBox: { borderWidth: 1.5, borderColor: LIME, borderRadius: 12, backgroundColor: PANEL, paddingVertical: 8, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  targetLabel: { color: WHITE, fontSize: 13, fontWeight: '800' },
  targetValue: { color: LIME, fontSize: 16, fontWeight: '800' },
  blockName: { color: WHITE, fontSize: 13, fontWeight: '800', flexShrink: 1 },
  blockKm: { color: MUTED, fontSize: 12, fontWeight: '700' },
  blockPace: { color: MUTED, fontSize: 11, fontWeight: '700' },
  shadow: { textShadowColor: 'rgba(0,0,0,0.85)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
});
