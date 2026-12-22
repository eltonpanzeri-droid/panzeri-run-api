import { PhysicalTestNoticesService } from '../src/physiology/physical-test-notices.service';
import { clockLabel, studentTestEmail, testRegisteredTelegramText, threeKmInPlanTelegramText, zoneRangeText, type TestSummary } from '../src/physiology/physical-test-notices';
import { zonesFrom } from '../src/physiology/physiology-models';
import { PhysiologyService } from '../src/physiology/physiology.service';

// 22/12/2026 (Elton): aviso no Telegram quando o teste de 3 km entra no programa e quando a aluna registra um teste; e-mail da aluna com as zonas.
const zones = zonesFrom({ l1: 10, l2: 12.5, vvo2: 16, l1Hr: 140, l2Hr: 165, hrMax: 185 });
const threeKm: TestSummary = { methodLabel: 'Teste de 3 km', performedAtLabel: '22/12/2026', totalSeconds: 872, distanceMeters: 3000, avgHeartRate: 172, maxHeartRate: 186 };

describe('textos', () => {
  it('clockLabel', () => {
    expect(clockLabel(872)).toBe('14:32');
    expect(clockLabel(3725)).toBe('1:02:05');
  });
  it('faixa de cada zona: Z1 mais lenta que, Z6 mais rapida que, FC quando existe', () => {
    expect(zoneRangeText(zones[0])).toMatch(/^mais lento que \d+:\d{2}\/km · até \d+ bpm$/);
    expect(zoneRangeText(zones[1])).toMatch(/^\d+:\d{2} a \d+:\d{2}\/km · \d+ a \d+ bpm$/);
    expect(zoneRangeText(zones[5])).toMatch(/^mais rápido que \d+:\d{2}\/km$/);
  });
  it('Telegram do teste registrado: teste usado, tempo, FC e as 6 zonas', () => {
    const text = testRegisteredTelegramText({ studentName: 'Ana', studentCode: '0000075', test: threeKm, zones, referenceLabel: 'Teste de 3 km | 22/12/2026', isReference: true });
    expect(text).toContain('Aluno registrou um teste físico');
    expect(text).toContain('Teste usado: Teste de 3 km');
    expect(text).toContain('Tempo: 14:32 (3 km, ritmo 4:51/km)');
    expect(text).toContain('FC média 172 bpm · FC máxima 186 bpm');
    for (const id of ['Z1', 'Z2', 'Z3', 'Z4', 'Z5', 'Z6']) expect(text).toContain(id);
  });
  it('outro teste, sem tempo e fora da referencia: diz qual foi e avisa que nao e a referencia', () => {
    const other: TestSummary = { methodLabel: 'Ergoespirometria', performedAtLabel: '20/12/2026', totalSeconds: null, distanceMeters: null, avgHeartRate: null, maxHeartRate: 188 };
    const text = testRegisteredTelegramText({ studentName: 'Ana', studentCode: '0000075', test: other, zones, referenceLabel: 'Teste de 3 km | 22/12/2026', isReference: false });
    expect(text).toContain('Teste usado: Ergoespirometria');
    expect(text).not.toContain('Tempo:');
    expect(text).toContain('FC máxima 188 bpm');
    expect(text).toContain('NÃO é a referência atual');
  });
  it('sem zonas calculaveis: diz isso', () => {
    expect(testRegisteredTelegramText({ studentName: 'Ana', studentCode: '1', test: threeKm, zones: null, referenceLabel: null, isReference: false })).toContain('não traz dados suficientes');
  });
  it('Telegram do teste no programa', () => {
    const text = threeKmInPlanTelegramText({ studentName: 'Ana', studentCode: '0000075', dayLabel: 'quarta-feira, 24/12', origin: 'pedido' });
    expect(text).toContain('Teste de 3 km incluído no programa');
    expect(text).toContain('quarta-feira, 24/12');
    expect(text).toContain('a aluna pediu');
  });
  it('e-mail da aluna: identidade visual, zonas, explicacao do uso; sem IA, plano ou motor; nome escapado', () => {
    const email = studentTestEmail({ firstName: '<b>Ana</b>', test: threeKm, zones });
    expect(email.html).toContain('#06122B');
    expect(email.html).toContain('#B1F700');
    expect(email.html).toContain('Panzeri Run');
    expect(email.html).toContain('Z6');
    expect(email.html).toContain('COMO USAMOS AS ZONAS');
    expect(email.html).not.toContain('<b>Ana</b>');
    for (const body of [email.html, email.text]) {
      expect(body).not.toMatch(/inteligência artificial|plano de treino|motor/i);
      expect(body).not.toMatch(/\bIA\b/);
    }
    expect(email.text).toContain('Z2 Leve');
  });
});

