// Texto do cartao "Esta semana" (12/12/2026, Elton): adesao e volume de longo prazo e, quando existirem, os destaques da semana. Descreve o que aconteceu; nao prescreve.
// Longo prazo usa so' semanas FECHADAS desde a entrada (regra de 05/11: semana atual fora; semana sem treino conta como 0). Destaques sao da semana em curso.
import type { ISODate, RawRealizedActivity, RawSessionData } from './evolution.types';
import { weekStartOf } from '../common/weekly-volume';
import { canonicalModality } from '../activity-execution/canonical-modality';
import { SessionStatus, kmByDate } from './summary-panel';

export interface WeekStoryInput {
  sessions: RawSessionData[];
  activities: RawRealizedActivity[];
  todayBR: ISODate;
  /** Dia em que o aluno comecou conosco (primeiro programa ou cadastro). */
  since: ISODate;
  statusOf: (s: RawSessionData) => SessionStatus;
  /** Respostas de dor nos feedbacks (dia do treino, sentiu dor?). */
  pain: Array<{ date: ISODate; pain: boolean }>;
}

const addDays = (iso: ISODate, days: number): ISODate => {
  const d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
const km = (value: number) => `${String(Math.round(value * 10) / 10).replace('.', ',')} km`;
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

// Marcos: 100, 200, 500 km e depois cada 1000; treinos: 10, 50 e depois cada 100.
const crossed = (before: number, now: number, first: number[], step: number): number | null => {
  const marks = [...first];
  for (let mark = step; mark <= now; mark += step) marks.push(mark);
  const hit = marks.filter((mark) => before < mark && now >= mark);
  return hit.length ? Math.max(...hit) : null;
};

const COUNT_LABEL: Record<string, string> = { corrida: 'treinos de corrida', forca: 'treinos de musculação', fortalecimento_corredores: 'treinos de fortalecimento para corredores' };

export function buildWeekStory(input: WeekStoryInput): string[] {
  const { sessions, activities, todayBR, statusOf, pain } = input;
  // Os dados comecam em 01/08/2026: antes disso nao ha' semana a contar.
  const since = input.since < '2026-08-01' ? '2026-08-01' : input.since;
  const modalityOf = (raw: string) => { const value = canonicalModality(raw) ?? raw; return value === 'esteira' ? 'corrida' : value; };
  const weekStart = weekStartOf(todayBR);
  const lines: string[] = [];
  const byDate = kmByDate(sessions, activities, statusOf);

  // Semanas fechadas desde a entrada (a primeira semana inteira em diante), da mais antiga para a mais recente.
  const closed: ISODate[] = [];
  for (let week = weekStartOf(since) < since ? addDays(weekStartOf(since), 7) : since; week < weekStart; week = addDays(week, 7)) closed.push(week);
  const weekKm = (week: ISODate) => sum([...byDate].filter(([date]) => date >= week && date <= addDays(week, 6)).map(([, value]) => value));

  const recent = closed.slice(-4);
  if (recent.length > 0) {
    const planned = sessions.filter((s) => s.isPrescribed && recent.includes(weekStartOf(s.scheduledDate)));
    if (planned.length > 0) {
      const done = planned.filter((s) => statusOf(s) === 'feita').length;
      const share = done / planned.length;
      const verdict = share >= 0.9 ? 'muito boa' : share >= 0.7 ? 'boa' : share >= 0.5 ? 'parcial' : 'baixa';
      const run = sum(recent.map(weekKm));
      const target = sum(planned.map((s) => s.plannedDistanceKm ?? 0));
      const position = run > target * 1.1 ? 'acima do' : run < target * 0.9 ? 'abaixo do' : 'dentro do';
      const volume = run > 0 && target > 0 ? ` Correu ${km(run)}, ${position} volume programado (${km(target)}).` : '';
      lines.push(`${recent.length === 1 ? 'Na última semana' : `Nas últimas ${recent.length} semanas`}, você fez ${done} de ${planned.length} treinos do programa: adesão ${verdict}.${volume}`);
    }
    const previous = closed.slice(0, -4).slice(-8);
    if (recent.length === 4 && previous.length >= 2) {
      const now = sum(recent.map(weekKm)) / recent.length;
      const before = sum(previous.map(weekKm)) / previous.length;
      if (now > 0 && before > 0) {
        const trend = now > before * 1.1 ? 'está subindo' : now < before * 0.9 ? 'está caindo' : 'está estável';
        lines.push(`No longo prazo, seu volume de corrida ${trend}: média de ${km(now)} por semana nas últimas 4, contra ${km(before)} antes.`);
      }
    }
  }

  // ---- destaques da semana em curso
  const thisWeek = weekKm(weekStart);
  const bestBefore = Math.max(0, ...closed.map(weekKm));
  if (closed.filter((week) => weekKm(week) > 0).length >= 2 && thisWeek > bestBefore) lines.push(`Esta já é a semana em que você mais correu com a gente: ${km(thisWeek)}.`);

  const runs = [
    ...activities.map((a) => ({ date: a.isoDate, km: a.distanceKm ?? 0 })),
    ...sessions.filter((s) => statusOf(s) === 'feita' && !s.hasActiveLink && s.origin !== 'device_extra' && modalityOf(s.modality) === 'corrida').map((s) => ({ date: s.scheduledDate, km: s.distanceKm ?? 0 })),
  ].filter((run) => run.km > 0);
  const longestBefore = Math.max(0, ...runs.filter((run) => run.date < weekStart).map((run) => run.km));
  const longestNow = Math.max(0, ...runs.filter((run) => run.date >= weekStart).map((run) => run.km));
  if (longestBefore > 0 && longestNow > longestBefore) lines.push(`Você fez a sua maior corrida já registrada: ${km(longestNow)}.`);

  const totalKm = (until: ISODate) => sum([...byDate].filter(([date]) => date >= since && date < until).map(([, value]) => value));
  const kmMark = crossed(totalKm(weekStart), totalKm(addDays(weekStart, 7)), [100, 200, 500], 1000);
  if (kmMark) lines.push(`Você chegou a ${kmMark} km corridos com a gente!`);

  const done = [
    // Atividade de corrida fora do programa conta pela atividade do relogio (abaixo); nas outras modalidades, pela sessao criada para ela.
    ...sessions.filter((s) => statusOf(s) === 'feita' && !(s.origin === 'device_extra' && modalityOf(s.modality) === 'corrida')).map((s) => ({ date: s.scheduledDate, modality: modalityOf(s.modality) })),
    // Corrida do relogio fora do programa tambem e' treino de corrida.
    ...activities.filter((a) => a.classification === 'alternative').map((a) => ({ date: a.isoDate, modality: 'corrida' })),
  ].filter((item) => item.date >= since && item.date <= addDays(weekStart, 6));
  for (const [modality, label] of Object.entries(COUNT_LABEL)) {
    const all = done.filter((item) => item.modality === modality);
    const mark = crossed(all.filter((item) => item.date < weekStart).length, all.length, [10, 50], 100);
    if (mark) lines.push(`Você completou ${mark} ${label} com a gente!`);
  }

  // Dor: so' afirma quando ha' resposta nesta semana (falta de relato nao e' ausencia de dor).
  const lastWeek = addDays(weekStart, -7);
  const hadPain = pain.some((entry) => entry.pain && entry.date >= lastWeek && entry.date < weekStart);
  const current = pain.filter((entry) => entry.date >= weekStart);
  if (hadPain && current.length > 0 && current.every((entry) => !entry.pain)) lines.push('Na semana passada você relatou dor e, nesta, ela não apareceu nos seus registros. Ótimo sinal.');
  return lines;
}
