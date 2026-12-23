// 14/12/2026: a chave EXTENDED_HISTORY_ENABLED muda juntos textos, periodos e o aviso. Desligada, nada muda.
const load = (on: boolean) => {
  if (on) process.env.EXTENDED_HISTORY_ENABLED = 'true'; else delete process.env.EXTENDED_HISTORY_ENABLED;
  let out!: Record<string, any>;
  jest.isolateModules(() => {
    out = {
      h: require('../src/common/extended-history'), apple: require('../src/apple-health/apple-health-consent').APPLE_HEALTH_CONSENT, coros: require('../src/coros/coros-consent').COROS_CONSENT,
      zepp: require('../src/zepp/zepp-consent').ZEPP_CONSENT, garmin: require('../src/garmin/garmin-consent').GARMIN_CONSENT, legal: JSON.stringify(require('../src/legal/legal-content')),
    };
  });
  return out;
};

describe('periodo ampliado', () => {
  afterAll(() => { delete process.env.EXTENDED_HISTORY_ENABLED; });
  it('desligado: textos e periodos de antes', () => {
    const off = load(false);
    expect([off.apple.version, off.coros.version, off.zepp.version, off.garmin.version]).toEqual(['2.3', '1.0', '2.1', '1.2']);
    expect([off.h.appleHistoryDays(), off.h.hubHistoryDays('coros'), off.h.hubHistoryDays('zepp')]).toEqual([1095, 30, 30]);
    expect(JSON.stringify(off.apple)).toContain('dos últimos 3 anos');
  });
  it('ligado: versoes novas, textos sem o limite antigo e periodos maximos', () => {
    const on = load(true);
    expect([on.apple.version, on.coros.version, on.zepp.version, on.garmin.version]).toEqual(['2.4', '1.1', '2.2', '1.3']);
    expect([on.h.appleHistoryDays(), on.h.hubHistoryDays('coros'), on.h.hubHistoryDays('zepp')]).toEqual([7300, 90, 1080]);
    expect(JSON.stringify(on.apple)).toContain('de todo o histórico que ele guardar');
    expect(JSON.stringify(on.coros)).toContain('3 meses');
    expect(JSON.stringify(on.coros)).not.toContain('30 dias');
    expect(JSON.stringify(on.garmin)).toContain('último mês antes dela');
    expect(JSON.stringify(on.zepp)).toContain('em todo o período que a Zepp permitir');
  });
  it('aviso: nada com a chave desligada; ligada, um por aluno com autorizacao antiga', async () => {
    const run = async (on: boolean) => {
      load(on);
      let service!: any;
      jest.isolateModules(() => { service = require('../src/notifications/consent-review-notice.service').ConsentReviewNoticeService; });
      const notify = jest.fn().mockResolvedValue(true);
      const consent = { activeConnections: jest.fn().mockResolvedValue([
        { userId: 'antigo', provider: 'coros', consentVersion: '0.9' }, { userId: 'antigo', provider: 'garmin', consentVersion: '1.1' }, { userId: 'novo', provider: 'coros', consentVersion: '1.1' },
        { userId: 'anterior', provider: 'coros', consentVersion: '1.0' }, { userId: 'anterior', provider: 'garmin', consentVersion: '1.2' }, // texto anterior vale: nao recebe aviso
      ]) };
      return { sent: await new service(consent, { notifyUserIfNotRecent: notify }).send(), ids: notify.mock.calls.map((call) => call[0]) };
    };
    expect(await run(false)).toEqual({ sent: 0, ids: [] });
    expect(await run(true)).toEqual({ sent: 1, ids: ['antigo'] });
  });

  it('texto anterior continua valendo: o envio dos dados nao para e ninguem precisa reconfirmar (ordem de Elton, 23/12)', () => {
    const { isConnectionConsentCurrent, isConsentVersionAccepted } = require('../src/provider-hub/provider-consent.service');
    for (const on of [true, false]) {
      const set = load(on);
      for (const [doc, other] of [[set.garmin, on ? '1.2' : '1.3'], [set.apple, on ? '2.3' : '2.4'], [set.coros, on ? '1.0' : '1.1'], [set.zepp, on ? '2.1' : '2.2']] as const) {
        expect(doc.compatibleVersions).toContain(other);
        expect(doc.compatibleVersions).not.toContain(doc.version);
        expect(isConnectionConsentCurrent(doc, { consentVersion: other, consentTextHash: 'hash-do-texto-anterior' })).toBe(true); // o hash do texto anterior nao e' exigido
        expect(isConnectionConsentCurrent(doc, { consentVersion: doc.version })).toBe(true);
        expect(isConnectionConsentCurrent(doc, { consentVersion: '0.1', consentTextHash: null })).toBe(false); // versao mais antiga ainda exige reconfirmar
        expect(isConsentVersionAccepted(doc, other)).toBe(true);
        expect(isConsentVersionAccepted(doc, '0.1')).toBe(false);
        expect(isConsentVersionAccepted(doc, null)).toBe(false);
      }
    }
  });
});
