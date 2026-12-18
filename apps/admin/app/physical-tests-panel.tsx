'use client';

import React from 'react';
import ReferenceTables from './reference-tables';

// Testes físicos do aluno (08/12/2026): mostra TODOS os testes registrados (3 km, ergoespirometria e outros) e a referência que a IA recebe.
// 17/12/2026: o treinador pode CORRIGIR um teste (PUT /coach/physiology/students/:id/assessments/:testId). O valor anterior fica guardado e aparece em "Correções"; a referência da IA é recalculada.
// GET /coach/physiology/students/:id/tests — `aiReference` é o mesmo objeto enviado ao agente de prescrição.

type EditRow = { editedAt: string; editedByRole: string; previous: { performedAt?: string; rawResults?: Record<string, unknown> | null; notes?: string | null } };
type TestRow = { id: string; method?: string; methodLabel: string; performedAt: string; registeredAt: string; source: string; results: Record<string, unknown> | null; notes: string | null; weightKg?: number | null; editable?: boolean; edits?: EditRow[] };
type AiReference = {
  avaliacaoDeReferencia: { metodo: string; data: string } | null;
  indicadores: Array<{ indicador: string; rotulo: string; valor: number; unidade: string; pace?: string; origem: string; confianca: string }>;
  zonas: Array<{ zona: string; descricao: string; ritmoMaisRapido: string; ritmoMaisLento: string | null }> | null;
  limitacoes: string[];
};
type Data = { tests: TestRow[]; program: { planCode: number | null; createdAt: string | null; status: 'sem_programa' | 'desconhecido' | 'usou' | 'anterior_ao_teste' }; aiReference: AiReference | null };

