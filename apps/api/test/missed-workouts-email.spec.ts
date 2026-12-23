import { MISSED_WORKOUTS_EMAIL_TRIGGER, missedWorkoutsEmail } from '../src/notifications/missed-workouts-email';
import { CONSENT_REVIEW_EMAIL_TRIGGER } from '../src/notifications/consent-review-email';
import { MissedWorkoutsEmailService, MISSED_WORKOUTS_SEND_UNTIL } from '../src/notifications/missed-workouts-email.service';

describe('e-mail dos treinos de 21 a 23/12', () => {
  it('texto e HTML claros: datas, como registrar, sem IA/plano/motor e sem prometer recuperacao automatica', () => {
    const email = missedWorkoutsEmail({ firstName: 'Thalita', providers: ['zepp', 'garmin'], alsoGotConsentNotice: false });
    expect(email.subject).toBe('Seus treinos de 21, 22 e 23/12 podem não ter chegado ao Panzeri Run');
    for (const body of [email.text, email.html]) {
      expect(body).toContain('Thalita');
      expect(body).toContain('Zepp / Amazfit e Garmin');
      expect(body).toContain('21 e 23/12');
      expect(body).toContain('Semana');
      expect(body).toContain('Evolução');
      expect(body).not.toMatch(/\bIA\b|inteligência artificial|plano de treino|motor|recuper/i);
      expect(body).not.toContain('pode ignorá-lo');
    }
    expect(email.html).toContain('#06122B');
    expect(email.html).toContain('panzeri-run-logo-oficial');
  });
  it('quem recebeu o aviso de confirmar a autorizacao e avisado de que nao precisa mais', () => {
    const email = missedWorkoutsEmail({ firstName: 'Ana', providers: ['garmin'], alsoGotConsentNotice: true });
    expect(email.text).toContain('não precisa mais confirmar nada');
    expect(email.html).toContain('não precisa mais confirmar nada');
  });
  it('escapa o nome no HTML', () => {
    expect(missedWorkoutsEmail({ firstName: '<b>X</b>', providers: ['garmin'], alsoGotConsentNotice: false }).html).toContain('&lt;b&gt;X&lt;/b&gt;');
  });
});

describe('envio do e-mail dos treinos de 21 a 23/12', () => {
  function build(rows: Array<{ userId: string; provider: string; consentVersion: string | null }>, already: Record<string, string[]> = {}, sendOk = true) {
    const sendEmail = jest.fn().mockResolvedValue({ ok: sendOk });
    const messaging = { hasEverSentTrigger: jest.fn(async (userId: string, trigger: string) => (already[userId] ?? []).includes(trigger)), sendEmail };
    const prisma = { user: { findUnique: jest.fn(async ({ where }: { where: { id: string } }) => ({ name: `Aluno ${where.id} Silva` })) } };
    const consent = { activeConnections: jest.fn().mockResolvedValue(rows) };
    return { service: new MissedWorkoutsEmailService(prisma as never, consent as never, messaging as never), sendEmail, consent };
  }
  const before = new Date('2026-12-24T12:00:00Z');

  it('envia uma vez por aluno, juntando as marcas, mesmo sem a chave de historico', async () => {
    const { service, sendEmail, consent } = build([{ userId: 'u1', provider: 'garmin', consentVersion: '1.3' }, { userId: 'u1', provider: 'zepp', consentVersion: '2.2' }, { userId: 'u2', provider: 'coros', consentVersion: '1.1' }]);
    expect(await service.send(150, before)).toBe(2);
    expect(consent.activeConnections).toHaveBeenCalledWith(['garmin', 'coros', 'zepp', 'apple_health']);
    expect(sendEmail).toHaveBeenCalledTimes(2);
    expect(sendEmail.mock.calls[0][1].trigger).toBe(MISSED_WORKOUTS_EMAIL_TRIGGER);
    expect(sendEmail.mock.calls[0][1].content).toContain('Garmin e Zepp / Amazfit');
  });
  it('nao repete para quem ja recebeu e marca quem tambem recebeu o aviso de confirmacao', async () => {
    const { service, sendEmail } = build([{ userId: 'u1', provider: 'garmin', consentVersion: '1.3' }, { userId: 'u2', provider: 'garmin', consentVersion: '1.3' }], { u1: [MISSED_WORKOUTS_EMAIL_TRIGGER], u2: [CONSENT_REVIEW_EMAIL_TRIGGER] });
    expect(await service.send(150, before)).toBe(1);
    expect(sendEmail.mock.calls[0][1].content).toContain('não precisa mais confirmar nada');
  });
  it('respeita o teto por rodada e a data limite (depois de 26/12 nao envia)', async () => {
    const rows = ['a', 'b', 'c'].map((userId) => ({ userId, provider: 'garmin', consentVersion: '1.3' }));
    const limited = build(rows);
    expect(await limited.service.send(2, before)).toBe(2);
    const late = build(rows);
    expect(await late.service.send(150, new Date(MISSED_WORKOUTS_SEND_UNTIL.getTime() + 1000))).toBe(0);
    expect(late.sendEmail).not.toHaveBeenCalled();
  });
  it('falha de envio nao conta como enviado (tenta de novo na proxima hora)', async () => {
    const { service } = build([{ userId: 'u1', provider: 'garmin', consentVersion: '1.3' }], {}, false);
    expect(await service.send(150, before)).toBe(0);
  });
});
