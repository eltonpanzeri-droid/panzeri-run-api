// Mensalidades pagas pela LOJA (Apple/Google). Funcoes puras: transformam o aviso do RevenueCat (ou a consulta do periodo vigente) numa linha de StorePayment
// e as linhas gravadas na lista que o painel mostra. Nada aqui concede ou retira acesso; so' registra e exibe. Valor so' quando a loja informa, nunca estimado.

// So' estes eventos sao uma cobranca de mensalidade/compra. PRODUCT_CHANGE, UNCANCELLATION, CANCELLATION, EXPIRATION e BILLING_ISSUE nao entram: nao provam que houve cobranca.
export const STORE_PAYMENT_EVENT_TYPES: ReadonlySet<string> = new Set(['INITIAL_PURCHASE', 'RENEWAL', 'NON_RENEWING_PURCHASE']);

export type StorePaymentEventInput = {
  type?: string;
  transaction_id?: string;
  original_transaction_id?: string;
  product_id?: string;
  store?: string;
  environment?: string;
  period_type?: string;
  purchased_at_ms?: number;
  expiration_at_ms?: number;
  price_in_purchased_currency?: number;
  currency?: string;
};

export type StorePaymentSubscriptionInput = {
  store?: string;
  product_identifier?: string;
  purchase_date?: string | null;
  expires_date?: string | null;
  period_type?: string | null;
  store_transaction_id?: string | null;
  original_transaction_id?: string | null;
  is_sandbox?: boolean;
};

export type StorePaymentRow = {
  userId: string;
  transactionId: string;
  originalTransactionId: string | null;
  store: string | null;
  productId: string | null;
  eventType: string;
  periodType: string | null;
  environment: 'PRODUCTION' | 'SANDBOX';
  purchasedAt: Date;
  expiresAt: Date | null;
  amount: number | null;
  currency: string | null;
  source: 'webhook' | 'sync';
};

const text = (value: unknown): string | null => (typeof value === 'string' && value.trim() ? value.trim() : null);
const validDate = (value: Date | null): Date | null => (value && Number.isFinite(value.getTime()) ? value : null);
const fromMs = (ms: unknown): Date | null => (typeof ms === 'number' && Number.isFinite(ms) && ms > 0 ? validDate(new Date(ms)) : null);
const fromIso = (iso: unknown): Date | null => (typeof iso === 'string' && iso ? validDate(new Date(iso)) : null);
const upperOrNull = (value: unknown): string | null => text(value)?.toUpperCase() ?? null;

export function storePaymentFromEvent(userId: string, event: StorePaymentEventInput | undefined): StorePaymentRow | null {
  if (!event || !STORE_PAYMENT_EVENT_TYPES.has(event.type ?? '')) return null;
  const transactionId = text(event.transaction_id);
  const purchasedAt = fromMs(event.purchased_at_ms);
  if (!transactionId || !purchasedAt) return null; // sem id da transacao ou sem data: nao registra (nunca inventar)
  const price = event.price_in_purchased_currency;
  const currency = text(event.currency);
  const hasAmount = typeof price === 'number' && Number.isFinite(price) && price > 0 && Boolean(currency);
  return {
    userId,
    transactionId,
    originalTransactionId: text(event.original_transaction_id),
    store: upperOrNull(event.store),
    productId: text(event.product_id),
    eventType: event.type as string,
    periodType: upperOrNull(event.period_type),
    environment: upperOrNull(event.environment) === 'SANDBOX' ? 'SANDBOX' : 'PRODUCTION',
    purchasedAt,
    expiresAt: fromMs(event.expiration_at_ms),
    amount: hasAmount ? price : null,
    currency: hasAmount ? currency : null,
    source: 'webhook',
  };
}

// Periodo vigente segundo a consulta ao RevenueCat (so' o ultimo periodo de cada produto; nao traz o historico). Sem valor: essa consulta nao informa preco.
export function storePaymentFromSubscription(userId: string, subscription: StorePaymentSubscriptionInput): StorePaymentRow | null {
  const transactionId = text(subscription.store_transaction_id);
  const purchasedAt = fromIso(subscription.purchase_date);
  if (!transactionId || !purchasedAt) return null;
  return {
    userId,
    transactionId,
    originalTransactionId: text(subscription.original_transaction_id),
    store: upperOrNull(subscription.store),
    productId: text(subscription.product_identifier),
    eventType: 'SYNC',
    periodType: upperOrNull(subscription.period_type),
    environment: subscription.is_sandbox ? 'SANDBOX' : 'PRODUCTION',
    purchasedAt,
    expiresAt: fromIso(subscription.expires_date),
    amount: null,
    currency: null,
    source: 'sync',
  };
}

export type StorePaymentStored = {
  id: string;
  transactionId: string;
  store: string | null;
  productId: string | null;
  periodType: string | null;
  environment: string;
  purchasedAt: Date;
  expiresAt: Date | null;
  amount: { toString(): string } | number | null;
  currency: string | null;
  source: string;
};

export type StorePaymentView = {
  id: string;
  storeLabel: string;
  purchasedAt: string;
  coversUntil: string | null;
  amount: number | null;
  currency: string | null;
  freeTrial: boolean;
  source: string;
};

export function storeLabelOfStore(store: string | null | undefined): string {
  const value = (store ?? '').toUpperCase();
  if (value === 'APP_STORE' || value === 'MAC_APP_STORE') return 'App Store (Apple)';
  if (value === 'PLAY_STORE') return 'Google Play';
  return 'Loja do celular';
}

// Mais recente primeiro. Compra de teste (SANDBOX) nunca aparece como mensalidade paga.
export function storePaymentsView(rows: StorePaymentStored[]): StorePaymentView[] {
  return rows
    .filter((row) => row.environment !== 'SANDBOX')
    .sort((a, b) => b.purchasedAt.getTime() - a.purchasedAt.getTime())
    .map((row) => {
      const amount = row.amount == null ? null : Number(row.amount.toString());
      return {
        id: row.id,
        storeLabel: storeLabelOfStore(row.store),
        purchasedAt: row.purchasedAt.toISOString(),
        coversUntil: row.expiresAt ? row.expiresAt.toISOString() : null,
        amount: amount != null && Number.isFinite(amount) ? amount : null,
        currency: row.currency,
        freeTrial: (row.periodType ?? '') === 'TRIAL',
        source: row.source,
      };
    });
}
