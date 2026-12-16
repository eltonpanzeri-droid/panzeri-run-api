'use client';

import { useState } from 'react';

// Previa do resumo do historico (16/12/2026): o texto exatamente como a IA receberia. So' leitura; nada e' enviado a nenhuma IA.
export default function HistoryPreview({ apiUrl, token, studentId }: { apiUrl: string; token: string; studentId: string }) {
  const [result, setResult] = useState<{ studentId: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function load() {
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`${apiUrl}/coach/students/${studentId}/history-preview`, { headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) throw new Error();
      setResult({ studentId, text: ((await response.json()) as { text: string }).text });
    } catch {
      setError('Não foi possível montar o resumo agora.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ margin: '12px 0' }}>
      <button type="button" className="secondaryButton" disabled={busy} onClick={() => void load()}>{busy ? 'Montando…' : 'Ver o resumo do histórico (como a IA receberia)'}</button>
      {error ? <p className="formHintText">{error}</p> : null}
      {result?.studentId === studentId ? <pre className="extPre" style={{ whiteSpace: 'pre-wrap' }}>{result.text}</pre> : null}
    </div>
  );
}
