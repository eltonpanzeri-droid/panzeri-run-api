import { BillingService } from '../src/billing/billing.service';
import { buildTrialConvertedNotice, buildTrialStartedNotice, isStoreTrial, planTypeFromProductId, planValueLabel } from '../src/billing/store-plans';

// 28/12/2026 (ordem de Elton): teste gratis de 14 dias nas lojas. Teste gratis NUNCA e' pagamento: nao comemora, nao manda e-mail de pagamento e nao grava firstPaidAt.
// A conversao (RENEWAL com periodo normal depois do TRIAL) e' o primeiro pagamento. Prisma e servicos externos totalmente simulados.
type Dict = Record<string, jest.Mock>;

function build(opts: { userStatus?: string; studentCode?: number | null; hadTrial?: boolean; billingRow?: { id: string; firstPaidAt: Date | null } | null; statusChanges?: boolean } = {}) {
  const { userStatus = 'pending', studentCode = null, hadTrial = false, billingRow = null, statusChanges = true } = opts;
  const billingEvent: Dict = { create: jest.fn().mockResolvedValue({}), findFirst: jest.fn().mockResolvedValue(null) };
  const billingSubscription: Dict = { findUnique: jest.fn().mockResolvedValue(billingRow), create: jest.fn().mockResolvedValue({}), updateMany: jest.fn().mockResolvedValue({ count: 1 }), update: jest.fn().mockResolvedValue({}) };
  const storePayment: Dict = { create: jest.fn().mockResolvedValue({}), findFirst: jest.fn().mockResolvedValue(hadTrial ? { id: 'sp-1' } : null), createMany: jest.fn() };
  const row = { name: 'Aluna Teste', email: 'aluna@x.com', subscriptionStatus: userStatus, studentCode, isTestAccount: false, accountStatus: 'active' };
  const user: Dict = {
    findUnique: jest.fn().mockResolvedValue(row),
    findUniqueOrThrow: jest.fn().mockResolvedValue({ ...row, studentCode: studentCode ?? 70, acquisitionAttribution: null }),
    updateMany: jest.fn().mockResolvedValue({ count: statusChanges ? 1 : 0 }),
    update: jest.fn().mockResolvedValue({}),
  };
  const prisma = { billingEvent, billingSubscription, storePayment, user, $transaction: jest.fn(async (ops: Array<Promise<unknown>>) => Promise.all(ops)) };
  const config = { get: jest.fn((key: string) => (key === 'REVENUECAT_WEBHOOK_SECRET' ? 'rc-secret' : undefined)) };
  const telegram = { notifyCoach: jest.fn().mockResolvedValue(undefined) };
  const messaging = { sendEmail: jest.fn().mockResolvedValue(undefined) };
  const trainingPlans = { generateFirstWeekIfNeeded: jest.fn().mockResolvedValue(undefined) };
  const notifications = { notifyUserIfNotRecent: jest.fn().mockResolvedValue(undefined), notifyUser: jest.fn().mockResolvedValue(undefined) };
  const service = new BillingService(prisma as never, config as never, telegram as never, messaging as never, trainingPlans as never, notifications as never, { sendEvent: jest.fn() } as never, { record: jest.fn() } as never);
  jest.spyOn(service as never, 'createWelcomeNotificationOnce' as never).mockResolvedValue(undefined as never);
  jest.spyOn(service as never, 'assignStudentCodeIfNeeded' as never).mockResolvedValue(undefined as never);
  jest.spyOn(service as never, 'triggerFirstWeekGeneration' as never).mockReturnValue(undefined as never);
  return { service, user, billingSubscription, telegram, messaging, storePayment };
}
const rc = (type: string, extra: Record<string, unknown> = {}) => ({ event: { type, app_user_id: 'user-1', product_id: 'panzeri_run_anual', transaction_id: 'tx-1', purchased_at_ms: Date.UTC(2026, 11, 28, 15, 0, 0), environment: 'PRODUCTION', store: 'PLAY_STORE', ...extra } });

