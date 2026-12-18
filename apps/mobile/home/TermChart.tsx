import React, { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { Text } from '../src/PtText';
import { formatNumberBr } from '../src/formatBr';
import { HomeColors, HomeRadius, HomeSpace, HomeTypography } from './homeTheme';
import { isoToBr, maskBrDate, validateCustomRange } from './summaryPanelLogic';
import { TermPoint, axisLabel, bandPath, labelIndices, smoothPath } from './progressLogic';

export type { TermPoint };

// Padrao unico dos graficos (16/12/2026, desenho de Elton): barras, tendencias de curto, medio e longo prazo, faixa habitual que
// acompanha o tempo, escolha de periodo ou de datas e legenda com os valores. Nenhuma conta de treino aqui: tudo vem do servidor.

export interface ChartPoint {
  /** Dia (dias desde 1970, como `dayFromIso`). */
  x: number;
  value: number | null;
  planned?: number | null;
  inProgress?: boolean;
  /** Linha extra no detalhe do ponto escolhido. */
  note?: string | null;
}

type Preset = '3m' | '6m' | '1y' | 'all' | 'custom';
const PRESETS: Array<{ id: Preset; label: string; days: number | null }> = [
  { id: '3m', label: 'Últimos 3 meses', days: 91 },
  { id: '6m', label: 'Últimos 6 meses', days: 182 },
  { id: '1y', label: 'Último ano', days: 364 },
  { id: 'all', label: 'Desde o início', days: null },
  { id: 'custom', label: 'Escolher datas', days: null },
];

type SeriesId = 'planned' | 'short' | 'medium' | 'long' | 'band';
const COLORS = { short: '#f97316', medium: '#2563eb', long: '#7c3aed', band: '#8b97ad' };
const PILLS = { value: '#e6f9b8', planned: '#e2e6ee', short: '#ffe7cc', medium: '#d6e6ff', long: '#ebe0ff', band: '#e2e6ee' };

const isoOfDay = (x: number) => new Date(Math.floor(x) * 86_400_000).toISOString().slice(0, 10);

export function TermChart({ points, terms, unitWord, valueLabel, format, axisFormat, barFormat, plannedLabel, todayIso = new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 10), defaultPreset = '3m', zeroBase = true, invert = false, domain, height = 230 }: {
  points: ChartPoint[];
  terms: TermPoint[];
  /** 'semanas' (indicador semanal) ou 'registros' (por treino, por dia ou por noite). */
  unitWord: 'semanas' | 'registros';
  valueLabel: string;
  /** Valor com unidade, para a legenda. */
  format: (v: number) => string;
  /** Numero do eixo, sem unidade. */
  axisFormat?: (v: number) => string;
  /** Numero curto em cima da barra. */
  barFormat?: (v: number) => string;
  plannedLabel?: string;
  todayIso?: string;
  defaultPreset?: Preset;
  /** false para medidas em que zero nao faz sentido (frequencia cardiaca, cadencia, ritmo). */
  zeroBase?: boolean;
  /** Ritmo: o mais rapido (numero menor) fica no alto. */
  invert?: boolean;
  /** Escala fixa (notas de 1 a 5, de 1 a 10). */
  domain?: { min: number; max: number };
  height?: number;
}) {
  const [preset, setPreset] = useState<Preset>(defaultPreset);
  const [range, setRange] = useState<{ from: string | null; to: string | null }>({ from: null, to: null });
  const [fromText, setFromText] = useState('');
  const [toText, setToText] = useState('');
  const [dateError, setDateError] = useState<string | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [show, setShow] = useState<Record<SeriesId, boolean>>({ planned: true, short: true, medium: true, long: true, band: true });
  const [width, setWidth] = useState(300);

  const axis = axisFormat ?? ((v: number) => formatNumberBr(Math.round(v * 10) / 10));
  const bar = barFormat ?? axis;
  const sorted = [...points].sort((a, b) => a.x - b.x);
  const days = PRESETS.find((p) => p.id === preset)!.days;
  const waitingDates = preset === 'custom' && !range.from;
  const view = preset === 'custom'
    ? (waitingDates ? [] : sorted.filter((p) => isoOfDay(p.x) >= range.from! && (!range.to || isoOfDay(p.x) <= range.to)))
    : days == null ? sorted : sorted.filter((p) => isoOfDay(p.x) > isoOfDay(Date.parse(`${todayIso}T12:00:00Z`) / 86_400_000 - days));

  function choose(next: Preset) {
    setPreset(next);
    setSelected(null);
    setDateError(null);
  }

  function applyDates() {
    const result = validateCustomRange(fromText, toText, todayIso);
    if (!result.ok) { setDateError(result.error); return; }
    setDateError(null);
    setSelected(null);
    setRange(result.range);
  }

  const byDay = new Map(terms.map((t) => [Date.parse(t.timestamp) / 86_400_000, t] as const));
  const term = view.map((p) => (p.inProgress ? null : byDay.get(p.x) ?? null));

  // A legenda mostra o ponto tocado; sem toque, o ultimo ponto completo com valor.
  let focus = selected != null && selected < view.length ? selected : -1;
  if (focus < 0) focus = view.reduce((found, p, i) => (p.value != null && !p.inProgress ? i : found), view.length - 1);
  const point = view[focus] ?? null;
  const focusTerm = term[focus] ?? null;

  const padding = { top: 20, right: 6, bottom: 24, left: 38 };
  const plotWidth = Math.max(width - padding.left - padding.right, 100);
  const plotHeight = height - padding.top - padding.bottom;
  const bottom = padding.top + plotHeight;
  const shown = [
    ...view.flatMap((p) => [p.value, show.planned ? p.planned : null]),
    ...term.flatMap((t) => (t ? [show.short ? t.short : null, show.medium ? t.medium : null, show.long ? t.long : null, show.band ? t.bandLower : null, show.band ? t.bandUpper : null] : [])),
  ].filter((v): v is number => v != null);
  const low = shown.length ? Math.min(...shown) : 0;
  const high = shown.length ? Math.max(...shown) : 1;
  const roundStep = (span: number) => {
    const rough = Math.max(span, 0.001) / 4;
    const magnitude = Math.pow(10, Math.floor(Math.log10(rough)));
    return [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= rough) ?? 10 * magnitude;
  };
  const step_ = domain ? (domain.max - domain.min <= 5 ? 1 : (domain.max - domain.min) / 3) : roundStep(zeroBase && low >= 0 ? high * 1.08 : (high - Math.min(low, zeroBase ? 0 : low)) * 1.3);
  const minValue = domain ? domain.min : zeroBase ? Math.min(0, Math.floor((low * 1.08) / step_) * step_) : Math.max(0, Math.floor((low - (high - low) * 0.25) / step_) * step_);
  const maxValue = domain ? domain.max : Math.max(minValue + step_, Math.ceil((high + Math.abs(high) * 0.08) / step_) * step_);
  const ticks = Array.from({ length: Math.min(12, Math.round((maxValue - minValue) / step_) + 1) }, (_, i) => minValue + i * step_);
  const yOf = (v: number) => {
    const ratio = (v - minValue) / (maxValue - minValue);
    return padding.top + plotHeight * (invert ? ratio : 1 - ratio);
  };
  // Base das barras: o zero quando ha valores negativos; senao, o rodape.
  const base = !invert && minValue < 0 ? yOf(0) : bottom;
  const step = plotWidth / Math.max(view.length, 1);
  const barWidth = Math.max(1.5, Math.min(step * 0.72, 28));
  const cx = (i: number) => padding.left + step * i + step / 2;
  const labels = labelIndices(view.length, plotWidth);
  const line = (values: Array<number | null | undefined>) => smoothPath(values.map((v, i) => (v == null ? null : { x: cx(i), y: yOf(v) })));
  // Notas inteiras de um digito cabem em colunas mais estreitas.
  const valueLabels = step >= (domain ? 11 : 20);
  const dense = step < 4;
  const thin = dense ? 0.6 : 1;
  const longAxis = view.length > 1 && view[view.length - 1].x - view[0].x > 400;
  const band = bandPath(term.map((t, i) => (t?.bandLower != null && t.bandUpper != null ? { x: cx(i), upper: yOf(t.bandUpper), lower: yOf(t.bandLower) } : null)).filter((p): p is { x: number; upper: number; lower: number } => p != null));
  const has = (pick: (t: TermPoint) => number | null) => term.some((t) => t != null && pick(t) != null);
  const hasPlanned = plannedLabel != null && view.some((p) => p.planned != null);
  const text = (v: number | null | undefined) => (v == null ? '—' : format(v));
  const longSize = focusTerm?.longSize ?? 28;
  // Média aritmética dos valores do período escolhido (18/12/2026, pedido de Elton). Muda com o período; as tendências acima são médias móveis em cada ponto e não mudam. A semana em andamento não entra.
  const periodValues = view.filter((p) => p.value != null && !p.inProgress).map((p) => p.value as number);
  const periodMean = periodValues.length > 0 ? periodValues.reduce((sum, v) => sum + v, 0) / periodValues.length : null;

  const rows: Array<{ id: SeriesId | 'value'; label: string; value: string; color: string; dash?: boolean }> = [{ id: 'value', label: valueLabel, value: text(point?.value), color: HomeColors.panzeriAccent }];
  if (hasPlanned) rows.push({ id: 'planned', label: plannedLabel!, value: text(point?.planned), color: HomeColors.panzeriPrimary });
  if (has((t) => t.short)) rows.push({ id: 'short', label: `Curto prazo · 3 ${unitWord}`, value: text(focusTerm?.short), color: COLORS.short, dash: true });
  if (has((t) => t.medium)) rows.push({ id: 'medium', label: `Médio prazo · 7 ${unitWord}`, value: text(focusTerm?.medium), color: COLORS.medium });
  if (has((t) => t.long)) rows.push({ id: 'long', label: `Longo prazo · ${longSize} ${unitWord}`, value: text(focusTerm?.long), color: COLORS.long, dash: true });
  if (has((t) => t.bandLower)) rows.push({ id: 'band', label: 'Sua faixa habitual', value: focusTerm?.bandLower != null && focusTerm.bandUpper != null ? `${axis(focusTerm.bandLower)} a ${format(focusTerm.bandUpper)}` : '—', color: COLORS.band });

  const position = point?.value != null && focusTerm?.bandLower != null && focusTerm.bandUpper != null
    ? point.value > focusTerm.bandUpper ? 'Acima da sua faixa habitual' : point.value < focusTerm.bandLower ? 'Abaixo da sua faixa habitual' : 'Dentro da sua faixa habitual'
    : null;

  return (
    <View style={{ gap: HomeSpace.related }}>
      <View style={styles.chips}>
        {PRESETS.map((p) => (
          <Pressable key={p.id} onPress={() => choose(p.id)} style={[styles.chip, preset === p.id && styles.chipActive]} accessibilityRole="button" accessibilityState={{ selected: preset === p.id }} accessibilityLabel={`Período do gráfico: ${p.label}`}>
            <Text style={[styles.chipText, preset === p.id && styles.chipTextActive]}>{p.label}</Text>
          </Pressable>
        ))}
      </View>

      {preset === 'custom' ? (
        <View style={{ gap: 8 }}>
          <View style={styles.dates}>
            <View style={{ flex: 1 }}>
              <Text style={styles.inputLabel}>De</Text>
              <TextInput value={fromText} onChangeText={(t) => setFromText(maskBrDate(t))} placeholder="dd/mm/aaaa" keyboardType="number-pad" maxLength={10} style={styles.input} accessibilityLabel="Data inicial do gráfico" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.inputLabel}>Até</Text>
              <TextInput value={toText} onChangeText={(t) => setToText(maskBrDate(t))} placeholder="dd/mm/aaaa" keyboardType="number-pad" maxLength={10} style={styles.input} accessibilityLabel="Data final do gráfico" />
            </View>
            <Pressable onPress={applyDates} style={styles.apply} accessibilityRole="button"><Text style={styles.applyText}>Ver</Text></Pressable>
          </View>
          {dateError ? <Text style={styles.error}>{dateError}</Text> : null}
        </View>
      ) : null}

      <View onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}>
        {view.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>{waitingDates ? 'Escolha as duas datas e toque em "Ver".' : 'Sem registros neste período. Escolha um período maior.'}</Text>
          </View>
        ) : (
          <Svg width={width} height={height}>
            {ticks.map((t) => (
              <React.Fragment key={`y-${t}`}>
                <Line x1={padding.left} x2={width - padding.right} y1={yOf(t)} y2={yOf(t)} stroke={HomeColors.divider} strokeWidth={1} />
                <SvgText x={padding.left - 5} y={yOf(t) + 3} fontSize={10} fill={HomeColors.textTertiary} textAnchor="end">{axis(t)}</SvgText>
              </React.Fragment>
            ))}
            {view.map((p, i) => (p.value == null ? null : (
              <Rect key={`b-${p.x}-${i}`} x={cx(i) - barWidth / 2} y={Math.min(yOf(p.value), base)} width={barWidth} height={Math.max(Math.abs(base - yOf(p.value)), 1)} rx={Math.min(5, barWidth / 3)}
                fill={HomeColors.panzeriAccent} opacity={dense ? 0.3 : p.inProgress ? 0.45 : selected != null && selected !== i ? 0.6 : 1} />
            )))}
            {show.band && band ? <Path d={band} fill={COLORS.band} fillOpacity={0.22} /> : null}
            {show.long ? <Path d={line(term.map((t) => t?.long))} stroke={COLORS.long} strokeWidth={2} strokeDasharray="7,3,2,3" fill="none" /> : null}
            {show.medium ? <Path d={line(term.map((t) => t?.medium))} stroke={COLORS.medium} strokeWidth={2.2 * thin} fill="none" /> : null}
            {show.short ? <Path d={line(term.map((t) => t?.short))} stroke={COLORS.short} strokeWidth={2 * thin} strokeDasharray="5,3" fill="none" /> : null}
            {show.planned && hasPlanned ? <Path d={line(view.map((p) => p.planned))} stroke={HomeColors.panzeriPrimary} strokeWidth={1.6 * thin} fill="none" /> : null}
            {show.planned && hasPlanned && valueLabels ? view.map((p, i) => (p.planned == null ? null : <Circle key={`p-${p.x}-${i}`} cx={cx(i)} cy={yOf(p.planned)} r={2.8} fill={HomeColors.panzeriPrimary} />)) : null}
            {valueLabels ? view.map((p, i) => {
              if (p.value == null) return null;
              const at = { x: cx(i), y: Math.max(Math.min(yOf(p.value), base) - 6, 10), fontSize: 10, fontWeight: 'bold' as const, textAnchor: 'middle' as const };
              const value = step >= 34 ? bar(p.value) : bar(Math.abs(p.value) >= 10 ? Math.round(p.value) : p.value);
              // Contorno branco por baixo: o numero continua legivel quando uma linha passa por cima.
              return (
                <React.Fragment key={`v-${p.x}-${i}`}>
                  <SvgText {...at} fill="#FFFFFF" stroke="#FFFFFF" strokeWidth={3}>{value}</SvgText>
                  <SvgText {...at} fill={HomeColors.textPrimary}>{value}</SvgText>
                </React.Fragment>
              );
            }) : null}
            {view.map((p, i) => (labels.has(i) ? (
              <SvgText key={`x-${p.x}-${i}`} x={Math.min(cx(i), width - 18)} y={height - 7} fontSize={10} fill={HomeColors.textTertiary} textAnchor="middle">{axisLabel(isoOfDay(p.x), longAxis)}</SvgText>
            ) : null))}
            {view.map((p, i) => (
              <Rect key={`h-${p.x}-${i}`} x={padding.left + step * i} y={padding.top} width={step} height={plotHeight} fill="transparent" onPress={() => setSelected(i)} />
            ))}
          </Svg>
        )}
      </View>

      {point ? (
        <View style={{ gap: 6 }}>
          <Text style={styles.detailTitle}>{unitWord === 'semanas' ? 'Semana de ' : ''}{isoToBr(isoOfDay(point.x))}{point.inProgress ? ' (em andamento)' : ''}</Text>
          {rows.map((row) => {
            const on = row.id === 'value' || show[row.id];
            return (
              <Pressable key={row.id} onPress={() => { if (row.id !== 'value') { const id = row.id; setShow((s) => ({ ...s, [id]: !s[id] })); } }} style={[styles.row, { opacity: on ? 1 : 0.4 }]} accessibilityRole="button" accessibilityState={{ selected: on }}>
                <View style={styles.mark}>
                  {row.id === 'value' || row.id === 'band' ? <View style={[styles.swatch, { backgroundColor: row.color, opacity: row.id === 'band' ? 0.35 : 1 }]} />
                    : row.dash ? [0, 1, 2].map((n) => <View key={n} style={[styles.dash, { backgroundColor: row.color }]} />)
                    : <View style={[styles.solid, { backgroundColor: row.color }]} />}
                </View>
                <Text style={styles.rowLabel}>{row.label}</Text>
                <View style={[styles.pill, { backgroundColor: PILLS[row.id] }]}><Text style={styles.rowValue}>{row.value}</Text></View>
              </Pressable>
            );
          })}
          {periodMean != null ? (
            <View style={styles.row} accessibilityLabel={`Média do período selecionado: ${format(periodMean)}`}>
              <View style={styles.mark}><View style={[styles.swatch, { backgroundColor: HomeColors.textTertiary, opacity: 0.6 }]} /></View>
              <Text style={styles.rowLabel}>Média do período selecionado</Text>
              <View style={[styles.pill, { backgroundColor: PILLS.band }]}><Text style={styles.rowValue}>{format(periodMean)}</Text></View>
            </View>
          ) : null}
          {position ? <Text style={styles.position}>{position}</Text> : null}
          {point.note ? <Text style={styles.hint}>{point.note}</Text> : null}
          <Text style={styles.hint}>Toque numa barra para ver outro ponto, ou num item da legenda para ocultar a linha.{has((t) => t.bandLower) ? ` A faixa mostra o seu habitual ${unitWord === 'semanas' ? 'nas 28 semanas anteriores' : 'nos 28 registros anteriores'} a cada ponto.` : ''}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: HomeRadius.small, backgroundColor: HomeColors.surfaceSecondary },
  chipActive: { backgroundColor: HomeColors.panzeriPrimary },
  chipText: { ...HomeTypography.label, color: HomeColors.textSecondary },
  chipTextActive: { color: '#FFFFFF' },
  dates: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  inputLabel: { ...HomeTypography.label, color: HomeColors.textSecondary, marginBottom: 4 },
  input: { ...HomeTypography.body, minWidth: 0, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: HomeRadius.small, paddingHorizontal: 10, paddingVertical: 8, color: HomeColors.textPrimary },
  apply: { backgroundColor: HomeColors.panzeriPrimary, borderRadius: HomeRadius.pill, paddingHorizontal: 16, paddingVertical: 10 },
  applyText: { ...HomeTypography.bodyMedium, color: '#FFFFFF' },
  error: { ...HomeTypography.tertiary, color: '#B42318' },
  empty: { minHeight: 120, alignItems: 'center', justifyContent: 'center', paddingHorizontal: HomeSpace.component },
  emptyText: { ...HomeTypography.body, color: HomeColors.textSecondary },
  detailTitle: { ...HomeTypography.bodyMedium, color: HomeColors.textPrimary },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mark: { width: 22, flexDirection: 'row', alignItems: 'center', gap: 2 },
  swatch: { width: 16, height: 12, borderRadius: 3 },
  dash: { width: 6, height: 3, borderRadius: 1 },
  solid: { width: 22, height: 3, borderRadius: 2 },
  rowLabel: { ...HomeTypography.body, color: HomeColors.textPrimary, flex: 1 },
  pill: { borderRadius: HomeRadius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  rowValue: { ...HomeTypography.bodyMedium, color: HomeColors.textPrimary },
  position: { ...HomeTypography.bodyMedium, color: HomeColors.textPrimary, backgroundColor: HomeColors.surfaceSecondary, borderRadius: HomeRadius.small, padding: 8 },
  hint: { ...HomeTypography.tertiary, color: HomeColors.textTertiary },
});
