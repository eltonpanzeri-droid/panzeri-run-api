// Medalhas de RECORDE PESSOAL (18/12/2026, pedido de Elton): uma por distancia das melhores marcas, valendo tambem para o historico importado, sempre com a data real do treino.
// Derivadas no celular a partir de GET /me/best-marks (a mesma fonte da tela de melhores marcas, sem contas novas): a medalha de cada distancia e' a MELHOR marca de hoje e a data e' a dela.
// Nao ficam gravadas no banco de medalhas porque o calculo das marcas le a serie de cada atividade (milhares de consultas para quem importou o historico): rodar isso a cada abertura da tela
// de medalhas seria caro. Quando a marca cair, a medalha passa a mostrar a nova marca e a nova data.
import { BestMarksResponse, DistanceMarks, formatMarkDate, formatMarkPace, formatMarkTime } from './bestMarks';
import type { AchievementCard } from '../src/run/achievementCard';

export interface RecordMedal {
  code: string;
  distanceId: string;
  label: string;
  meters: number;
  seconds: number;
  paceSecondsKm: number;
  /** AAAA-MM-DD do treino da marca. */
  localDate: string;
  activityId: string;
  grau: string;
  sourceLabel: string;
}

const GRAUS = ['bronze', 'prata', 'ouro', 'platina', 'diamante', 'lendaria'];
/** Grau pela posicao da distancia entre todas as distancias (1 km = bronze ... a mais longa = lendaria). So' visual. */
export function recordGrau(index: number, total: number): string {
  const position = total <= 1 ? GRAUS.length - 1 : Math.round((index / (total - 1)) * (GRAUS.length - 1));
  return GRAUS[Math.min(position, GRAUS.length - 1)];
}

const sourceLabelOf = (best: NonNullable<DistanceMarks['best']>): string => (best.source === 'manual' ? 'registro manual' : best.source === 'test' ? 'teste de 3 km' : 'relógio');

/** Uma medalha por distancia que tem marca, da mais curta para a mais longa. */
export function recordMedalsFrom(data: BestMarksResponse | null | undefined): RecordMedal[] {
  const marks = data?.marks ?? [];
  const out: RecordMedal[] = [];
  marks.forEach((entry, index) => {
    const best = entry.best;
    if (!best) return;
    out.push({
      code: `recorde_pessoal_${entry.distanceId}`, distanceId: entry.distanceId, label: entry.label, meters: entry.meters, seconds: best.seconds, paceSecondsKm: best.paceSecondsKm,
      localDate: best.localDate.slice(0, 10), activityId: best.activityId, grau: recordGrau(index, marks.length), sourceLabel: sourceLabelOf(best),
    });
  });
  return out;
}

/** Recordes cuja marca atual foi feita no periodo (AAAA-MM-DD, inclusive), do mais recente para o mais antigo. */
export function recordMedalsInRange(list: RecordMedal[], fromIso: string, toIso: string): RecordMedal[] {
  return list.filter((m) => m.localDate >= fromIso && m.localDate <= toIso).sort((a, b) => b.localDate.localeCompare(a.localDate));
}

/** Recordes que vieram de UMA atividade (para mostrar "compartilhar recorde" so' no treino que bateu a marca). */
export function recordMedalsOfActivity(list: RecordMedal[], activityId: string | null | undefined): RecordMedal[] {
  if (!activityId) return [];
  return list.filter((m) => m.activityId === activityId);
}

export function recordCard(medal: RecordMedal): AchievementCard {
  return { kind: 'record', distanceLabel: medal.label, time: formatMarkTime(medal.seconds), pace: formatMarkPace(medal.paceSecondsKm), dateLabel: formatMarkDate(medal.localDate), sourceLabel: medal.sourceLabel, grau: medal.grau };
}
