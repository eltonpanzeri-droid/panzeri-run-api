import { buildProviderEventAlert, shouldAlert, isWorkoutEvent, AlertEventRow } from '../src/coach/provider-event-alert';
import { ProviderEventAlertService, PROVIDER_EVENT_ALERT_CURSOR_KEY } from '../src/coach/provider-event-alert.service';

const row = (over: Partial<AlertEventRow> = {}): AlertEventRow => ({ provider: 'garmin', eventType: 'activities', status: 'discarded', lastError: 'categoria nao autorizada', receivedAt: new Date('2026-12-23T12:00:00Z'), studentCode: 80, ...over });

describe('aviso de treino descartado (Telegram)', () => {
  it('so avisa treino; resumo do dia/sono/HRV descartado e ruido', () => {
    expect(isWorkoutEvent('activities')).toBe(true);
    expect(isWorkoutEvent('activity_file')).toBe(true);
    expect(shouldAlert(row())).toBe(true);
    expect(shouldAlert(row({ eventType: 'dailies' }))).toBe(false);
    expect(shouldAlert(row({ eventType: 'sleeps' }))).toBe(false);
  });
  it('descartes esperados nao avisam; falha definitiva (dead) sempre avisa', () => {
    for (const lastError of ['conexao revogada', 'treino excluida', 'anterior ao periodo autorizado', 'atividade manual']) expect(shouldAlert(row({ lastError }))).toBe(false);
    expect(shouldAlert(row({ status: 'dead', eventType: 'dailies', lastError: 'x' }))).toBe(true);
  });
  it('mensagem agrupa por aluna/marca/motivo, mostra codigo e nao vaza nada tecnico', () => {
    const text = buildProviderEventAlert([row(), row(), row({ studentCode: 12, provider: 'coros', lastError: 'arquivo expirado' }), row({ eventType: 'dailies' })])!;
    expect(text).toContain('Aluna 0000080');
    expect(text).toContain('2 avisos');
    expect(text).toContain('COROS');
    expect(text).toContain('Garmin');
    expect(text).not.toMatch(/token|payload|@/i);
  });
  it('mostra o NOME da aluna junto do codigo e o motivo especifico do arquivo ilegivel', () => {
    const text = buildProviderEventAlert([row({ provider: 'zepp', eventType: 'activity_file', lastError: 'FIT nao aproveitavel (no_session)', studentName: 'Maria Souza', studentCode: 57 })])!;
    expect(text).toContain('Maria Souza (Cód. 0000057)');
    expect(text).toContain('Zepp / Amazfit');
    expect(text).toContain('sem o resumo do treino');
  });
  it('Garmin: arquivo FIT (detalhe extra) descartado por motivo tecnico OU por autorizacao dos sensores NAO avisa, pois o treino ja entrou pelo resumo', () => {
    for (const lastError of ['invalid_fit: Arquivo FIT vazio.', 'no_session: FIT sem mensagem de sessao.', 'too_large: Arquivo FIT grande demais.', 'Garmin respondeu 404', 'arquivo ja baixado ou expirado (24 h, download unico)']) {
      expect(buildProviderEventAlert([row({ eventType: 'activity_file', lastError })])).toBeNull();
    }
    expect(buildProviderEventAlert([row({ eventType: 'activity_file', lastError: 'categoria nao autorizada pela aluna' })])).toBeNull();
    // ja o RESUMO do treino negado por autorizacao continua avisando (treino de verdade perdido)
    expect(buildProviderEventAlert([row({ eventType: 'activities', lastError: 'categoria nao autorizada pela aluna' })])).not.toBeNull();
    // COROS/Zepp: o arquivo E o treino; continua avisando.
    expect(buildProviderEventAlert([row({ provider: 'coros', eventType: 'activity_file', lastError: 'invalid_fit: Arquivo FIT vazio.' })])).not.toBeNull();
  });

  it('sem nada relevante, nao ha mensagem', () => {
    expect(buildProviderEventAlert([row({ eventType: 'dailies' })])).toBeNull();
    expect(buildProviderEventAlert([])).toBeNull();
  });
});

