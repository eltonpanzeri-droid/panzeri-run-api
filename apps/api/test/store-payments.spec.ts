import { BillingService } from '../src/billing/billing.service';
import { storePaymentFromEvent, storePaymentFromSubscription, storePaymentsView } from '../src/billing/store-payments';

// 21/12/2026 (ordem de Elton): o painel precisa mostrar quais mensalidades o aluno pagou de verdade pela loja (Apple/Google), mes a mes.
const MS = Date.parse('2026-12-09T13:00:00Z');
const renewal = { type: 'RENEWAL', app_user_id: 'u1', transaction_id: 'tx-2', original_transaction_id: 'tx-1', product_id: 'panzeri_mensal', store: 'APP_STORE', environment: 'PRODUCTION', period_type: 'NORMAL', purchased_at_ms: MS, expiration_at_ms: MS + 31 * 86_400_000, price_in_purchased_currency: 19.9, currency: 'BRL' };

describe('storePaymentFromEvent', () => {
  it('RENEWAL vira uma mensalidade com data, validade e o valor que a loja informou', () => {
    const row = storePaymentFromEvent('u1', renewal)!;
    expect(row).toMatchObject({ userId: 'u1', transactionId: 'tx-2', store: 'APP_STORE', eventType: 'RENEWAL', environment: 'PRODUCTION', amount: 19.9, currency: 'BRL', source: 'webhook' });
    expect(row.purchasedAt.toISOString()).toBe('2026-12-09T13:00:00.000Z');
    expect(row.expiresAt?.toISOString()).toBe('2027-01-09T13:00:00.000Z');
  });
  it('sem valor informado, o valor fica nulo (nunca estimado)', () => {
    expect(storePaymentFromEvent('u1', { ...renewal, price_in_purchased_currency: undefined, currency: undefined })!.amount).toBeNull();
    expect(storePaymentFromEvent('u1', { ...renewal, price_in_purchased_currency: 0 })!.amount).toBeNull();
  });
  it('eventos que nao provam cobranca nao entram', () => {
    for (const type of ['CANCELLATION', 'EXPIRATION', 'BILLING_ISSUE', 'UNCANCELLATION', 'PRODUCT_CHANGE', 'TRANSFER', undefined]) {
      expect(storePaymentFromEvent('u1', { ...renewal, type })).toBeNull();
    }
  });
  it('sem id da transacao ou sem data nao registra', () => {
    expect(storePaymentFromEvent('u1', { ...renewal, transaction_id: undefined })).toBeNull();
    expect(storePaymentFromEvent('u1', { ...renewal, purchased_at_ms: undefined })).toBeNull();
    expect(storePaymentFromEvent('u1', undefined)).toBeNull();
  });
});

describe('storePaymentFromSubscription (periodo vigente)', () => {
  it('usa o id da ultima transacao, sem valor', () => {
    const row = storePaymentFromSubscription('u1', { store: 'play_store', product_identifier: 'p', purchase_date: '2026-12-09T13:00:00Z', expires_date: '2027-01-09T13:00:00Z', store_transaction_id: 'GPA.1', is_sandbox: false })!;
    expect(row).toMatchObject({ transactionId: 'GPA.1', store: 'PLAY_STORE', eventType: 'SYNC', source: 'sync', amount: null, environment: 'PRODUCTION' });
  });
  it('sem id ou sem data da compra nao registra', () => {
    expect(storePaymentFromSubscription('u1', { purchase_date: '2026-12-09T13:00:00Z' })).toBeNull();
    expect(storePaymentFromSubscription('u1', { store_transaction_id: 'x' })).toBeNull();
  });
});

describe('storePaymentsView', () => {
  const base = { id: 'a', transactionId: 't', store: 'APP_STORE', productId: 'p', periodType: 'NORMAL', environment: 'PRODUCTION', purchasedAt: new Date('2026-11-09T10:00:00Z'), expiresAt: new Date('2026-12-09T10:00:00Z'), amount: 19.9, currency: 'BRL', source: 'webhook' };
  it('mais recente primeiro, esconde compra de teste e marca periodo gratuito', () => {
    const view = storePaymentsView([
      { ...base, id: 'nov' },
      { ...base, id: 'dez', purchasedAt: new Date('2026-12-09T10:00:00Z') },
      { ...base, id: 'teste', environment: 'SANDBOX', purchasedAt: new Date('2026-12-20T10:00:00Z') },
      { ...base, id: 'gratis', periodType: 'TRIAL', purchasedAt: new Date('2026-10-09T10:00:00Z'), amount: null, currency: null },
    ]);
    expect(view.map((row) => row.id)).toEqual(['dez', 'nov', 'gratis']);
    expect(view[0]).toMatchObject({ storeLabel: 'App Store (Apple)', amount: 19.9, freeTrial: false });
    expect(view[2]).toMatchObject({ freeTrial: true, amount: null });
  });
});

