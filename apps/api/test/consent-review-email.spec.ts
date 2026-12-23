import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { GARMIN_CONSENT } from '../src/garmin/garmin-consent';
import { COROS_CONSENT } from '../src/coros/coros-consent';
import { ConsentReviewEmailModule } from '../src/notifications/consent-review-email.module';
import { ConsentReviewEmailService } from '../src/notifications/consent-review-email.service';
import { CONSENT_REVIEW_EMAIL_TRIGGER, consentReviewEmail, joinLabels } from '../src/notifications/consent-review-email';
import { PrismaService } from '../src/prisma/prisma.service';

describe('e-mail de revisao da autorizacao do relogio', () => {
  it('texto e HTML na identidade, sem IA/plano/motor, com os passos e o aviso dos treinos perdidos', () => {
    const email = consentReviewEmail({ firstName: 'Viviane', providers: ['garmin', 'zepp'] });
    expect(email.subject).toContain('relógio');
    for (const body of [email.text, email.html]) {
      expect(body).toContain('Viviane');
      expect(body).toContain('Garmin e Zepp / Amazfit');
      expect(body).toContain('Dispositivos e integrações');
      expect(body).toContain('não entram sozinhos');
      expect(body).not.toMatch(/\bIA\b|inteligência artificial|plano de treino|motor/i);
    }
    expect(email.html).toContain('#06122B');
    expect(email.html).toContain('#B1F700');
    expect(email.html).toContain('panzeri-run-logo-oficial');
  });

  it('escapa o nome no HTML', () => {
    const email = consentReviewEmail({ firstName: '<b>X</b>', providers: ['garmin'] });
    expect(email.html).not.toContain('<b>X</b>');
    expect(email.html).toContain('&lt;b&gt;X&lt;/b&gt;');
  });

  it('junta os nomes das marcas', () => {
    expect(joinLabels([])).toBe('seu relógio');
    expect(joinLabels(['Garmin'])).toBe('Garmin');
    expect(joinLabels(['Garmin', 'COROS', 'Zepp'])).toBe('Garmin, COROS e Zepp');
  });
});

describe('envio do e-mail de revisao (servico)', () => {
  const oldFlag = process.env.EXTENDED_HISTORY_ENABLED;
  afterEach(() => { if (oldFlag === undefined) delete process.env.EXTENDED_HISTORY_ENABLED; else process.env.EXTENDED_HISTORY_ENABLED = oldFlag; });

  function build(rows: Array<{ userId: string; provider: string; consentVersion: string | null }>, already: string[] = [], sendOk = true) {
    const sendEmail = jest.fn().mockResolvedValue({ ok: sendOk });
    const messaging = { hasEverSentTrigger: jest.fn(async (userId: string) => already.includes(userId)), sendEmail };
    const prisma = { user: { findUnique: jest.fn(async ({ where }: { where: { id: string } }) => ({ name: `Aluno ${where.id} Silva` })) } };
    const consent = { activeConnections: jest.fn().mockResolvedValue(rows) };
    return { service: new ConsentReviewEmailService(prisma as never, consent as never, messaging as never), sendEmail };
  }

  it('com a chave desligada nao envia nada', async () => {
    delete process.env.EXTENDED_HISTORY_ENABLED;
    const { service, sendEmail } = build([{ userId: 'u1', provider: 'garmin', consentVersion: 'antiga' }]);
    expect(await service.send()).toBe(0);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('envia so para quem esta com o texto antigo, uma vez por aluno, juntando as marcas', async () => {
    process.env.EXTENDED_HISTORY_ENABLED = 'true';
    const { service, sendEmail } = build([
      { userId: 'u1', provider: 'garmin', consentVersion: 'antiga' },
      { userId: 'u1', provider: 'coros', consentVersion: 'antiga' },
      { userId: 'u2', provider: 'garmin', consentVersion: GARMIN_CONSENT.version }, // ja' confirmou
      { userId: 'u3', provider: 'coros', consentVersion: null }, // sem versao registrada: diferente da atual, igual ao aviso do aplicativo
      { userId: 'u4', provider: 'garmin', consentVersion: 'antiga' }, // ja' recebeu
      { userId: 'u5', provider: 'garmin', consentVersion: '1.2' }, // texto anterior continua valendo: nao recebe
    ], ['u4']);
    expect(await service.send()).toBe(2);
    const targets = sendEmail.mock.calls.map((call) => call[0]);
    expect(targets).toEqual(['u1', 'u3']);
    expect(sendEmail.mock.calls[0][1]).toMatchObject({ trigger: CONSENT_REVIEW_EMAIL_TRIGGER });
    expect(sendEmail.mock.calls[0][1].content).toContain('Garmin e COROS');
    expect(sendEmail.mock.calls[0][1].content).toContain('Olá, Aluno!');
    expect(COROS_CONSENT.version).toBeTruthy();
  });

  it('respeita o teto por rodada e conta so os enviados', async () => {
    process.env.EXTENDED_HISTORY_ENABLED = 'true';
    const rows = ['a', 'b', 'c', 'd'].map((userId) => ({ userId, provider: 'garmin', consentVersion: 'antiga' }));
    const { service, sendEmail } = build(rows);
    expect(await service.send(2)).toBe(2);
    expect(sendEmail).toHaveBeenCalledTimes(2);
  });

  it('falha de envio nao conta como enviado e nao derruba os demais', async () => {
    process.env.EXTENDED_HISTORY_ENABLED = 'true';
    const { service } = build([{ userId: 'u1', provider: 'garmin', consentVersion: 'antiga' }], [], false);
    expect(await service.send()).toBe(0);
  });

  it('o modulo sobe sem dependencia circular', async () => {
    const ref = await Test.createTestingModule({ imports: [ConfigModule.forRoot({ isGlobal: true }), ConsentReviewEmailModule] }).overrideProvider(PrismaService).useValue({}).compile();
    expect(ref.get(ConsentReviewEmailService)).toBeDefined();
  }, 60000);
});
