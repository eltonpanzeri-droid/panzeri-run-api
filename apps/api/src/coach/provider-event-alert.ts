// Aviso no Telegram quando um TREINO enviado por relogio/plataforma e' descartado ou falha (23/12/2026, pedido de Elton: ver na hora, sem esperar a aluna reclamar).
// Funcoes PURAS: recebem linhas da fila (ProviderInboundEvent) e devolvem a mensagem. Nunca inclui payload, token, e-mail ou identificador de conta; so' codigo da aluna, marca, motivo e horario.
import { PROVIDER_EVENT_LABEL, describeEventReason } from './provider-event-health';

export interface AlertEventRow {
  provider: string;
  eventType: string;
  status: string;
  lastError: string | null;
  receivedAt: Date;
  studentCode: number | null;
  studentName?: string | null;
}

// So' treino. Resumo do dia, sono e HRV descartados em massa sao ruido e nao entram.
export function isWorkoutEvent(eventType: string): boolean {
  const t = eventType.toLowerCase();
  return t.includes('activit') || t.includes('workout');
}

// Descartes esperados e sem acao (conexao ja encerrada, treino excluido, antes do periodo autorizado, tipo ainda nao tratado, lancamento manual): nao avisam.
const BENIGN_REASONS = ['conexao encerrada', 'conexao revogada', 'conta desconhecida', 'evento sem conta', 'excluida', 'anterior ao periodo', 'desconhecido', 'manual'];

export function shouldAlert(row: Pick<AlertEventRow, 'eventType' | 'status' | 'lastError'>): boolean {
  if (row.status === 'dead') return true;
  if (row.status !== 'discarded' || !isWorkoutEvent(row.eventType)) return false;
  const reason = (row.lastError ?? '').toLowerCase();
  return !BENIGN_REASONS.some((benign) => reason.includes(benign));
}

const MAX_LINES = 15;

export function buildProviderEventAlert(rows: AlertEventRow[]): string | null {
  const worthy = rows.filter(shouldAlert);
  if (worthy.length === 0) return null;
  const groups = new Map<string, { code: number | null; name: string | null; provider: string; message: string; count: number; last: Date }>();
  for (const row of worthy) {
    const message = describeEventReason(row.eventType, row.status, row.lastError);
    const key = `${row.studentCode ?? row.studentName ?? 'sem'}|${row.provider}|${message}`;
    const existing = groups.get(key);
    if (existing) { existing.count++; if (row.receivedAt > existing.last) existing.last = row.receivedAt; } else groups.set(key, { code: row.studentCode, name: row.studentName?.trim() || null, provider: row.provider, message, count: 1, last: row.receivedAt });
  }
  const sorted = [...groups.values()].sort((a, b) => b.last.getTime() - a.last.getTime());
  const lines = sorted.slice(0, MAX_LINES).map((g) => {
    const code = g.code != null ? String(g.code).padStart(7, '0') : null;
    const who = g.name ? `${g.name}${code ? ` (Cód. ${code})` : ''}` : code ? `Aluna ${code}` : 'Aluna não identificada';
    const hora = g.last.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    return `• ${who} · ${PROVIDER_EVENT_LABEL[g.provider] ?? g.provider}${g.count > 1 ? ` (${g.count}x)` : ''}\n  ${g.message}\n  Último: ${hora}`;
  });
  const extra = sorted.length > MAX_LINES ? `\n\n…e mais ${sorted.length - MAX_LINES} casos. Veja o cartão "Avisos das plataformas" no painel.` : '';
  return `⚠️ Treino que NÃO entrou no Panzeri Run\n\n${lines.join('\n\n')}${extra}\n\nPara ver tudo: painel > aluna > Integrações > "Avisos das plataformas".`;
}
