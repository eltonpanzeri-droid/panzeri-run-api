// Avisos durante o treino (28/12/2026, pedido de Elton): a aluna escolhe entre voz e vibracao, so voz, so vibracao ou silencio.
// Continua guardando o mesmo formato de antes (voice/vibration), entao nada muda no que ja esta gravado no aparelho nem em tracking.ts.
export type AlertMode = 'both' | 'voice' | 'vibration' | 'off';
export type AlertFlags = { voice: boolean; vibration: boolean };

export function alertModeOf(flags: AlertFlags): AlertMode {
  if (flags.voice && flags.vibration) return 'both';
  if (flags.voice) return 'voice';
  if (flags.vibration) return 'vibration';
  return 'off';
}

export function alertFlagsOf(mode: AlertMode): AlertFlags {
  return { voice: mode === 'both' || mode === 'voice', vibration: mode === 'both' || mode === 'vibration' };
}

export const ALERT_MODE_OPTIONS: { mode: AlertMode; title: string; short: string; description: string }[] = [
  { mode: 'both', title: 'Voz e vibração', short: 'Voz e vibração', description: 'O Panzeri Run fala o aviso e o celular vibra junto.' },
  { mode: 'voice', title: 'Só voz', short: 'Só voz', description: 'O Panzeri Run fala o aviso, sem vibrar.' },
  { mode: 'vibration', title: 'Só vibração', short: 'Só vibração', description: 'O celular vibra no aviso, sem falar. Bom para correr com música.' },
  { mode: 'off', title: 'Silêncio', short: 'Silêncio', description: 'Sem voz e sem vibração. A tela continua mostrando tudo.' },
];

export const ALERT_MODE_HINT = 'Os avisos tocam quando a etapa muda, quando o ritmo sai do combinado e quando o treino termina.';
