import { NEW_PLANS_OFFERING_ID, buildPlanViews, findPackageByProductId, periodLabelFromIso, planDisplayName, planRank, trialDaysOf, type StorePackageLike } from '../../mobile/src/subscription/storePlanViews';

// 28/12/2026: tela de escolha dos tres planos da loja. Valores de exemplo, so' para provar a logica; o aplicativo nunca tem preco fixo.
const pkg = (id: string, priceString: string, price: number, perMonth: number | null, perMonthString: string | null, iso: string, extra: Record<string, unknown> = {}): StorePackageLike => ({
  identifier: id,
  product: { identifier: id, title: `Panzeri Run (Panzeri Run)`, priceString, price, pricePerMonth: perMonth, pricePerMonthString: perMonthString, subscriptionPeriod: iso, ...extra },
});
const anual = (extra = {}) => pkg('panzeri_run_anual', 'R$ 514,90', 514.9, 42.91, 'R$ 42,91', 'P1Y', extra);
const semestral = (extra = {}) => pkg('panzeri_run_semestral', 'R$ 289,90', 289.9, 48.32, 'R$ 48,32', 'P6M', extra);
const mensalidade = (extra = {}) => pkg('panzeri_run_mes_a_mes', 'R$ 67,90', 67.9, 67.9, 'R$ 67,90', 'P1M', extra);
const trialIos = { introPrice: { price: 0, priceString: 'R$ 0,00', periodNumberOfUnits: 2, periodUnit: 'WEEK' } };
const trialAndroid = { defaultOption: { billingPeriod: { unit: 'YEAR', value: 1 }, freeTrialPhase: { billingPeriod: { unit: 'WEEK', value: 2 } } } };

describe('tela de escolha dos planos da loja', () => {
  it('reconhece os seis produtos novos e ordena anual, semestral e mensalidade', () => {
    for (const id of ['panzeri_run_anual', 'panzeri_run_planos:anual']) expect(planRank(id)).toBe(0);
    for (const id of ['panzeri_run_semestral', 'panzeri_run_planos:semestral-6m']) expect(planRank(id)).toBe(1);
    for (const id of ['panzeri_run_mes_a_mes', 'panzeri_run_planos:mes-a-mes']) expect(planRank(id)).toBe(2);
    expect(planRank('panzeri_run_mensal')).toBe(3);
    expect(planRank('panzeri_run_mensal:mensal')).toBe(3);
    const views = buildPlanViews([mensalidade(), anual(), semestral()]);
    expect(views.map((view) => view.name)).toEqual(['Panzeri Run Anual', 'Panzeri Run Semestral', 'Panzeri Run Mensalidade']);
  });

  it('o mensal antigo mantém o nome da loja sem o parêntese do Google', () => {
    expect(planDisplayName('panzeri_run_mensal:mensal', 'Panzeri Run Mensal (Panzeri Run)')).toBe('Panzeri Run Mensal');
  });

  it('mostra o valor da loja, o período e o equivalente por mês só nos planos de mais de um mês', () => {
    const [a, s, m] = buildPlanViews([anual(), semestral(), mensalidade()]);
    expect(a.priceString).toBe('R$ 514,90');
    expect(a.periodLabel).toBe('por ano');
    expect(a.monthlyLabel).toBe('Equivale a R$ 42,91 por mês');
    expect(s.periodLabel).toBe('a cada 6 meses');
    expect(s.monthlyLabel).toBe('Equivale a R$ 48,32 por mês');
    expect(m.periodLabel).toBe('por mês');
    expect(m.monthlyLabel).toBeNull();
  });

  it('marca só o plano de menor valor por mês, e só quando há mais de um plano', () => {
    const [a, s, m] = buildPlanViews([anual(), semestral(), mensalidade()]);
    expect([a.badge, s.badge, m.badge]).toEqual(['Menor valor por mês', null, null]);
    expect(buildPlanViews([mensalidade()])[0].badge).toBeNull();
  });

  it('teste grátis: iPhone elegível mostra 14 dias, inelegível ou sem confirmação não promete nada', () => {
    const ids = { panzeri_run_anual: true };
    const comTeste = buildPlanViews([anual(trialIos)], ids)[0];
    expect(comTeste.trialDays).toBe(14);
    expect(comTeste.introLabel).toBe('Teste gratuito de 14 dias, depois R$ 514,90 por ano.');
    expect(buildPlanViews([anual(trialIos)], { panzeri_run_anual: false })[0].trialDays).toBeNull();
    expect(buildPlanViews([anual(trialIos)])[0].introLabel).toBeNull();
  });

  it('teste grátis no Android vem da oferta padrão e só vale com direito', () => {
    expect(trialDaysOf(anual(trialAndroid).product!, true)).toBe(14);
    expect(trialDaysOf(anual(trialAndroid).product!, false)).toBeNull();
    expect(trialDaysOf(anual().product!, true)).toBeNull();
    expect(trialDaysOf({ introPrice: { price: 9.9, periodNumberOfUnits: 1, periodUnit: 'MONTH' } }, true)).toBeNull();
  });

  it('descarta pacote sem produto ou sem preço da loja', () => {
    const views = buildPlanViews([{ identifier: 'x' }, { identifier: 'y', product: { identifier: 'y' } }, anual()]);
    expect(views).toHaveLength(1);
  });

  it('acha o pacote pelo produto, primeiro na oferta dos planos novos e depois na atual', () => {
    const novo = anual();
    const antigo = pkg('panzeri_run_mensal', 'R$ 19,90', 19.9, 19.9, null, 'P1M');
    const offerings = { all: { [NEW_PLANS_OFFERING_ID]: { availablePackages: [novo, semestral(), mensalidade()] }, default: { availablePackages: [antigo] } }, current: { availablePackages: [antigo] } };
    expect(findPackageByProductId(offerings, 'panzeri_run_anual')).toBe(novo);
    expect(findPackageByProductId(offerings, 'panzeri_run_mensal')).toBe(antigo);
    expect(findPackageByProductId(offerings, 'nao_existe')).toBeNull();
    expect(findPackageByProductId({ current: { availablePackages: [antigo] } }, 'panzeri_run_mensal')).toBe(antigo);
  });

  it('formata períodos ISO e os textos não usam travessão nem vírgula antes de "e"', () => {
    expect(periodLabelFromIso('P1M')).toBe('por mês');
    expect(periodLabelFromIso('P1W')).toBe('por semana');
    expect(periodLabelFromIso('P6M')).toBe('a cada 6 meses');
    expect(periodLabelFromIso(null)).toBeNull();
    const views = buildPlanViews([anual(trialIos), semestral(), mensalidade()], { panzeri_run_anual: true });
    for (const view of views) {
      for (const text of [view.name, view.priceString, view.periodLabel, view.introLabel, view.monthlyLabel, view.badge]) {
        if (!text) continue;
        expect(text).not.toMatch(/[—–]/);
        expect(text).not.toMatch(/, e /);
      }
    }
  });
});
