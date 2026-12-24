// Saude dos avisos recebidos das plataformas (22/12/2026, caso da Viviane: o relogio Garmin sincronizou e o treino nao apareceu). Funcoes PURAS: recebem as linhas
// da fila de eventos (ProviderInboundEvent) e devolvem, por plataforma, quantos avisos chegaram nos ultimos 7 dias, quantos viraram dado e quantos foram descartados
// ou falharam, com o motivo em portugues. Nunca devolve o texto tecnico bruto, payload, token ou identificador de conta.

export interface ProviderEventRow {
  provider: string;
  eventType: string;
  status: string;
  lastError: string | null;
  receivedAt: Date;
}

export interface ProviderEventReason {
  message: string;
  count: number;
  lastAt: string;
}

export interface ProviderEventHealth {
  provider: string;
  label: string;
  received: number;
  done: number;
  discarded: number;
  waiting: number;
  failed: number;
  lastReceivedAt: string | null;
  lastDoneAt: string | null;
  // So' o que NAO virou dado: descartes e falhas agrupados pelo motivo.
  reasons: ProviderEventReason[];
}

export const PROVIDER_EVENT_LABEL: Record<string, string> = {
  garmin: 'Garmin', coros: 'COROS', zepp: 'Zepp / Amazfit', polar: 'Polar', wahoo: 'Wahoo', strava: 'Strava', apple_health: 'Apple Saúde', health_connect: 'Health Connect (Android)', wear_os: 'Wear OS',
};

const KIND_LABEL: Record<string, string> = {
  activities: 'uma atividade', activityDetails: 'os detalhes de uma atividade', activity_file: 'um arquivo de atividade', sleeps: 'um registro de sono', sleep_summary: 'um registro de sono',
  dailies: 'um resumo do dia', daily_summary: 'um resumo do dia', hrv: 'um registro de HRV', hrv_summary: 'um registro de HRV', metric_summary: 'um indicador de saúde',
};

// Arquivo FIT que nao pode ser lido: o codigo interno (controlado pelo servidor) vira uma frase que diz QUAL e' o problema. null = nao e' caso de FIT ilegivel.
export function describeUnreadableFit(reasonLower: string, what: string): string | null {
  if (!reasonLower.includes('nao aproveitavel')) return null;
  if (reasonLower.includes('multiple_sessions')) return `Descartado: ${what} é um treino multiesporte (mais de uma modalidade no mesmo arquivo), que o Panzeri Run ainda não lê.`;
  if (reasonLower.includes('no_session')) return `Descartado: ${what} veio sem o resumo do treino dentro do arquivo (sem a "sessão" do relógio).`;
  if (reasonLower.includes('no_start_time')) return `Descartado: ${what} veio sem o horário de início do treino.`;
  if (reasonLower.includes('too_large')) return `Descartado: ${what} é grande demais para ser lido.`;
  if (reasonLower.includes('invalid_fit') || reasonLower.includes('corrupt')) return `Descartado: ${what} veio vazio ou corrompido.`;
  return null;
}

