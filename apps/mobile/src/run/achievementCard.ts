// Dados do cartao compartilhavel de conquistas e recordes (18/12/2026). So' o formato: quem desenha e' AchievementShareScreen.
export type AchievementCard =
  | { kind: 'medals'; heading: string; caption: string; medals: Array<{ name: string; grau: string; dateLabel: string }>; extraCount: number }
  | { kind: 'record'; distanceLabel: string; time: string; pace: string; dateLabel: string; sourceLabel: string; grau: string };

export const MAX_MEDALS_ON_CARD = 8;

/** Cartao das conquistas de um periodo: ate' MAX_MEDALS_ON_CARD, o resto vira "+N". Recordes entram como "RP 5 km · 24:31". */
export function medalsCard(input: { caption: string; medals: Array<{ name: string; grau: string; dateLabel: string }> }): AchievementCard {
  const shown = input.medals.slice(0, MAX_MEDALS_ON_CARD);
  return { kind: 'medals', heading: 'Minhas conquistas', caption: input.caption, medals: shown, extraCount: Math.max(0, input.medals.length - shown.length) };
}
