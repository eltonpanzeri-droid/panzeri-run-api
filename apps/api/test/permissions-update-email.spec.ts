import { PERMISSIONS_UPDATE_EMAIL_TRIGGER, permissionsUpdateEmail } from '../src/notifications/permissions-update-email';
import { PermissionsUpdateEmailService } from '../src/notifications/permissions-update-email.service';

function build(students: Array<{ id: string; name: string }>, alreadySent: string[] = [], ok = true) {
  const sent = new Set(alreadySent);
  const findMany = jest.fn(async () => students);
  const prisma = { user: { findMany } };
  const messaging = {
    hasEverSentTrigger: jest.fn(async (id: string) => sent.has(id)),
    sendEmail: jest.fn(async (id: string) => { if (ok) sent.add(id); return { ok }; }),
  };
  return { service: new PermissionsUpdateEmailService(prisma as never, messaging as never), findMany, messaging };
}

describe('e-mail de atualização de permissões', () => {
  it('texto e HTML: caminho Menu e Dispositivos e integrações, privacidade, identidade do Panzeri Run e regras de texto da aluna', () => {
    const email = permissionsUpdateEmail({ firstName: 'Thalita' });
    for (const body of [email.subject, email.text, email.html]) {
      expect(body).not.toMatch(/[—–]/);
      expect(body).not.toMatch(/,\s+e\s/);
      expect(body).not.toMatch(/\bIA\b|inteligência artificial|plano de treino|motor/i);
    }
    for (const body of [email.text, email.html]) {
      expect(body).toContain('Thalita');
      expect(body).toContain('Menu');
      expect(body).toContain('Dispositivos e integrações');
      expect(body).toContain('programa de treino');
      expect(body).toContain('privacidade');
      expect(body).toContain('sem a sua autorização');
    }
    expect(email.html).toContain('#06122B');
    expect(email.html).toContain('#B1F700');
    expect(email.html).toContain('panzeri-run-logo-oficial');
  });
  it('escapa o nome no HTML', () => {
    expect(permissionsUpdateEmail({ firstName: '<b>X</b>' }).html).toContain('&lt;b&gt;X&lt;/b&gt;');
  });
  it('audiência igual à do Natal: ativa, sem teste e sem prospecto', async () => {
    const { service, findMany } = build([{ id: 'a', name: 'Ana Souza' }]);
    await service.send();
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { role: 'student', accountStatus: 'active', isTestAccount: false, subscriptionStatus: { not: 'pending' } } }));
  });
  it('envia uma vez por aluna, só o primeiro nome, e a rodada seguinte não duplica', async () => {
    const { service, messaging } = build([{ id: 'a', name: 'Ana Souza' }, { id: 'b', name: 'Bia' }]);
    expect(await service.send()).toBe(2);
    expect(await service.send()).toBe(0);
    expect(messaging.sendEmail).toHaveBeenCalledTimes(2);
    expect(messaging.sendEmail).toHaveBeenCalledWith('a', expect.objectContaining({ trigger: PERMISSIONS_UPDATE_EMAIL_TRIGGER, content: expect.stringContaining('Olá, Ana!') }));
  });
  it('respeita o teto por rodada, e falha de envio tenta de novo na rodada seguinte', async () => {
    const students = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }];
    const capped = build(students);
    expect(await capped.service.send(2)).toBe(2);
    expect(await capped.service.send(2)).toBe(1);
    const failing = build(students, [], false);
    expect(await failing.service.send()).toBe(0);
    expect(failing.messaging.sendEmail).toHaveBeenCalledTimes(3);
  });
});
