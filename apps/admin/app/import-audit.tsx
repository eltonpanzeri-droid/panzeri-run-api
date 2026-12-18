'use client';

import { useState } from 'react';

// Conferencia dos treinos importados por arquivo (18/12/2026): so' leitura. Mostra quantos entraram, como foram classificados e quais ficaram fora do volume.
interface Audit {
  total: number;
  byClassification: { corresponding: number; alternative: number; ambiguous: number; semClassificacao: number };
  excluidas: number;
  identidadeAmbigua: number;
  semDistancia: number;
  porAno: Array<{ ano: number; total: number; semClassificacao: number; kmCorrida: number }>;
  semClassificacao: Array<{ id: string; data: string; modalidade: string | null; km: number | null; motivo: string }>;
  semClassificacaoOmitidas: number;
}

export default function ImportAudit({ apiUrl, token, studentId }: { apiUrl: string; token: string; studentId: string }) {
  const [result, setResult] = useState<{ studentId: string; audit: Audit } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function load() {
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`${apiUrl}/coach/students/${studentId}/import-audit`, { headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) throw new Error();
      setResult({ studentId, audit: (await response.json()) as Audit });
    } catch {
      setError('Não foi possível conferir os treinos importados agora.');
    } finally {
      setBusy(false);
    }
  }

  const audit = result?.studentId === studentId ? result.audit : null;
  return (
    <div style={{ margin: '12px 0' }}>
      <button type="button" className="secondaryButton" disabled={busy} onClick={() => void load()}>{busy ? 'Conferindo…' : 'Conferir treinos importados por arquivo'}</button>
      {error ? <p className="formHintText">{error}</p> : null}
      {audit ? (
        <div style={{ marginTop: 8 }}>
          <p><strong>{audit.total}</strong> treinos importados por arquivo. Entram no volume: <strong>{audit.total - audit.byClassification.semClassificacao}</strong> ({audit.byClassification.corresponding} cumpriram treino do programa, {audit.byClassification.alternative} extras, {audit.byClassification.ambiguous} a confirmar). Ficam de fora: <strong>{audit.byClassification.semClassificacao}</strong>.</p>
          <p className="formHintText">Excluídos: {audit.excluidas} · possível duplicidade: {audit.identidadeAmbigua} · sem distância: {audit.semDistancia}</p>
          <table className="dataTable">
            <thead><tr><th>Ano</th><th>Treinos</th><th>Sem classificação</th><th>Km de corrida</th></tr></thead>
            <tbody>{audit.porAno.map((y) => <tr key={y.ano}><td>{y.ano}</td><td>{y.total}</td><td>{y.semClassificacao}</td><td>{y.kmCorrida.toLocaleString('pt-BR')}</td></tr>)}</tbody>
          </table>
          {audit.semClassificacao.length > 0 ? (
            <>
              <p style={{ marginTop: 8 }}><strong>Treinos fora do volume</strong>{audit.semClassificacaoOmitidas > 0 ? ` (mostrando os 100 mais recentes; mais ${audit.semClassificacaoOmitidas})` : ''}</p>
              <table className="dataTable">
                <thead><tr><th>Data</th><th>Modalidade</th><th>Km</th><th>Motivo</th></tr></thead>
                <tbody>{audit.semClassificacao.map((r) => <tr key={r.id}><td>{r.data.split('-').reverse().join('/')}</td><td>{r.modalidade ?? '—'}</td><td>{r.km ?? '—'}</td><td>{r.motivo}</td></tr>)}</tbody>
              </table>
            </>
          ) : <p className="formHintText">Todos os treinos importados estão classificados.</p>}
        </div>
      ) : null}
    </div>
  );
}
