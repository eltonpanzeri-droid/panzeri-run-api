// Calendario de bolinhas do painel (18/12/2026): TODO o historico do aluno num so' desenho, do primeiro registro (importado ou nao) ate' hoje.
// So' formata o que buildStudentCalendar ja' devolve (treinos do programa + atividades fora do programa, importadas inclusive): nenhuma conta nova de treino.
// `beforeJoin` marca o que e' anterior a entrada no Panzeri Run; `firstAfterJoinDate` e' o primeiro dia com treino depois da entrada.

export interface OverviewItem {
  date: string;
  kind: 'prescrito' | 'extra_relogio' | 'extra_aluno' | 'fora_programa';
  status: 'feito' | 'ajustado' | 'nao_feito' | 'sem_registro' | 'futuro' | 'a_confirmar';
  modality: string;
  distanceKm: number | null;
  durationMin: number | null;
  perceivedEffort: number | null;
  title: string;
  planId: string | null;
  imported: boolean;
  beforeJoin: boolean;
}

export interface CalendarOverview {
  today: string;
  joinedAt: string | null;
  firstDate: string | null;
  firstAfterJoinDate: string | null;
  items: OverviewItem[];
}

interface SessionIn {
  dateIso: string; kind: OverviewItem['kind']; status: Exclude<OverviewItem['status'], 'a_confirmar'>; modality: string; title: string; planId: string;
  distanceKm?: number | null; durationMin?: number | null; completedDistanceKm?: number | null; completedDurationMin?: number | null; perceivedEffort?: number | null;
  execution: { distanceKm: number | null; durationMin: number | null } | null;
}
interface ActivityIn { dateIso: string; provider: string; modality: string; distanceKm: number | null; durationMin: number | null; classification: 'alternative' | 'ambiguous' | null }

const round1 = (value: number | null | undefined) => (value == null ? null : Math.round(value * 10) / 10);

export function buildCalendarOverview(input: { sessions: SessionIn[]; activities: ActivityIn[]; today: string; joinedAt: string | null }): CalendarOverview {
  const { joinedAt } = input;
  const before = (date: string) => joinedAt != null && date < joinedAt;
  const items: OverviewItem[] = [];
  for (const s of input.sessions) {
    items.push({
      date: s.dateIso, kind: s.kind, status: s.status, modality: s.modality,
      distanceKm: round1(s.completedDistanceKm ?? s.execution?.distanceKm ?? s.distanceKm ?? null),
      durationMin: round1(s.completedDurationMin ?? s.execution?.durationMin ?? s.durationMin ?? null),
      perceivedEffort: s.perceivedEffort ?? null, title: s.title ?? '', planId: s.planId, imported: false, beforeJoin: before(s.dateIso),
    });
  }
  for (const a of input.activities) {
    items.push({
      date: a.dateIso, kind: 'fora_programa', status: a.classification === 'alternative' ? 'feito' : 'a_confirmar', modality: a.modality,
      distanceKm: round1(a.distanceKm), durationMin: round1(a.durationMin), perceivedEffort: null, title: '', planId: null,
      imported: a.provider === 'file_import', beforeJoin: before(a.dateIso),
    });
  }
  items.sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
  // So' conta como "treino" o que de fato aconteceu: prescrito futuro ou sem registro nao define o primeiro dia.
  const happened = items.filter((i) => i.status === 'feito' || i.status === 'ajustado' || i.status === 'a_confirmar');
  return {
    today: input.today,
    joinedAt,
    firstDate: happened[0]?.date ?? null,
    firstAfterJoinDate: joinedAt == null ? null : happened.find((i) => i.date >= joinedAt)?.date ?? null,
    items,
  };
}
