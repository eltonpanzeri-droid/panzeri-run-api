import { BadGatewayException, BadRequestException, forwardRef, Inject, Injectable, Logger, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { TelegramService, formatStudentCode } from './telegram.service';
import { MessagingService } from '../messaging/messaging.service';
import { TrainingPlansService } from '../training-plans/training-plans.service';
import { NotificationsService } from '../notifications/notifications.service';
import { MetaCapiService } from '../meta/meta-capi.service';
import { storePaymentFromEvent, storePaymentFromSubscription, storePaymentsView, type StorePaymentView } from './store-payments';
import { ReportTimelineService } from '../reporter/report-timeline.service';
import { STUDENT_REPORT_SOURCE_TYPES } from '../reporter/report-timeline.constants';
import { fetchAppleSubscriptionVerdict, readAppleCredentials } from './apple-store-status';
import { formatBRL } from './coupon-pricing';
import { CouponDefinition, CouponPlan, evaluateCoupon, priceLabelFromCharge } from './coupon-rules';
import { buildTrialConvertedNotice, buildTrialStartedNotice, isStoreTrial, planTypeFromProductId, planValueLabel } from './store-plans';
import { ensureExistingSubscriptionValue, verifyCreatedSubscriptionValue } from './coupon-charge';
import { capturedNotice, isOverdueDay, isStalePaidEvent, noticeKindOfEvent, overdueNotice, pickLatestRelevantPayment, settledNotice, type AsaasNoticeKind } from './asaas-notices';

type AsaasCustomer = { id: string };
type AsaasCustomerList = { data: AsaasCustomer[] };
type AsaasSubscription = { id: string; status: string; value?: number; nextDueDate?: string | null; deleted?: boolean };
type AsaasSubscriptionList = { data: AsaasSubscription[] };
type AsaasPayment = {
  id: string;
  status: string;
  invoiceUrl?: string | null;
  dateCreated?: string;
  dueDate?: string;
  value?: number;
  paymentDate?: string | null;
  clientPaymentDate?: string | null;
  confirmedDate?: string | null;
  // 17/11/2026: data prevista (cartao) e data real em que o Asaas libera o dinheiro
  estimatedCreditDate?: string | null;
  creditDate?: string | null;
};
type AsaasPaymentList = { data: AsaasPayment[]; totalCount?: number };
// Evento do RevenueCat (Apple App Store e Google Play usam o MESMO formato; o app_user_id e' o nosso userId).
type RevenueCatEvent = {
  type?: string;
  app_user_id?: string;
  product_id?: string;
  // 18/09 (CI-001, Fase 0 Data Layer): campos usados so para marcar firstPaidAt/firstPaidPaymentId na primeira compra.
  transaction_id?: string;
  original_transaction_id?: string;
  purchased_at_ms?: number;
  // 21/12/2026: usados so' para registrar a mensalidade paga pela loja (StorePayment).
  expiration_at_ms?: number;
  period_type?: string;
  price_in_purchased_currency?: number;
  currency?: string;
  // 09/11/2026 (caso Tiago): ambiente da compra no RevenueCat — 'SANDBOX' (teste: licenca de teste do Google, sandbox da Apple) ou 'PRODUCTION'. Ausente = desconhecido (comportamento antigo).
  environment?: string;
  // 09/11/2026: loja da compra no RevenueCat ('APP_STORE', 'PLAY_STORE', 'MAC_APP_STORE'...). Usada so' no texto do aviso ao treinador.
  store?: string;
  // Interno (nunca vem do RevenueCat): evento sintetico de RECUPERACAO por reconciliacao automatica — restaura o acesso sem anunciar nova transacao financeira.
  reconciliation_recovery?: boolean;
  // TRANSFER (compra restaurada em OUTRA conta): ids de origem e destino.
  transferred_from?: string[];
  transferred_to?: string[];
};
type RevenueCatSubscription = {
  expires_date?: string | null;
  original_purchase_date?: string | null;
  purchase_date?: string | null;
  period_type?: string | null;
  original_transaction_id?: string | null;
  store?: string;
  product_identifier?: string;
  // Renovacao automatica desligada na loja (acesso segue ate expires_date) e periodo de tolerancia de cobranca da Apple/Google.
  unsubscribe_detected_at?: string | null;
  grace_period_expires_date?: string | null;
  // Usados na consulta direta a Apple (ver apple-store-status.ts): id da transacao mais recente e ambiente (Sandbox ou producao).
  store_transaction_id?: string | null;
  is_sandbox?: boolean;
};
// 18/10/2026: resultado da reconciliacao com a loja. 'expired' = a loja CONFIRMOU que todas as assinaturas venceram; 'absent' = o RevenueCat nao
// tem nenhuma assinatura para a conta (NAO e' expiracao); falha de consulta nao vira resultado: lanca excecao e o ultimo estado e' preservado.
type StoreReconcileResult = {
  status: 'active' | 'inactive' | 'unchanged';
  store: string | null;
  outcome: 'active' | 'grace' | 'expired' | 'absent' | 'ignored';
  accessEndsAt: Date | null;
  renewalCanceled: boolean;
};
const STORE_READ_SYNC_TTL_MS = 60_000; // GET /billing/me automatico
const STORE_READ_SYNC_FORCED_TTL_MS = 10_000; // botao "Atualizar situacao"
const STORE_PERIODIC_SYNC_GAP_MS = 150; // folga entre consultas do lote ao RevenueCat

// Classifica as assinaturas devolvidas pelo RevenueCat. Compartilhado pela reconciliacao e pela verificacao de EXPIRATION do webhook.
// P3: data de expiracao/tolerancia presente mas ilegivel = resposta incompleta => lanca BadGateway (falha de validacao), nunca expiracao.
function classifyStoreSubscriptions(subscriptions: RevenueCatSubscription[], now: number) {
  const readDate = (value: string | null | undefined, fallback: number): number => {
    if (value === undefined || value === null || value === '') return fallback;
    const ms = new Date(value).getTime();
    if (Number.isNaN(ms)) throw new BadGatewayException('Resposta do RevenueCat com data de expiracao invalida.');
    return ms;
  };
  const expiryEnd = (s: RevenueCatSubscription) => readDate(s.expires_date, Number.POSITIVE_INFINITY);
  const graceEnd = (s: RevenueCatSubscription) => readDate(s.grace_period_expires_date, 0);
  for (const s of subscriptions) { expiryEnd(s); graceEnd(s); } // valida tudo antes de decidir qualquer coisa
  // P1: so' expires_date no futuro e' periodo PAGO. A tolerancia de cobranca (grace) preserva o acesso, mas NAO e' pagamento recebido.
  const live = subscriptions.filter((s) => expiryEnd(s) > now).sort((a, b) => expiryEnd(b) - expiryEnd(a));
  const graceSub = live.length === 0 ? subscriptions.find((s) => graceEnd(s) > now) : undefined;
  return { live, inGraceOnly: Boolean(graceSub), graceStore: graceSub?.store ?? null };
}
export type SubscriptionExposure = {
  channel: 'asaas' | 'store' | 'none';
  live: 'yes' | 'no' | 'unknown';
  // Cobrancas ja' emitidas (pendentes ou vencidas) que continuam validas se a assinatura NAO for removida. So' faz sentido no Asaas.
  pendingCharges: 'yes' | 'no' | 'unknown';
  asaasSubscriptionId: string | null;
};
type AsaasWebhookPayload = {
  event?: string;
  payment?: { id?: string; subscription?: string; status?: string; value?: number; dueDate?: string; estimatedCreditDate?: string | null; creditDate?: string | null };
};

// 05/09: estado de UX derivado dos campos reais do banco — nunca expoe subscriptionStatus raw
// para o frontend. Ver plano ELTON2/PLANO_COMUNICACAO_ASSINATURA.md.
export type SubscriptionUiState =
  | 'never_subscribed'
  | 'active'
  | 'cancellation_scheduled'
  | 'overdue'
  | 'ex_subscriber';

export type SubscriptionContext = {
  state: SubscriptionUiState;
  // true se studentCode IS NOT NULL — ja teve acesso ativo (pago, cupom ou cortesia)
  // Garantia: nunca usar linguagem de "primeira assinatura" quando true
  hasHadAccess: boolean;
  ctaLabel: string | null;
  // 'open_checkout':  chamar POST /billing/checkout (primeiro acesso)
  // 'pay_overdue':    abrir actionUrl (fatura pendente no Asaas via overdueInvoiceUrl)
  // 'reactivate':     chamar POST /billing/checkout (ex-assinante retomando)
  ctaAction: 'open_checkout' | 'pay_overdue' | 'reactivate' | null;
  // Preenchida apenas para 'pay_overdue'; resolve via BillingSubscription.overdueInvoiceUrl
  actionUrl: string | null;
  // Apenas quando state = 'cancellation_scheduled': data em que o acesso termina
  accessEndsAt: string | null;
  statusMessage: string;
  detailMessage: string | null;
};

export function deriveSubscriptionContext(
  user: {
    subscriptionStatus: string;
    subscriptionCancelRequestedAt: Date | null;
    studentCode: number | null;
  },
  billing: { overdueInvoiceUrl: string | null; nextChargeAt: Date | null } | null,
  options: { storeManaged?: boolean } = {},
): SubscriptionContext {
  const status = user.subscriptionStatus;
  const hasHadAccess = user.studentCode != null;

  // cancellation_scheduled: acesso ativo mas auto-renew desligado (RevenueCat)
  if (['active', 'manual_active', 'grace'].includes(status) && user.subscriptionCancelRequestedAt) {
    const accessEndsAt = billing?.nextChargeAt ? billing.nextChargeAt.toISOString().slice(0, 10) : null;
    return {
      state: 'cancellation_scheduled',
      hasHadAccess,
      ctaLabel: 'Manter assinatura',
      ctaAction: null,
      actionUrl: null,
      accessEndsAt,
      statusMessage: accessEndsAt ? `Ativa até ${formatDateBR(accessEndsAt)}` : 'Cancelamento agendado',
      detailMessage: `Cancelamento registrado. Você continua com acesso${accessEndsAt ? ` até ${formatDateBR(accessEndsAt)}` : ' até o fim do período pago'}.`,
    };
  }

  if (['active', 'manual_active', 'grace'].includes(status)) {
    return {
      state: 'active',
      hasHadAccess,
      ctaLabel: null,
      ctaAction: null,
      actionUrl: null,
      accessEndsAt: null,
      statusMessage: 'Ativa',
      detailMessage: null,
    };
  }

  if (status === 'overdue') {
    return {
      state: 'overdue',
      hasHadAccess,
      ctaLabel: 'Regularizar pagamento',
      ctaAction: 'pay_overdue',
      actionUrl: billing?.overdueInvoiceUrl ?? null,
      accessEndsAt: null,
      statusMessage: 'Pagamento pendente',
      detailMessage:
        'Seu último pagamento não foi confirmado, isso pode ter ocorrido por um problema com o cartão cadastrado. Toque no botão abaixo para pagar a fatura pendente com outro cartão.',
    };
  }

  if (status === 'canceled') {
    // 18/10/2026: assinatura da loja vencida e dita como expirada (diferente de ativa e de cancelada com acesso vigente).
    return {
      state: 'ex_subscriber',
      hasHadAccess,
      ctaLabel: 'Retomar programa',
      ctaAction: 'reactivate',
      actionUrl: null,
      accessEndsAt: null,
      statusMessage: options.storeManaged ? 'Assinatura expirada' : 'Acesso encerrado',
      detailMessage: options.storeManaged ? 'Sua assinatura da loja expirou. Assine novamente para retomar seu programa.' : 'Seu acesso foi encerrado. Retome seu programa quando quiser.',
    };
  }

  // status === 'pending': distingue nunca-assinou de ex-assinante em edge case
  if (hasHadAccess) {
    return {
      state: 'ex_subscriber',
      hasHadAccess,
      ctaLabel: 'Retomar programa',
      ctaAction: 'reactivate',
      actionUrl: null,
      accessEndsAt: null,
      statusMessage: 'Acesso encerrado',
      detailMessage: 'Seu acesso foi encerrado. Retome seu programa quando quiser.',
    };
  }

  return {
    state: 'never_subscribed',
    hasHadAccess: false,
    ctaLabel: 'Ativar assinatura',
    ctaAction: 'open_checkout',
    actionUrl: null,
    accessEndsAt: null,
    statusMessage: 'Aguardando ativação',
    detailMessage: null,
  };
}

function formatDateBR(isoDate: string): string {
  const [year, month, day] = isoDate.split('-');
  return `${day}/${month}/${year}`;
}

const ACTIVE_STATUSES = new Set(['received', 'confirmed', 'received_in_cash']);

const OVERDUE_STATUSES = new Set(['overdue', 'refunded', 'refund_requested', 'chargeback_requested', 'chargeback_dispute']);
const ACTIVE_EVENTS = new Set(['PAYMENT_CONFIRMED', 'PAYMENT_RECEIVED']);
const OVERDUE_EVENTS = new Set(['PAYMENT_OVERDUE', 'PAYMENT_REFUNDED', 'PAYMENT_REFUND_REQUESTED', 'PAYMENT_CHARGEBACK_REQUESTED', 'PAYMENT_CHARGEBACK_DISPUTE']);
const CANCELED_EVENTS = new Set(['PAYMENT_DELETED', 'SUBSCRIPTION_DELETED', 'SUBSCRIPTION_INACTIVATED']);

function resolveAppStatusFromEvent(event?: string): 'active' | 'overdue' | 'canceled' | null {
  if (!event) return null;
  if (ACTIVE_EVENTS.has(event)) return 'active';
  if (OVERDUE_EVENTS.has(event)) return 'overdue';
  if (CANCELED_EVENTS.has(event)) return 'canceled';
  return null;
}
// 19/09: "primeira compra" = transicao REAL para ativo de quem ainda nao tinha acesso pago:
//  - studentCode null: nunca teve acesso (o codigo so' e' atribuido na 1a ativacao — pagamento, cupom
//    ou cortesia), ou
//  - vinha de 'manual_active': testador/cortesia que passou a pagar de verdade.
// Reativacao (cancelado/atrasado/pendente COM studentCode) NAO e' primeira compra, e uma renovacao
// (status ja 'active', sem transicao) tambem nao. Isso impede que assinantes antigos (anteriores a
// instrumentacao, firstPaidAt null) ganhem uma "primeira compra" falsa na 1a renovacao pos-deploy.
// 09/11/2026 (caso Tiago): compra de TESTE nao e' compra real. O ambiente vem do RevenueCat; qualquer outro valor (ou ausencia) e' tratado como desconhecido e mantem o comportamento antigo.
export function storeEnvironmentOf(event: { environment?: unknown } | undefined): 'SANDBOX' | 'PRODUCTION' | null {
  const value = typeof event?.environment === 'string' ? event.environment.trim().toUpperCase() : '';
  return value === 'SANDBOX' || value === 'PRODUCTION' ? value : null;
}

// Nome da loja para o aviso ao treinador (09/11/2026): "App Store" ou "Google Play"; loja desconhecida mantem o texto generico.
export function storeLabelOf(store: unknown): string {
  const value = typeof store === 'string' ? store.trim().toUpperCase().replace(/[\s-]+/g, '_') : '';
  if (value === 'APP_STORE' || value === 'MAC_APP_STORE') return 'App Store';
  if (value === 'PLAY_STORE') return 'Google Play';
  return 'App Store / Google Play';
}

// Contas de revisao da Apple/Google ficam SEMPRE marcadas como teste, mesmo depois de uma compra de producao.
export function isStoreReviewAccountEmail(email: string | null | undefined): boolean {
  const value = (email ?? '').toLowerCase();
  return value.startsWith('revisao-apple-') || value.startsWith('revisao-google-');
}

function isFirstPurchaseTransition(prevStatus: string | null | undefined, studentCode: number | null | undefined): boolean {
  return studentCode == null || prevStatus === 'manual_active';
}

const PLAN_PRICE = 19.9;
const PLAN_DESCRIPTION = 'Panzeri Run - Plano mensal';
// Eventos do RevenueCat que dao acesso (compra inicial, renovacao, religou o auto-renew, trocou
// de produto ainda dentro da mesma assinatura ativa). CANCELLATION nao entra aqui de proposito:
// a aluna desligou o auto-renew mas continua com acesso ate o fim do periodo ja pago — so
// EXPIRATION (quando esse periodo realmente acaba) e que deve cortar o acesso.
const REVENUECAT_ACTIVE_EVENTS = new Set(['INITIAL_PURCHASE', 'RENEWAL', 'UNCANCELLATION', 'PRODUCT_CHANGE', 'NON_RENEWING_PURCHASE']);
const REVENUECAT_OVERDUE_EVENTS = new Set(['BILLING_ISSUE']);
const REVENUECAT_CANCELED_EVENTS = new Set(['EXPIRATION', 'REFUND']);

// Bug real corrigido 27/08: as comparacoes de vencimento abaixo usavam `new Date(payment.dueDate)`
// direto contra `new Date()` — como dueDate vem do Asaas so como "AAAA-MM-DD" (sem hora), o
// JavaScript interpreta isso como meia-noite UTC, que em Brasilia (UTC-3) ja e' 21h do dia
// ANTERIOR. Resultado: uma cobranca com vencimento HOJE virava "vencida"/"pendente critica" a
// partir da noite anterior, derrubando o status da aluna (ex: Duane, vencimento 27/08) pra
// 'pending' e sumindo ela da lista de alunos (que exclui subscriptionStatus='pending', ver
// coach.service.ts). A comparacao certa e' por DIA de calendario em Brasilia, nao por timestamp.
function saoPauloDateString(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(date);
}

function resolveAppStatusFromRevenueCatEvent(eventType?: string): 'active' | 'overdue' | 'canceled' | null {
  if (!eventType) return null;
  if (REVENUECAT_ACTIVE_EVENTS.has(eventType)) return 'active';
  if (REVENUECAT_OVERDUE_EVENTS.has(eventType)) return 'overdue';
  if (REVENUECAT_CANCELED_EVENTS.has(eventType)) return 'canceled';
  return null;
}
const WELCOME_NOTIFICATION_TYPE = 'subscription_welcome';
const WELCOME_NOTIFICATION_TITLE = 'Bem-vindo ao Panzeri Run';
// 18/08 (Bloco 2 de onboarding): antes essa mensagem mandava direto pra "Rotina de treinos",
// porque a entrevista completa acontecia ANTES do pagamento. Agora a entrevista completa roda
// DEPOIS de pagar — o app ja direciona a aluna pra la sozinho ao abrir (ver rotina de
// redirecionamento em App.tsx), entao a mensagem so precisa confirmar isso, sem pedir pra
// procurar nada no menu.
const WELCOME_NOTIFICATION_MESSAGE = 'Pagamento confirmado! Estou muito feliz em poder conduzir você em sua jornada de treinos. Agora abra o aplicativo, vamos te guiar por uma entrevista completa para montar seu programa personalizado.';
// Se o link de pagamento nao abre visivelmente pro aluno (ver correcao do bloqueador de pop-up
// no app), ele tende a clicar em "Ativar assinatura" varias vezes seguidas — sem essa trava,
// cada clique gerava uma chamada nova pro Asaas e um aviso novo no Telegram do treinador (ja
// aconteceu na pratica: dezenas de avisos numa unica tentativa de pagamento). Dentro dessa
// janela, reaproveita o link ja gerado em vez de criar uma cobranca nova.
const CHECKOUT_RETRY_COOLDOWN_MS = 30 * 1000;

@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);
  private readonly recentCheckouts = new Map<string, { checkoutUrl: string; at: number }>();

  // 04/09: achado numa revisao pensando em escala — este mapa em memoria nunca perdia entradas
  // (so' cresce a cada tentativa de checkout, pra sempre, mesmo depois do cooldown de 30s expirar).
  // A 1000 assinantes ao longo de meses isso vira um vazamento de memoria lento e real, mesmo sendo
  // pequeno por entrada. Chamado toda vez que uma entrada nova e adicionada — custo desprezivel
  // (nao roda em request quente nenhum, so' em criacao de checkout).
  private pruneRecentCheckouts() {
    const cutoff = Date.now() - CHECKOUT_RETRY_COOLDOWN_MS;
    for (const [userId, entry] of this.recentCheckouts) {
      if (entry.at < cutoff) this.recentCheckouts.delete(userId);
    }
  }

  // Controle de frequencia da reconciliacao com a loja na leitura (GET /billing/me), por aluno. Em memoria: reiniciar so libera uma consulta.
  private readonly storeReadSyncAt = new Map<string, number>();
  private appleDisabledLogged = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly telegram: TelegramService,
    private readonly messaging: MessagingService,
    // forwardRef: TrainingPlansModule tambem importa BillingModule (por causa do TelegramService)
    // — injecao circular, precisa do forwardRef dos dois lados (ver billing.module.ts).
    @Inject(forwardRef(() => TrainingPlansService))
    private readonly trainingPlans: TrainingPlansService,
    private readonly notifications: NotificationsService,
    private readonly metaCapi: MetaCapiService,
    private readonly reportTimeline: ReportTimelineService,
  ) {}

  // Dispara a primeira geracao de treino assim que o pagamento e confirmado (generateFirstWeekIfNeeded
  // ja garante que so gera se for realmente a primeira vez) — nao bloqueia quem chamou, so loga se
  // falhar. Ver comentario completo em training-plans.service.ts.
  private triggerFirstWeekGeneration(userId: string) {
    void this.trainingPlans.generateFirstWeekIfNeeded(userId).catch((error) => {
      this.logger.warn(`generateFirstWeekIfNeeded falhou para ${userId} (nao bloqueante): ${(error as Error).message}`);
    });
  }

  async getMine(userId: string, options: { force?: boolean } = {}) {
    const asaasConfigured = this.isConfigured();
    const loadUserAndBilling = () => Promise.all([
      this.prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: {
          subscriptionStatus: true,
          subscriptionUpdatedAt: true,
          subscriptionCancelRequestedAt: true,
          subscriptionProvider: true,
          studentCode: true,
          cpf: true,
          subscriptionManualOverride: true,
        },
      }),
      this.prisma.billingSubscription.findUnique({ where: { userId } }),
    ]);
    let [user, billing] = await loadUserAndBilling();

    // 18/10/2026: assinatura da loja (Apple/Google) e reconciliada com o RevenueCat na leitura (respeita a data real de expiracao). Se a consulta falhar,
    // o ultimo estado conhecido e preservado e syncError=true faz o app NAO dizer que a situacao foi atualizada.
    let syncError = false;
    const storeRead = await this.reconcileStoreOnRead(userId, user, Boolean(options.force));
    if (storeRead.failed) syncError = true;
    if (storeRead.ran) [user, billing] = await loadUserAndBilling();

    let appStatus = user.subscriptionStatus;
    let providerStatus = billing?.providerStatus ?? null;
    let nextChargeAt = billing?.nextChargeAt ?? null;

    // Se o treinador liberou o acesso manualmente (ex: aluno pagou por um link avulso e o
    // treinador confirmou no painel), essa decisao nao pode ser desfeita sozinha so porque o
    // aluno abriu a aba de assinatura e o Asaas ainda nao registrou o pagamento daquele link
    // especifico — isso ja aconteceu e derrubou o acesso de uma aluna sem ninguem perceber.
    // 04/11/2026: quem paga pela loja (provider 'revenuecat') nunca e' reconciliado com o Asaas — uma assinatura/cobranca antiga do Asaas nao pode bloquear quem esta em dia na loja.
    if (billing?.externalSubscriptionId && asaasConfigured && !user.subscriptionManualOverride && user.subscriptionProvider !== 'revenuecat') {
      try {
        const refreshed = await this.refreshFromAsaas(billing.id, userId, billing.externalSubscriptionId);
        appStatus = refreshed.appStatus;
        providerStatus = refreshed.providerStatus;
        nextChargeAt = refreshed.nextChargeAt;
      } catch {
        syncError = true;
      }
    }

    // 05/09: subscriptionContext derivado dos campos atuais (pos-sync quando aplicavel) — additive,
    // preserva todos os campos existentes para compatibilidade com versoes antigas do app.
    const latestBilling = billing ? await this.prisma.billingSubscription.findUnique({ where: { userId } }) : null;
    const activeCoupon = await this.activeCouponDiscount(userId);
    const subscriptionContext = deriveSubscriptionContext(
      { subscriptionStatus: appStatus, subscriptionCancelRequestedAt: user.subscriptionCancelRequestedAt, studentCode: user.studentCode },
      latestBilling ? { overdueInvoiceUrl: latestBilling.overdueInvoiceUrl ?? null, nextChargeAt: latestBilling.nextChargeAt ?? null } : null,
      { storeManaged: user.subscriptionProvider === 'revenuecat' },
    );

    return {
      provider: billing?.provider ?? 'asaas',
      // Assinatura da loja (Apple/Google): so' a loja cancela. O app abre a gestao da loja em vez de chamar /billing/cancel.
      storeManaged: user.subscriptionProvider === 'revenuecat',
      planName: PLAN_DESCRIPTION,
      priceLabel: activeCoupon ? priceLabelFromCharge(PLAN_PRICE, activeCoupon.plan.chargeValue, activeCoupon.plan.discountLabel) : priceLabelFromCharge(PLAN_PRICE, PLAN_PRICE),
      couponCode: activeCoupon?.code ?? null,
      chargeValue: activeCoupon ? activeCoupon.plan.chargeValue : PLAN_PRICE,
      status: appStatus,
      providerStatus,
      hasCpf: Boolean(user.cpf),
      checkoutUrl: appStatus === 'manual_active' ? null : billing?.checkoutUrl ?? null,
      nextChargeAt,
      updatedAt: user.subscriptionUpdatedAt,
      canCancel: billing?.provider !== 'coupon' && Boolean(['active', 'manual_active', 'grace', 'pending'].includes(appStatus)),
      syncError,
      subscriptionContext,
    };
  }

  // Historico de faturas (pedido do treinador 16/08, apos o caso da Eduarda — algo tipo a tela
  // de "Historico de contas" da Cemig: mes, valor, status). Usado tanto pelo proprio aluno
  // quanto pelo treinador no painel — mesma lista, dois lugares. So leitura, nunca cria/altera
  // nada no Asaas.
  // Primeira cobranca real depois do teste gratis da loja: grava firstPaidAt uma unica vez e avisa o treinador. Falha aqui nunca atrapalha o acesso da aluna.
  private async markStoreTrialConversion(userId: string, user: { name: string; email: string; studentCode: number | null }, event: RevenueCatEvent) {
    try {
      const hadTrial = await this.prisma.storePayment.findFirst({ where: { userId, periodType: 'TRIAL', environment: 'PRODUCTION' }, select: { id: true } });
      if (!hadTrial) return;
      const purchasedAt = event.purchased_at_ms ? new Date(event.purchased_at_ms) : new Date();
      const paymentId = event.transaction_id ? `revenuecat:${event.transaction_id}` : null;
      const billing = await this.prisma.billingSubscription.findUnique({ where: { userId }, select: { id: true, firstPaidAt: true } });
      let marked = false;
      if (!billing) {
        await this.prisma.billingSubscription.create({ data: { userId, provider: 'revenuecat', providerStatus: 'active', firstPaidAt: purchasedAt, firstPaidPaymentId: paymentId } });
        marked = true;
      } else if (!billing.firstPaidAt) {
        const result = await this.prisma.billingSubscription.updateMany({ where: { id: billing.id, firstPaidAt: null }, data: { provider: 'revenuecat', firstPaidAt: purchasedAt, firstPaidPaymentId: paymentId } });
        marked = result.count > 0;
      }
      if (!marked) return;
      await this.telegram.notifyCoach(buildTrialConvertedNotice({ studentName: user.name, studentCode: formatStudentCode(user.studentCode), email: user.email, productId: event.product_id, storeLabel: storeLabelOf(event.store) }));
    } catch (error) {
      this.logger.warn(`Nao consegui registrar a conversao do teste gratis (nao bloqueia o acesso): ${(error as Error).message?.slice(0, 120)}`);
    }
  }

  private async recordStorePayment(userId: string, event: RevenueCatEvent | undefined) {
    const row = storePaymentFromEvent(userId, event);
    if (!row) return;
    try {
      await this.prisma.storePayment.create({ data: row });
    } catch (error) {
      if ((error as { code?: string })?.code === 'P2002') return; // aviso repetido: ja registrado
      this.logger.warn(`Nao consegui registrar a mensalidade da loja (nao bloqueia o aviso): ${(error as Error).message?.slice(0, 120)}`);
    }
  }

  // Mensalidades pagas pela loja para o painel. Antes de listar, registra o periodo VIGENTE consultado no RevenueCat (a consulta so' traz o ultimo periodo;
  // meses anteriores so' existem aqui a partir de quando os avisos passaram a ser gravados). Qualquer falha de rede apenas deixa a lista como esta'.
  async storePaymentsFor(userId: string): Promise<StorePaymentView[]> {
    try {
      const owner = await this.prisma.user.findUnique({ where: { id: userId }, select: { subscriptionProvider: true } });
      if (owner?.subscriptionProvider === 'revenuecat' && this.config.get<string>('REVENUECAT_SECRET_API_KEY')) {
        const subscriptions = await this.fetchStoreSubscriptions(userId);
        const rows = subscriptions.map((subscription) => storePaymentFromSubscription(userId, subscription)).filter((row): row is NonNullable<typeof row> => row !== null);
        if (rows.length) await this.prisma.storePayment.createMany({ data: rows, skipDuplicates: true });
      }
    } catch (error) {
      this.logger.warn(`Periodo vigente da loja nao consultado agora (a lista usa o que ja esta gravado): ${(error as Error).message?.slice(0, 120)}`);
    }
    try {
      return storePaymentsView(await this.prisma.storePayment.findMany({ where: { userId }, orderBy: { purchasedAt: 'desc' }, take: 120 }));
    } catch (error) {
      this.logger.warn(`Nao consegui ler as mensalidades da loja: ${(error as Error).message?.slice(0, 120)}`);
      return [];
    }
  }

  async paymentHistory(userId: string) {
    const storePayments = await this.storePaymentsFor(userId);
    try {
      return { ...(await this.asaasPaymentHistory(userId)), storePayments };
    } catch (error) {
      // Quem paga pela loja nao pode perder a lista de mensalidades so' porque o Asaas esta fora do ar ou nao configurado.
      if (storePayments.length > 0) return { payments: [], storePayments };
      throw error;
    }
  }

  private async asaasPaymentHistory(userId: string) {
    this.assertConfigured();
    const billing = await this.prisma.billingSubscription.findUnique({ where: { userId } });
    if (!billing?.externalSubscriptionId) return { payments: [] };

    const payments = await this.asaasRequest<AsaasPaymentList>(`/payments?subscription=${billing.externalSubscriptionId}`);
    const now = new Date();

    return {
      payments: (payments.data ?? [])
        .map((payment) => {
          const status = (payment.status ?? '').toLowerCase();
          const isOverdue = status === 'overdue' || (status === 'pending' && Boolean(payment.dueDate) && payment.dueDate! < saoPauloDateString(now));
          const statusLabel = ACTIVE_STATUSES.has(status)
            ? 'Pago'
            : isOverdue
              ? 'Vencido'
              : status === 'pending'
                ? 'Pendente'
                : OVERDUE_STATUSES.has(status)
                  ? 'Estornado'
                  : 'Outro';
          return {
            id: payment.id,
            dueDate: payment.dueDate ?? null,
            value: payment.value ?? null,
            // 28/08, bug real confirmado com dado de producao (aluno Rodrigo): "paymentDate" no
            // Asaas NAO e' a data que o aluno pagou — e' a data que a Asaas repassa o dinheiro pro
            // treinador (liquidacao financeira), que pode ficar ate 30 dias depois da cobranca de
            // verdade. Usar esse campo primeiro fez parecer que um pagamento confirmado no mesmo
            // dia (26/07) so' tinha "pago" um mes depois (27/08) — nao e' verdade, so demorou a
            // liquidar. clientPaymentDate (quando o cliente de fato pagou) e confirmedDate (quando
            // o Asaas confirmou o pagamento) refletem a data real; paymentDate fica so' como
            // ultimo recurso, caso os outros dois nao venham preenchidos. So preenche paidAt
            // quando o pagamento REALMENTE foi confirmado (statusLabel 'Pago') — sem essa trava,
            // um boleto onde o cliente ja registrou intencao de pagar mas o banco ainda nao
            // confirmou podia mostrar data de pagamento junto de status "Pendente"/"Vencido",
            // parecendo contraditorio (ja pagou, mas ta pendente?).
            paidAt: statusLabel === 'Pago' ? (payment.clientPaymentDate ?? payment.confirmedDate ?? payment.paymentDate ?? null) : null,
            status: statusLabel,
            invoiceUrl: payment.invoiceUrl ?? null,
          };
        })
        .sort((a, b) => (b.dueDate ?? '').localeCompare(a.dueDate ?? '')),
    };
  }

  async saveCpf(userId: string, cpf: string) {
    const normalized = normalizeCpf(cpf);
    if (!normalized) throw new BadRequestException('Informe um CPF valido (11 numeros).');
    return this.prisma.user.update({ where: { id: userId }, data: { cpf: normalized }, select: { id: true, cpf: true } });
  }

  async createCheckout(userId: string, cpf?: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { id: true, name: true, email: true, cpf: true, subscriptionStatus: true, studentCode: true } });

    // 06/09: guarda de acesso ja ativo — retorna sucesso sem criar nada no Asaas. Cobre tanto o
    // path de testador (manual_active) quanto o de aluno pagante (active/grace). Sem isso, uma
    // segunda tentativa apos o testador ja ter sido ativado caia no Asaas e criava cobranca real
    // (bug confirmado com Ricardo Davino em 06/09: Telegram disparou corretamente na 1a tentativa,
    // mas o app tratou a resposta sem checkoutUrl como erro, o aluno tentou de novo, e o Asaas
    // gerou fatura de R$19,90 pra quem deveria ser gratuito). Precisa vir ANTES da checagem de
    // testador pra cobrir re-tentativas.
    const ALREADY_ACTIVE = ['active', 'manual_active', 'grace'];
    if (ALREADY_ACTIVE.includes(user.subscriptionStatus)) {
      return { activated: true, message: 'Seu acesso ja esta ativo. Feche esta tela e acesse seus treinos.' };
    }

    // 04/09: lista de testadores gratuitos gerenciada pelo proprio treinador no admin (tabela
    // FreeTesterEmail, sem precisar de deploy de codigo pra cada pessoa nova). Roda ANTES do
    // assertConfigured() de proposito: um testador nunca deveria depender do Asaas estar de pe.
    const prismaAny = this.prisma as any;
    const isFreeTester = Boolean(await prismaAny.freeTesterEmail.findUnique({ where: { email: user.email.toLowerCase() } }));
    if (isFreeTester) {
      await this.activateCouponAccess(userId, 'TESTADOR_GRATUITO');
      await this.telegram.notifyCoach(`Testador(a) gratuito(a) liberado(a) automaticamente (sem cobranca).\n\nAluno: ${user.name}\nE-mail: ${user.email}`).catch(() => undefined);
      return { activated: true, message: 'Voce e testador(a) gratuito(a) do Panzeri Run - acesso liberado sem cobranca! Feche esta tela e veja seu treino.' };
    }

    this.assertConfigured();
    let savedCpf = user.cpf;
    if (!savedCpf) {
      const normalized = normalizeCpf(cpf);
      if (!normalized) throw new BadRequestException('Informe um CPF valido para continuar.');
      await this.prisma.user.update({ where: { id: userId }, data: { cpf: normalized } });
      savedCpf = normalized;
    }

    const existing = await this.prisma.billingSubscription.findUnique({ where: { userId } });
    if (existing?.providerStatus && ACTIVE_STATUSES.has(existing.providerStatus)) {
      throw new BadRequestException('A assinatura ja esta ativa.');
    }
    // NUNCA reaproveita um checkoutUrl guardado de uma tentativa anterior — se aquele link
    // expirou, foi cancelado no Asaas ou parou de funcionar por qualquer motivo, o aluno ficava
    // preso clicando em "Ativar assinatura" pra sempre e recebendo o mesmo link quebrado, sem
    // nenhum jeito de sair disso (bug real reportado por uma aluna: "clica e nao avanca"). Agora
    // toda tentativa busca um link de pagamento fresco no Asaas — a checagem de assinatura ACTIVE
    // logo abaixo ja evita criar assinatura duplicada, entao isso nao gera custo extra real.
    //
    // Mas se o link nao chega a abrir de verdade pro aluno (ver bug do bloqueador de pop-up
    // corrigido no app), ele clica de novo repetidamente — sem essa trava de curto prazo, cada
    // clique disparava uma chamada nova pro Asaas e um aviso novo no Telegram do treinador
    // (aconteceu na pratica: dezenas de avisos numa unica tentativa). Dentro da janela, devolve
    // o mesmo link ja gerado agora ha pouco, sem chamar o Asaas nem avisar o treinador de novo.
    const recent = this.recentCheckouts.get(userId);
    if (recent && Date.now() - recent.at < CHECKOUT_RETRY_COOLDOWN_MS) {
      return { checkoutUrl: recent.checkoutUrl };
    }

    const customerId = existing?.externalCustomerId ?? (await this.ensureCustomer(userId, user.name, user.email, savedCpf));

    const existingSubscriptions = await this.asaasRequest<AsaasSubscriptionList>(`/subscriptions?customer=${customerId}&status=ACTIVE`);
    const reusableSubscription = existingSubscriptions.data?.[0] ?? null;

    // Cupom com desconto: o valor COBRADO sai das condicoes cadastradas no cupom (coupon-rules.ts), lidas no momento do checkout. O Asaas so' e' considerado aplicado se o valor relido da
    // assinatura for exatamente o planejado (coupon-charge.ts); o resgate so' e' registrado depois disso.
    const activeCoupon = await this.activeCouponDiscount(userId);
    const chargeValue = activeCoupon ? activeCoupon.plan.chargeValue : PLAN_PRICE;
    const asaasCall = <T>(path: string, init?: { method?: string; body?: string }) => this.asaasRequest<T>(path, init);
    let subscriptionId: string;
    if (reusableSubscription) {
      subscriptionId = reusableSubscription.id;
      if (activeCoupon) await ensureExistingSubscriptionValue(asaasCall, reusableSubscription, chargeValue);
    } else {
      const nextDueDate = formatDate(new Date(Date.now() + 24 * 60 * 60 * 1000));
      const subscription = await this.asaasRequest<AsaasSubscription>('/subscriptions', {
        method: 'POST',
        body: JSON.stringify({
          customer: customerId,
          billingType: 'CREDIT_CARD',
          value: chargeValue,
          nextDueDate,
          cycle: 'MONTHLY',
          description: PLAN_DESCRIPTION,
        }),
      });
      if (activeCoupon) await verifyCreatedSubscriptionValue(asaasCall, subscription, chargeValue);
      subscriptionId = subscription.id;
    }

    // BUG REAL CORRIGIDO (16/08 — caso da aluna Eduarda): antes pegava so payments.data?.[0], a
    // "primeira" fatura que o Asaas devolvesse pra essa assinatura, sem checar se era a que
    // realmente precisa ser paga. Pra assinatura nova isso nunca dava problema (so existe uma
    // fatura). Mas pra reativacao de quem ja e assinante ha meses (varias faturas no historico —
    // algumas pagas, uma vencida, uma futura), o link gerado podia apontar pra fatura ERRADA (ja
    // paga, por exemplo), deixando o aluno sem conseguir pagar o que realmente deve. Agora busca
    // explicitamente a fatura pendente/vencida mais proxima (a que realmente precisa de acao),
    // so cai pra "primeira da lista" se por algum motivo nao achar nenhuma pendente.
    //
    // BUG REAL CORRIGIDO (14/09 — caso do prospecto Gabriel Cunha): o Asaas gera o primeiro
    // pagamento de uma assinatura nova de forma ASSINCRONA — ou seja, logo apos o POST /subscriptions
    // retornar, o GET /payments pode devolver lista vazia ou pagamento sem invoiceUrl. Isso causava
    // BadGatewayException imediata e o app mostrava "Nao consegui abrir o pagamento" pra todo
    // prospecto novo. Na 2a tentativa (pagamento ja gerado) funcionava, mas quem desiste nao volta.
    // Fix: retry loop com 2s de intervalo — sai imediatamente quando ha invoiceUrl (zero delay
    // para assinaturas existentes que ja tem pagamento); espera ate 3 tentativas para assinaturas
    // recen-criadas onde o pagamento ainda nao foi processado.
    this.logger.log(`[checkout] userId=${userId} subscriptionId=${subscriptionId} reused=${!reusableSubscription ? 'false' : 'true'}`);
    let payments: AsaasPaymentList = { data: [] };
    for (let attempt = 1; attempt <= 4; attempt++) {
      payments = await this.asaasRequest<AsaasPaymentList>(`/payments?subscription=${subscriptionId}`);
      const hasInvoiceUrl = (payments.data ?? []).some((p) => p.invoiceUrl);
      this.logger.log(`[checkout] attempt=${attempt} paymentsCount=${payments.data?.length ?? 0} hasInvoiceUrl=${hasInvoiceUrl}`);
      if (hasInvoiceUrl) break;
      if (attempt < 4) {
        await new Promise<void>((resolve) => setTimeout(resolve, 2500));
      }
    }
    const pendingPayments = (payments.data ?? [])
      .filter((payment) => (payment.status ?? '').toLowerCase() === 'pending' || (payment.status ?? '').toLowerCase() === 'overdue')
      .sort((a, b) => (a.dueDate ?? a.dateCreated ?? '').localeCompare(b.dueDate ?? b.dateCreated ?? ''));
    const relevantPayment = pendingPayments[0] ?? payments.data?.[0] ?? null;
    const checkoutUrl = relevantPayment?.invoiceUrl ?? null;
    if (!checkoutUrl) {
      this.logger.error(`[checkout] sem invoiceUrl apos retries, userId=${userId} subscriptionId=${subscriptionId} payments=${JSON.stringify(payments.data?.map((p) => ({ id: p.id, status: p.status, invoiceUrl: p.invoiceUrl })))}`);
      throw new BadGatewayException('O Asaas nao retornou o link de pagamento. Aguarde alguns segundos e tente novamente.');
    }

    // So e uma assinatura de verdade NOVA (e so ai que avisa o treinador) quando o subscriptionId
    // muda em relacao ao que ja estava salvo. Clicar de novo no mesmo link pendente (usuario
    // clicando varias vezes, ou reabrindo a tela) reaproveita o MESMO subscriptionId no Asaas —
    // isso nao e uma assinatura nova, e o mesmo aviso repetido nao deveria disparar de novo.
    // Ordem explicita do treinador (02/08): nada de "nova assinatura" pra quem so clicou de novo
    // no botao; e "aluno que ja foi aluno e quer voltar" tambem nao e "nova", e reativacao.
    const isGenuinelyNewSubscription = existing?.externalSubscriptionId !== subscriptionId;
    const isReactivation = isGenuinelyNewSubscription && Boolean(existing);

    await this.prisma.$transaction([
      this.prisma.billingSubscription.upsert({
        where: { userId },
        create: {
          userId,
          provider: 'asaas',
          externalCustomerId: customerId,
          externalSubscriptionId: subscriptionId,
          checkoutUrl,
          providerStatus: 'pending',
        },
        update: {
          provider: 'asaas',
          externalCustomerId: customerId,
          externalSubscriptionId: subscriptionId,
          checkoutUrl,
          providerStatus: 'pending',
        },
      }),
      this.prisma.user.update({
        where: { id: userId },
        data: {
          subscriptionStatus: ['active', 'manual_active', 'grace'].includes(user.subscriptionStatus) ? user.subscriptionStatus : 'pending',
          subscriptionUpdatedAt: new Date(),
        },
      }),
    ]);

    await this.recordStatusTransition(
      userId,
      user.subscriptionStatus,
      ['active', 'manual_active', 'grace'].includes(user.subscriptionStatus) ? user.subscriptionStatus : 'pending',
      'asaas:checkout',
    );

    if (isGenuinelyNewSubscription) {
      const title = isReactivation ? 'Assinatura reativada no Panzeri Run' : 'Nova assinatura gerada no Panzeri Run';
      await this.telegram.notifyCoach(`${title}\n\nAluno: ${user.name} (Cod. ${formatStudentCode(user.studentCode)})\nE-mail: ${user.email}\nStatus: aguardando pagamento (${formatBRL(chargeValue)}/mes${activeCoupon ? `, cupom ${activeCoupon.code}: ${activeCoupon.plan.discountLabel}` : ''})`);
    }
    // Resgate so' passa a contar DEPOIS de o desconto estar confirmado no Asaas.
    if (activeCoupon) await this.markCouponApplied(userId, activeCoupon.couponId, chargeValue, subscriptionId);
    this.recentCheckouts.set(userId, { checkoutUrl, at: Date.now() });
    this.pruneRecentCheckouts();

    return { checkoutUrl, paymentId: relevantPayment?.id ?? null };
  }

  // Cupom: as condicoes vem do cadastro do cupom (painel); a decisao e' de coupon-rules.ts e a cobranca de coupon-charge.ts. Acesso liberado (100% ou desconto que zera a mensalidade) ativa na hora.
  // Desconto parcial fica RESERVADO e so' vira resgate efetivo quando o checkout confirmar o valor no Asaas.
  async applyCoupon(userId: string, code: string) {
    const normalized = code.trim().toUpperCase();
    if (!normalized) throw new BadRequestException('Informe o cupom.');

    const prisma = this.prisma as any;
    const coupon = (await prisma.coupon.findUnique({ where: { code: normalized } })) as (CouponDefinition & { usageCount: number }) | null;
    if (!coupon) {
      if (!this.validCouponCodes().includes(normalized)) throw new BadRequestException('Cupom inválido.');
      await this.activateCouponAccess(userId, normalized);
      return { status: 'manual_active', message: 'Cupom aplicado. Acesso liberado.' };
    }

    const own = await prisma.couponRedemption.findUnique({ where: { couponId_userId: { couponId: coupon.id, userId } }, select: { status: true } });
    const counted = (await prisma.couponRedemption.count({ where: { couponId: coupon.id, status: { in: ['reserved', 'applied'] } } })) - (own && ['reserved', 'applied'].includes(own.status) ? 1 : 0);
    const decision = evaluateCoupon(coupon, { baseValue: PLAN_PRICE, now: new Date(), countedRedemptions: counted });
    if (!decision.ok) throw new BadRequestException(decision.message);

    if (decision.plan.kind === 'free_access') {
      const firstUse = !own || own.status !== 'applied';
      await this.prisma.$transaction([
        prisma.couponRedemption.upsert({ where: { couponId_userId: { couponId: coupon.id, userId } }, create: { couponId: coupon.id, userId, status: 'applied', appliedAt: new Date() }, update: { status: 'applied', appliedAt: new Date() } }),
        ...(firstUse ? [prisma.coupon.update({ where: { id: coupon.id }, data: { usageCount: { increment: 1 } } })] : []),
      ]);
      await this.activateCouponAccess(userId, normalized);
      return { status: 'manual_active', message: 'Cupom aplicado. Acesso liberado.' };
    }

    // Desconto: so' vale onde pode ser cobrado de verdade (assinatura pelo Asaas, cartao).
    const [account, billing] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId }, select: { subscriptionProvider: true, subscriptionStatus: true } }),
      this.prisma.billingSubscription.findUnique({ where: { userId }, select: { providerStatus: true } }),
    ]);
    if (account?.subscriptionProvider === 'revenuecat') throw new BadRequestException('Sua assinatura é feita pela loja de aplicativos. Este cupom vale apenas para assinatura pelo site.');
    if (['active', 'manual_active', 'grace'].includes(account?.subscriptionStatus ?? '') || ACTIVE_STATUSES.has(billing?.providerStatus ?? '')) {
      throw new BadRequestException('Este cupom vale para novas assinaturas. Sua assinatura já está ativa.');
    }
    // o resgate fica reservado (sem contar uso) ate' o desconto ser confirmado na cobranca
    await prisma.couponRedemption.upsert({
      where: { couponId_userId: { couponId: coupon.id, userId } },
      create: { couponId: coupon.id, userId, status: 'reserved' },
      update: own?.status === 'applied' ? {} : { status: 'reserved' },
    });
    return {
      status: 'pending',
      finalPrice: decision.plan.chargeValue,
      message: `Cupom reservado: ${decision.plan.discountLabel}. A mensalidade será ${formatBRL(decision.plan.chargeValue)} (de ${formatBRL(PLAN_PRICE)}). O desconto é aplicado quando você finalizar o pagamento.`,
    };
  }

  // Cupom com desconto reservado/aplicado deste aluno, reavaliado agora com as condicoes ATUAIS do cadastro (cupom desativado, expirado ou esgotado deixa de valer no proximo checkout).
  private async activeCouponDiscount(userId: string): Promise<{ couponId: string; code: string; plan: Extract<CouponPlan, { kind: 'discount' }> } | null> {
    try {
      const prisma = this.prisma as any;
      const rows = await prisma.couponRedemption.findMany({ where: { userId, status: { in: ['reserved', 'applied'] } }, orderBy: { createdAt: 'desc' }, include: { coupon: true } });
      for (const row of rows as Array<{ status: string; coupon: CouponDefinition }>) {
        const counted = (await prisma.couponRedemption.count({ where: { couponId: row.coupon.id, status: { in: ['reserved', 'applied'] } } })) - 1;
        const decision = evaluateCoupon(row.coupon, { baseValue: PLAN_PRICE, now: new Date(), countedRedemptions: counted });
        if (decision.ok && decision.plan.kind === 'discount') return { couponId: row.coupon.id, code: row.coupon.code, plan: decision.plan };
      }
    } catch {
      return null;
    }
    return null;
  }

  private async markCouponApplied(userId: string, couponId: string, chargeValue: number, subscriptionId: string) {
    const prisma = this.prisma as any;
    const flipped = await prisma.couponRedemption.updateMany({
      where: { couponId, userId, status: 'reserved' },
      data: { status: 'applied', appliedAt: new Date(), appliedValueCents: Math.round(chargeValue * 100), appliedSubscriptionId: subscriptionId },
    });
    if (flipped.count > 0) await prisma.coupon.update({ where: { id: couponId }, data: { usageCount: { increment: 1 } } });
  }

  // 18/08: studentCode agora so e atribuido aqui, na hora em que a pessoa realmente vira aluna de
  // verdade (pagou ou recebeu cortesia manual) — nunca mais no cadastro puro (ver comentario no
  // schema.prisma). Idempotente: se ja tem codigo, nao faz nada. Usa a MESMA sequence do banco que
  // antes era o DEFAULT da coluna, entao continua sem colisao mesmo com dois pagamentos
  // simultaneos (nextval() e atomico).
  async assignStudentCodeIfNeeded(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { studentCode: true } });
    if (user?.studentCode != null) return;
    const rows = await this.prisma.$queryRaw<Array<{ nextval: bigint }>>`SELECT nextval('"User_studentCode_seq"') AS nextval`;
    const code = Number(rows[0].nextval);
    await this.prisma.user.update({ where: { id: userId }, data: { studentCode: code } });
  }

  private async activateCouponAccess(userId: string, normalized: string) {
    const before = await this.prisma.user.findUnique({ where: { id: userId }, select: { subscriptionStatus: true } });
    await this.prisma.$transaction([
      this.prisma.billingSubscription.upsert({
        where: { userId },
        create: {
          userId,
          provider: 'coupon',
          providerStatus: 'coupon:' + normalized,
          checkoutUrl: null,
        },
        update: {
          provider: 'coupon',
          providerStatus: 'coupon:' + normalized,
          externalSubscriptionId: null,
          externalChargeId: null,
          checkoutUrl: null,
          nextChargeAt: null,
        },
      }),
      this.prisma.user.update({
        where: { id: userId },
        data: { subscriptionStatus: 'manual_active', subscriptionUpdatedAt: new Date() },
      }),
    ]);
    await this.recordStatusTransition(userId, before?.subscriptionStatus, 'manual_active', `coupon:${normalized}`);
    await this.assignStudentCodeIfNeeded(userId);
    this.triggerFirstWeekGeneration(userId);
  }

  async cancel(userId: string, reason?: string, feedbackText?: string, wouldReturn?: string) {
    // Assinatura da loja NAO e' cancelada por aqui: marcar "cancelada" so' localmente tiraria o acesso e manteria a cobranca na Apple/Google.
    const owner = await this.prisma.user.findUnique({ where: { id: userId }, select: { subscriptionProvider: true } });
    if (owner?.subscriptionProvider === 'revenuecat') {
      throw new BadRequestException({ code: 'store_subscription', message: 'Esta assinatura e da loja de aplicativos. Cancele em Ajustes > seu nome > Assinaturas (iPhone) ou na Google Play (Android).' });
    }
    const billing = await this.prisma.billingSubscription.findUnique({ where: { userId } });
    // 27/08: subscriptionCancelRequestedAt marca que foi a PROPRIA aluna que pediu, nos dois
    // caminhos abaixo — nunca e' sobrescrito por sync nenhum depois (ver comentario no schema).
    // 11/09: survey de saida salva junto com o cancelamento (reason/feedbackText/wouldReturn).
    const surveyData = {
      ...(reason ? { cancelReason: reason } : {}),
      ...(feedbackText ? { cancelFeedbackText: feedbackText } : {}),
      ...(wouldReturn ? { cancelWouldReturn: wouldReturn } : {}),
    };
    if (!billing?.externalSubscriptionId) {
      const before = await this.prisma.user.findUnique({ where: { id: userId }, select: { subscriptionStatus: true } });
      await this.prisma.$transaction([
        billing
          ? this.prisma.billingSubscription.update({ where: { userId }, data: { providerStatus: 'cancel_requested' } })
          : this.prisma.billingSubscription.create({ data: { userId, provider: 'manual', providerStatus: 'cancel_requested' } }),
        this.prisma.user.update({
          where: { id: userId },
          data: { subscriptionStatus: 'canceled', subscriptionUpdatedAt: new Date(), subscriptionCancelRequestedAt: new Date(), ...surveyData },
        }),
      ]);
      await this.recordStatusTransition(userId, before?.subscriptionStatus, 'canceled', 'student:cancel');
      // Notifica o treinador com o motivo de cancelamento
      this.sendCancelSurveyToTelegram(userId, reason, feedbackText, wouldReturn).catch(() => {});
      this.recordCancelFeedbackInTimeline(userId, feedbackText);
      return { status: 'canceled', message: 'Solicitacao de cancelamento registrada.' };
    }

    await this.asaasRequest(`/subscriptions/${billing.externalSubscriptionId}`, { method: 'DELETE' });
    await this.updateStatus(userId, 'canceled', 'canceled');
    await this.prisma.user.update({ where: { id: userId }, data: { subscriptionCancelRequestedAt: new Date(), ...surveyData } });
    this.sendCancelSurveyToTelegram(userId, reason, feedbackText, wouldReturn).catch(() => {});
    this.recordCancelFeedbackInTimeline(userId, feedbackText);
    return { status: 'canceled', message: 'Assinatura cancelada.' };
  }

  // Exclusao de conta pelo proprio aluno (Apple 5.1.1(v)): situacao REAL da cobranca, consultando o Asaas (nao so' o status interno).
  //  channel: 'asaas' (assinatura recorrente no Asaas) | 'store' (Google Play/App Store, gerida na loja) | 'none' (sem cobranca recorrente).
  //  live: 'yes' | 'no' | 'unknown' (Asaas fora do ar ou nao configurado: tratado como possivel cobranca viva, nunca como "sem cobranca").
  async getSubscriptionExposure(userId: string): Promise<SubscriptionExposure> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { subscriptionProvider: true, subscriptionStatus: true, billingSubscription: { select: { externalSubscriptionId: true } } } });
    if (!user) return { channel: 'none', live: 'no', pendingCharges: 'no', asaasSubscriptionId: null };
    if (user.subscriptionProvider === 'revenuecat') {
      // A loja e' a fonte de verdade e nao e' consultavel daqui: o estado interno e' o melhor indicio.
      return { channel: 'store', live: ['active', 'grace', 'overdue'].includes(user.subscriptionStatus) ? 'yes' : 'no', pendingCharges: 'no', asaasSubscriptionId: null };
    }
    const subscriptionId = user.billingSubscription?.externalSubscriptionId ?? null;
    if (!subscriptionId) return { channel: 'none', live: 'no', pendingCharges: 'no', asaasSubscriptionId: null };
    try {
      this.assertConfigured();
      let subscription: AsaasSubscription;
      try {
        subscription = await this.asaasRequest<AsaasSubscription>(`/subscriptions/${subscriptionId}`);
      } catch (error) {
        // 404 = a assinatura nao existe mais no Asaas (removida): sem recorrencia e, segundo o Asaas, sem cobrancas pendentes/vencidas dela.
        if ((error as { asaasStatus?: number }).asaasStatus === 404) return { channel: 'asaas', live: 'no', pendingCharges: 'no', asaasSubscriptionId: subscriptionId };
        throw error;
      }
      const removed = subscription.deleted === true;
      // Documentacao do Asaas (consultada em 11/10/2026): REMOVER a assinatura tambem exclui as cobrancas pendentes/vencidas dela; SUSPENDER (INACTIVE) so'
      // para de gerar novas e deixa as existentes inalteradas. Por isso "assinatura nao ativa" NAO significa "sem cobranca": as cobrancas emitidas sao contadas.
      return {
        channel: 'asaas',
        live: !removed && String(subscription.status).toUpperCase() === 'ACTIVE' ? 'yes' : 'no',
        pendingCharges: removed ? 'no' : await this.openChargesState(subscriptionId),
        asaasSubscriptionId: subscriptionId,
      };
    } catch {
      return { channel: 'asaas', live: 'unknown', pendingCharges: 'unknown', asaasSubscriptionId: subscriptionId };
    }
  }

  // Cobrancas ja' emitidas e ainda em aberto (pendentes ou vencidas) da assinatura. Nao conseguir consultar => 'unknown' (nunca "nao ha").
  private async openChargesState(subscriptionId: string): Promise<'yes' | 'no' | 'unknown'> {
    let unknown = false;
    for (const status of ['PENDING', 'OVERDUE']) {
      try {
        const list = await this.asaasRequest<AsaasPaymentList>(`/payments?subscription=${subscriptionId}&status=${status}&limit=1`);
        if ((list.totalCount ?? list.data?.length ?? 0) > 0) return 'yes';
      } catch {
        unknown = true;
      }
    }
    return unknown ? 'unknown' : 'no';
  }

  // Cancelamento pedido EXPLICITAMENTE pelo aluno na tela de exclusao (mesmo efeito do cancelamento que ele ja' faz no app, sem questionario).
  async cancelAsaasSubscriptionForAccountDeletion(userId: string): Promise<void> {
    const billing = await this.prisma.billingSubscription.findUnique({ where: { userId } });
    if (!billing?.externalSubscriptionId) return;
    this.assertConfigured();
    const path = `/subscriptions/${billing.externalSubscriptionId}`;
    const response = await this.asaasRequest<{ deleted?: boolean }>(path, { method: 'DELETE' });
    // CONFIRMACAO EFETIVA: o Asaas respondeu sucesso E (disse deleted=true OU uma nova consulta mostra a assinatura nao-ativa). Sem isso, lanca: a
    // conta NAO e' excluida e o aluno pode tentar de novo ou escolher seguir sem cancelar. Uma resposta 2xx ambigua nunca e' tratada como cancelada.
    if (response?.deleted !== true) {
      let confirmed = false;
      try {
        const check = await this.asaasRequest<AsaasSubscription>(path);
        confirmed = check.deleted === true || String(check.status).toUpperCase() !== 'ACTIVE';
      } catch (error) {
        confirmed = (error as { asaasStatus?: number }).asaasStatus === 404; // removida: ja' nao existe
      }
      if (!confirmed) throw new BadGatewayException('O Asaas nao confirmou o cancelamento da assinatura.');
    }
    // A partir daqui o cancelamento JA' esta confirmado fora: uma falha local nao pode ser reportada como falha de cancelamento (a exclusao da
    // conta reaplica status canceled de qualquer forma).
    try {
      await this.updateStatus(userId, 'canceled', 'canceled');
      await this.prisma.user.update({ where: { id: userId }, data: { subscriptionCancelRequestedAt: new Date() } });
    } catch (error) {
      this.logger.warn(`Cancelamento confirmado no Asaas, mas a atualizacao local falhou: ${(error as Error).message?.slice(0, 160)}`);
    }
  }

  // Evento de cobranca para conta excluida: so' registro financeiro (anonimo) + aviso unico ao treinador, sem dado pessoal.
  private async handleEventForDeletedAccount(billing: { id: string; userId: string; externalSubscriptionId: string | null }, payload: AsaasWebhookPayload) {
    const appStatus = resolveAppStatusFromEvent(payload.event);
    const providerStatus = (payload.payment?.status ?? 'unknown').toLowerCase();
    await this.prisma.billingSubscription.update({ where: { id: billing.id }, data: { providerStatus } });
    const paymentId = payload.payment?.id;
    if (appStatus === 'active' && paymentId && payload.payment?.value != null) {
      const alreadyRecorded = await this.prisma.billingEvent.findFirst({ where: { event: 'payment_confirmed', externalRef: paymentId }, select: { id: true } });
      await this.recordConfirmedPayment(billing.id, billing.userId, paymentId, payload.payment.value, new Date(), false);
      if (!alreadyRecorded) {
        await this.telegram.notifyCoach(
          `ALERTA: cobranca recebida de uma conta JA EXCLUIDA no Panzeri Run. Cancele a assinatura no Asaas (id ${billing.externalSubscriptionId ?? 'desconhecido'}) e avalie o estorno. Nenhuma acao foi tomada automaticamente.`,
        ).catch(() => undefined);
      }
    }
    return { received: true };
  }

  // VALIDACAO NO SERVIDOR da assinatura da loja (Apple/Google) consultando o RevenueCat com a chave SECRETA (nunca no app). O app chama depois de comprar
  // ou restaurar; o resultado vai pelo MESMO tratamento do webhook (idempotente, precedencia de grants manuais, sem tocar em assinatura Asaas).
  async syncStoreSubscription(userId: string, options: { revokeWhenAbsent?: boolean; automatic?: boolean } = {}): Promise<{ status: 'active' | 'inactive' | 'unchanged'; store: string | null }> {
    const result = await this.reconcileStoreSubscription(userId, options);
    return { status: result.status, store: result.store };
  }

  // 18/10/2026 (assinatura Apple Sandbox expirada continuava "Ativa"): reconciliacao com tres desfechos DISTINTOS.
  //  - falha de consulta (rede, 5xx, resposta sem "subscriber"): LANCA excecao; o chamador preserva o ultimo estado conhecido. Nunca vira expiracao.
  //  - ausencia (o RevenueCat nao tem nenhuma assinatura para a conta): NAO revoga, salvo revokeWhenAbsent (origem de uma transferencia/restauracao).
  //  - expiracao confirmada (existem assinaturas e TODAS venceram, sem tolerancia de cobranca vigente): revoga so' quem tem acesso PELA LOJA.
  // Quando ha assinatura vigente grava a data real de fim do periodo e se a renovacao foi cancelada (acesso vigente ate la').
  private async fetchStoreSubscriptions(userId: string): Promise<RevenueCatSubscription[]> {
    const secret = this.config.get<string>('REVENUECAT_SECRET_API_KEY');
    if (!secret) throw new ServiceUnavailableException('Validacao da assinatura da loja nao configurada.');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(userId)}`, { headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' }, signal: controller.signal });
      if (!response.ok) throw new BadGatewayException(`Nao foi possivel validar a assinatura agora (RevenueCat HTTP ${response.status}).`);
      const body = (await response.json()) as { subscriber?: { subscriptions?: Record<string, RevenueCatSubscription> } };
      if (!body || typeof body.subscriber !== 'object' || body.subscriber === null) throw new BadGatewayException('Resposta do RevenueCat sem dados do assinante.');
      return Object.values(body.subscriber.subscriptions ?? {});
    } catch (error) {
      if (error instanceof BadGatewayException) throw error;
      throw new BadGatewayException('Nao foi possivel validar a assinatura agora.');
    } finally {
      clearTimeout(timeout);
    }
  }

  // options.automatic (leitura de /billing/me e rotina de 6h): alem de nunca tocar em Asaas/grant manual, so' RECUPERA acesso de quem JA era assinante da loja
  // (provedor revenuecat, cancelada/pendente, sem override). Conta sem assinatura comprovada nunca ganha acesso por varredura automatica.
  private async reconcileStoreSubscription(userId: string, options: { revokeWhenAbsent?: boolean; automatic?: boolean } = {}): Promise<StoreReconcileResult> {
    const secret = this.config.get<string>('REVENUECAT_SECRET_API_KEY');
    if (!secret) throw new ServiceUnavailableException('Validacao da assinatura da loja nao configurada.');
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { accountStatus: true, subscriptionStatus: true, subscriptionProvider: true, subscriptionManualOverride: true },
    });
    if (!user || user.accountStatus === 'deleted') return { status: 'unchanged', store: null, outcome: 'ignored', accessEndsAt: null, renewalCanceled: false };

    const subscriptions = await this.fetchStoreSubscriptions(userId);
    const classified = classifyStoreSubscriptions(subscriptions, Date.now());
    let live = classified.live;
    let inGraceOnly = classified.inGraceOnly;
    const graceStore = classified.graceStore;
    // A Apple e' a fonte da verdade: se o RevenueCat diz 'vigente' mas a Apple confirma que expirou, vale a expiracao (RevenueCat desatualizado).
    if (live.length > 0 && (await this.appleConfirmsExpired(live, userId))) {
      live = [];
      inGraceOnly = false;
    }
    const hasAccess = ['active', 'manual_active', 'grace'].includes(user.subscriptionStatus);
    // Acesso pela loja: o provedor e' a loja, ou a pessoa ainda nao tem acesso (a compra da loja o concede).
    const storeOwned = user.subscriptionProvider === 'revenuecat' || !hasAccess;

    if (inGraceOnly) {
      // Nem concede, nem revoga, nem promove overdue->active, nem notifica: o status financeiro fica exatamente como esta (ativo segue ativo; pendente segue pendente).
      return { status: hasAccess ? 'active' : 'unchanged', store: graceStore, outcome: 'grace', accessEndsAt: null, renewalCanceled: false };
    }

    if (live.length > 0) {
      const chosen = live[0];
      const accessEndsAt = chosen.expires_date ? new Date(chosen.expires_date) : null;
      const renewalCanceled = Boolean(chosen.unsubscribe_detected_at);
      if (!hasAccess) {
        // Recuperacao: quem ja era assinante da loja (cancelada por evento fora de ordem/atrasado, ou pendente) volta a ativo por RENEWAL — nao e' 'primeira compra'.
        const recoverable = user.subscriptionProvider === 'revenuecat' && ['canceled', 'overdue'].includes(user.subscriptionStatus) && !user.subscriptionManualOverride;
        if (options.automatic && !recoverable) {
          return { status: 'unchanged', store: chosen.store ?? null, outcome: 'active', accessEndsAt, renewalCanceled }; // varredura automatica nao concede acesso a quem nao e' assinante comprovado
        }
        await this.handleRevenueCatEvent({
          type: recoverable ? 'RENEWAL' : 'INITIAL_PURCHASE', app_user_id: userId, product_id: chosen.product_identifier,
          ...(typeof chosen.is_sandbox === 'boolean' ? { environment: chosen.is_sandbox ? 'SANDBOX' : 'PRODUCTION' } : {}),
          ...(chosen.store ? { store: chosen.store } : {}),
          ...(chosen.period_type ? { period_type: chosen.period_type } : {}),
          ...(recoverable && options.automatic ? { reconciliation_recovery: true } : {}),
          purchased_at_ms: chosen.original_purchase_date && !Number.isNaN(new Date(chosen.original_purchase_date).getTime()) ? new Date(chosen.original_purchase_date).getTime() : undefined,
        });
      }
      if (storeOwned) await this.persistStorePeriod(userId, accessEndsAt, renewalCanceled, chosen.unsubscribe_detected_at ?? null);
      return { status: 'active', store: chosen.store ?? null, outcome: 'active', accessEndsAt, renewalCanceled };
    }

    // Sem assinatura vigente na loja: so' revoga quem tinha acesso PELA LOJA (nunca assinante Asaas nem grant manual).
    const confirmedExpired = subscriptions.length > 0;
    const canRevoke = user.subscriptionProvider === 'revenuecat' && ['active', 'overdue'].includes(user.subscriptionStatus) && !user.subscriptionManualOverride;
    if (canRevoke && (confirmedExpired || options.revokeWhenAbsent)) {
      await this.handleRevenueCatEvent({ type: 'EXPIRATION', app_user_id: userId });
      return { status: 'inactive', store: null, outcome: confirmedExpired ? 'expired' : 'absent', accessEndsAt: null, renewalCanceled: false };
    }
    if (!confirmedExpired && user.subscriptionProvider === 'revenuecat' && ['active', 'overdue'].includes(user.subscriptionStatus)) {
      this.logger.warn(`RevenueCat nao retornou nenhuma assinatura para um aluno com acesso pela loja (userId=${userId}); acesso mantido (ausencia nao e' expiracao).`);
    }
    return { status: 'unchanged', store: null, outcome: confirmedExpired ? 'expired' : 'absent', accessEndsAt: null, renewalCanceled: false };
  }

  // Consulta direta a Apple (so' se as credenciais APPLE_IAP_* estiverem configuradas). Retorna true SOMENTE quando a Apple confirma expiracao/revogacao da
  // assinatura vigente segundo o RevenueCat. Qualquer falha, resposta inconclusiva, credencial ausente ou assinatura que nao seja da App Store = false
  // (nunca vira expiracao, e a Apple nunca concede acesso).
  private async appleConfirmsExpired(live: RevenueCatSubscription[], userId: string): Promise<boolean> {
    const credentials = readAppleCredentials((key) => this.config.get<string>(key));
    if (!credentials) {
      if (live.length > 0 && !this.appleDisabledLogged) {
        this.appleDisabledLogged = true;
        this.logger.log('Consulta direta a Apple desativada: variaveis APPLE_IAP_KEY_ID / APPLE_IAP_ISSUER_ID / APPLE_IAP_PRIVATE_KEY nao configuradas (ou vazias).');
      }
      return false;
    }
    if (live.length === 0) return false;
    const chosen = live[0];
    const transactionId = chosen.store_transaction_id;
    if (chosen.store !== 'app_store') return false;
    if (!transactionId) {
      this.logger.warn(`Consulta a Apple ignorada: o RevenueCat nao informou store_transaction_id para a assinatura vigente. userId=${userId}`);
      return false;
    }
    try {
      const verdict = await fetchAppleSubscriptionVerdict(credentials, String(transactionId), chosen.is_sandbox);
      this.logger.log(`Consulta a Apple concluida: veredito=${verdict} (userId=${userId}, sandbox=${String(chosen.is_sandbox)})`);
      if (verdict === 'expired') {
        this.logger.warn(`A Apple confirmou assinatura EXPIRADA, apesar de o RevenueCat mostrar vigente (RevenueCat desatualizado). userId=${userId}`);
        return true;
      }
      return false;
    } catch (error) {
      this.logger.warn(`Consulta direta a Apple falhou (userId=${userId}): ${(error as Error).message?.slice(0, 120)}. Resultado do RevenueCat mantido.`);
      return false;
    }
  }

  // Melhor esforco: se falhar, o acesso nao muda e o proximo ciclo repete. Nunca toca em grants manuais nem em contas que nao sao da loja.
  private async persistStorePeriod(userId: string, accessEndsAt: Date | null, renewalCanceled: boolean, unsubscribeDetectedAt: string | null) {
    try {
      if (accessEndsAt) {
        await this.prisma.billingSubscription.updateMany({ where: { userId }, data: { nextChargeAt: accessEndsAt, providerStatus: 'active' } });
      }
      await this.prisma.user.updateMany({
        where: { id: userId, subscriptionProvider: 'revenuecat', subscriptionManualOverride: false, subscriptionCancelRequestedAt: renewalCanceled ? null : { not: null } },
        data: { subscriptionCancelRequestedAt: renewalCanceled ? (unsubscribeDetectedAt && !Number.isNaN(new Date(unsubscribeDetectedAt).getTime()) ? new Date(unsubscribeDetectedAt) : new Date()) : null },
      });
    } catch (error) {
      this.logger.warn(`Nao consegui gravar o periodo da assinatura da loja (userId=${userId}): ${(error as Error).message?.slice(0, 120)}`);
    }
  }

  // Leitura do estado (GET /billing/me): reconcilia com a loja so' para quem tem acesso pela loja, com controle simples de frequencia por aluno.
  // Retorna { ran, failed }: failed => manter o ultimo estado e NAO informar que a situacao foi atualizada.
  private async reconcileStoreOnRead(userId: string, user: { subscriptionProvider: string | null; subscriptionStatus: string; subscriptionManualOverride: boolean }, force: boolean): Promise<{ ran: boolean; failed: boolean }> {
    if (user.subscriptionProvider !== 'revenuecat' || user.subscriptionManualOverride || !['active', 'overdue', 'canceled'].includes(user.subscriptionStatus)) return { ran: false, failed: false };
    // 18/10/2026 (P2): sem a chave nao ha como validar com a loja — isso e' FALHA de sincronizacao (estado preservado, app nao diz 'atualizada'), nunca sucesso silencioso.
    if (!this.config.get<string>('REVENUECAT_SECRET_API_KEY')) {
      this.logger.error(`Reconciliacao da assinatura da loja impossivel: REVENUECAT_SECRET_API_KEY nao configurada (userId=${userId}). Ultimo estado conhecido preservado.`);
      return { ran: false, failed: true };
    }
    const now = Date.now();
    const last = this.storeReadSyncAt.get(userId) ?? 0;
    if (now - last < (force ? STORE_READ_SYNC_FORCED_TTL_MS : STORE_READ_SYNC_TTL_MS)) return { ran: false, failed: false };
    this.storeReadSyncAt.set(userId, now);
    if (this.storeReadSyncAt.size > 5000) {
      for (const [id, at] of this.storeReadSyncAt) if (now - at > STORE_READ_SYNC_TTL_MS) this.storeReadSyncAt.delete(id);
    }
    try {
      await this.reconcileStoreSubscription(userId, { automatic: true });
      return { ran: true, failed: false };
    } catch (error) {
      this.storeReadSyncAt.delete(userId); // falha nao conta como consulta feita: a proxima tentativa pode repetir
      this.logger.warn(`Falha ao reconciliar assinatura da loja na leitura (userId=${userId}): ${(error as Error).message?.slice(0, 160)}. Ultimo estado conhecido preservado.`);
      return { ran: false, failed: true };
    }
  }

  // Rotina periodica: reconcilia todos os alunos com acesso pela loja. Separada do Asaas (refreshAllPendingStudents) de proposito.
  async refreshAllStoreSubscriptions() {
    if (!this.config.get<string>('REVENUECAT_SECRET_API_KEY')) {
      this.logger.error('Reconciliacao periodica das assinaturas da loja NAO executada: REVENUECAT_SECRET_API_KEY nao configurada.');
      return { checked: 0, changed: 0, recovered: 0, failed: 0, skipped: true };
    }
    const students = await this.prisma.user.findMany({
      where: {
        role: 'student',
        accountStatus: { not: 'deleted' },
        subscriptionManualOverride: false,
        subscriptionProvider: 'revenuecat',
        subscriptionStatus: { in: ['active', 'overdue', 'canceled'] }, // canceled: recupera quem foi cancelado indevidamente (evento fora de ordem)
      },
      select: { id: true, subscriptionStatus: true },
    });
    let changed = 0;
    let recovered = 0;
    let failed = 0;
    for (const student of students) {
      try {
        const result = await this.reconcileStoreSubscription(student.id, { automatic: true });
        if (result.status === 'inactive') changed += 1;
        if (student.subscriptionStatus === 'canceled' && result.status === 'active') recovered += 1;
      } catch (error) {
        failed += 1;
        this.logger.warn(`Falha ao reconciliar assinatura da loja do aluno ${student.id}: ${(error as Error).message?.slice(0, 160)}`);
      }
      await new Promise((resolve) => setTimeout(resolve, STORE_PERIODIC_SYNC_GAP_MS));
    }
    this.logger.log(`Reconciliacao de assinaturas da loja concluida: ${students.length} verificado(s), ${changed} expirada(s), ${recovered} recuperada(s), ${failed} falha(s).`);
    return { checked: students.length, changed, recovered, failed, skipped: false };
  }

  private async handleRevenueCatTransfer(event: RevenueCatEvent) {
    const ids = [...(event.transferred_from ?? []), ...(event.transferred_to ?? [])].filter((id) => typeof id === 'string' && !id.startsWith('$RCAnonymousID'));
    if (!this.config.get<string>('REVENUECAT_SECRET_API_KEY')) {
      await this.telegram.notifyCoach('AVISO: uma compra da loja foi TRANSFERIDA entre contas (restauracao) e a validacao automatica nao esta configurada (REVENUECAT_SECRET_API_KEY). Revise o acesso das contas envolvidas no RevenueCat.').catch(() => undefined);
      return;
    }
    for (const id of new Set(ids)) {
      await this.syncStoreSubscription(id, { revokeWhenAbsent: true }).catch((error) => this.logger.warn(`Falha ao validar assinatura apos TRANSFER: ${(error as Error).message?.slice(0, 120)}`));
    }
  }

  private recordCancelFeedbackInTimeline(userId: string, feedbackText?: string) {
    void this.reportTimeline.record({
      userId,
      sourceType: STUDENT_REPORT_SOURCE_TYPES.SUBSCRIPTION_CANCEL_FEEDBACK,
      promptQuestion: 'O que poderia ter sido diferente?',
      relatedLabel: 'Cancelamento de assinatura',
      originalText: feedbackText,
      occurredAt: new Date(),
    });
  }

  private async sendCancelSurveyToTelegram(userId: string, reason?: string, feedbackText?: string, wouldReturn?: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, studentCode: true },
    });
    if (!user) return;

    const REASON_LABELS: Record<string, string> = {
      sem_tempo: 'Falta de tempo',
      sem_resultado: 'Sem resultados esperados',
      preco: 'Preço alto',
      pausa: 'Pausa temporária',
      objetivo: 'Já atingiu o objetivo',
      tecnico: 'Problemas técnicos',
      outro: 'Outro motivo',
    };
    const RETURN_LABELS: Record<string, string> = { sim: 'Sim', talvez: 'Talvez', nao: 'Nao' };

    const lines = [
      `🚪 ${user.name} (Cod. ${formatStudentCode(user.studentCode)}) cancelou a assinatura.`,
      reason ? `Motivo: ${REASON_LABELS[reason] ?? reason}` : null,
      feedbackText ? `Feedback: "${feedbackText}"` : null,
      wouldReturn ? `Voltaria: ${RETURN_LABELS[wouldReturn] ?? wouldReturn}` : null,
    ].filter(Boolean);

    await this.telegram.notifyCoach(lines.join('\n'));
  }

  async processAsaasWebhook(accessToken: string | undefined, payload: AsaasWebhookPayload) {
    const expectedToken = this.config.get<string>('ASAAS_WEBHOOK_TOKEN');
    if (!expectedToken || accessToken !== expectedToken) {
      throw new UnauthorizedException('Token de webhook invalido.');
    }

    const subscriptionId = payload.payment?.subscription;
    if (!subscriptionId) return { received: true };

    const billing = await this.prisma.billingSubscription.findUnique({ where: { externalSubscriptionId: subscriptionId } });
    if (!billing) return { received: true };

    // Conta ja' excluida (anonimizada): a cobranca ainda pode chegar se a assinatura nao foi cancelada. NUNCA mexer no usuario excluido
    // (status, notificacao, geracao de treino, e-mail, Meta): so' preserva o registro financeiro e avisa o treinador, que decide no Asaas.
    const owner = await this.prisma.user.findUnique({ where: { id: billing.userId }, select: { accountStatus: true } });
    if (owner?.accountStatus === 'deleted') return this.handleEventForDeletedAccount(billing, payload);

    const appStatus = resolveAppStatusFromEvent(payload.event);
    const current = (payload.payment?.status ?? 'unknown').toLowerCase();
    if (!appStatus) {
      await this.prisma.billingSubscription.update({ where: { id: billing.id }, data: { providerStatus: current } });
      return { received: true };
    }

    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: billing.userId }, select: { name: true, email: true, subscriptionStatus: true, subscriptionProvider: true, studentCode: true, acquisitionAttribution: true } });

    // 04/11/2026 (caso Thais): aluna que paga pela LOJA (Google/Apple) e ainda tem assinatura ou cobranca no Asaas NAO pode ter o status mudado por um aviso do Asaas (a cobranca vencida de uma
    // assinatura esquecida bloqueou os treinos e mandou e-mail de atraso a quem estava em dia na loja). So' registra o estado da cobranca, preserva o pagamento confirmado (registro financeiro,
    // idempotente) e avisa o treinador UMA vez por mudanca de estado para cancelar a assinatura no Asaas (risco de cobranca em dobro). Nunca cancela nada sozinho.
    if (user.subscriptionProvider === 'revenuecat') {
      const stateChanged = billing.providerStatus !== current;
      await this.prisma.billingSubscription.update({ where: { id: billing.id }, data: { providerStatus: current } });
      if (appStatus === 'active' && payload.payment?.id && payload.payment?.value != null) {
        await this.recordConfirmedPayment(billing.id, billing.userId, payload.payment.id, payload.payment.value, new Date(), false);
      }
      if (stateChanged) {
        await this.telegram
          .notifyCoach(payload.event === 'PAYMENT_DELETED' || payload.event === 'SUBSCRIPTION_DELETED'
            ? `🗑️ Cobranca apagada no Asaas: ${user.name} (Cod. ${formatStudentCode(user.studentCode)}) paga pela loja (Google/Apple). O acesso nao mudou. Se a assinatura no Asaas tambem foi removida, nao precisa fazer mais nada.`
            : `⚠️ ${user.name} (Cod. ${formatStudentCode(user.studentCode)}) paga pela loja (Google/Apple), mas ainda tem assinatura ou cobranca no Asaas (evento ${payload.event ?? 'desconhecido'}). O acesso NAO foi alterado. Remova a assinatura e apague as cobrancas no Asaas para evitar cobranca em dobro.`)
          .catch(() => undefined);
      }
      return { received: true, ignored: 'store_managed' };
    }

    // 17/11/2026 (caso Fernando Teodoro): na cobranca por cartao o Asaas manda PAYMENT_RECEIVED cerca de 30 dias DEPOIS do PAYMENT_CONFIRMED. Esse segundo aviso e' da cobranca ANTIGA; se a mensalidade
    // seguinte ja' esta vencida, ele reativava o aluno por engano (e mandava "Pagamento recebido" + e-mail de boas-vindas). Aviso de "pago" que NAO e' da cobranca mais recente nao reativa: so' registra o pagamento
    // e avisa o treinador com o texto proprio. A conferencia so' acontece na transicao de quem NAO esta ativo (renovacao normal nao faz chamada extra); se o Asaas nao responder, vale o aviso (comportamento anterior).
    if (appStatus === 'active' && payload.payment?.id && user.subscriptionStatus !== 'active') {
      const stale = await this.isStalePaidEvent(subscriptionId, payload.payment.id);
      if (stale) {
        this.logger.warn(`Aviso de pagamento antigo ignorado para reativacao (userId=${billing.userId}, pagamento ${payload.payment.id}, evento ${payload.event}): ha cobranca mais recente em aberto.`);
        if (payload.payment.value != null) await this.recordConfirmedPayment(billing.id, billing.userId, payload.payment.id, payload.payment.value, new Date(), false);
        await this.sendAsaasNotice(billing.userId, payload, false);
        return { received: true, ignored: 'stale_payment_event' };
      }
    }

    // 04/09: corrigida uma corrida real de webhook duplicado (o Asaas pode reenviar o mesmo evento
    // 2x, comum apos timeout de resposta) — antes lia subscriptionStatus ANTES do update pra decidir
    // se avisava o treinador/gerava a 1a semana, e duas entregas quase simultaneas liam o mesmo
    // valor "nao ativo" antes de qualquer uma escrever, duplicando aviso no Telegram + e-mail +
    // geracao de treino. Agora o proprio UPDATE so' afeta a linha se o status ainda for diferente
    // (`updateMany` com where condicional) — o Postgres serializa updates concorrentes na mesma
    // linha, entao so' a 1a entrega realmente muda o status; a 2a bate 0 linhas e nao notifica de novo.
    const [, userUpdateResult] = await this.prisma.$transaction([
      this.prisma.billingSubscription.update({
        where: { id: billing.id },
        data: { providerStatus: current },
      }),
      // subscriptionManualOverride: false (auditoria 27/09/2026, caso Tiago Souza Jesus — cortesia
      // convertendo pra assinatura paga de verdade): um webhook real do Asaas mudando o status É a
      // prova de que a cobrança de verdade agora existe pra esse usuário — a partir daqui o Asaas
      // volta a ser a fonte de verdade, igual já acontece em refreshFromAsaas() quando o sync manual
      // roda de verdade (ver comentário lá: "sempre que este sync realmente roda... limpa a trava
      // manual"). SEM isso, um aluno de cortesia que vira pagante de verdade ficava com
      // subscriptionManualOverride=true PRA SEMPRE — o cron diário (refreshAllPendingStudents) e o
      // sync automático de getMine() pulam qualquer usuário com essa trava, então esse aluno nunca
      // mais seria verificado automaticamente contra o Asaas, mesmo sendo agora um pagante real.
      this.prisma.user.updateMany({
        where: { id: billing.userId, subscriptionStatus: { not: appStatus } },
        data: { subscriptionStatus: appStatus, subscriptionUpdatedAt: new Date(), subscriptionManualOverride: false },
      }),
    ]);
    const statusActuallyChanged = userUpdateResult.count > 0;
    const paymentId = payload.payment?.id;

    if (statusActuallyChanged) {
      await this.recordStatusTransition(billing.userId, user.subscriptionStatus, appStatus, `asaas:webhook:${payload.event ?? ''}${paymentId ? `:${paymentId}` : ''}`);
    }
    // 19/09: TODO pagamento confirmado vira um BillingEvent (idempotente por paymentId) — inclusive as
    // renovacoes mensais, em que o status ja era 'active' e nao houve transicao. Antes, so' o pagamento
    // que MUDAVA o status era registrado, entao a receita do Panzeri Intelligence ignorava renovacoes.
    if (appStatus === 'active' && paymentId && payload.payment?.value != null) {
      await this.recordConfirmedPayment(
        billing.id, billing.userId, paymentId, payload.payment.value, new Date(),
        statusActuallyChanged && isFirstPurchaseTransition(user.subscriptionStatus, user.studentCode),
      );
    }

    if (appStatus === 'active') {
      // 05/09: limpa overdueInvoiceUrl quando status volta para active (pagamento confirmado)
      if (statusActuallyChanged) {
        await this.prisma.billingSubscription.update({
          where: { id: billing.id },
          data: { overdueInvoiceUrl: null },
        });
      }
      await this.createWelcomeNotificationOnce(billing.userId);
      // 05/09: notificacao de renovacao confirmada — separada da welcome (que e' idempotente
      // por design e nao seria criada nas renovacoes mensais subsequentes)
      if (statusActuallyChanged) {
        await this.notifications.notifyUserIfNotRecent(
          billing.userId,
          {
            title: 'Pagamento confirmado',
            message: 'Seu pagamento foi confirmado. Continue treinando!',
            type: 'billing_payment_confirmed',
            externalRef: paymentId,
          },
          24,
        );
        await this.assignStudentCodeIfNeeded(billing.userId);
        const updatedUser = await this.prisma.user.findUniqueOrThrow({ where: { id: billing.userId }, select: { studentCode: true } });
        this.triggerFirstWeekGeneration(billing.userId);
        await this.messaging.sendEmail(billing.userId, {
          trigger: 'payment_confirmed',
          subject: 'Pagamento confirmado - monte sua rotina de treinos!',
          content: `Ola ${user.name},\n\nSeu pagamento foi confirmado! Agora abra o aplicativo, vamos te guiar por uma entrevista completa para montar seu programa personalizado.\n\nPanzeri Run`,
        });
        // CAPI Purchase — fonte canônica de conversão; guard statusActuallyChanged já garante idempotência. 13/11/2026: SO' na PRIMEIRA compra (sem codigo de aluna ainda, ou vindo de acesso manual):
        // recuperacao de atraso e reativacao NAO sao venda nova e inflariam as conversoes dos anuncios.
        if (paymentId && payload.payment?.value != null && isFirstPurchaseTransition(user.subscriptionStatus, user.studentCode)) {
          const attr = user.acquisitionAttribution as Record<string, string> | null;
          this.metaCapi.sendEvent({
            eventName: 'Purchase',
            eventId: `purchase_${paymentId}`,
            userData: {
              em: user.email,
              _fbp: attr?.['_fbp'] ?? null,
              _fbc: attr?.['_fbc'] ?? null,
            },
            customData: { value: payload.payment.value, currency: 'BRL' },
            eventSourceUrl: 'https://panzerirun.eltonpanzeripersonal.com.br',
          });
        }
      }
    }

    if (appStatus === 'overdue' && statusActuallyChanged) {
      // 05/09: busca invoiceUrl da fatura — payload do Asaas tem o payment.id mas nao o invoiceUrl
      // diretamente; uma chamada extra aqui e necessaria. Fora de transacao de banco (invariante).
      if (paymentId) {
        try {
          const paymentDetail = await this.asaasRequest<AsaasPayment>(`/payments/${paymentId}`);
          if (paymentDetail.invoiceUrl) {
            await this.prisma.billingSubscription.update({
              where: { id: billing.id },
              data: { overdueInvoiceUrl: paymentDetail.invoiceUrl },
            });
          }
        } catch {
          this.logger.warn(`Falha ao buscar invoiceUrl do pagamento ${paymentId} para overdue notification`);
        }
      }
      await this.notifications.notifyUserIfNotRecent(
        billing.userId,
        {
          title: 'Pagamento não processado',
          message: 'Seu último pagamento não foi confirmado. Toque aqui para regularizar.',
          type: 'billing_payment_failed',
          action: 'billing_regularize',
          externalRef: paymentId,
        },
        24,
      );
    }

    if (appStatus === 'canceled' && statusActuallyChanged) {
      await this.notifications.notifyUserIfNotRecent(
        billing.userId,
        {
          title: 'Acesso encerrado',
          message: 'Sua assinatura foi encerrada. Retome seu programa quando quiser.',
          type: 'billing_access_expired',
          action: 'billing_view',
          externalRef: paymentId,
        },
        72,
      );
    }

    // 17/11/2026: avisos do Asaas ao treinador com texto proprio para cada fase (pagamento feito, dinheiro liberado, mensalidade atrasada).
    await this.sendAsaasNotice(billing.userId, payload, statusActuallyChanged && appStatus === 'active' && isFirstPurchaseTransition(user.subscriptionStatus, user.studentCode));

    return { received: true };
  }

  // Assinatura comprada dentro do app nativo (Apple IAP / Google Play Billing), 26/08. O
  // RevenueCat cuida da validacao de recibo e da renovacao/cancelamento de verdade nas duas
  // lojas, e so nos avisa aqui quando algo muda — igual ao webhook do Asaas acima, so que pra
  // quem assina pela loja em vez do site. O app_user_id enviado pelo RevenueCat E o nosso userId
  // (o app mobile configura o SDK assim no login, ver App.tsx) — nao existe tabela de mapeamento
  // separada.
  async processRevenueCatWebhook(
    authHeader: string | undefined,
    payload: { event?: RevenueCatEvent },
  ) {
    const expectedSecret = this.config.get<string>('REVENUECAT_WEBHOOK_SECRET');
    const providedSecret = authHeader?.replace(/^Bearer\s+/i, '');
    if (!expectedSecret || providedSecret !== expectedSecret) {
      throw new UnauthorizedException('Token de webhook invalido.');
    }

    // 18/10/2026: EXPIRATION atrasado/fora de ordem (ex.: chega depois de uma renovacao) nao pode revogar assinatura vigente. Antes de revogar, a loja e' consultada:
    // vigente => ignora; expiracao confirmada => segue o tratamento normal; falha/resposta inconclusiva => preserva o estado e a rotina de 6h reconcilia depois.
    // REFUND nao passa por aqui (regra propria, inalterada).
    const event = payload.event;
    if (event?.type === 'EXPIRATION' && event.app_user_id && !event.app_user_id.startsWith('$RCAnonymousID')) {
      const verdict = await this.verifyExpirationWithStore(event.app_user_id);
      if (verdict !== 'expired') {
        return { received: true, expirationIgnored: verdict };
      }
    }
    return this.handleRevenueCatEvent(event);
  }

  private async verifyExpirationWithStore(userId: string): Promise<'expired' | 'active' | 'grace' | 'absent' | 'inconclusive'> {
    try {
      const subscriptions = await this.fetchStoreSubscriptions(userId);
      const { live, inGraceOnly } = classifyStoreSubscriptions(subscriptions, Date.now());
      if (live.length > 0 && (await this.appleConfirmsExpired(live, userId))) return 'expired'; // RevenueCat desatualizado: a Apple confirma a expiracao
      if (live.length > 0) {
        this.logger.warn(`EXPIRATION do RevenueCat ignorado: a loja mostra assinatura vigente (evento atrasado/fora de ordem). userId=${userId}`);
        return 'active';
      }
      if (inGraceOnly) {
        this.logger.warn(`EXPIRATION do RevenueCat ignorado: assinatura em periodo de tolerancia de cobranca. userId=${userId}`);
        return 'grace';
      }
      if (subscriptions.length === 0) {
        this.logger.warn(`EXPIRATION do RevenueCat sem nenhuma assinatura na consulta (inconclusivo); estado preservado. userId=${userId}`);
        return 'absent';
      }
      return 'expired';
    } catch (error) {
      const message = `EXPIRATION do RevenueCat nao confirmado (consulta falhou: ${(error as Error).message?.slice(0, 120)}); estado preservado ate a rotina periodica. userId=${userId}`;
      if (error instanceof ServiceUnavailableException) this.logger.error(message);
      else this.logger.warn(message);
      return 'inconclusive';
    }
  }

  // Tratamento do evento (ja' autenticado). Separado para ser reutilizado pela validacao ativa (syncStoreSubscription) sem duplicar regra de assinatura.
  private async handleRevenueCatEvent(event: RevenueCatEvent | undefined) {
    // Compra restaurada em outra conta: o RevenueCat move o direito de uma conta para outra e avisa por TRANSFER (sem app_user_id). A concessao/remocao
    // e' decidida pelo estado REAL no RevenueCat (validacao no servidor), conta por conta.
    if (event?.type === 'TRANSFER') {
      await this.handleRevenueCatTransfer(event);
      return { received: true };
    }
    const userId = event?.app_user_id;
    if (!userId) return { received: true };

    // Conta excluida: assinatura de loja e' gerida pelo proprio usuario na loja; aqui nada e' alterado nem notificado.
    const owner = await this.prisma.user.findUnique({ where: { id: userId }, select: { accountStatus: true, isTestAccount: true, email: true } });
    if (owner?.accountStatus === 'deleted') {
      this.logger.warn('Evento RevenueCat recebido para conta excluida: ignorado (sem alteracao).');
      return { received: true };
    }

    // 21/12/2026: cada mensalidade/compra da loja vira uma linha em StorePayment (idempotente por transacao). Falha aqui NUNCA atrapalha o aviso. Recuperacao por reconciliacao nao e' pagamento novo.
    if (owner && !event?.reconciliation_recovery) await this.recordStorePayment(userId, event);

    // 09/11/2026 (caso Tiago): compra de TESTE (SANDBOX) libera o acesso — revisores da Apple/Google e testadores precisam disso — mas a conta passa a ser marcada como teste
    // automaticamente (fora das contagens, de Ex-alunos e de cancelamentos), sem "primeira compra paga" e sem aviso/e-mail de pagamento real. A primeira compra de PRODUCAO de uma
    // conta marcada assim desmarca (exceto contas de revisao das lojas) e passa a valer como compra real.
    const storeEnvironment = storeEnvironmentOf(event);
    let clearedTestFlag = false;
    if (storeEnvironment === 'SANDBOX' && owner && !owner.isTestAccount) {
      await this.prisma.user.update({ where: { id: userId }, data: { isTestAccount: true } }).catch((error) => this.logger.warn(`Nao consegui marcar a conta como teste (compra de teste): ${(error as Error).message}`));
      this.logger.log(`Compra de TESTE na loja (SANDBOX): conta marcada como teste automaticamente. userId=${userId}`);
    }
    if (storeEnvironment === 'PRODUCTION' && owner?.isTestAccount && REVENUECAT_ACTIVE_EVENTS.has(event?.type ?? '') && !isStoreReviewAccountEmail(owner.email)) {
      await this.prisma.user.update({ where: { id: userId }, data: { isTestAccount: false } }).catch((error) => this.logger.warn(`Nao consegui desmarcar a conta de teste (compra real): ${(error as Error).message}`));
      clearedTestFlag = true;
      this.logger.log(`Primeira compra de PRODUCAO de uma conta marcada como teste: marca removida, passa a valer como aluna real. userId=${userId}`);
    }

    // 27/08: CANCELLATION = a aluna desligou o auto-renew na loja (Apple/Google), mas continua
    // com acesso ate o fim do periodo ja pago — nao muda subscriptionStatus (so' EXPIRATION faz
    // isso, ver resolveAppStatusFromRevenueCatEvent). Mas e' um pedido real dela, entao marca
    // subscriptionCancelRequestedAt pra Ex-alunos mostrar isso certo mais pra frente, quando o
    // acesso realmente expirar.
    // 05/09: notificacao de cancelamento agendado adicionada — aluna sabe que cancelou e ate quando
    // ainda tem acesso. externalRef usa tipo+produto pois o RevenueCat nao tem payment.id aqui.
    if (event?.type === 'CANCELLATION') {
      // Fim/cancelamento de uma assinatura de TESTE nao e' pedido real da aluna (caso Tiago): nada e' gravado nem avisado.
      if (storeEnvironment === 'SANDBOX') return { received: true };
      await this.prisma.user.update({ where: { id: userId }, data: { subscriptionCancelRequestedAt: new Date() } }).catch(() => {});
      await this.notifications.notifyUserIfNotRecent(
        userId,
        {
          title: 'Cancelamento registrado',
          message: 'Você cancelou a renovação automática. Seu acesso continua até o fim do período pago.',
          type: 'billing_cancellation_scheduled',
          action: 'billing_view',
          externalRef: `CANCELLATION:${event.product_id ?? userId}`,
        },
        72,
      ).catch(() => undefined);
      return { received: true };
    }

    const appStatus = resolveAppStatusFromRevenueCatEvent(event?.type);
    if (!appStatus) return { received: true };

    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { name: true, email: true, subscriptionStatus: true, studentCode: true } });
    if (!user) return { received: true };

    // 04/09: mesma correcao de corrida do webhook do Asaas acima (ver comentario la) — update
    // condicional em vez de ler status antes e escrever depois, pra 2 entregas duplicadas do mesmo
    // evento do RevenueCat nao dobrarem aviso/e-mail/geracao de treino.
    // 13/09: guarda de precedencia — grants manuais (manual_active, grace) nao podem ser
    // rebaixados por eventos do RevenueCat (ex: EXPIRATION sobrescrevendo manual_active). O
    // treinador concede manual_active deliberadamente; um evento de expiracao de loja nao tem
    // autoridade para revogar isso. Se o treinador quiser revogar, faz pelo painel do admin.
    //
    // Auditoria Astra (29/09/2026), item 30 — CAUSA RAIZ: a guarda acima comparava so' o STATUS
    // resultante (appStatus), nunca a INTENCAO do evento. INITIAL_PURCHASE (compra real, nova, de
    // verdade) mapeia appStatus='active', que NAO esta em MANUAL_GRANT_STATUSES — entao a mesma
    // condicao que bloqueia corretamente EXPIRATION/REFUND/BILLING_ISSUE tambem bloqueava uma
    // COMPRA REAL de uma aluna cortesia/manual_active, prendendo ela pra sempre no status manual
    // mesmo pagando de verdade pela loja. Mesma familia do bug real corrigido em processAsaasWebhook
    // (caso Tiago Souza Jesus, 27/09/2026) — so' que do lado do RevenueCat.
    // Correcao: so' bloquear quando o evento NAO for um dos que REVENUECAT_ACTIVE_EVENTS reconhece
    // como intencao de compra/renovacao real (INITIAL_PURCHASE/RENEWAL/UNCANCELLATION/
    // PRODUCT_CHANGE/NON_RENEWING_PURCHASE) — a protecao contra rebaixamento indevido (EXPIRATION/
    // REFUND/BILLING_ISSUE) continua intacta.
    const MANUAL_GRANT_STATUSES: string[] = ['manual_active', 'grace'];
    const currentStatus = user.subscriptionStatus ?? '';
    const isGenuinePurchaseEvent = REVENUECAT_ACTIVE_EVENTS.has(event?.type ?? '');
    const wouldDowngradeManualGrant =
      MANUAL_GRANT_STATUSES.includes(currentStatus) && !MANUAL_GRANT_STATUSES.includes(appStatus) && !isGenuinePurchaseEvent;
    if (wouldDowngradeManualGrant) {
      this.logger.warn(
        `RevenueCat evento ${event?.type} tentou mudar status de "${currentStatus}" para "${appStatus}", ignorado porque grants manuais têm precedência sobre eventos de loja. userId=${userId}`,
      );
      return { received: true };
    }
    // Compra real convertendo aluna cortesia/manual em assinante paga de verdade — a partir daqui
    // o acesso e' garantido pela loja, nao mais pela liberacao manual do treinador (mesmo padrao
    // do fix do Asaas: subscriptionManualOverride:false, nunca fica true pra sempre).
    const isRealConversionFromManualGrant = MANUAL_GRANT_STATUSES.includes(currentStatus) && isGenuinePurchaseEvent && appStatus === 'active';
    const updateResult = await this.prisma.user.updateMany({
      where: { id: userId, subscriptionStatus: { not: appStatus } },
      data: {
        subscriptionStatus: appStatus,
        subscriptionProvider: 'revenuecat',
        subscriptionUpdatedAt: new Date(),
        ...(isRealConversionFromManualGrant ? { subscriptionManualOverride: false } : {}),
      },
    });
    const statusActuallyChanged = updateResult.count > 0;
    if (statusActuallyChanged) {
      await this.recordStatusTransition(userId, user.subscriptionStatus, appStatus, `revenuecat:${event?.type ?? ''}${event?.reconciliation_recovery ? ':reconciliation' : ''}${event?.transaction_id ? `:${event.transaction_id}` : ''}`);
    }

    if (appStatus === 'active') {
      await this.createWelcomeNotificationOnce(userId);
      if (statusActuallyChanged) {
        await this.assignStudentCodeIfNeeded(userId);
        const updatedUser = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { studentCode: true } });
        this.triggerFirstWeekGeneration(userId);
        // 09/11/2026: compra de TESTE — avisa o treinador como teste e para aqui (sem 'Pagamento recebido', sem e-mail de pagamento e sem 'primeira compra paga').
        if (storeEnvironment === 'SANDBOX') {
          await this.telegram.notifyCoach(`Compra de TESTE na ${storeLabelOf(event?.store)} (nao e pagamento real). Conta marcada como teste automaticamente.\n\nAluno: ${user.name} (Cod. ${formatStudentCode(updatedUser.studentCode)})\nE-mail: ${user.email}`);
          return { received: true };
        }
        // 18/10/2026: recuperacao de acesso por reconciliacao NAO e' uma nova transacao financeira — sem 'Pagamento recebido' nem e-mail de confirmacao.
        // Compras e renovacoes confirmadas (webhook e compra explicita pelo app) continuam notificando normalmente.
        if (event?.reconciliation_recovery) {
          this.logger.log(`Acesso recuperado por reconciliacao com a loja (userId=${userId}); notificacoes de pagamento nao enviadas.`);
          return { received: true };
        }
        // 28/12/2026: teste gratis da loja NAO e' pagamento. Libera o acesso (ja feito acima) e avisa o treinador como teste; sem "Pagamento recebido", sem e-mail de pagamento e sem firstPaidAt.
        // A primeira cobranca real chega depois como RENEWAL e e' tratada em markStoreTrialConversion.
        if (isStoreTrial(event)) {
          await this.telegram.notifyCoach(buildTrialStartedNotice({ studentName: user.name, studentCode: formatStudentCode(updatedUser.studentCode), email: user.email, productId: event?.product_id, storeLabel: storeLabelOf(event?.store), trialEndsAtMs: event?.expiration_at_ms })).catch(() => undefined);
          await this.messaging.sendEmail(userId, {
            trigger: 'trial_started',
            subject: 'Seu teste no Panzeri Run começou - monte sua rotina de treinos!',
            content: `Ola ${user.name},\n\nSeu teste no Panzeri Run começou! Agora abra o aplicativo, vamos te guiar por uma entrevista completa para montar seu programa personalizado.\n\nPanzeri Run`,
          });
          return { received: true };
        }
        await this.telegram.notifyCoach(`Eba!! Pagamento recebido no Panzeri Run! 🎉\n\nAluno: ${user.name} (Cod. ${formatStudentCode(updatedUser.studentCode)})\nE-mail: ${user.email}\nValor: ${planValueLabel(planTypeFromProductId(event?.product_id))} via ${storeLabelOf(event?.store)}`);
        await this.messaging.sendEmail(userId, {
          trigger: 'payment_confirmed',
          subject: 'Pagamento confirmado - monte sua rotina de treinos!',
          content: `Ola ${user.name},\n\nSeu pagamento foi confirmado! Agora abra o aplicativo, vamos te guiar por uma entrevista completa para montar seu programa personalizado.\n\nPanzeri Run`,
        });
      }
    }

    // 18/09 (CI-001, Fase 0 Data Layer): registra firstPaidAt/provider na PRIMEIRA compra real via
    // loja. Roda so' em INITIAL_PURCHASE (nao em RENEWAL/PRODUCT_CHANGE/etc — esses nao sao "primeira
    // compra"). 19/09: alem do tipo do evento, exige a transicao REAL de quem nao tinha acesso pago
    // (isFirstPurchaseTransition) — sem isso, um assinante Asaas antigo (firstPaidAt null, anterior a
    // instrumentacao) que migrasse para a loja ganharia uma "primeira compra" falsa.
    // Idempotente: webhook reenviado nao muda o status de novo (statusActuallyChanged=false), e o guard
    // "firstPaidAt: null" no updateMany nunca sobrescreve o que ja foi gravado. NAO cria BillingEvent
    // payment_confirmed nem qualquer valor de receita — o RevenueCat nao fornece aqui um valor
    // financeiro confiavel equivalente ao do Asaas (proibido inventar). purchases (contagem) pode
    // refletir RevenueCat; revenue (R$) continua so' Asaas. A TRANSICAO de status (status_changed) e'
    // registrada normalmente acima — e' fato de estado, nao de receita.
    if (event?.type === 'INITIAL_PURCHASE' && !isStoreTrial(event) && storeEnvironment !== 'SANDBOX' && statusActuallyChanged && (isFirstPurchaseTransition(user.subscriptionStatus, user.studentCode) || clearedTestFlag)) {
      const purchasedAt = event.purchased_at_ms ? new Date(event.purchased_at_ms) : new Date();
      // Identificador real de transacao da loja, nunca o userId (nao e' um pagamento). Se o
      // RevenueCat nao mandar nenhum dos dois campos (nao deveria acontecer na pratica), fica null
      // — a deduplicacao de firstPaidAt nao depende deste campo, so' do guard firstPaidAt:null acima.
      const paymentId = event.transaction_id
        ? `revenuecat:${event.transaction_id}`
        : event.original_transaction_id
        ? `revenuecat:${event.original_transaction_id}`
        : null;

      const existingBilling = await this.prisma.billingSubscription.findUnique({
        where: { userId },
        select: { id: true, firstPaidAt: true },
      });

      if (!existingBilling) {
        // Ainda nao existe BillingSubscription pra esta aluna (fluxo Asaas cria uma so' ao gerar
        // checkout/aplicar cupom) — cria com provider='revenuecat' por ser a origem do 1o pagamento.
        await this.prisma.billingSubscription
          .create({
            data: { userId, provider: 'revenuecat', providerStatus: 'active', firstPaidAt: purchasedAt, firstPaidPaymentId: paymentId },
          })
          .catch((error) => {
            // Corrida rara (2 webhooks quase simultaneos) pode fazer o create colidir com outro
            // create/linha ja existente — nao e' um erro real, so' significa que a outra escrita
            // ja resolveu o mesmo resultado (firstPaidAt vai ficar setado de qualquer forma).
            this.logger.warn(`Corrida ao criar BillingSubscription via RevenueCat para ${userId}: ${(error as Error).message}`);
          });
      } else if (!existingBilling.firstPaidAt) {
        // Ja existia uma BillingSubscription (ex: tentativa de checkout Asaas nunca paga) — marca
        // firstPaidAt/provider so' se ainda ninguem tiver marcado (1a compra de verdade, qualquer
        // provider, tem precedencia cronologica).
        await this.prisma.billingSubscription.updateMany({
          where: { id: existingBilling.id, firstPaidAt: null },
          data: { provider: 'revenuecat', firstPaidAt: purchasedAt, firstPaidPaymentId: paymentId },
        });
      }
      else if (clearedTestFlag) {
        // Conta que era de teste e fez a primeira compra REAL: a data anterior (se houver) veio de compra de teste; vale a data real.
        await this.prisma.billingSubscription.updateMany({ where: { id: existingBilling.id }, data: { provider: 'revenuecat', firstPaidAt: purchasedAt, firstPaidPaymentId: paymentId } });
      }
      // Se existingBilling.firstPaidAt ja estava preenchido, nao mexe em nada — idempotente.
    }

    // 28/12/2026: o teste gratis que vira cobranca chega como RENEWAL com periodo normal; so' ali nasce o "primeiro pagamento" (idempotente).
    if (event?.type === 'RENEWAL' && !isStoreTrial(event) && storeEnvironment !== 'SANDBOX' && !event.reconciliation_recovery) {
      await this.markStoreTrialConversion(userId, user, event);
    }

    return { received: true };
  }

  // Usado pelo treinador quando um aluno diz que ja pagou mas o app continua mostrando acesso
  // bloqueado — em vez de gerar um novo link (que nao ajuda quem ja pagou), isso consulta o
  // status real da assinatura/pagamentos direto no Asaas e sincroniza a conta agora, sem
  // esperar o proximo webhook ou o proximo acesso do aluno ao app.
  async refreshStatusForStudent(userId: string) {
    this.assertConfigured();
    // 04/11/2026: quem paga pela loja tem o status decidido pela loja, nao pelo Asaas; aplicar o resultado do Asaas aqui cancelaria ou bloquearia quem esta em dia (caso Thais).
    const owner = await this.prisma.user.findUnique({ where: { id: userId }, select: { subscriptionProvider: true } });
    if (owner?.subscriptionProvider === 'revenuecat') {
      throw new BadRequestException('Este aluno paga pela loja (Google Play ou App Store): o status vem da loja, nao do Asaas e verificar o Asaas aqui nao se aplica. Se ele tiver assinatura ou cobranca antiga no Asaas, cancele-a no painel do Asaas.');
    }
    const billing = await this.prisma.billingSubscription.findUnique({ where: { userId } });
    if (!billing?.externalSubscriptionId) {
      throw new BadRequestException('Este aluno nao tem uma assinatura Asaas vinculada para verificar. Gere um link de pagamento primeiro.');
    }
    return this.refreshFromAsaas(billing.id, userId, billing.externalSubscriptionId);
  }

  // Incidente real 02/08: a API ficou fora do ar por horas — qualquer confirmacao de pagamento
  // que o Asaas tentou avisar por webhook nesse periodo foi perdida (o Asaas nao fica reenviando
  // pra sempre), entao varios alunos que pagaram durante a queda continuaram presos na tela de
  // assinatura mesmo tendo pago de verdade. Em vez do treinador precisar abrir aluna por aluna e
  // clicar em "Verificar pagamento", isso varre TODAS as assinaturas Asaas vinculadas de uma vez.
  // Pula deliberadamente quem tem subscriptionManualOverride=true (cortesia/liberacao manual) —
  // essas contas nunca tem pagamento real no Asaas, e essa mesma varredura foi o que derrubou por
  // engano o acesso de cortesia do proprio treinador mais cedo hoje quando rodada individualmente.
  async refreshAllPendingStudents() {
    this.assertConfigured();
    const students = await this.prisma.user.findMany({
      where: {
        role: 'student',
        accountStatus: { not: 'deleted' },
        subscriptionManualOverride: false,
        // 26/08: quem assinou pela loja (Apple/Google) e controlada pelo webhook do RevenueCat,
        // nunca por essa varredura do Asaas — os dois nunca devem decidir o status da mesma aluna.
        subscriptionProvider: 'asaas',
        billingSubscription: { externalSubscriptionId: { not: null } },
      },
      select: { id: true, billingSubscription: { select: { id: true, externalSubscriptionId: true } } },
    });

    let changed = 0;
    let failed = 0;
    for (const student of students) {
      if (!student.billingSubscription?.externalSubscriptionId) continue;
      try {
        const before = await this.prisma.user.findUniqueOrThrow({ where: { id: student.id }, select: { subscriptionStatus: true } });
        const result = await this.refreshFromAsaas(student.billingSubscription.id, student.id, student.billingSubscription.externalSubscriptionId);
        if (result.appStatus !== before.subscriptionStatus) changed += 1;
      } catch (error) {
        failed += 1;
        this.logger.warn(`Falha ao sincronizar pagamento do aluno ${student.id}: ${(error as Error).message}`);
      }
    }

    this.logger.log(`Sincronizacao em massa de pagamentos concluida: ${students.length} verificado(s), ${changed} status alterado(s), ${failed} falha(s).`);
    return { checked: students.length, changed, failed };
  }

  private async refreshFromAsaas(billingId: string, userId: string, subscriptionId: string) {
    const [subscription, payments] = await Promise.all([
      this.asaasRequest<AsaasSubscription>(`/subscriptions/${subscriptionId}`),
      this.asaasRequest<AsaasPaymentList>(`/payments?subscription=${subscriptionId}`),
    ]);

    const providerStatus = subscription.status?.toLowerCase() ?? 'unknown';
    const todaySP = saoPauloDateString(new Date());
    // >= hoje (nao so "> hoje"): vencimento e' HOJE ainda nao conta como atrasado/critico, so a partir de amanha. Regra unica em asaas-notices.ts (usada tambem no aviso de pagamento antigo).
    const { latest: latestPayment } = pickLatestRelevantPayment(payments.data ?? [], todaySP);
    const latestPaymentStatus = latestPayment?.status?.toLowerCase();
    // 27/08, achado real (aluno Rodrigo, mesmo dia da correcao acima): quando a UNICA cobranca
    // que o Asaas devolve pra essa assinatura e' a de hoje (ainda pendente, agora corretamente
    // excluida de "relevante" pelo filtro acima), relevantPayments fica vazio e nao sobra nenhum
    // "latestPaymentStatus" pra examinar — sem essa checagem extra, o codigo caia direto no
    // 'pending' final, mesmo pra quem e' aluno de longa data com assinatura ACTIVE de verdade no
    // Asaas. hasEverPaid distingue "aluno estabelecido, cobranca de hoje so' ainda nao processou"
    // de "nunca pagou nem uma vez" (esse sim deve continuar 'pending' ate a 1a cobranca confirmar).
    const hasEverPaid = (payments.data ?? []).some((payment) => ACTIVE_STATUSES.has((payment.status ?? '').toLowerCase()));
    // 27/08, achado real com dado de producao (aluno Rodrigo, mesmo dia): o Asaas NAO promove
    // sozinho o status de um pagamento de "pending" pra "overdue" so' porque passou o vencimento —
    // um boleto/cartao pode ficar "pending" por SEMANAS depois do vencimento, ate ser pago ou
    // cancelado (confirmado: pagamento de Rodrigo venceu 27/07, so' foi pago 27/08, e nunca
    // deixou de aparecer como "pending" no meio do caminho). Nesse ponto do codigo, se
    // latestPaymentStatus ainda e' 'pending', a data dele necessariamente JA passou (o filtro
    // isFuturePending la em cima ja excluiu qualquer pending com vencimento hoje/futuro) — entao
    // pra quem ja pagou antes (hasEverPaid), isso e' atraso de verdade, nao "nunca pagou".
    const appStatus = providerStatus === 'inactive' || providerStatus === 'deleted'
      ? 'canceled'
      : latestPaymentStatus && ACTIVE_STATUSES.has(latestPaymentStatus)
        ? 'active'
        : latestPaymentStatus && OVERDUE_STATUSES.has(latestPaymentStatus)
          ? 'overdue'
          : latestPaymentStatus === 'pending' && hasEverPaid
            ? 'overdue'
            : !latestPaymentStatus && hasEverPaid
              ? 'active'
              : 'pending';
    const nextChargeAt = subscription.nextDueDate ? new Date(subscription.nextDueDate + 'T12:00:00.000Z') : null;

    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true, email: true, subscriptionStatus: true, studentCode: true } });
    // 27/08, achado por auto-revisao antes de entregar: subscriptionUpdatedAt era atualizado
    // TODA VEZ que este sync roda, mesmo quando o status nao mudou nada. refreshAllPendingStudents
    // (varredura diaria as 6h + botao "Sincronizar todos") continua incluindo assinaturas ja
    // canceladas pra sempre (cancel() nunca limpa billingSubscription.externalSubscriptionId) —
    // entao a data de cancelamento de uma ex-aluna "andava" sozinha todo dia pra frente, e a
    // pagina de Ex-alunos nunca mostrava a data real do cancelamento. So grava subscriptionUpdatedAt
    // quando o status realmente mudou.
    // 04/09: mesma correcao de corrida dos webhooks acima — update condicional (so' afeta a linha
    // se o status realmente for diferente) em vez de comparar contra uma leitura anterior, pra uma
    // eventual sobreposicao entre o cron diario e um clique manual de "Sincronizar" no mesmo aluno
    // nao dobrar aviso/e-mail/geracao de treino.
    const [, userUpdateResult] = await this.prisma.$transaction([
      this.prisma.billingSubscription.update({
        where: { id: billingId },
        data: {
          providerStatus: latestPaymentStatus ?? providerStatus,
          nextChargeAt,
          // 05/09: overdueInvoiceUrl acompanha o status — limpo quando volta a active, populado
          // com a URL da cobrança atual quando overdue. Nunca usar checkoutUrl antigo: pode
          // apontar para cobrança diferente da que está pendente agora.
          ...(appStatus === 'active'
            ? { overdueInvoiceUrl: null }
            : appStatus === 'overdue'
              ? { overdueInvoiceUrl: latestPayment?.invoiceUrl ?? null }
              : {}),
        },
      }),
      this.prisma.user.updateMany({
        where: { id: userId, subscriptionStatus: { not: appStatus } },
        // Sempre que este sync realmente roda (seja automatico sem override, seja pedido
        // explicito do treinador), o Asaas volta a ser a fonte da verdade — limpa a trava manual.
        data: {
          subscriptionStatus: appStatus,
          subscriptionUpdatedAt: new Date(),
          subscriptionManualOverride: false,
        },
      }),
    ]);
    const statusActuallyChanged = userUpdateResult.count > 0;
    if (statusActuallyChanged) {
      await this.recordStatusTransition(userId, user.subscriptionStatus, appStatus, 'asaas:sync');
      // Pagamento que o webhook pode ter perdido: so' quando ESTE sync detectou a ativacao (o ultimo
      // pagamento confirmado e' o que a causou). Nao reconstroi pagamentos antigos (limitacao conhecida).
      if (appStatus === 'active' && latestPayment && latestPaymentStatus && ACTIVE_STATUSES.has(latestPaymentStatus) && latestPayment.id && latestPayment.value != null) {
        const paidOn = latestPayment.paymentDate ?? latestPayment.confirmedDate ?? latestPayment.clientPaymentDate;
        const paidAt = paidOn ? new Date(`${paidOn.slice(0, 10)}T12:00:00.000Z`) : new Date();
        await this.recordConfirmedPayment(
          billingId, userId, latestPayment.id, latestPayment.value, Number.isNaN(paidAt.getTime()) ? new Date() : paidAt,
          isFirstPurchaseTransition(user.subscriptionStatus, user.studentCode),
        );
      }
    }

    if (appStatus === 'active') {
      await this.createWelcomeNotificationOnce(userId);
      if (statusActuallyChanged) {
        await this.assignStudentCodeIfNeeded(userId);
        const updatedUser = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { studentCode: true } });
        this.triggerFirstWeekGeneration(userId);
        await this.messaging.sendEmail(userId, {
          trigger: 'payment_confirmed',
          subject: 'Pagamento confirmado - monte sua rotina de treinos!',
          content: `Ola ${user.name},\n\nSeu pagamento foi confirmado! Agora abra o aplicativo, vamos te guiar por uma entrevista completa para montar seu programa personalizado.\n\nPanzeri Run`,
        });
        // 05/09: notificação interna quando overdue/pending → active (complementa e-mail acima)
        await this.notifications.notifyUserIfNotRecent(
          userId,
          {
            title: 'Pagamento confirmado',
            message: 'Seu pagamento foi confirmado. Bons treinos!',
            type: 'billing_payment_confirmed',
            externalRef: latestPayment?.id,
          },
          72,
        ).catch(() => undefined);
      }
    } else if (appStatus === 'overdue' && statusActuallyChanged) {
      // 05/09: status mudou para overdue no sync (cron diário ou sync manual do treinador).
      // externalRef = latestPayment.id garante que cobranças de meses diferentes não se dedupliquem.
      await this.notifications.notifyUserIfNotRecent(
        userId,
        {
          title: 'Pagamento não processado',
          message: 'Seu último pagamento não foi confirmado. Toque aqui para regularizar.',
          type: 'billing_payment_failed',
          action: 'billing_regularize',
          externalRef: latestPayment?.id,
        },
        24,
      ).catch(() => undefined);
    } else if (appStatus === 'canceled' && statusActuallyChanged) {
      // 05/09: acesso encerrado (Asaas marcou inactive/deleted, ou EXPIRATION no RevenueCat).
      await this.notifications.notifyUserIfNotRecent(
        userId,
        {
          title: 'Acesso encerrado',
          message: 'Seu acesso ao Panzeri Run foi encerrado. Reative quando quiser retomar.',
          type: 'billing_access_expired',
          action: 'billing_reactivate',
        },
        168,
      ).catch(() => undefined);
    }

    // 17/11/2026: avisos ao treinador na sincronizacao (cobre o que o webhook perdeu): pagamento e atraso, com a mensalidade e a data. Cada aviso sai UMA vez por cobranca (dedupe por pagamento).
    if (latestPayment?.id) {
      const kind: AsaasNoticeKind | null = appStatus === 'active' && latestPaymentStatus === 'confirmed' ? 'captured'
        : appStatus === 'active' && ACTIVE_STATUSES.has(latestPaymentStatus ?? '') ? 'settled'
        : appStatus === 'overdue' && latestPaymentStatus && (OVERDUE_STATUSES.has(latestPaymentStatus) || latestPaymentStatus === 'pending') && latestPaymentStatus !== 'refunded' && latestPaymentStatus !== 'refund_requested' && !latestPaymentStatus.startsWith('chargeback') ? 'overdue'
        : null;
      if (kind) await this.sendAsaasNoticeKind(userId, kind, latestPayment, statusActuallyChanged && appStatus === 'active' && isFirstPurchaseTransition(user.subscriptionStatus, user.studentCode));
    }

    return { providerStatus: latestPaymentStatus ?? providerStatus, appStatus, nextChargeAt };
  }

  // ---- Avisos do Asaas ao treinador (17/11/2026) ---------------------------------------------------
  // Aviso de pagamento ANTIGO? (a cobranca mais recente e' outra e nao esta paga). Sem resposta do Asaas: nao e' antigo (vale o aviso, como antes).
  private async isStalePaidEvent(subscriptionId: string, paymentId: string): Promise<boolean> {
    try {
      const list = await this.asaasRequest<AsaasPaymentList>(`/payments?subscription=${subscriptionId}`);
      return isStalePaidEvent(paymentId, list.data ?? [], saoPauloDateString(new Date()), ACTIVE_STATUSES);
    } catch (error) {
      this.logger.warn(`Nao consegui conferir a cobranca mais recente no Asaas (${paymentId}): ${(error as Error).message}`);
      return false;
    }
  }

  // Envia o aviso do evento do webhook, completando vencimento/data de liberacao pelo Asaas quando o aviso nao trouxer.
  private async sendAsaasNotice(userId: string, payload: AsaasWebhookPayload, firstPayment: boolean): Promise<void> {
    const kind = noticeKindOfEvent(payload.event);
    const payment = payload.payment;
    if (!kind || !payment?.id) return;
    let facts: { id: string; dueDate?: string; estimatedCreditDate?: string | null } = { id: payment.id, dueDate: payment.dueDate, estimatedCreditDate: payment.estimatedCreditDate };
    if (!facts.dueDate || (kind === 'captured' && !facts.estimatedCreditDate)) {
      try {
        const detail = await this.asaasRequest<AsaasPayment>(`/payments/${payment.id}`);
        facts = { id: payment.id, dueDate: facts.dueDate ?? detail.dueDate, estimatedCreditDate: facts.estimatedCreditDate ?? detail.estimatedCreditDate ?? detail.creditDate };
      } catch {
        this.logger.warn(`Aviso do Asaas sem detalhe do pagamento ${payment.id}: vencimento ficou sem data.`);
      }
    }
    await this.sendAsaasNoticeKind(userId, kind, facts, firstPayment);
  }

  private async sendAsaasNoticeKind(userId: string, kind: AsaasNoticeKind, payment: { id?: string; dueDate?: string; estimatedCreditDate?: string | null; creditDate?: string | null }, firstPayment: boolean): Promise<void> {
    try {
      if (!payment.id) return;
      // Atraso so' a partir do dia seguinte ao vencimento (o aluno pode pagar ate o fim do dia).
      if (kind === 'overdue' && !isOverdueDay(payment.dueDate, saoPauloDateString(new Date()))) return;
      const ref = `${kind}:${payment.id}`;
      if (await this.prisma.billingEvent.findFirst({ where: { event: 'asaas_notice', externalRef: ref }, select: { id: true } })) return; // webhook repetido ou sincronizacao: um aviso so' por cobranca
      const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { name: true, studentCode: true } });
      if (!user) return;
      const code = formatStudentCode(user.studentCode);
      const text = kind === 'captured' ? capturedNotice({ name: user.name, code, dueDate: payment.dueDate ?? null, creditDate: payment.estimatedCreditDate ?? payment.creditDate ?? null, firstPayment })
        : kind === 'settled' ? settledNotice({ name: user.name, code, dueDate: payment.dueDate ?? null, firstPayment })
        : overdueNotice({ name: user.name, code, dueDate: payment.dueDate ?? null });
      await this.prisma.billingEvent.create({ data: { userId, event: 'asaas_notice', externalRef: ref } });
      await this.telegram.notifyCoach(text);
    } catch (error) {
      this.logger.warn(`Aviso do Asaas (${kind}) nao enviado: ${(error as Error).message}`); // aviso ao treinador nunca derruba webhook nem sincronizacao
    }
  }

  // ---- Estado comercial temporal (19/09, fundacao longitudinal) ----------------------------------
  // Toda mudanca REAL de User.subscriptionStatus deixa uma linha imutavel em BillingEvent:
  //   event='status_changed', prevStatus -> nextStatus,
  //   timestamp = instante em que o Panzeri Run OBSERVOU a mudanca (nao o instante bancario/da loja),
  //   externalRef = origem "<provider>:<contexto>" (asaas:webhook:..., asaas:sync, revenuecat:..., coupon:...,
  //   student:cancel, coach:manual, asaas:checkout).
  // E' a fonte canonica para responder "qual era a relacao comercial desta pessoa no instante T?"
  // (ver leo/commercial-state.ts) sem usar o subscriptionStatus de HOJE para reescrever o passado.
  // Best-effort: NUNCA lanca — registro de historico nao pode derrubar cobranca, webhook ou cancelamento.
  async recordStatusTransition(userId: string, prevStatus: string | null | undefined, nextStatus: string, ref: string): Promise<void> {
    if (!prevStatus || prevStatus === nextStatus) return;
    try {
      await this.prisma.billingEvent.create({
        data: { userId, event: 'status_changed', prevStatus, nextStatus, externalRef: ref.slice(0, 190) },
      });
    } catch (error) {
      this.logger.warn(`Falha ao registrar transicao de status (${prevStatus} -> ${nextStatus}) de ${userId}: ${(error as Error).message}`);
    }
  }

  // Pagamento confirmado no Asaas: 1 linha 'payment_confirmed' por paymentId (o Asaas manda
  // PAYMENT_CONFIRMED e depois PAYMENT_RECEIVED para o mesmo pagamento — a checagem por paymentId
  // impede contar duas vezes) e marca a PRIMEIRA compra (firstPaidAt/firstPaidPaymentId, guard
  // firstPaidAt:null — nunca sobrescreve). Best-effort, nunca lanca.
  // markFirstPurchase so' e' true na transicao REAL para ativo de quem nunca tinha acesso pago (ver
  // isFirstPurchaseTransition). Marcar em qualquer pagamento falsificaria a "primeira compra" de
  // assinantes anteriores a esta instrumentacao na primeira renovacao depois do deploy.
  private async recordConfirmedPayment(billingId: string, userId: string, paymentId: string, value: number, at: Date, markFirstPurchase: boolean): Promise<void> {
    try {
      const alreadyRecorded = await this.prisma.billingEvent.findFirst({
        where: { event: 'payment_confirmed', externalRef: paymentId },
        select: { id: true },
      });
      if (!alreadyRecorded) {
        try {
          await this.prisma.billingEvent.create({
            data: { userId, event: 'payment_confirmed', nextStatus: 'active', value, externalRef: paymentId, timestamp: at },
          });
        } catch (error) {
          // Indice unico parcial BillingEvent_payment_confirmed_externalRef_key: a entrega concorrente do
          // MESMO pagamento (PAYMENT_CONFIRMED + PAYMENT_RECEIVED) ja gravou — idempotencia, nao erro.
          if ((error as { code?: string })?.code !== 'P2002') throw error;
        }
      }
      if (markFirstPurchase) {
        await this.prisma.billingSubscription.updateMany({
          where: { id: billingId, firstPaidAt: null },
          data: { firstPaidAt: at, firstPaidPaymentId: paymentId },
        });
      }
    } catch (error) {
      this.logger.warn(`Falha ao registrar pagamento confirmado ${paymentId} de ${userId}: ${(error as Error).message}`);
    }
  }

  private async createWelcomeNotificationOnce(userId: string) {
    const existing = await this.prisma.userNotification.findFirst({
      where: { userId, type: WELCOME_NOTIFICATION_TYPE },
      select: { id: true },
    });
    if (existing) return;

    await this.notifications.notifyUser(userId, {
      title: WELCOME_NOTIFICATION_TITLE,
      message: WELCOME_NOTIFICATION_MESSAGE,
      type: WELCOME_NOTIFICATION_TYPE,
    });
  }

  private async updateStatus(userId: string, providerStatus: string, appStatus: string) {
    const before = await this.prisma.user.findUnique({ where: { id: userId }, select: { subscriptionStatus: true } });
    await this.prisma.$transaction([
      this.prisma.billingSubscription.update({ where: { userId }, data: { providerStatus } }),
      this.prisma.user.update({ where: { id: userId }, data: { subscriptionStatus: appStatus, subscriptionUpdatedAt: new Date() } }),
    ]);
    await this.recordStatusTransition(userId, before?.subscriptionStatus, appStatus, 'student:cancel');
  }

  private async ensureCustomer(userId: string, name: string, email: string, cpf: string) {
    const existing = await this.asaasRequest<AsaasCustomerList>(`/customers?cpfCnpj=${cpf}`);
    if (existing.data?.length) {
      return existing.data[0].id;
    }

    const customer = await this.asaasRequest<AsaasCustomer>('/customers', {
      method: 'POST',
      body: JSON.stringify({ name, email, cpfCnpj: cpf, externalReference: userId }),
    });
    return customer.id;
  }

  private async asaasRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
    const apiKey = this.config.get<string>('ASAAS_API_KEY');
    const controller = new AbortController();
    // Sem timeout, uma lentidao do Asaas deixa a requisicao pendurada indefinidamente ate o
    // proxy da hospedagem cortar a conexao por conta propria — o que aparece no celular do
    // aluno como uma falha generica de rede, sem nenhuma mensagem util para diagnosticar.
    const timeout = setTimeout(() => controller.abort(), 15_000);
    let response: Response;
    try {
      response = await fetch(this.baseUrl() + path, {
        ...init,
        headers: { access_token: apiKey ?? '', 'Content-Type': 'application/json', ...(init.headers ?? {}) },
        signal: controller.signal,
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new BadGatewayException('O Asaas demorou para responder. Tente novamente em instantes.');
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message = payload?.errors?.[0]?.description ?? 'O Asaas nao conseguiu processar a solicitacao.';
      this.logger.error(`[asaas] ${init.method ?? 'GET'} ${path} → ${response.status}: ${message}`);
      // asaasStatus: permite distinguir "nao existe" (404) de "fora do ar" sem expor detalhe ao cliente.
      throw Object.assign(new BadGatewayException(message), { asaasStatus: response.status });
    }
    return payload as T;
  }

  private baseUrl() {
    return this.config.get<string>('ASAAS_SANDBOX') === 'false'
      ? 'https://api.asaas.com/v3'
      : 'https://sandbox.asaas.com/api/v3';
  }

  private isConfigured() {
    return Boolean(this.config.get<string>('ASAAS_API_KEY'));
  }

  private assertConfigured() {
    if (!this.isConfigured()) {
      throw new BadRequestException('Integracao com o Asaas ainda nao configurada.');
    }
  }

  private validCouponCodes() {
    const configured = this.config.get<string>('ACCESS_COUPONS') || 'PANZERI100';
    return configured
      .split(',')
      .map((code) => code.trim().toUpperCase())
      .filter(Boolean);
  }
}

export function normalizeCpf(value?: string) {
  if (!value) return null;
  const digits = value.replace(/\D/g, '');
  return digits.length === 11 ? digits : null;
}

function formatDate(date: Date) {
  return date.toISOString().slice(0, 10);
}