describe('planos pelo identificador do produto', () => {
  it('reconhece os tres planos novos; qualquer outro produto e o mensal antigo de R$ 19,90', () => {
    expect(planTypeFromProductId('panzeri_run_anual')).toBe('anual');
    expect(planTypeFromProductId('panzeri_run_semestral')).toBe('semestral');
    expect(planTypeFromProductId('panzeri_run_avulso')).toBe('avulso');
    expect(planTypeFromProductId('panzeri_run_mes_a_mes')).toBe('avulso');
    expect(planTypeFromProductId('panzeri_run_planos:mes-a-mes')).toBe('avulso');
    expect(planTypeFromProductId('panzeri_run_planos:semestral-6m')).toBe('semestral');
    expect(planTypeFromProductId('panzeri_run_planos:anual')).toBe('anual');
    expect(planTypeFromProductId('panzeri_run_mensal:mensal')).toBe('mensal_legado');
    expect(planTypeFromProductId('panzeri_run_mensal')).toBe('mensal_legado');
    expect(planTypeFromProductId('panzeri_monthly')).toBe('mensal_legado');
    expect(planTypeFromProductId(null)).toBe('mensal_legado');
    expect(planValueLabel('mensal_legado')).toBe('R$ 19,90');
  });
  it('TRIAL em qualquer caixa e espaco; ausente ou NORMAL nao e teste', () => {
    expect(isStoreTrial({ period_type: 'TRIAL' })).toBe(true);
    expect(isStoreTrial({ period_type: ' trial ' })).toBe(true);
    expect(isStoreTrial({ period_type: 'NORMAL' })).toBe(false);
    expect(isStoreTrial({})).toBe(false);
    expect(isStoreTrial(undefined)).toBe(false);
  });
});

describe('inicio do teste gratis', () => {
  it('libera o acesso, avisa como TESTE com o plano escolhido e nao diz pagamento recebido nem manda e-mail de pagamento', async () => {
    const { service, telegram, messaging, user, billingSubscription } = build();
    await service.processRevenueCatWebhook('Bearer rc-secret', rc('INITIAL_PURCHASE', { period_type: 'TRIAL', expiration_at_ms: Date.UTC(2027, 0, 11, 15, 0, 0) }));
    expect(user.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ subscriptionStatus: 'active', subscriptionProvider: 'revenuecat' }) }));
    const text = telegram.notifyCoach.mock.calls.map((c) => c[0] as string).join('\n');
    expect(text).toContain('começou o teste grátis');
    expect(text).toContain('Plano escolhido: Anual');
    expect(text).toContain('R$ 514,90 por ano');
    expect(text).toContain('Google Play');
    expect(text).toContain('termina em 11/01/2027');
    expect(text).toContain('Ainda NÃO é pagamento');
    expect(text).not.toContain('Pagamento recebido');
    expect(messaging.sendEmail).toHaveBeenCalledTimes(1);
    expect(messaging.sendEmail.mock.calls[0][1].trigger).toBe('trial_started');
    expect(JSON.stringify(messaging.sendEmail.mock.calls[0][1])).not.toMatch(/pagamento/i);
    expect(billingSubscription.create).not.toHaveBeenCalled(); // sem firstPaidAt
    expect(billingSubscription.updateMany).not.toHaveBeenCalled();
  });
  it('aviso repetido do mesmo evento (status ja ativo): nada de novo e nada de firstPaidAt', async () => {
    const { service, telegram, messaging, billingSubscription } = build({ userStatus: 'active', studentCode: 70, statusChanges: false });
    await service.processRevenueCatWebhook('Bearer rc-secret', rc('INITIAL_PURCHASE', { period_type: 'TRIAL' }));
    expect(telegram.notifyCoach).not.toHaveBeenCalled();
    expect(messaging.sendEmail).not.toHaveBeenCalled();
    expect(billingSubscription.create).not.toHaveBeenCalled();
  });
  it('sem a data de fim do teste o aviso nao inventa data', () => {
    const text = buildTrialStartedNotice({ studentName: 'A', studentCode: '0000001', email: 'a@x.com', productId: 'panzeri_run_semestral', storeLabel: 'App Store' });
    expect(text).toContain('Semestral');
    expect(text).toContain('O teste grátis já começou.');
    expect(text).not.toMatch(/termina em/);
  });
});

