import { CLICKSPORT_MESSAGE, CLICKSPORT_NOTIFICATION_TYPE, CLICKSPORT_REF, CLICKSPORT_TITLE, ClicksportCouponNoticeService } from '../src/notifications/clicksport-coupon-notice.service';

// 26/12/2026: aviso do cupom de 20% do @clicksport360 no app (sininho + push). Banco e notificacoes FALSOS (nada real e' enviado).
function build(ids: string[], alreadyHave: string[] = []) {
  const have = new Set(alreadyHave);
  const sentTo: string[] = [];
  const findMany = jest.fn(async () => ids.map((id) => ({ id })));
  const prisma = { user: { findMany } };
  const notifications = {
    notifyUserIfNotRecent: jest.fn(async (userId: string, params: { externalRef?: string; type: string }) => {
      const key = `${userId}|${params.type}|${params.externalRef}`;
      if (have.has(key)) return false;
      have.add(key);
      sentTo.push(userId);
      return true;
    }),
  };
  return { service: new ClicksportCouponNoticeService(prisma as never, notifications as never), sentTo, findMany, notifications };
}

describe('aviso do cupom do clicksport360', () => {
  it('o texto traz os dados do cupom e respeita as regras de texto da aluna', () => {
    for (const text of [CLICKSPORT_TITLE, CLICKSPORT_MESSAGE]) {
      expect(text).not.toMatch(/[—–]/);
      expect(text).not.toMatch(/,\s+e\s/);
      expect(text).not.toMatch(/inteligência artificial|motor|plano de treino/i);
    }
    expect(CLICKSPORT_MESSAGE).toContain('Avenida Francisco Firmo de Matos');
    expect(CLICKSPORT_MESSAGE).toContain('Contagem');
    expect(CLICKSPORT_MESSAGE).toContain('20%');
    expect(CLICKSPORT_MESSAGE).toContain('@clicksport360');
    expect(CLICKSPORT_MESSAGE).toContain('clicksport360.fotto.com.br');
    expect(CLICKSPORT_MESSAGE).toContain('Panzerirun20');
    expect(CLICKSPORT_MESSAGE).toContain('20 pessoas');
  });

  it('vai para toda aluna: exclui so prospecto, teste e conta arquivada/apagada', async () => {
    const { service, findMany } = build(['a']);
    await service.tick();
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { role: 'student', accountStatus: 'active', isTestAccount: false, subscriptionStatus: { not: 'pending' } } }));
  });

  it('envia uma vez por aluna e a rodada seguinte nao duplica', async () => {
    const { service, sentTo, notifications } = build(['a', 'b']);
    expect(await service.tick()).toBe(2);
    expect(await service.tick()).toBe(0);
    expect(sentTo).toEqual(['a', 'b']);
    expect(notifications.notifyUserIfNotRecent).toHaveBeenCalledWith('a', expect.objectContaining({ type: CLICKSPORT_NOTIFICATION_TYPE, externalRef: CLICKSPORT_REF }), expect.any(Number));
  });

  it('quem ja recebeu fica de fora, e uma falha de uma aluna nao para as outras', async () => {
    const { service, sentTo, notifications } = build(['a', 'b', 'c'], [`a|${CLICKSPORT_NOTIFICATION_TYPE}|${CLICKSPORT_REF}`]);
    notifications.notifyUserIfNotRecent.mockImplementationOnce(async () => false).mockImplementationOnce(async () => { throw new Error('falha'); });
    expect(await service.tick()).toBe(1);
    expect(sentTo).toEqual(['c']);
  });
});
