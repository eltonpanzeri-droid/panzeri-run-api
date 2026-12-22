import { describeEventReason, summarizeProviderEvents, ProviderEventRow } from '../src/coach/provider-event-health';

const at = (iso: string) => new Date(iso);
const row = (over: Partial<ProviderEventRow>): ProviderEventRow => ({ provider: 'garmin', eventType: 'activities', status: 'done', lastError: null, receivedAt: at('2026-12-22T12:00:00Z'), ...over });

describe('saude dos avisos das plataformas', () => {
  it('conta o que virou dado, foi descartado, falhou e esta esperando, por plataforma', () => {
    const result = summarizeProviderEvents([
      row({}),
      row({ status: 'discarded', lastError: 'categoria nao autorizada pela aluna', receivedAt: at('2026-12-22T13:00:00Z') }),
      row({ status: 'failed', lastError: 'token expired', receivedAt: at('2026-12-22T14:00:00Z') }),
      row({ status: 'pending' }),
      row({ provider: 'coros', eventType: 'activity_file' }),
    ]);
    const garmin = result.find((p) => p.provider === 'garmin');
    expect(garmin).toMatchObject({ received: 4, done: 1, discarded: 1, failed: 1, waiting: 1, label: 'Garmin' });
    expect(garmin?.lastReceivedAt).toBe('2026-12-22T14:00:00.000Z');
    expect(result.find((p) => p.provider === 'coros')).toMatchObject({ received: 1, done: 1, label: 'COROS', reasons: [] });
  });

  it('agrupa pelo mesmo motivo e poe a plataforma com problema primeiro', () => {
    const result = summarizeProviderEvents([
      row({ provider: 'coros' }), row({ provider: 'coros' }),
      row({ status: 'discarded', lastError: 'anterior ao periodo autorizado' }),
      row({ status: 'discarded', lastError: 'anterior ao periodo autorizado', receivedAt: at('2026-12-22T15:00:00Z') }),
    ]);
    expect(result[0].provider).toBe('garmin');
    expect(result[0].reasons).toHaveLength(1);
    expect(result[0].reasons[0]).toMatchObject({ count: 2, lastAt: '2026-12-22T15:00:00.000Z' });
  });

  it('traduz os motivos e nunca devolve o texto tecnico cru', () => {
    expect(describeEventReason('activities', 'discarded', 'categoria nao autorizada pelo aluno')).toContain('não autorizou');
    expect(describeEventReason('sleeps', 'discarded', 'conexao encerrada')).toContain('não está conectada');
    expect(describeEventReason('activities', 'discarded', 'data de inicio no futuro')).toContain('futuro');
    expect(describeEventReason('activity_file', 'failed', 'token refresh falhou')).toContain('reconectar');
    const unknown = describeEventReason('activities', 'failed', 'SELECT * FROM secret_table password=abc123');
    expect(unknown).not.toContain('SELECT');
    expect(unknown).not.toContain('abc123');
    expect(describeEventReason('xyz', 'discarded', null)).toContain('Descartado');
  });

  it('lista vazia devolve vazio', () => {
    expect(summarizeProviderEvents([])).toEqual([]);
  });
});

describe('servico de saude dos avisos (somente leitura)', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const source: string = require('fs').readFileSync(require('path').join(__dirname, '../src/coach/provider-event-health.service.ts'), 'utf8');

  it('nao escreve nada, nao seleciona payload e nao devolve a conta externa', () => {
    expect(source).not.toMatch(/\.(create|createMany|update|updateMany|upsert|delete|deleteMany)\(/);
    expect(source).not.toMatch(/\$executeRaw|\$queryRaw/);
    expect(source).not.toContain('payload: true');
    expect(source).not.toContain('accessTokenEncrypted');
    // a conta externa so' aparece para casar avisos sem dono; o retorno e' montado so' por summarizeProviderEvents
    expect(source).toContain('summarizeProviderEvents(rows)');
  });
});