describe('teste que vira assinatura paga', () => {
  it('RENEWAL normal depois do TRIAL grava o primeiro pagamento uma vez e avisa o treinador', async () => {
    const { service, telegram, billingSubscription } = build({ userStatus: 'active', studentCode: 70, hadTrial: true, billingRow: { id: 'b1', firstPaidAt: null }, statusChanges: false });
    await service.processRevenueCatWebhook('Bearer rc-secret', rc('RENEWAL', { period_type: 'NORMAL', transaction_id: 'tx-2' }));
    expect(billingSubscription.updateMany).toHaveBeenCalledWith({ where: { id: 'b1', firstPaidAt: null }, data: expect.objectContaining({ provider: 'revenuecat', firstPaidPaymentId: 'revenuecat:tx-2' }) });
    expect(telegram.notifyCoach.mock.calls[0][0]).toContain('O teste virou assinatura paga');
  });
  it('sem registro de teste anterior, uma renovacao comum nao vira primeiro pagamento', async () => {
    const { service, telegram, billingSubscription } = build({ userStatus: 'active', studentCode: 70, hadTrial: false, billingRow: { id: 'b1', firstPaidAt: null }, statusChanges: false });
    await service.processRevenueCatWebhook('Bearer rc-secret', rc('RENEWAL', { period_type: 'NORMAL' }));
    expect(billingSubscription.updateMany).not.toHaveBeenCalled();
    expect(telegram.notifyCoach).not.toHaveBeenCalled();
  });
  it('conversao ja registrada (firstPaidAt preenchido): idempotente, sem novo aviso', async () => {
    const { service, telegram, billingSubscription } = build({ userStatus: 'active', studentCode: 70, hadTrial: true, billingRow: { id: 'b1', firstPaidAt: new Date() }, statusChanges: false });
    await service.processRevenueCatWebhook('Bearer rc-secret', rc('RENEWAL', { period_type: 'NORMAL' }));
    expect(billingSubscription.updateMany).not.toHaveBeenCalled();
    expect(telegram.notifyCoach).not.toHaveBeenCalled();
  });
  it('corrida: se outra entrega gravou primeiro (count 0) nao avisa duas vezes', async () => {
    const { service, telegram, billingSubscription } = build({ userStatus: 'active', studentCode: 70, hadTrial: true, billingRow: { id: 'b1', firstPaidAt: null }, statusChanges: false });
    billingSubscription.updateMany.mockResolvedValue({ count: 0 });
    await service.processRevenueCatWebhook('Bearer rc-secret', rc('RENEWAL', { period_type: 'NORMAL' }));
    expect(telegram.notifyCoach).not.toHaveBeenCalled();
  });
  it('falha ao gravar a conversao nunca derruba o webhook', async () => {
    const { service, billingSubscription } = build({ userStatus: 'active', studentCode: 70, hadTrial: true, billingRow: { id: 'b1', firstPaidAt: null }, statusChanges: false });
    billingSubscription.updateMany.mockRejectedValue(new Error('banco fora'));
    await expect(service.processRevenueCatWebhook('Bearer rc-secret', rc('RENEWAL', { period_type: 'NORMAL' }))).resolves.toEqual({ received: true });
  });
  it('texto da conversao traz plano, valor e loja', () => {
    const text = buildTrialConvertedNotice({ studentName: 'A', studentCode: '0000001', email: 'a@x.com', productId: 'panzeri_run_anual', storeLabel: 'App Store' });
    expect(text).toContain('Plano: Anual, R$ 514,90 por ano (R$ 42,91 por mês)');
    expect(text).toContain('App Store');
  });
});

describe('o mensal antigo e a cortesia nao mudam', () => {
  it('compra comum do mensal antigo continua "Pagamento recebido" com R$ 19,90 e e-mail de pagamento', async () => {
    const { service, telegram, messaging } = build();
    await service.processRevenueCatWebhook('Bearer rc-secret', rc('INITIAL_PURCHASE', { product_id: 'panzeri_run_mensal' }));
    expect(telegram.notifyCoach.mock.calls[0][0]).toContain('Eba!! Pagamento recebido no Panzeri Run!');
    expect(telegram.notifyCoach.mock.calls[0][0]).toContain('Valor: R$ 19,90 via Google Play');
    expect(messaging.sendEmail.mock.calls[0][1].trigger).toBe('payment_confirmed');
  });
  it('compra comum de plano novo sem teste mostra o valor do plano, nao R$ 19,90', async () => {
    const { service, telegram } = build();
    await service.processRevenueCatWebhook('Bearer rc-secret', rc('INITIAL_PURCHASE', { product_id: 'panzeri_run_semestral' }));
    expect(telegram.notifyCoach.mock.calls[0][0]).toContain('R$ 289,90 a cada 6 meses');
    expect(telegram.notifyCoach.mock.calls[0][0]).not.toContain('19,90');
  });
  it('cortesia (manual_active) que inicia um teste continua protegida: o status nunca e rebaixado por evento que nao e compra', async () => {
    const { service, user } = build({ userStatus: 'manual_active', studentCode: 50 });
    await service.processRevenueCatWebhook('Bearer rc-secret', rc('EXPIRATION'));
    expect(user.updateMany).not.toHaveBeenCalled();
  });
});
