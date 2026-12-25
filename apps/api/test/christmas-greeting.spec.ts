import { CHRISTMAS_MESSAGE, CHRISTMAS_NOTIFICATION_TYPE, CHRISTMAS_REF, ChristmasGreetingService } from '../src/notifications/christmas-greeting.service';

// 25/12/2026: mensagem de Natal no app (sininho + push). Banco e notificacoes FALSOS (nada real e' enviado).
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
  return { service: new ChristmasGreetingService(prisma as never, notifications as never), sentTo, findMany, notifications };
}

describe('mensagem de Natal no app', () => {
  it('o texto fala Panzeri Run, sem inteligencia artificial, motor ou plano de treino', () => {
    expect(CHRISTMAS_MESSAGE).toContain('Panzeri Run');
    expect(CHRISTMAS_MESSAGE).not.toMatch(/inteligência artificial|motor|plano de treino/i);
  });

  it('inclui inativas e ex-alunas: exclui so prospecto, teste e conta arquivada/apagada', async () => {
    const { service, findMany } = build(['a']);
    await service.tick();
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { role: 'student', accountStatus: 'active', isTestAccount: false, subscriptionStatus: { not: 'pending' } } }));
  });

  it('envia uma vez por aluna e a rodada seguinte nao duplica', async () => {
    const { service, sentTo, notifications } = build(['a', 'b']);
    expect(await service.tick()).toBe(2);
    expect(await service.tick()).toBe(0);
    expect(sentTo).toEqual(['a', 'b']);
    expect(notifications.notifyUserIfNotRecent).toHaveBeenCalledWith('a', expect.objectContaining({ type: CHRISTMAS_NOTIFICATION_TYPE, externalRef: CHRISTMAS_REF }), expect.any(Number));
  });

  it('quem ja recebeu fica de fora, e uma falha de uma aluna nao para as outras', async () => {
    const { service, sentTo, notifications } = build(['a', 'b', 'c'], [`a|${CHRISTMAS_NOTIFICATION_TYPE}|${CHRISTMAS_REF}`]);
    notifications.notifyUserIfNotRecent.mockImplementationOnce(async () => false).mockImplementationOnce(async () => { throw new Error('falha'); });
    expect(await service.tick()).toBe(1);
    expect(sentTo).toEqual(['c']);
  });
});
