// Planos vendidos pelas lojas (Apple e Google) e o teste gratis (28/12/2026, ordem de Elton: novos precos e teste de 14 dias so' para quem nunca foi aluna).
// O plano vem do identificador do produto na loja, nunca de um valor digitado. Produto que nao seja um dos tres novos e' o mensal antigo de R$ 19,90, que nao muda.
export type StorePlanType = 'avulso' | 'semestral' | 'anual' | 'mensal_legado';

interface PlanInfo { label: string; valueLabel: string }

const PLANS: Record<StorePlanType, PlanInfo> = {
  avulso: { label: 'Avulso (mensal)', valueLabel: 'R$ 63,70 por mês' },
  semestral: { label: 'Semestral', valueLabel: 'R$ 286,20 a cada 6 meses (R$ 47,70 por mês)' },
  anual: { label: 'Anual', valueLabel: 'R$ 512,40 por ano (R$ 42,70 por mês)' },
  mensal_legado: { label: 'Mensal (preço antigo)', valueLabel: 'R$ 19,90' },
};

// Convencao dos identificadores a criar nas lojas e no RevenueCat: panzeri_run_avulso, panzeri_run_semestral, panzeri_run_anual.
export function planTypeFromProductId(productId?: string | null): StorePlanType {
  const id = (productId ?? '').toLowerCase();
  if (/anual|annual|yearly/.test(id)) return 'anual';
  if (/semestral|semiannual|6[-_ ]?month/.test(id)) return 'semestral';
  if (/avulso/.test(id)) return 'avulso';
  return 'mensal_legado';
}

export const planLabel = (type: StorePlanType) => PLANS[type].label;
export const planValueLabel = (type: StorePlanType) => PLANS[type].valueLabel;

// O RevenueCat marca o periodo gratuito com period_type=TRIAL. Teste gratis nunca e' pagamento.
export function isStoreTrial(event?: { period_type?: string | null } | null): boolean {
  return (event?.period_type ?? '').trim().toUpperCase() === 'TRIAL';
}

const dateBr = (ms?: number | null) => (typeof ms === 'number' && Number.isFinite(ms) ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(ms)) : null);

interface NoticeBase { studentName: string; studentCode: string; email: string; productId?: string | null; storeLabel: string }

export function buildTrialStartedNotice(input: NoticeBase & { trialEndsAtMs?: number | null }): string {
  const plan = planTypeFromProductId(input.productId);
  const ends = dateBr(input.trialEndsAtMs);
  return [
    '🆕 Uma aluna começou o teste grátis no Panzeri Run.',
    '',
    `Aluno: ${input.studentName} (Cod. ${input.studentCode})`,
    `E-mail: ${input.email}`,
    `Plano escolhido: ${planLabel(plan)}, ${planValueLabel(plan)}`,
    `Loja: ${input.storeLabel}`,
    ends ? `O teste termina em ${ends}.` : 'O teste grátis já começou.',
    'Ainda NÃO é pagamento. A primeira cobrança só acontece se ela não cancelar na loja antes do fim do teste.',
  ].join('\n');
}

export function buildTrialConvertedNotice(input: NoticeBase): string {
  const plan = planTypeFromProductId(input.productId);
  return [
    '💰 O teste virou assinatura paga!',
    '',
    `Aluno: ${input.studentName} (Cod. ${input.studentCode})`,
    `E-mail: ${input.email}`,
    `Plano: ${planLabel(plan)}, ${planValueLabel(plan)}`,
    `Loja: ${input.storeLabel}`,
  ].join('\n');
}
