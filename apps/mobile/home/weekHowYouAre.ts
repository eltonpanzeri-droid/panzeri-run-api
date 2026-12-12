// "Esta semana" (08/12/2026, pedido de Elton): dizer em poucas palavras COMO A PESSOA ESTÁ, sem explicar cálculo, janela ou contagem de registros.
// A leitura vem pronta do servidor (GET /me/evolution/indicator, registros desde 01/08): nível e direção dos registros mais recentes.

export interface IndicatorReadingLite {
  status: 'ok' | 'insufficient';
  level: 'good' | 'middle' | 'poor' | null;
  shortLevel: 'good' | 'middle' | 'poor' | null;
  short: { verdict: string } | null;
}

export const HOW_YOU_ARE_VARIABLES = ['workout.preSleepQuality', 'workout.prePhysicalFatigue'] as const;
// Sem registro há mais tempo que isso, não dá para dizer como a pessoa "está".
export const HOW_YOU_ARE_MAX_AGE_DAYS = 14;

type Level = 'good' | 'middle' | 'poor';
const TEXT: Record<(typeof HOW_YOU_ARE_VARIABLES)[number], { level: Record<Level, string>; improved: string; worsened: string }> = {
  'workout.preSleepQuality': {
    level: { good: 'Seus relatos recentes mostram um sono bom', middle: 'Seus relatos recentes mostram um sono regular', poor: 'Seus relatos recentes mostram um sono ruim' },
    improved: ' e melhorou nos últimos dias',
    worsened: ', mas piorou nos últimos dias',
  },
  'workout.prePhysicalFatigue': {
    level: { good: 'Você tem chegado aos treinos com o corpo descansado', middle: 'Você tem chegado aos treinos com um cansaço moderado', poor: 'Você tem chegado aos treinos com muito cansaço' },
    improved: ', e esse cansaço diminuiu nos últimos dias',
    worsened: ', e esse cansaço aumentou nos últimos dias',
  },
};

export function howYouAreSentence(variableId: (typeof HOW_YOU_ARE_VARIABLES)[number], reading: IndicatorReadingLite | null | undefined, lastRecordAt: string | null | undefined, now: Date = new Date()): string | null {
  if (!reading || reading.status !== 'ok' || !lastRecordAt) return null;
  if (now.getTime() - new Date(lastRecordAt).getTime() > HOW_YOU_ARE_MAX_AGE_DAYS * 86_400_000) return null;
  const level = reading.shortLevel ?? reading.level;
  if (!level) return null;
  const text = TEXT[variableId];
  const verdict = reading.short?.verdict;
  // "mas piorou" só faz contraste com um nível bom.
  const change = verdict === 'improved' ? text.improved : verdict === 'worsened' ? (level === 'good' ? text.worsened : text.worsened.replace(', mas ', ' e ')) : '';
  return `${text.level[level]}${change}.`;
}
