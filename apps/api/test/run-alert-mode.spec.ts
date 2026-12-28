import { ALERT_MODE_HINT, ALERT_MODE_OPTIONS, alertFlagsOf, alertModeOf, type AlertMode } from '../../mobile/src/run/alertMode';

// 28/12/2026: a aluna escolhe como o Panzeri Run avisa no treino (voz e vibracao, so voz, so vibracao ou silencio).
describe('avisos do treino', () => {
  const modes: AlertMode[] = ['both', 'voice', 'vibration', 'off'];

  it('converte cada escolha nos dois sinais e volta para a mesma escolha', () => {
    expect(alertFlagsOf('both')).toEqual({ voice: true, vibration: true });
    expect(alertFlagsOf('voice')).toEqual({ voice: true, vibration: false });
    expect(alertFlagsOf('vibration')).toEqual({ voice: false, vibration: true });
    expect(alertFlagsOf('off')).toEqual({ voice: false, vibration: false });
    for (const mode of modes) expect(alertModeOf(alertFlagsOf(mode))).toBe(mode);
  });

  it('as 4 combinações dos sinais antigos guardados no aparelho viram uma escolha', () => {
    expect(alertModeOf({ voice: true, vibration: true })).toBe('both');
    expect(alertModeOf({ voice: true, vibration: false })).toBe('voice');
    expect(alertModeOf({ voice: false, vibration: true })).toBe('vibration');
    expect(alertModeOf({ voice: false, vibration: false })).toBe('off');
  });

  it('mostra as quatro opções, sem repetir, e nenhum texto usa travessão nem vírgula antes de "e"', () => {
    expect(ALERT_MODE_OPTIONS.map((option) => option.mode)).toEqual(modes);
    const texts = [ALERT_MODE_HINT, ...ALERT_MODE_OPTIONS.flatMap((option) => [option.title, option.short, option.description])];
    for (const text of texts) {
      expect(text).not.toMatch(/[—–]/);
      expect(text).not.toMatch(/, e /);
    }
  });
});
