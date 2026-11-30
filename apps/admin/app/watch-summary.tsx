'use client';

import React, { useEffect, useState } from 'react';
import { Watch } from 'lucide-react';

// Aluno > resumo, por integracao conectada, de quem recebe treino no relogio e o que a aluna ja' devolveu ao Panzeri Run. So' LEITURA: GET /coach/students/:id/watch-summary.
// 30/11/2026 (ordem de Elton): o texto longo ocupava a aba "Treino da semana" e deixava um vazio na tela. Agora: (1) so' um selo por integracao ao lado do nome da aluna (WatchBadges);
// (2) o texto completo fica DENTRO da aba Integracoes, recolhido (WatchDetails).
interface Device { provider: string; name: string; receivesWorkouts: boolean; sent: number | null; failures7d: number; text: string; explain: string }
interface Result { weekRuns: number; devices: Device[]; headline: string }

// uma unica leitura por aluna a cada 30 s, para o selo do cabecalho e o texto da aba Integracoes nao chamarem a API duas vezes
const cache = new Map<string, { at: number; promise: Promise<Result> }>();
function load(apiUrl: string, studentId: string, accessToken: string): Promise<Result> {
  const key = `${apiUrl}|${studentId}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 30_000) return hit.promise;
  const promise = fetch(`${apiUrl}/coach/students/${studentId}/watch-summary`, { headers: { Authorization: `Bearer ${accessToken}` } })
    .then((response) => { if (!response.ok) throw new Error('falhou'); return response.json() as Promise<Result>; });
  cache.set(key, { at: Date.now(), promise });
  promise.catch(() => cache.delete(key));
  return promise;
}

function useWatchSummary(studentId: string, accessToken: string, apiUrl: string) {
  const [data, setData] = useState<Result | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setData(null);
    setFailed(false);
    load(apiUrl, studentId, accessToken)
      .then((result) => { if (!cancelled) setData(result); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [apiUrl, studentId, accessToken]);
  return { data, failed };
}

// cor de cada marca (apenas identificacao visual; nao sao os logotipos oficiais)
const BRAND_COLOR: Record<string, string> = { polar: '#d6001c', garmin: '#007cc3', coros: '#e8590c', strava: '#fc4c02', apple_health: '#111827', apple: '#111827', wahoo: '#0b6bcb', zepp: '#0ea5a4', samsung: '#1428a0', health_connect: '#34a853' };

// Selos ao lado do nome: um por integracao conectada. Verde = recebe treino no relogio; cinza = so' devolve atividades. Passar o mouse mostra o nome e o que isso significa.
export function WatchBadges({ studentId, accessToken, apiUrl }: { studentId: string; accessToken: string; apiUrl: string }) {
  const { data } = useWatchSummary(studentId, accessToken, apiUrl);
  if (!data || data.devices.length === 0) return null;
  return (
    <span className="watchBadges" aria-label="Integrações da aluna">
      {data.devices.map((device) => (
        <span key={device.provider} className={`watchBadge${device.receivesWorkouts ? ' receives' : ''}${device.failures7d > 0 ? ' failing' : ''}`} title={`${device.name}: ${device.receivesWorkouts ? 'recebe treino no relógio' : 'só devolve as atividades'}${device.failures7d > 0 ? ` · ${device.failures7d} falha(s) de envio em 7 dias` : ''}`}>
          <i style={{ background: BRAND_COLOR[device.provider] ?? '#64748b' }} aria-hidden="true" />{device.name}
        </span>
      ))}
    </span>
  );
}

// Texto completo, recolhido, dentro da aba Integracoes.
export function WatchDetails({ studentId, accessToken, apiUrl }: { studentId: string; accessToken: string; apiUrl: string }) {
  const { data, failed } = useWatchSummary(studentId, accessToken, apiUrl);
  if (failed) return <p className="hrNotice warn" role="status"><span>Não foi possível carregar o resumo do relógio agora.</span></p>;
  if (!data) return null;
  return (
    <details className="miniSection watchDetails" aria-label="Relógio e integrações da aluna">
      <summary><Watch size={14} /> Relógio e envio de treino (detalhes)</summary>
      <p>{data.headline}</p>
      {data.devices.length > 0 ? <ul>{data.devices.map((device) => <li key={device.provider}>{device.text}<br /><small>{device.explain}</small></li>)}</ul> : null}
    </details>
  );
}

export default WatchDetails;
