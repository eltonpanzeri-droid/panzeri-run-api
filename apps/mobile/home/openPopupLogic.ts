import type { CurrentWeekDto } from './summaryPanelLogic';

// Pop-up de abertura (25/12/2026, pedido de Elton): toda vez que a aluna abre o Panzeri Run aparece UM pop-up, e o tema muda em ciclo (semana -> evolucao -> medalha -> funcionalidade).
// Sem IA, sem formula de treino e sem dado novo por aluna: os numeros da semana vem do programa (CurrentWeekDto) e a medalha vem do catalogo. Quando um tema nao tem dado (ex.: semana sem treinos
// no programa), pula para o proximo tema do ciclo. Tom de convite, nunca de cobranca. A meta de verdade e' sempre a do programa; a proxima medalha so' informa.
export type PopupTheme = 'semana' | 'evolucao' | 'medalha' | 'funcionalidade';
export const POPUP_CYCLE: PopupTheme[] = ['semana', 'evolucao', 'medalha', 'funcionalidade'];

export interface PopupMedal { name: string; threshold: number | null; unit: string | null; currentValue: number | null; recommendedAsNextGoal: boolean | null }
export interface PopupContext { week: CurrentWeekDto | null; medals: PopupMedal[]; firstName?: string }
export interface PopupContent { theme: PopupTheme; icon: 'flag-outline' | 'trending-up-outline' | 'ribbon-outline' | 'bulb-outline'; title: string; body: string }

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const num = (value: number) => String(Math.round(value * 10) / 10).replace('.', ',');

export const EVOLUTION_MESSAGES: Array<{ title: string; body: string }> = [
  { title: 'Evolução não é uma linha reta', body: 'Alguns dias rendem mais, outros menos e semanas leves também fazem parte. Com a preparação adequada, a tendência é crescer.' },
  { title: 'Cada treino conta', body: 'Treinar com regularidade vale mais do que um treino perfeito. O que você faz fica registrado na sua evolução.' },
  { title: 'Acompanhe sua evolução', body: 'Abra a Evolução para ver como seu ritmo, seu volume e seu esforço mudam ao longo das semanas.' },
];

export const FEATURE_MESSAGES: Array<{ title: string; body: string }> = [
  { title: 'Seu feedback melhora seu programa', body: 'Seu programa de treino fica muito melhor ajustado quando você responde o feedback depois de cada treino. Leva menos de um minuto.' },
  { title: 'Suas medalhas', body: 'Cada conquista fica guardada nas suas medalhas. Abra a tela de medalhas para ver o que você já conquistou.' },
  { title: 'Compartilhe seu treino', body: 'Depois de registrar um treino, você pode criar um cartão para compartilhar com os amigos.' },
  { title: 'Conheça suas zonas de intensidade', body: 'As zonas mostram em que intensidade cada treino deve ser feito. Elas ficam na tela inicial.' },
  { title: 'Check-in da semana', body: 'Responder o check-in semanal ajuda a acompanhar como você está se sentindo ao longo das semanas.' },
  { title: 'Conecte seu relógio', body: 'Com o relógio conectado, seus treinos chegam sozinhos ao Panzeri Run, sem precisar registrar à mão.' },
];

export function weekPopup(week: CurrentWeekDto | null): PopupContent | null {
  if (!week || week.treinosPrescritos <= 0) return null;
  const done = week.prescritosFeitos;
  const total = week.treinosPrescritos;
  if (week.treinosFaltam <= 0) return { theme: 'semana', icon: 'flag-outline', title: 'Semana completa! 🎉', body: `Você fez os ${total} ${plural(total, 'treino', 'treinos')} do programa. Parabéns!` };
  const base = `Você já fez ${done} de ${total} ${plural(total, 'treino', 'treinos')} do programa`;
  if (week.diasRestantes <= 0) return { theme: 'semana', icon: 'flag-outline', title: 'Sua semana', body: `${base} nesta semana.` };
  return { theme: 'semana', icon: 'flag-outline', title: 'Sua semana', body: `${base}. Faltam ${week.treinosFaltam}, ainda dá tempo de fechar a semana.` };
}

// So' a proxima medalha que o servidor recomenda (recommendedAsNextGoal !== false): volume muito acima do programa nunca e' apontado.
export function medalPopup(medals: PopupMedal[]): PopupContent | null {
  const next = medals.find((medal) => medal.recommendedAsNextGoal !== false && medal.threshold != null && medal.currentValue != null && medal.currentValue < medal.threshold);
  if (!next || next.currentValue == null || next.threshold == null) return null;
  const unit = next.unit ? ` ${next.unit}` : '';
  return { theme: 'medalha', icon: 'ribbon-outline', title: 'Sua próxima medalha', body: `Você está em ${num(next.currentValue)} de ${num(next.threshold)}${unit}. A próxima medalha é "${next.name}".` };
}

function contentFor(theme: PopupTheme, ctx: PopupContext, round: number): PopupContent | null {
  if (theme === 'semana') return weekPopup(ctx.week);
  if (theme === 'medalha') return medalPopup(ctx.medals);
  const list = theme === 'evolucao' ? EVOLUTION_MESSAGES : FEATURE_MESSAGES;
  const item = list[round % list.length];
  return { theme, icon: theme === 'evolucao' ? 'trending-up-outline' : 'bulb-outline', title: item.title, body: item.body };
}

// counter = quantas vezes a aluna ja viu o pop-up (guardado no aparelho). Devolve o conteudo e o novo contador; tema sem dado e' pulado.
export function pickPopup(counter: number, ctx: PopupContext): { content: PopupContent; nextCounter: number } | null {
  const size = POPUP_CYCLE.length;
  const start = Number.isFinite(counter) && counter > 0 ? Math.floor(counter) : 0;
  for (let step = 0; step < size; step++) {
    const position = start + step;
    const content = contentFor(POPUP_CYCLE[position % size], ctx, Math.floor(position / size));
    if (content) return { content, nextCounter: position + 1 };
  }
  return null;
}
