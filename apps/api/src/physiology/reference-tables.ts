// Tabelas de referência fisiológica (08/12/2026, desenho de Elton). Funções PURAS: só organizam o que já foi medido, informado,
// estimado ou ajustado. Painel e celular leem daqui, para mostrarem os mesmos números. Valor ausente continua ausente ("não coletado").
import { formatPaceSeconds, kmhToPaceSeconds, zonesFrom, type Zone } from './physiology-models';

// Margem mostrada ao aluno em torno do pace de L1 e L2 (para todos os casos, decisão de Elton).
export const THRESHOLD_PACE_MARGIN = 0.02;
export const THREE_KM_PRECISION_NOTE = 'Os dados dos testes são usados como referência. À medida que outros indicadores analisados apresentarem mudanças relevantes, vamos ajustar esses valores.';

export interface TableValue { key: string; value: number; origin: string }
export interface TableCell { value: number; estimated: boolean }
export interface TableRow {
  id: 'vo2max' | 'l2' | 'l1'; label: string;
  vo2: TableCell | null; speedKmh: TableCell | null; pace: string | null; paceRange: string | null; heartRate: TableCell | null;
  percentSpeed: number | null; percentHeartRate: number | null;
}

const ROWS: Array<{ id: TableRow['id']; label: string; vo2: string; speed: string; hr: string }> = [
  { id: 'vo2max', label: 'VO₂máx', vo2: 'vo2max', speed: 'vvo2max_kmh', hr: 'hrmax_bpm' },
  { id: 'l2', label: 'L2/PCR', vo2: 'l2_vo2', speed: 'l2_speed_kmh', hr: 'l2_hr_bpm' },
  { id: 'l1', label: 'L1', vo2: 'l1_vo2', speed: 'l1_speed_kmh', hr: 'l1_hr_bpm' },
];

export function buildRows(values: TableValue[]): TableRow[] {
  const cell = (key: string): TableCell | null => {
    const found = values.find((v) => v.key === key);
    return found ? { value: found.value, estimated: found.origin === 'estimated' } : null;
  };
  const topSpeed = cell('vvo2max_kmh')?.value ?? null;
  const topHr = cell('hrmax_bpm')?.value ?? null;
  const percent = (part: number | undefined, whole: number | null) => (part != null && whole != null && whole > 0 && part <= whole ? Math.round((part / whole) * 1000) / 10 : null);
  return ROWS.map((row) => {
    const speed = cell(row.speed);
    const hr = cell(row.hr);
    const seconds = speed ? kmhToPaceSeconds(speed.value) : null;
    return {
      id: row.id, label: row.label, vo2: cell(row.vo2), speedKmh: speed, heartRate: hr,
      pace: seconds == null ? null : `${formatPaceSeconds(seconds)}/km`,
      paceRange: seconds == null || row.id === 'vo2max' ? null : `${formatPaceSeconds(seconds * (1 - THRESHOLD_PACE_MARGIN))} a ${formatPaceSeconds(seconds * (1 + THRESHOLD_PACE_MARGIN))}/km`,
      percentSpeed: percent(speed?.value, topSpeed), percentHeartRate: percent(hr?.value, topHr),
    };
  });
}

export function buildZonesFromValues(values: TableValue[]): Zone[] | null {
  const v = (key: string) => values.find((item) => item.key === key)?.value ?? null;
  const l1 = v('l1_speed_kmh'), l2 = v('l2_speed_kmh'), top = v('vvo2max_kmh');
  return l1 != null && l2 != null && top != null ? zonesFrom({ l1, l2, vvo2: top, l1Hr: v('l1_hr_bpm'), l2Hr: v('l2_hr_bpm'), hrMax: v('hrmax_bpm') }) : null;
}

export interface ReferenceTable {
  id: string; kind: 'teste' | 'ajuste'; method: string | null; title: string; date: string; current: boolean;
  weightKg: number | null; note: string | null; justification: string | null;
  rows: TableRow[]; zones: Zone[] | null;
  // Para o gráfico: no teste, tudo o que ele trouxe; no ajuste, só o que mudou.
  chartValues: Record<string, number>;
  changes: Array<{ key: string; from: number; to: number }>;
}