function buildService(opts: { source?: 'student' | 'coach'; zones?: typeof zones | null; telegramFails?: boolean } = {}) {
  const assessment = { id: 'as1', method: 'three_km', methodLabel: null, performedAt: new Date('2026-12-22T00:00:00Z'), rawResults: { totalSeconds: 872, avgHeartRate: 172, maxHeartRate: 186 } };
  const prisma = {
    physiologicalAssessment: { findFirst: jest.fn().mockResolvedValue(assessment) },
    user: { findUnique: jest.fn().mockResolvedValue({ name: 'Ana Souza', studentCode: 75, accountStatus: 'active' }) },
  };
  const physiology = { onRecorded: jest.fn(), profile: jest.fn().mockResolvedValue({ zones: opts.zones === undefined ? zones : opts.zones, reference: { assessmentId: 'as1', methodLabel: 'Teste de 3 km', performedAt: '2026-12-22' } }) };
  const telegram = { notifyCoach: opts.telegramFails ? jest.fn().mockRejectedValue(new Error('telegram fora')) : jest.fn().mockResolvedValue(undefined) };
  const messaging = { sendEmail: jest.fn().mockResolvedValue({ ok: true }) };
  const service = new PhysicalTestNoticesService(prisma as never, physiology as never, telegram as never, messaging as never);
  const event = { userId: 'u1', method: 'three_km', assessmentId: null, fitnessTestId: 't1', source: opts.source ?? 'student' } as const;
  return { service, telegram, messaging, physiology, event };
}

describe('PhysicalTestNoticesService', () => {
  it('registra-se como ouvinte ao iniciar', () => {
    const { service, physiology } = buildService();
    service.onModuleInit();
    expect(physiology.onRecorded).toHaveBeenCalledTimes(1);
  });
  it('teste da aluna: Telegram para o treinador e e-mail para a aluna', async () => {
    const { service, telegram, messaging, event } = buildService();
    await service.handle(event);
    expect(telegram.notifyCoach).toHaveBeenCalledTimes(1);
    expect(String(telegram.notifyCoach.mock.calls[0][0])).toContain('Teste usado: Teste de 3 km');
    expect(messaging.sendEmail).toHaveBeenCalledTimes(1);
    expect(messaging.sendEmail.mock.calls[0][1]).toMatchObject({ trigger: 'physical_test_registered' });
  });
  it('teste lancado pelo treinador nao avisa ninguem', async () => {
    const { service, telegram, messaging, event } = buildService({ source: 'coach' });
    await service.handle(event);
    expect(telegram.notifyCoach).not.toHaveBeenCalled();
    expect(messaging.sendEmail).not.toHaveBeenCalled();
  });
  it('sem zonas: avisa o treinador e nao manda e-mail', async () => {
    const { service, telegram, messaging, event } = buildService({ zones: null });
    await service.handle(event);
    expect(telegram.notifyCoach).toHaveBeenCalledTimes(1);
    expect(messaging.sendEmail).not.toHaveBeenCalled();
  });
  it('Telegram fora do ar nao impede o e-mail nem lanca erro', async () => {
    const { service, messaging, event } = buildService({ telegramFails: true });
    await expect(service.handle(event)).resolves.toBeUndefined();
    expect(messaging.sendEmail).toHaveBeenCalledTimes(1);
  });
});

describe('PhysiologyService: ouvintes', () => {
  it('avisa os ouvintes e um ouvinte com erro nunca derruba o registro', async () => {
    const service = new PhysiologyService({} as never);
    const good = jest.fn();
    service.onRecorded(() => { throw new Error('ouvinte quebrado'); });
    service.onRecorded(good);
    (service as unknown as { emitRecorded(e: unknown): void }).emitRecorded({ userId: 'u1', method: 'five_km', assessmentId: 'a', fitnessTestId: null, source: 'student' });
    await new Promise((resolve) => setImmediate(resolve));
    expect(good).toHaveBeenCalledTimes(1);
  });
});