describe('ProviderEventAlertService', () => {
  const build = (cursorAt: string | null, events: unknown[]) => {
    const upsert = jest.fn();
    const notifyCoach = jest.fn().mockResolvedValue(undefined);
    const prisma: any = {
      coachMilestone: { findUnique: jest.fn().mockResolvedValue(cursorAt ? { key: PROVIDER_EVENT_ALERT_CURSOR_KEY, detail: { at: cursorAt } } : null), upsert },
      providerInboundEvent: { findMany: jest.fn().mockResolvedValue(events) },
      user: { findMany: jest.fn().mockResolvedValue([{ id: 'u1', studentCode: 80 }]) },
      providerConnection: { findMany: jest.fn().mockResolvedValue([{ userId: 'u1', provider: 'garmin', grantedCategories: ['daily'], consentVersion: '1.1', disconnectedAt: null }]) },
    };
    return { service: new ProviderEventAlertService(prisma, { notifyCoach } as any), upsert, notifyCoach, prisma };
  };
  const ev = { provider: 'garmin', eventType: 'activities', status: 'discarded', lastError: 'categoria nao autorizada', category: 'activity', receivedAt: new Date(), userId: 'u1', updatedAt: new Date('2026-12-23T12:05:00Z') };

  it('primeira execucao so grava o ponto de partida e nao avisa nem consulta o passado', async () => {
    const { service, upsert, notifyCoach, prisma } = build(null, [ev]);
    const result = await service.run(new Date('2026-12-23T12:10:00Z'));
    expect(result).toEqual({ checked: 0, alerted: false });
    expect(upsert).toHaveBeenCalledTimes(1);
    expect(notifyCoach).not.toHaveBeenCalled();
    expect(prisma.providerInboundEvent.findMany).not.toHaveBeenCalled();
  });
  it('avisa e avanca o ponto quando ha treino descartado', async () => {
    const { service, upsert, notifyCoach } = build('2026-12-23T12:00:00.000Z', [ev]);
    const result = await service.run(new Date('2026-12-23T12:10:00Z'));
    expect(result.alerted).toBe(true);
    expect(notifyCoach).toHaveBeenCalledTimes(1);
    expect(notifyCoach.mock.calls[0][0]).toContain('Aluna 0000080');
    expect(notifyCoach.mock.calls[0][0]).toContain('NÃO marcou');
    expect(upsert).toHaveBeenCalledTimes(1);
  });
  it('sem treino relevante nao avisa, mas avanca o ponto', async () => {
    const { service, upsert, notifyCoach } = build('2026-12-23T12:00:00.000Z', [{ ...ev, eventType: 'dailies' }]);
    const result = await service.run(new Date('2026-12-23T12:10:00Z'));
    expect(result.alerted).toBe(false);
    expect(notifyCoach).not.toHaveBeenCalled();
    expect(upsert).toHaveBeenCalledTimes(1);
  });
});

describe('aviso de descarte por autorizacao: diz o que barrou e o que fazer', () => {
  const denied = (over: Partial<AlertEventRow> = {}) => row({ studentName: 'Carolina Diniz', studentCode: 34, category: 'activity', ...over });
  it('junta o aviso e o arquivo do mesmo treino numa entrada so', () => {
    const text = buildProviderEventAlert([denied({ eventType: 'activities' }), denied({ eventType: 'activities' })])!;
    expect(text.match(/Carolina Diniz/g)).toHaveLength(1);
    expect(text).toContain('2 avisos');
  });
  it('grupo NAO marcado: diz que ela nao marcou Atividades', () => {
    const text = buildProviderEventAlert([denied({ connection: { categories: ['daily', 'sleep'], consentVersion: '1.2', disconnected: false } })])!;
    expect(text).toContain('NÃO marcou "Atividades"');
    expect(text).toContain('O que fazer');
  });
  it('grupo marcado mas autorizacao sem validade: mostra a versao do texto', () => {
    const text = buildProviderEventAlert([denied({ connection: { categories: ['activity'], consentVersion: '1.1', disconnected: false } })])!;
    expect(text).toContain('está marcada, mas a autorização dela não vale mais');
    expect(text).toContain('versão 1.1');
  });
  it('sem conexao lida, nao inventa motivo', () => {
    expect(buildProviderEventAlert([denied({ connection: null })])!).toContain('Não consegui ler a conexão');
  });
});
