'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ChevronDown, Inbox } from 'lucide-react';

// Aluno > Integrações > "Avisos das plataformas" (22/12/2026). Só LEITURA: GET /coach/students/:id/provider-events. Para TODAS as marcas (Garmin, COROS, Zepp, Polar...), mostra
// nos últimos 7 dias quantos avisos de dados chegaram, quantos viraram dado e quantos foram descartados ou falharam, com o motivo em português. Serve para responder "o relógio
// sincronizou e o treino não apareceu": se o aviso nunca chegou, a plataforma não enviou; se chegou e foi descartado, o motivo aparece aqui. Não interpreta nenhum dado de saúde.
interface Reason { message: string; count: number; lastAt: string }
interface Row { provider: string; label: string; received: number; done: number; discarded: number; waiting: number; failed: number; lastReceivedAt: string | null; lastDoneAt: string | null; reasons: Reason[] }
interface Result { windowDays: number; providers: Row[] }

const dmyHm = (iso: string | null) => {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
};

export default function ProviderEvents({ studentId, accessToken, apiUrl }: { studentId: string; accessToken: string; apiUrl: string }) {
  const [data, setData] = useState<Result | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    setState('loading');
    try {
      const response = await fetch(`${apiUrl}/coach/students/${studentId}/provider-events`, { headers: { Authorization: `Bearer ${accessToken}` } });
      if (!response.ok) throw new Error('falhou');
      setData((await response.json()) as Result);
      setState('ready');
    } catch {
      setState('error');
    }
  }, [apiUrl, studentId, accessToken]);
  useEffect(() => { void load(); }, [load]);

  const problems = data ? data.providers.reduce((sum, row) => sum + row.failed + row.discarded, 0) : 0;
  const tone = state === 'error' ? 'warn' : problems > 0 ? 'warn' : 'neutral';
  const label = state === 'loading' && !data ? 'Carregando' : state === 'error' ? 'Sem leitura' : !data || data.providers.length === 0 ? 'Nenhum aviso' : problems > 0 ? `${problems} sem virar dado` : 'Tudo processado';
  return (
    <article className={`integrationCard tone-${tone}`}>
      <header>
        <span className="integrationLogo" style={{ background: '#475569' }} aria-hidden="true"><Inbox size={18} /></span>
        <div className="integrationTitle">
          <h3>Avisos das plataformas</h3>
          <span className={`integrationBadge ${tone}`}>{label}</span>
        </div>
      </header>
      {state === 'error' ? <p className="integrationAlert bad" role="alert"><span>Não foi possível carregar os avisos agora.</span></p> : null}
      {data && data.providers.length === 0 ? <p className="integrationQuiet">Nenhum aviso de dados chegou das plataformas nos últimos {data.windowDays} dias. Se a aluna sincronizou o relógio e nada aparece, a plataforma não enviou o aviso: peça para ela reconectar.</p> : null}
      {data && data.providers.length > 0 ? (
        <>
          <p className="integrationQuiet">Últimos {data.windowDays} dias. Mostra o que cada plataforma enviou e o que o Panzeri Run guardou ou descartou.</p>
          <button type="button" className="integrationToggle" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            {open ? 'Ocultar detalhes' : 'Ver detalhes'} <ChevronDown size={15} className={open ? 'flip' : ''} />
          </button>
          {open ? (
            <div className="integrationDetails">
              <div className="extTableWrap">
                <table className="dataTable">
                  <thead><tr><th>Plataforma</th><th>Chegaram</th><th>Viraram dado</th><th>Descartados</th><th>Falharam</th><th>Último aviso</th></tr></thead>
                  <tbody>{data.providers.map((row) => (
                    <tr key={row.provider}><td>{row.label}</td><td>{row.received}</td><td>{row.done}</td><td>{row.discarded}</td><td>{row.failed}</td><td>{dmyHm(row.lastReceivedAt)}</td></tr>
                  ))}</tbody>
                </table>
              </div>
              {data.providers.filter((row) => row.reasons.length > 0).map((row) => (
                <div key={row.provider}>
                  <p className="integrationQuiet"><strong>{row.label}: o que não virou dado</strong></p>
                  <ul>{row.reasons.map((reason) => (<li key={reason.message}>{reason.message} ({reason.count}x, último em {dmyHm(reason.lastAt)})</li>))}</ul>
                </div>
              ))}
              <p className="integrationFooter"><button type="button" onClick={() => void load()}>Atualizar</button></p>
            </div>
          ) : null}
        </>
      ) : null}
    </article>
  );
}
