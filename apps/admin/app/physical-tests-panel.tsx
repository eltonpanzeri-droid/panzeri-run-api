'use client';

import React from 'react';
import ReferenceTables from './reference-tables';

// Testes físicos do aluno (08/12/2026): mostra TODOS os testes registrados (3 km, ergoespirometria e outros) e a referência que a IA recebe. Só leitura.
// GET /coach/physiology/students/:id/tests — `aiReference` é o mesmo objeto enviado ao agente de prescrição.

type TestRow = { id: string; methodLabel: string; performedAt: string; registeredAt: string; source: string; results: Record<string, unknown> | null; notes: string | null };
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

const cell: React.CSSProperties = { textAlign: 'left', padding: '4px 8px', verticalAlign: 'top' };

export default function PhysicalTestsPanel({ studentId, accessToken, apiUrl }: { studentId: string; accessToken: string; apiUrl: string }) {
  const [data, setData] = React.useState<Data | null>(null);
  const [failed, setFailed] = React.useState(false);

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
  }, [studentId, accessToken, apiUrl]);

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
              <thead><tr><th style={cell}>Data do teste</th><th style={cell}>Teste</th><th style={cell}>Resultados informados</th><th style={cell}>Registrado por</th></tr></thead>
              <tbody>
                {data.tests.map((test) => (
                  <tr key={test.id} style={{ borderTop: '1px solid var(--line)' }}>
                    <td style={cell}>{day(test.performedAt)}</td>
                    <td style={cell}>{test.methodLabel}</td>
                    <td style={cell}>{resultText(test.results)}{test.notes ? <><br /><em>Observação: {test.notes}</em></> : null}</td>
                    <td style={cell}>{test.source === 'coach' ? 'treinador' : 'aluno'} em {day(test.registeredAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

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
