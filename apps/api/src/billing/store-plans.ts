// Planos vendidos pelas lojas (Apple e Google) e o teste gratis (28/12/2026, ordem de Elton: novos precos e teste de 14 dias so' para quem nunca foi aluna).
// O plano vem do identificador do produto na loja, nunca de um valor digitado. Produto que nao seja um dos tres novos e' o mensal antigo de R$ 19,90, que nao muda.
export type StorePlanType = 'avulso' | 'semestral' | 'anual' | 'mensal_legado';

interface PlanInfo { label: string; valueLabel: string }

const PLANS: Record<StorePlanType, PlanInfo> = {
  avulso: { label: 'Mensalidade', valueLabel: 'R$ 67,90 por mês' },
  semestral: { label: 'Semestral', valueLabel: 'R$ 289,90 a cada 6 meses (R$ 48,32 por mês)' },
  anual: { label: 'Anual', valueLabel: 'R$ 514,90 por ano (R$ 42,91 por mês)' },
  mensal_legado: { label: 'Mensal (preço antigo)', valueLabel: 'R$ 19,90' },
};

// Identificadores criados nas lojas e no RevenueCat (28/12/2026). Apple: panzeri_run_mes_a_mes, panzeri_run_semestral, panzeri_run_anual.
// Google (assinatura panzeri_run_planos): panzeri_run_planos:mes-a-mes, panzeri_run_planos:semestral-6m, panzeri_run_planos:anual.
// O tipo interno 'avulso' e' a Mensalidade (R$ 67,90). O mensal antigo (panzeri_run_mensal e panzeri_run_mensal:mensal, R$ 19,90) nao casa com nenhum padrao abaixo e cai em mensal_legado.
export function planTypeFromProductId(productId?: string | null): StorePlanType {
  const id = (productId ?? '').toLowerCase();
  if (/anual|annual|yearly/.test(id)) return 'anual';
  if (/semestral|semiannual|6[-_ ]?month/.test(id)) return 'semestral';
  if (/avulso|mes[-_ ]?a[-_ ]?mes/.test(id)) return 'avulso';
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