function build(opts: { create?: jest.Mock; provider?: string } = {}) {
  const storePayment = { create: opts.create ?? jest.fn().mockResolvedValue({}), createMany: jest.fn().mockResolvedValue({ count: 1 }), findMany: jest.fn().mockResolvedValue([]) };
  const user: Record<string, jest.Mock> = {
    findUnique: jest.fn().mockResolvedValue({ accountStatus: 'active', isTestAccount: false, email: 'a@b.com', name: 'Volnei', subscriptionStatus: 'active', studentCode: 75, subscriptionProvider: opts.provider ?? 'revenuecat' }),
    updateMany: jest.fn().mockResolvedValue({ count: 0 }),
    update: jest.fn().mockResolvedValue({}),
  };
  const prisma = { storePayment, user, billingEvent: { create: jest.fn().mockResolvedValue({}), findFirst: jest.fn().mockResolvedValue(null) }, billingSubscription: { findUnique: jest.fn().mockResolvedValue(null) } };
  const config = { get: jest.fn((key: string) => (key === 'REVENUECAT_SECRET_API_KEY' ? 'rc-key' : undefined)) };
  const noop = { notifyCoach: jest.fn().mockResolvedValue(undefined), sendEmail: jest.fn(), generateFirstWeekIfNeeded: jest.fn(), notifyUserIfNotRecent: jest.fn(), notifyUser: jest.fn(), sendEvent: jest.fn() };
  const service = new BillingService(prisma as never, config as never, noop as never, noop as never, noop as never, noop as never, noop as never, noop as never);
  jest.spyOn(service as never, 'createWelcomeNotificationOnce' as never).mockResolvedValue(undefined as never);
  return { service, storePayment, user };
}

describe('aviso do RevenueCat grava a mensalidade', () => {
  it('RENEWAL grava uma linha', async () => {
    const { service, storePayment } = build();
    await (service as never as { handleRevenueCatEvent(e: unknown): Promise<unknown> }).handleRevenueCatEvent(renewal);
    expect(storePayment.create).toHaveBeenCalledTimes(1);
    expect(storePayment.create.mock.calls[0][0].data).toMatchObject({ userId: 'u1', transactionId: 'tx-2', amount: 19.9 });
  });
  it('aviso repetido (P2002) e falha ao gravar NUNCA derrubam o aviso', async () => {
    const dup = build({ create: jest.fn().mockRejectedValue({ code: 'P2002' }) });
    await expect((dup.service as never as { handleRevenueCatEvent(e: unknown): Promise<unknown> }).handleRevenueCatEvent(renewal)).resolves.toEqual({ received: true });
    const broken = build({ create: jest.fn().mockRejectedValue(new Error('banco fora')) });
    await expect((broken.service as never as { handleRevenueCatEvent(e: unknown): Promise<unknown> }).handleRevenueCatEvent(renewal)).resolves.toEqual({ received: true });
  });
  it('recuperacao por reconciliacao nao e pagamento novo', async () => {
    const { service, storePayment } = build();
    await (service as never as { handleRevenueCatEvent(e: unknown): Promise<unknown> }).handleRevenueCatEvent({ ...renewal, reconciliation_recovery: true });
    expect(storePayment.create).not.toHaveBeenCalled();
  });
});

describe('storePaymentsFor', () => {
  it('registra o periodo vigente consultado e lista; se a consulta falhar, lista o que ja esta gravado', async () => {
    const { service, storePayment } = build();
    jest.spyOn(service as never, 'fetchStoreSubscriptions' as never).mockResolvedValue([{ store: 'APP_STORE', product_identifier: 'p', purchase_date: '2026-12-09T13:00:00Z', expires_date: '2027-01-09T13:00:00Z', store_transaction_id: 'tx-9' }] as never);
    await service.storePaymentsFor('u1');
    expect(storePayment.createMany).toHaveBeenCalledWith(expect.objectContaining({ skipDuplicates: true }));
    jest.spyOn(service as never, 'fetchStoreSubscriptions' as never).mockRejectedValue(new Error('rede') as never);
    storePayment.createMany.mockClear();
    await expect(service.storePaymentsFor('u1')).resolves.toEqual([]);
    expect(storePayment.createMany).not.toHaveBeenCalled();
  });
  it('quem nao paga pela loja nao consulta o RevenueCat', async () => {
    const { service } = build({ provider: 'asaas' });
    const spy = jest.spyOn(service as never, 'fetchStoreSubscriptions' as never);
    await service.storePaymentsFor('u1');
    expect(spy).not.toHaveBeenCalled();
  });
});
