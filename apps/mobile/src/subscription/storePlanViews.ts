// Tela de escolha dos planos da loja (28/12/2026). Funcoes puras: transformam os pacotes que o RevenueCat devolve em cartoes para a tela.
// Nenhum preco fica no codigo: nome do periodo, valor, equivalente por mes e teste gratis vem do produto da loja. So' o NOME do plano vem do identificador do produto.
export interface StorePlanView {
  id: string;
  name: string;
  priceString: string;
  // Ex.: "por mês". null quando a loja nao informou o periodo.
  periodLabel: string | null;
  // So' quando existe oferta de introducao configurada na loja (teste gratuito ou preco promocional).
  introLabel: string | null;
  // Dias de teste gratis desta pessoa (null quando nao ha). Vem da loja, que so' oferece o teste a quem nunca assinou.
  trialDays?: number | null;
  // Ex.: "Equivale a R$ 42,91 por mês", calculado pela loja. So' nos planos de mais de um mes.
  monthlyLabel?: string | null;
  // Ex.: "Menor valor por mês". So' no plano mais barato por mes quando ha mais de um.
  badge?: string | null;
}


// Oferta do RevenueCat com os tres planos novos. Fica separada da oferta atual (default) para o aplicativo antigo nao mudar nunca.
export const NEW_PLANS_OFFERING_ID = 'planos';

export interface StoreProductLike {
  identifier?: string;
  title?: string;
  priceString?: string;
  price?: number;
  pricePerMonth?: number | null;
  pricePerMonthString?: string | null;
  subscriptionPeriod?: string | null;
  introPrice?: { price?: number; priceString?: string; periodNumberOfUnits?: number; periodUnit?: string } | null;
  defaultOption?: {
    billingPeriod?: { unit?: string; value?: number };
    freeTrialPhase?: { billingPeriod?: { unit?: string; value?: number } } | null;
  } | null;
}
export interface StorePackageLike { identifier?: string; packageType?: string; product?: StoreProductLike }

// Anual primeiro (menor valor por mes), depois semestral e por ultimo a mensalidade. Produto desconhecido vai para o fim.
export function planRank(productId?: string | null): number {
  const id = (productId ?? '').toLowerCase();
  if (/anual|annual|yearly/.test(id)) return 0;
  if (/semestral|semiannual|6[-_ ]?month/.test(id)) return 1;
  if (/avulso|mes[-_ ]?a[-_ ]?mes/.test(id)) return 2;
  return 3;
}

export function planDisplayName(productId?: string | null, title?: string | null): string {
  switch (planRank(productId)) {
    case 0: return 'Panzeri Run Anual';
    case 1: return 'Panzeri Run Semestral';
    case 2: return 'Panzeri Run Mensalidade';
    default: return (title ?? '').replace(/\s*\([^)]*\)\s*$/, '').trim() || 'Panzeri Run';
  }
}

const UNITS: Record<string, [string, string]> = { DAY: ['dia', 'dias'], WEEK: ['semana', 'semanas'], MONTH: ['mês', 'meses'], YEAR: ['ano', 'anos'] };

export function periodLabelFromIso(iso: string | null | undefined): string | null {
  const match = /^P(\d+)([DWMY])$/.exec(iso ?? '');
  if (!match) return null;
  const n = Number(match[1]);
  const unit = UNITS[{ D: 'DAY', W: 'WEEK', M: 'MONTH', Y: 'YEAR' }[match[2] as 'D' | 'W' | 'M' | 'Y']];
  return n === 1 ? `por ${unit[0]}` : `a cada ${n} ${unit[1]}`;
}

// Teste gratis em dias (semana vira 7 dias). null quando nao ha teste gratis para esta pessoa.
export function trialDaysOf(product: StoreProductLike, eligible: boolean): number | null {
  if (!eligible) return null;
  const phase = product.defaultOption?.freeTrialPhase?.billingPeriod;
  const fromAndroid = phase && phase.value && phase.unit ? { unit: phase.unit, value: phase.value } : null;
  const intro = product.introPrice;
  const fromIos = intro && intro.price === 0 && intro.periodNumberOfUnits && intro.periodUnit ? { unit: intro.periodUnit, value: intro.periodNumberOfUnits } : null;
  const found = fromAndroid ?? fromIos;
  if (!found) return null;
  const perUnit: Record<string, number> = { DAY: 1, WEEK: 7, MONTH: 30, YEAR: 365 };
  const factor = perUnit[found.unit];
  return factor ? found.value * factor : null;
}

export function buildPlanViews(packages: StorePackageLike[], eligibleByProductId: Record<string, boolean> = {}): StorePlanView[] {
  const usable = packages.filter((pkg) => pkg.product?.identifier && pkg.product.priceString);
  const monthlyOf = (pkg: StorePackageLike) => (typeof pkg.product?.pricePerMonth === 'number' ? pkg.product.pricePerMonth : null);
  const prices = usable.map(monthlyOf).filter((value): value is number => value !== null);
  const lowest = prices.length > 1 ? Math.min(...prices) : null;
  return [...usable]
    .sort((a, b) => planRank(a.product?.identifier) - planRank(b.product?.identifier))
    .map((pkg) => {
      const product = pkg.product as StoreProductLike;
      const id = product.identifier as string;
      const billing = product.defaultOption?.billingPeriod;
      const periodLabel = periodLabelFromIso(product.subscriptionPeriod)
        ?? (billing?.unit && billing.value && UNITS[billing.unit] ? periodLabelFromIso(`P${billing.value}${billing.unit === 'DAY' ? 'D' : billing.unit === 'WEEK' ? 'W' : billing.unit === 'MONTH' ? 'M' : 'Y'}`) : null);
      const days = trialDaysOf(product, eligibleByProductId[id] ?? false);
      const multiMonth = periodLabel !== null && periodLabel !== 'por mês';
      return {
        id,
        name: planDisplayName(id, product.title),
        priceString: product.priceString as string,
        periodLabel,
        introLabel: days ? `Teste gratuito de ${days} dias, depois ${product.priceString}${periodLabel ? ` ${periodLabel}` : ''}.` : null,
        trialDays: days,
        monthlyLabel: multiMonth && product.pricePerMonthString ? `Equivale a ${product.pricePerMonthString} por mês` : null,
        badge: lowest !== null && monthlyOf(pkg) === lowest ? 'Menor valor por mês' : null,
      };
    });
}

// Acha o pacote pelo identificador do produto: primeiro na oferta dos planos novos, depois em qualquer outra oferta (inclui a atual).
export function findPackageByProductId(
  offerings: { all?: Record<string, { availablePackages?: StorePackageLike[] }> | null; current?: { availablePackages?: StorePackageLike[] } | null },
  productId: string,
): StorePackageLike | null {
  const lists: StorePackageLike[][] = [];
  const preferred = offerings.all?.[NEW_PLANS_OFFERING_ID]?.availablePackages;
  if (preferred) lists.push(preferred);
  for (const offering of Object.values(offerings.all ?? {})) if (offering.availablePackages) lists.push(offering.availablePackages);
  if (offerings.current?.availablePackages) lists.push(offerings.current.availablePackages);
  for (const list of lists) {
    const found = list.find((pkg) => pkg.product?.identifier === productId);
    if (found) return found;
  }
  return null;
}