const day = (value: string) => value.slice(0, 10).split('-').reverse().join('/');
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`;
const num = (value: number) => value.toLocaleString('pt-BR', { maximumFractionDigits: 2 });

const RESULT_FIELDS: Array<[string, string, (value: number) => string]> = [
  ['vo2max', 'VO₂máx', (v) => `${num(v)} ml/kg/min`],
  ['vvo2max_kmh', 'Velocidade no VO₂máx', (v) => `${num(v)} km/h`],
  ['vvo2max_pace_seconds', 'Ritmo no VO₂máx', (v) => `${clock(v)}/km`],
  ['hrmax_bpm', 'FC máxima', (v) => `${v} bpm`],
  ['l1_speed_kmh', 'L1 (velocidade)', (v) => `${num(v)} km/h`],
  ['l1_pace_seconds', 'L1 (ritmo)', (v) => `${clock(v)}/km`],
  ['l1_hr_bpm', 'L1 (FC)', (v) => `${v} bpm`],
  ['l1_vo2', 'L1 (VO₂)', (v) => `${num(v)} ml/kg/min`],
  ['l1_vo2_pct', 'L1 (% do VO₂máx)', (v) => `${num(v)}%`],
  ['l2_speed_kmh', 'L2 (velocidade)', (v) => `${num(v)} km/h`],
  ['l2_pace_seconds', 'L2 (ritmo)', (v) => `${clock(v)}/km`],
  ['l2_hr_bpm', 'L2 (FC)', (v) => `${v} bpm`],
  ['l2_vo2', 'L2 (VO₂)', (v) => `${num(v)} ml/kg/min`],
  ['l2_vo2_pct', 'L2 (% do VO₂máx)', (v) => `${num(v)}%`],
  ['totalSeconds', 'Tempo', clock],
  ['distanceMeters', 'Distância', (v) => `${num(v)} m`],
  ['avgHeartRate', 'FC média', (v) => `${v} bpm`],
  ['maxHeartRate', 'FC máxima observada', (v) => `${v} bpm`],
];

function resultText(results: TestRow['results']) {
  const parts = RESULT_FIELDS.flatMap(([key, label, format]) => (typeof results?.[key] === 'number' ? [`${label}: ${format(results[key] as number)}`] : []));
  return parts.length ? parts.join(' · ') : 'Sem valores numéricos.';
}

function programText(program: Data['program']) {
  if (program.status === 'sem_programa') return 'Não há programa de treino ativo. A IA usa a referência abaixo na próxima geração.';
  const label = `Programa atual (nº ${program.planCode}, gerado em ${program.createdAt ? day(program.createdAt) : '—'})`;
  if (program.status === 'usou') return `${label}: gerado já com os testes abaixo.`;
  if (program.status === 'anterior_ao_teste') return `${label}: foi gerado ANTES do teste mais recente. A IA só passa a usar na próxima geração.`;
  return `${label}: não há registro de qual referência foi usada. Confira na aba "O que a IA recebeu".`;
}

// ---- correção de um teste (17/12/2026) ----
const EDIT_FIELDS: Array<{ id: string; label: string; only?: string[] }> = [
  { id: 'time', label: 'Tempo (min:seg)', only: ['three_km', 'five_km'] },
  { id: 'distanceMeters', label: 'Distância em 12 min (m)', only: ['cooper_12min'] },
  { id: 'vo2max', label: 'VO₂máx (ml/kg/min)' }, { id: 'vvo2max_kmh', label: 'Velocidade no VO₂máx (km/h)' }, { id: 'hrmax_bpm', label: 'FC máxima (bpm)' },
  { id: 'l1_speed_kmh', label: 'L1 velocidade (km/h)' }, { id: 'l1_hr_bpm', label: 'L1 FC (bpm)' }, { id: 'l1_vo2', label: 'L1 VO₂' },
  { id: 'l2_speed_kmh', label: 'L2 velocidade (km/h)' }, { id: 'l2_hr_bpm', label: 'L2 FC (bpm)' }, { id: 'l2_vo2', label: 'L2 VO₂' },
];
const asText = (v: unknown) => (typeof v === 'number' ? String(v).replace('.', ',') : '');
const parseNum = (text: string) => { const t = text.trim().replace(',', '.'); if (!t) return null; const n = Number(t); return Number.isFinite(n) ? n : NaN; };
const parseClock = (text: string) => { const m = text.trim().match(/^(\d{1,3}):(\d{2})$/); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };

function initialFields(test: TestRow) {
  const raw = (test.results ?? {}) as Record<string, unknown>;
  const f: Record<string, string> = {};
  for (const { id } of EDIT_FIELDS) f[id] = asText(raw[id]);
  if (typeof raw.totalSeconds === 'number') f.time = clock(raw.totalSeconds);
  if (!f.hrmax_bpm) f.hrmax_bpm = asText(raw.maxHeartRate);
  for (const [speed, pace] of [['vvo2max_kmh', 'vvo2max_pace_seconds'], ['l1_speed_kmh', 'l1_pace_seconds'], ['l2_speed_kmh', 'l2_pace_seconds']] as const) {
    if (!f[speed] && typeof raw[pace] === 'number') f[speed] = asText(Math.round((3600 / (raw[pace] as number)) * 100) / 100); // ritmo informado vira km/h
  }
  return f;
}

function EditTest({ test, studentId, accessToken, apiUrl, onSaved, onCancel }: { test: TestRow; studentId: string; accessToken: string; apiUrl: string; onSaved: () => void; onCancel: () => void }) {
  const [f, setF] = React.useState<Record<string, string>>(() => initialFields(test));
  const [date, setDate] = React.useState(day(test.performedAt));
  const [weight, setWeight] = React.useState(asText(test.weightKg));
  const [notes, setNotes] = React.useState(test.notes ?? '');
  const [saving, setSaving] = React.useState(false);
  const [problem, setProblem] = React.useState('');
  const method = test.method ?? 'other';

  async function save() {
    setProblem('');
    const dm = date.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!dm) { setProblem('Informe a data no formato DD/MM/AAAA.'); return; }
    const results: Record<string, number> = {};
    for (const field of EDIT_FIELDS) {
      if (field.only && !field.only.includes(method)) continue;
      const text = f[field.id] ?? '';
      if (field.id === 'time') {
        if (!text.trim()) continue;
        const seconds = parseClock(text);
        if (seconds === null) { setProblem('Tempo no formato min:seg, por exemplo 12:30.'); return; }
        results.totalSeconds = seconds; continue;
      }
      const value = parseNum(text);
      if (value === null) continue;
      if (Number.isNaN(value)) { setProblem(`Valor inválido em "${field.label}".`); return; }
      results[field.id === 'distanceMeters' ? 'distanceMeters' : field.id] = value;
    }
    const weightValue = parseNum(weight);
    if (Number.isNaN(weightValue)) { setProblem('Peso inválido.'); return; }
    setSaving(true);
    try {
      const response = await fetch(`${apiUrl}/coach/physiology/students/${studentId}/assessments/${test.id}`, {
        method: 'PUT', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ method, ...(method === 'other' ? { methodLabel: test.methodLabel } : {}), performedAt: `${dm[3]}-${dm[2]}-${dm[1]}`, results, ...(weightValue !== null ? { weightKg: weightValue } : {}), ...(notes.trim() ? { notes: notes.trim() } : {}) }),
      });
      if (!response.ok) {
        let message = 'Não foi possível salvar a correção.';
        try { const body = await response.json(); message = Array.isArray(body?.message) ? body.message.join(' ') : typeof body?.message === 'string' ? body.message : message; } catch { /* mantém a mensagem padrão */ }
        setProblem(message); return;
      }
      onSaved();
    } catch { setProblem('Sem conexão. Tente de novo.'); } finally { setSaving(false); }
  }

  const input = (id: string, label: string, value: string, set: (v: string) => void) => (
    <label key={id} style={{ display: 'flex', flexDirection: 'column', fontSize: 12, minWidth: 150 }}>{label}<input value={value} onChange={(e) => set(e.target.value)} style={{ padding: 4 }} /></label>
  );
  return (
    <div style={{ border: '1px solid var(--line)', borderRadius: 8, padding: 10, margin: '8px 0' }}>
      <strong>Corrigir: {test.methodLabel}</strong>
      <p className="formHintText">O valor anterior fica guardado, a referência que a IA recebe é recalculada e o programa já gerado não muda sozinho.</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {input('date', 'Data (DD/MM/AAAA)', date, setDate)}
        {input('weight', 'Peso (kg)', weight, setWeight)}
        {EDIT_FIELDS.filter((field) => !field.only || field.only.includes(method)).map((field) => input(field.id, field.label, f[field.id] ?? '', (v) => setF((prev) => ({ ...prev, [field.id]: v }))))}
        {input('notes', 'Observação', notes, setNotes)}
      </div>
      {problem ? <p style={{ color: '#b91c1c' }}>{problem}</p> : null}
      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
        <button type="button" disabled={saving} onClick={() => void save()}>{saving ? 'Salvando...' : 'Salvar correção'}</button>
        <button type="button" disabled={saving} onClick={onCancel}>Cancelar</button>
      </div>
    </div>
  );
}

const cell: React.CSSProperties = { textAlign: 'left', padding: '4px 8px', verticalAlign: 'top' };

export default function PhysicalTestsPanel({ studentId, accessToken, apiUrl }: { studentId: string; accessToken: string; apiUrl: string }) {
  const [data, setData] = React.useState<Data | null>(null);
  const [failed, setFailed] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [reloads, setReloads] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch(`${apiUrl}/coach/physiology/students/${studentId}/tests`, { headers: { Authorization: `Bearer ${accessToken}` } });
        if (!response.ok) throw new Error(String(response.status));
        const body = (await response.json()) as Data;
        if (!cancelled) setData(body);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => { cancelled = true; };
  }, [studentId, accessToken, apiUrl, reloads]);

  const reference = data?.aiReference ?? null;
  return (
    <section className="miniSection">
      <h3>Testes físicos</h3>
      {failed ? <p>Não foi possível carregar os testes. Recarregue a página.</p> : null}
      {!data && !failed ? <p>Carregando...</p> : null}
      {data && !data.tests.length ? <p>Nenhum teste registrado.</p> : null}
      {data && data.tests.length ? (
        <>
          <ReferenceTables studentId={studentId} accessToken={accessToken} apiUrl={apiUrl} />
          <h4 style={{ marginBottom: 4 }}>Todos os testes registrados</h4>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ fontSize: 13, borderCollapse: 'collapse', width: '100%' }}>
              <thead><tr><th style={cell}>Data do teste</th><th style={cell}>Teste</th><th style={cell}>Resultados informados</th><th style={cell}>Registrado por</th><th style={cell} /></tr></thead>
              <tbody>
                {data.tests.map((test) => (
                  <React.Fragment key={test.id}><tr style={{ borderTop: '1px solid var(--line)' }}>
                    <td style={cell}>{day(test.performedAt)}</td>
                    <td style={cell}>{test.methodLabel}</td>
                    <td style={cell}>{resultText(test.results)}{test.notes ? <><br /><em>Observação: {test.notes}</em></> : null}</td>
                    <td style={cell}>{test.source === 'coach' ? 'treinador' : 'aluno'} em {day(test.registeredAt)}</td>
                    <td style={cell}>{test.editable ? <button type="button" onClick={() => setEditingId(test.id)}>Editar</button> : null}</td>
                  </tr>
                  {test.edits?.length ? (
                    <tr key={`${test.id}-edits`}><td style={cell} colSpan={5}><details><summary>Correções ({test.edits.length})</summary>
                      <ul style={{ fontSize: 12, margin: '4px 0' }}>{test.edits.map((edit) => (
                        <li key={edit.editedAt}>{day(edit.editedAt)} por {edit.editedByRole === 'student' ? 'aluno' : 'treinador'}. Valor anterior: {edit.previous.performedAt ? `${day(edit.previous.performedAt)}. ` : ''}{resultText(edit.previous.rawResults ?? null)}</li>
                      ))}</ul></details></td></tr>
                  ) : null}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>

          {data.tests.filter((test) => test.id === editingId).map((test) => (
            <EditTest key={test.id} test={test} studentId={studentId} accessToken={accessToken} apiUrl={apiUrl} onCancel={() => setEditingId(null)} onSaved={() => { setEditingId(null); setReloads((n) => n + 1); }} />
          ))}

          <h4 style={{ marginBottom: 4 }}>O que a IA recebe</h4>
          <p>{programText(data.program)}</p>
          {reference ? (
            <>
              {reference.avaliacaoDeReferencia ? <p>Avaliação de referência: {reference.avaliacaoDeReferencia.metodo}, {day(reference.avaliacaoDeReferencia.data)}.</p> : null}
              <ul style={{ fontSize: 13, margin: '4px 0' }}>
                {reference.indicadores.map((item) => (
                  <li key={item.indicador}>{item.rotulo}: <strong>{num(item.valor)} {item.unidade}</strong>{item.pace ? ` (${item.pace})` : ''} — {item.origem}, confiança {item.confianca}</li>
                ))}
              </ul>
              {reference.zonas ? (
                <p style={{ fontSize: 13 }}>Zonas: {reference.zonas.map((zone) => `${zone.zona} ${zone.ritmoMaisRapido}${zone.ritmoMaisLento ? ` a ${zone.ritmoMaisLento}` : ''}`).join(' · ')}</p>
              ) : null}
              {reference.limitacoes.length ? <p className="formHintText">{reference.limitacoes.join(' ')}</p> : null}
              <p className="formHintText">As observações escritas no teste não são enviadas à IA; só os valores acima.</p>
            </>
          ) : <p>A IA não recebe referência fisiológica para este aluno.</p>}
        </>
      ) : null}
    </section>
  );
}
