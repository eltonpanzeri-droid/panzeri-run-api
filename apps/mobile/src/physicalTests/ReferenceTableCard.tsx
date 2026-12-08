import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../PtText';
import { brDateFromIso, formatIndicatorValue, INDICATOR_LABELS } from './format';
import { THRESHOLD_MARGIN_HELP } from './texts';

// Tabela de referência (08/12/2026, desenho de Elton). No celular as colunas são VO₂máx, L2/PCR e L1 e as medidas ficam nas linhas.
// Os números vêm prontos do servidor (GET /physiology/tables), os mesmos do painel do treinador.

type Cell = { value: number; estimated: boolean } | null;
export interface TableRow { id: string; label: string; vo2: Cell; speedKmh: Cell; pace: string | null; paceRange: string | null; heartRate: Cell; percentSpeed: number | null; percentHeartRate: number | null }
export interface ZoneData { id: string; label: string; speedKmh: [number, number]; paceSecondsPerKm: [number, number | null]; heartRate?: [number, number]; open?: 'fast' }
export interface ReferenceTable { id: string; kind: 'teste' | 'ajuste'; title: string; date: string; current: boolean; weightKg: number | null; note: string | null; justification: string | null; rows: TableRow[]; zones: ZoneData[] | null; chartValues: Record<string, number>; changes: Array<{ key: string; from: number; to: number }> }
export interface ReferenceTables { heightCm: number | null; zones: ZoneData[] | null; tables: ReferenceTable[] }

const MISSING = 'não coletado';
const CHANGE_LABELS: Record<string, string> = { vvo2max_kmh: 'Ritmo no VO₂máx', l1_speed_kmh: 'Ritmo no L1', l2_speed_kmh: 'Ritmo no L2' };
const decimal = (value: number) => String(Math.round(value * 10) / 10).replace('.', ',');
type Content = { text: string; estimated?: boolean };
const cell = (value: Cell, suffix = ''): Content => (value ? { text: `${decimal(value.value)}${suffix}`, estimated: value.estimated } : { text: MISSING });
const percent = (value: number | null): Content => ({ text: value == null ? MISSING : `${decimal(value)}%` });

const LINES: Array<{ label: string; of: (row: TableRow) => Content }> = [
  { label: 'ml/kg/min', of: (r) => cell(r.vo2) },
  { label: 'Velocidade (km/h)', of: (r) => cell(r.speedKmh) },
  { label: 'Pace', of: (r) => ({ text: r.pace ? r.pace.replace('/km', '') : MISSING, estimated: r.speedKmh?.estimated }) },
  { label: 'Margem de 2%', of: (r) => ({ text: r.paceRange ? r.paceRange.replace('/km', '') : '—' }) },
  { label: 'FC (bpm)', of: (r) => cell(r.heartRate) },
  { label: '% da veloc. no VO₂máx', of: (r) => percent(r.percentSpeed) },
  { label: '% da FC máxima', of: (r) => percent(r.percentHeartRate) },
];

export function ReferenceTableCard({ table, heightCm }: { table: ReferenceTable; heightCm: number | null }) {
  const facts = [
    brDateFromIso(table.date),
    table.kind === 'teste' ? `Peso: ${table.weightKg ? `${decimal(table.weightKg)} kg` : 'não informado'}` : null,
    heightCm ? `Altura: ${heightCm} cm` : null,
  ].filter(Boolean).join(' · ');
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{table.title}{table.current ? ' (em uso)' : ''}</Text>
      <Text style={styles.hint}>{facts}</Text>
      <View style={styles.row}>
        <Text style={styles.lineLabel}> </Text>
        {table.rows.map((r) => <Text key={r.id} style={styles.head}>{r.label}</Text>)}
      </View>
      {LINES.map((line) => (
        <View key={line.label} style={styles.row}>
          <Text style={styles.lineLabel}>{line.label}</Text>
          {table.rows.map((r) => {
            const content = line.of(r);
            const missing = content.text === MISSING;
            return (
              <View key={r.id} style={styles.cell}>
                <Text style={missing ? styles.missing : styles.value}>{content.text}</Text>
                {content.estimated && !missing ? <Text style={styles.estimated}>estimado</Text> : null}
              </View>
            );
          })}
        </View>
      ))}
      <Text style={styles.hint}>{THRESHOLD_MARGIN_HELP}</Text>
      {table.changes.map((c) => <Text key={c.key} style={styles.change}>{CHANGE_LABELS[c.key] ?? INDICATOR_LABELS[c.key]?.label ?? c.key}: {formatIndicatorValue(c.key, c.from, 'pace')} → {formatIndicatorValue(c.key, c.to, 'pace')}</Text>)}
      {table.justification ? <Text style={styles.hint}>Motivo: {table.justification}</Text> : null}
      {table.kind === 'ajuste' ? <Text style={styles.hint}>Os resultados originais dos seus testes continuam guardados.</Text> : null}
      {table.note ? <Text style={styles.hint}>{table.note}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 12, borderWidth: 1, borderColor: '#d6dee6', borderRadius: 10, gap: 6, backgroundColor: '#fff' },
  title: { fontSize: 15, fontWeight: '700', color: '#071827' },
  hint: { fontSize: 12, color: '#4a5560', lineHeight: 17 },
  change: { fontSize: 13, fontWeight: '700', color: '#071827' },
  row: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#e5ebf0', paddingVertical: 4 },
  lineLabel: { width: 92, fontSize: 11, color: '#4a5560' },
  head: { flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '800', color: '#071827' },
  cell: { flex: 1, alignItems: 'center' },
  value: { fontSize: 13, fontWeight: '700', color: '#071827', textAlign: 'center' },
  missing: { fontSize: 11, color: '#6b7783', textAlign: 'center' },
  estimated: { fontSize: 10, color: '#6b7783' },
});
