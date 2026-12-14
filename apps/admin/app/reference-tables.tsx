'use client';

import React from 'react';

// Tabelas de referência fisiológica (08/12/2026, desenho de Elton): uma por teste e uma por ajuste, zonas e gráfico de evolução.
// GET /coach/physiology/students/:id/tables — mesmos números que a aluna vê no celular.

type Cell = { value: number; estimated: boolean } | null;
type Row = { id: string; label: string; vo2: Cell; speedKmh: Cell; pace: string | null; paceRange: string | null; heartRate: Cell; percentSpeed: number | null; percentHeartRate: number | null };
type Zone = { id: string; label: string; speedKmh: [number, number]; paceSecondsPerKm: [number, number | null]; heartRate?: [number, number]; open?: 'fast' };
type Table = { id: string; kind: 'teste' | 'ajuste'; title: string; date: string; current: boolean; weightKg: number | null; note: string | null; justification: string | null; rows: Row[]; zones: Zone[] | null; chartValues: Record<string, number>; changes: Array<{ key: string; from: number; to: number }> };
type Data = { heightCm: number | null; zones: Zone[] | null; tables: Table[] };

const MISSING = 'não coletado';
const day = (iso: string) => iso.split('-').reverse().join('/');
const num = (value: number, digits = 1) => value.toLocaleString('pt-BR', { maximumFractionDigits: digits });
const clock = (seconds: number) => { const total = Math.round(seconds); return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`; };
const paceOf = (kmh: number) => `${clock(3600 / kmh)}/km`;
const cellText = (cell: Cell, suffix: string) => (cell ? `${num(cell.value)}${suffix}${cell.estimated ? ' (estimado)' : ''}` : MISSING);
const percentText = (value: number | null) => (value == null ? MISSING : `${num(value)}%`);

const KEY_LABELS: Record<string, string> = { vvo2max_kmh: 'Ritmo no VO₂máx', hrmax_bpm: 'FC máxima', l1_speed_kmh: 'Ritmo no L1', l1_hr_bpm: 'FC no L1', l2_speed_kmh: 'Ritmo no L2', l2_hr_bpm: 'FC no L2' };
const changeValue = (key: string, value: number) => (key.endsWith('_bpm') ? `${Math.round(value)} bpm` : paceOf(value));

const td: React.CSSProperties = { border: '1px solid var(--line)', padding: '4px 8px', textAlign: 'left' };

function zoneText(zone: Zone) {
  const [from, to] = zone.speedKmh;
  const [fast, slow] = zone.paceSecondsPerKm;
  if (zone.open === 'fast') return { pace: `mais rápido que ${clock(fast)}/km`, speed: `acima de ${num(from)} km/h` };
  if (slow === null) return { pace: `mais lento que ${clock(fast)}/km`, speed: `até ${num(to)} km/h` };
  return { pace: `${clock(fast)} a ${clock(slow)}/km`, speed: `${num(from)} a ${num(to)} km/h` };
}

function OneTable({ table, heightCm }: { table: Table; heightCm: number | null }) {
  return (
    <div style={{ marginTop: 8 }}>
      <p style={{ margin: '4px 0' }}>
        <strong>{table.title}</strong> · {day(table.date)}{table.current ? ' · em uso agora' : ''}
        {table.kind === 'teste' ? ` · Peso: ${table.weightKg ? `${num(table.weightKg)} kg` : 'não informado'}` : ''}{heightCm ? ` · Altura: ${heightCm} cm` : ''}
      </p>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ fontSize: 13, borderCollapse: 'collapse' }}>
          <thead><tr>{['', 'ml/kg/min', 'Velocidade', 'Pace', 'Frequência cardíaca', '% da velocidade no VO₂máx', '% da FC máxima'].map((head) => <th key={head} style={td}>{head}</th>)}</tr></thead>
          <tbody>
            {table.rows.map((row) => (
              <tr key={row.id}>
                <th style={td}>{row.label}</th>
                <td style={td}>{cellText(row.vo2, '')}</td>
                <td style={td}>{cellText(row.speedKmh, ' km/h')}</td>
                <td style={td}>{row.pace ?? MISSING}{row.paceRange ? <><br /><small>margem 2%: {row.paceRange}</small></> : null}</td>
                <td style={td}>{cellText(row.heartRate, ' bpm')}</td>
                <td style={td}>{percentText(row.percentSpeed)}</td>
                <td style={td}>{percentText(row.percentHeartRate)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {table.changes.length ? <p style={{ fontSize: 13 }}>Mudou: {table.changes.map((c) => `${KEY_LABELS[c.key] ?? c.key} de ${changeValue(c.key, c.from)} para ${changeValue(c.key, c.to)}`).join(' · ')}</p> : null}
      {table.justification ? <p className="formHintText">Motivo: {table.justification}</p> : null}
      {table.note ? <p className="formHintText">{table.note}</p> : null}
    </div>
  );
}

// Mesmas cores das zonas na tela da aluna (ZONE_CARD em apps/mobile/src/physicalTests/texts.ts).
const ZONE_COLORS: Record<string, string> = { Z1: '#A6E89B', Z2: '#2E9E44', Z3: '#F5C518', Z4: '#F47B20', Z5: '#E02D1B', Z6: '#8B0000' };
const DARK_INK_ZONES = ['Z1', 'Z3'];

function ZonesTable({ zones }: { zones: Zone[] }) {
  return (
    <table style={{ fontSize: 13, borderCollapse: 'collapse' }}>
      <thead><tr>{['Zona', 'O que é', 'Pace', 'Velocidade', 'Frequência cardíaca no teste'].map((head) => <th key={head} style={td}>{head}</th>)}</tr></thead>
      <tbody>
        {zones.map((zone) => (
          <tr key={zone.id} style={{ background: ZONE_COLORS[zone.id] ? `${ZONE_COLORS[zone.id]}33` : undefined, printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}>
            <th style={{ ...td, background: ZONE_COLORS[zone.id], color: DARK_INK_ZONES.includes(zone.id) ? '#06122B' : '#fff', whiteSpace: 'nowrap' }}>{zone.id}</th>
            <td style={td}>{zone.label}</td>
            <td style={td}>{zoneText(zone).pace}</td>
            <td style={td}>{zoneText(zone).speed}</td>
            <td style={td}>{zone.heartRate ? (zone.heartRate[0] ? `${zone.heartRate[0]} a ${zone.heartRate[1]} bpm` : `até ${zone.heartRate[1]} bpm`) : '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const METRICS = [
  { key: 'vo2max', label: 'VO₂máx (ml/kg/min)' }, { key: 'vvo2max_kmh', label: 'Ritmo no VO₂máx' },
  { key: 'l2_speed_kmh', label: 'Ritmo no L2' }, { key: 'l1_speed_kmh', label: 'Ritmo no L1' },
];

// No gráfico de ritmo, o eixo é a velocidade: ponto mais alto = mais rápido.
function EvolutionChart({ tables }: { tables: Table[] }) {
  const [metric, setMetric] = React.useState('vvo2max_kmh');
  const points = tables.filter((t) => typeof t.chartValues[metric] === 'number').map((t) => ({ id: t.id, date: t.date, kind: t.kind, value: t.chartValues[metric] })).sort((a, b) => (a.date < b.date ? -1 : 1));
  const label = (value: number) => (metric === 'vo2max' ? num(value) : paceOf(value));
  const W = 640, H = 220, L = 70, R = 30, T = 24, B = 28;
  const values = points.map((p) => p.value);
  const low = Math.min(...values), high = Math.max(...values);
  const pad = high === low ? 1 : (high - low) * 0.2;
  const times = points.map((p) => Date.parse(p.date));
  const first = Math.min(...times), last = Math.max(...times);
  const x = (time: number) => (first === last ? (L + W - R) / 2 : L + ((time - first) / (last - first)) * (W - L - R));
  const y = (value: number) => T + (1 - (value - (low - pad)) / (high - low + 2 * pad)) * (H - T - B);
  return (
    <div>
      <label style={{ fontSize: 13 }}>Indicador: <select value={metric} onChange={(e) => setMetric(e.target.value)}>{METRICS.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}</select></label>
      {points.length ? (
        <>
          <svg viewBox={`0 0 ${W} ${H}`} style={{ display: 'block', width: '100%', maxWidth: W }} role="img" aria-label="Gráfico da evolução">
            <line x1={L} x2={W - R} y1={H - B} y2={H - B} stroke="currentColor" opacity={0.3} />
            {points.length > 1 ? <polyline fill="none" stroke="#246F91" strokeWidth={1.5} points={points.map((p, i) => `${x(times[i])},${y(p.value)}`).join(' ')} /> : null}
            {points.map((p, i) => (
              <g key={p.id}>
                {p.kind === 'teste'
                  ? <circle cx={x(times[i])} cy={y(p.value)} r={5} fill="#246F91" />
                  : <path d={`M${x(times[i])} ${y(p.value) - 7} l7 7 l-7 7 l-7 -7 Z`} fill="#b7791f" />}
                <text x={x(times[i])} y={y(p.value) - 11} fontSize={11} textAnchor="middle" fill="currentColor">{label(p.value)}</text>
                <text x={x(times[i])} y={H - 10} fontSize={10} textAnchor="middle" fill="currentColor">{day(p.date).slice(0, 5)}</text>
              </g>
            ))}
          </svg>
          <p className="formHintText">● teste · ◆ ajuste pelos treinos ou pelo treinador</p>
        </>
      ) : <p style={{ fontSize: 13 }}>Sem dados deste indicador.</p>}
    </div>
  );
}

export default function ReferenceTables({ studentId, accessToken, apiUrl }: { studentId: string; accessToken: string; apiUrl: string }) {
  const [data, setData] = React.useState<Data | null>(null);
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    setData(null); setFailed(false);
    (async () => {
      try {
        const response = await fetch(`${apiUrl}/coach/physiology/students/${studentId}/tables`, { headers: { Authorization: `Bearer ${accessToken}` } });
        if (!response.ok) throw new Error(String(response.status));
        const body = (await response.json()) as Data;
        if (!cancelled) setData(body);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => { cancelled = true; };
  }, [studentId, accessToken, apiUrl]);

  if (failed) return <p>Não foi possível carregar as tabelas. Recarregue a página.</p>;
  if (!data || !data.tables.length) return null;
  const current = data.tables.find((t) => t.current) ?? data.tables[0];
  const zones = data.zones ?? current.zones;
  const others = data.tables.filter((t) => t.id !== current.id);
  return (
    <div>
      <OneTable table={current} heightCm={data.heightCm} />
      <h4 style={{ marginBottom: 4 }}>Zonas de treino</h4>
      {zones ? <div style={{ overflowX: 'auto' }}><ZonesTable zones={zones} /></div> : <p style={{ fontSize: 13 }}>As zonas precisam de L1, L2 e velocidade no VO₂máx.</p>}
      <h4 style={{ marginBottom: 4 }}>Evolução</h4>
      <EvolutionChart tables={data.tables} />
      {others.length ? (
        <details>
          <summary>Outras tabelas ({others.length})</summary>
          {others.map((table) => <OneTable key={table.id} table={table} heightCm={data.heightCm} />)}
        </details>
      ) : null}
    </div>
  );
}