// Traducao do motivo interno (texto controlado pelo servidor, sem dado pessoal) para o que o treinador entende. Motivo desconhecido nunca e' exibido cru.
export function describeEventReason(eventType: string, status: string, rawReason: string | null): string {
  const what = KIND_LABEL[eventType] ?? 'um aviso';
  const reason = (rawReason ?? '').toLowerCase();
  const failedPrefix = status === 'failed' || status === 'dead' ? 'Falha ao processar' : 'Descartado';
  if (reason.includes('categoria nao autorizada') || reason.includes('categoria retirada')) return `Descartado: ${what} de um grupo de dados que a aluna não autorizou (ou retirou a autorização).`;
  if (reason.includes('conexao encerrada') || reason.includes('conexao revogada') || reason.includes('conta desconhecida') || reason.includes('evento sem conta')) return `Descartado: ${what} chegou de uma conta que não está conectada (ou foi desconectada).`;
  if (reason.includes('anterior ao periodo autorizado')) return `Descartado: ${what} é de antes do período que a aluna autorizou.`;
  if (reason.includes('futuro')) return `Descartado: ${what} veio com data no futuro.`;
  if (reason.includes('excluida')) return `Descartado: ${what} foi excluída pela aluna ou pelo treinador.`;
  if (reason.includes('manual')) return `Descartado: atividade lançada à mão no relógio, que não conta como execução medida.`;
  if (reason.includes('arquivo ja baixado') || reason.includes('expirado') || reason.includes('arquivo indisponivel')) return `Descartado: o arquivo de ${what} expirou na plataforma antes de ser baixado.`;
  // Garmin: o arquivo FIT e' so' o detalhe extra do treino (o treino ja' entrou pelo resumo). Codigos internos do leitor da Garmin, sem a palavra "nao aproveitavel".
  if (eventType === 'activity_file' && !reason.includes('nao aproveitavel') && /invalid_fit|no_session|too_large|garmin respondeu/.test(reason)) return `Descartado: o arquivo de detalhes do treino (voltas e dinâmica) não pôde ser lido. O treino em si já entrou; só faltou esse detalhe.`;
  const fitReason = describeUnreadableFit(reason, what);
  if (fitReason) return fitReason;
  if (reason.includes('invalido') || reason.includes('nao aproveitavel')) return `${failedPrefix}: ${what} veio num formato que não pôde ser lido.`;
  if (reason.includes('desconhecido')) return `Descartado: ${what} é de um tipo que o Panzeri Run ainda não trata.`;
  if (reason.includes('token')) return `${failedPrefix}: ${what}, porque a autorização com a plataforma precisa ser renovada. A aluna pode precisar reconectar.`;
  if (reason.includes('indisponivel')) return `${failedPrefix}: ${what}, porque o processamento ficou indisponível.`;
  return status === 'discarded' ? `Descartado: ${what}, por um motivo que o sistema registra para análise técnica.` : `Falha ao processar ${what}. O sistema registra o aviso para análise técnica.`;
}

export function summarizeProviderEvents(rows: ProviderEventRow[]): ProviderEventHealth[] {
  const byProvider = new Map<string, ProviderEventRow[]>();
  for (const row of rows) byProvider.set(row.provider, [...(byProvider.get(row.provider) ?? []), row]);
  const result: ProviderEventHealth[] = [];
  for (const [provider, list] of byProvider) {
    const reasons = new Map<string, ProviderEventReason>();
    let done = 0; let discarded = 0; let waiting = 0; let failed = 0;
    let lastReceived: Date | null = null; let lastDone: Date | null = null;
    for (const row of list) {
      if (!lastReceived || row.receivedAt > lastReceived) lastReceived = row.receivedAt;
      if (row.status === 'done') { done++; if (!lastDone || row.receivedAt > lastDone) lastDone = row.receivedAt; continue; }
      if (row.status === 'pending' || row.status === 'processing') { waiting++; continue; }
      if (row.status === 'discarded') discarded++; else failed++;
      const message = describeEventReason(row.eventType, row.status, row.lastError);
      const key = `${row.status === 'discarded' ? 'd' : 'f'}|${message}`;
      const existing = reasons.get(key);
      const at = row.receivedAt.toISOString();
      if (existing) { existing.count++; if (at > existing.lastAt) existing.lastAt = at; } else reasons.set(key, { message, count: 1, lastAt: at });
    }
    result.push({
      provider, label: PROVIDER_EVENT_LABEL[provider] ?? provider, received: list.length, done, discarded, waiting, failed,
      lastReceivedAt: lastReceived ? lastReceived.toISOString() : null, lastDoneAt: lastDone ? lastDone.toISOString() : null,
      reasons: [...reasons.values()].sort((a, b) => b.count - a.count || (a.lastAt < b.lastAt ? 1 : -1)),
    });
  }
  // Plataformas com problema primeiro (falhas, depois descartes), depois por volume.
  return result.sort((a, b) => b.failed - a.failed || b.discarded - a.discarded || b.received - a.received);
}
