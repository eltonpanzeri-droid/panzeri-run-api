// Aviso no Telegram quando um TREINO enviado por relogio/plataforma e' descartado ou falha (23/12/2026, pedido de Elton: ver na hora, sem esperar a aluna reclamar).
// Funcoes PURAS: recebem linhas da fila (ProviderInboundEvent) e devolvem a mensagem. Nunca inclui payload, token, e-mail ou identificador de conta; so' codigo da aluna, marca, motivo e horario.
import { PROVIDER_EVENT_LABEL, describeEventReason } from './provider-event-health';

export interface AlertConnection { categories: string[]; consentVersion: string | null; disconnected: boolean }

export interface AlertEventRow {
  provider: string;
  eventType: string;
  status: string;
  lastError: string | null;
  receivedAt: Date;
  studentCode: number | null;
  studentName?: string | null;
  category?: string | null;
  // Estado da conexao da aluna NESTA marca (so' grupos de dados e versao do texto; nunca token nem identificador de conta).
  connection?: AlertConnection | null;
}

const CATEGORY_LABEL: Record<string, string> = { activity: 'Atividades', sleep: 'Sono', hrv: 'HRV', daily: 'Dia (passos, calorias, FC de repouso)', profile: 'Perfil' };
const categoryLabel = (category: string | null | undefined) => (category ? CATEGORY_LABEL[category] ?? category : 'Atividades');

// So' treino. Resumo do dia, sono e HRV descartados em massa sao ruido e nao entram.
export function isWorkoutEvent(eventType: string): boolean {
  const t = eventType.toLowerCase();
  return t.includes('activit') || t.includes('workout');
}

// Descartes esperados e sem acao (conexao ja encerrada, treino excluido, antes do periodo autorizado, tipo ainda nao tratado, lancamento manual): nao avisam.
const BENIGN_REASONS = ['conexao encerrada', 'conexao revogada', 'conta desconhecida', 'evento sem conta', 'excluida', 'anterior ao periodo', 'desconhecido', 'manual'];

export function shouldAlert(row: Pick<AlertEventRow, 'eventType' | 'status' | 'lastError'> & { provider?: string }): boolean {
  if (row.status === 'dead') return true;
  if (row.status !== 'discarded' || !isWorkoutEvent(row.eventType)) return false;
  const reason = (row.lastError ?? '').toLowerCase();
  // Garmin: o ARQUIVO FIT so' traz detalhes extras (voltas, dinamica de corrida). O treino em si ja' entrou pelo resumo; arquivo ilegivel, expirado ou sem autorizacao dos sensores nao e' treino perdido e nao avisa.
  // Inclusive quando o arquivo e' negado por autorizacao: ele exige tambem o grupo de sensores (FC, cadencia, potencia), que a aluna pode nao ter marcado, e isso NAO perde treino. Se o resumo do treino for
  // negado, o aviso do proprio resumo (eventType 'activities') alerta.
  if (row.provider === 'garmin' && row.eventType === 'activity_file') return false;
  return !BENIGN_REASONS.some((benign) => reason.includes(benign));
}

const MAX_LINES = 15;
const isConsentDenied = (lastError: string | null) => /categoria (nao autorizada|retirada)/i.test(lastError ?? '');

// Para descarte por autorizacao: diz o QUE esta barrando, com fatos da conexao (marcou ou nao o grupo; versao do texto em que autorizou) e o que fazer.
function consentDetail(provider: string, row: AlertEventRow): string[] {
  const label = categoryLabel(row.category);
  const brand = PROVIDER_EVENT_LABEL[provider] ?? provider;
  const lines = [`O servidor recusou o treino: a autorização da ${brand} não está liberando "${label}".`];
  const c = row.connection;
  if (!c) lines.push('Não consegui ler a conexão dela agora.');
  else if (c.disconnected) lines.push('A conexão dela está desfeita.');
  else if (row.category && !c.categories.includes(row.category)) lines.push(`Motivo: ela NÃO marcou "${label}" ao autorizar.`);
  else lines.push(`Motivo: "${label}" está marcada, mas a autorização dela não vale mais${c.consentVersion ? ` (foi dada no texto versão ${c.consentVersion})` : ''}.`);
  lines.push(`O que fazer: peça que ela abra Dispositivos e integrações > ${brand}, confira "${label}" e confirme a autorização.`);
  return lines;
}

export function buildProviderEventAlert(rows: AlertEventRow[]): string | null {
  const worthy = rows.filter(shouldAlert);
  if (worthy.length === 0) return null;
  // Uma entrada por aluna+marca: o aviso e o arquivo do mesmo treino juntos, sem repetir o mesmo motivo.
  const groups = new Map<string, { code: number | null; name: string | null; provider: string; details: Set<string>; count: number; last: Date }>();
  for (const row of worthy) {
    const key = `${row.studentCode ?? row.studentName ?? 'sem'}|${row.provider}`;
    const details = isConsentDenied(row.lastError) ? consentDetail(row.provider, row) : [describeEventReason(row.eventType, row.status, row.lastError)];
    const existing = groups.get(key);
    if (existing) {
      existing.count++;
      if (row.receivedAt > existing.last) existing.last = row.receivedAt;
      for (const d of details) existing.details.add(d);
    } else groups.set(key, { code: row.studentCode, name: row.studentName?.trim() || null, provider: row.provider, details: new Set(details), count: 1, last: row.receivedAt });
  }
  const sorted = [...groups.values()].sort((a, b) => b.last.getTime() - a.last.getTime());
  const lines = sorted.slice(0, MAX_LINES).map((g) => {
    const code = g.code != null ? String(g.code).padStart(7, '0') : null;
    const who = g.name ? `${g.name}${code ? ` (Cód. ${code})` : ''}` : code ? `Aluna ${code}` : 'Aluna não identificada';
    const hora = g.last.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    return `• ${who} · ${PROVIDER_EVENT_LABEL[g.provider] ?? g.provider}\n  ${[...g.details].join('\n  ')}\n  ${g.count > 1 ? `${g.count} avisos` : '1 aviso'} · último: ${hora}`;
  });
  const extra = sorted.length > MAX_LINES ? `\n\n…e mais ${sorted.length - MAX_LINES} casos. Veja o cartão "Avisos das plataformas" no painel.` : '';
  return `⚠️ Treino que NÃO entrou no Panzeri Run\n\n${lines.join('\n\n')}${extra}\n\nPara ver tudo: painel > aluna > Integrações > "Avisos das plataformas".`;
}
