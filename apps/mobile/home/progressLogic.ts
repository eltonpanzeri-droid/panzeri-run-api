// Cartão "Volume semanal de treino" (16/12/2026, pedido de Elton): funções PURAS de período e de eixo. Os km de cada semana e as tendências
// vêm prontos do servidor; aqui só se recorta o período e se desenha.
// Ponto das tendencias e da faixa, como o servidor devolve.
export interface TermPoint { timestamp: string; short: number | null; medium: number | null; long: number | null; longSize: number | null; bandLower: number | null; bandUpper: number | null }

export interface ProgressWeek {
  weekStart: string;
  sessoesPrescritas: number;
  sessoesFeitas: number;
  adherencePercent: number | null;
  kmPercorridos: number | null;
  kmPrescritos: number | null;
  kmExtras: number | null;
}

export const PROGRESS_PRESETS = [
  { id: '6m', label: 'Últimos 6 meses', weeks: 26 },
  { id: '3m', label: 'Últimos 3 meses', weeks: 13 },
  { id: '1y', label: 'Último ano', weeks: 52 },
  { id: 'all', label: 'Desde o início', weeks: null },
] as const;

const addDays = (iso: string, days: number): string => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

/** Semanas até a de hoje; as sem nenhum registro entram vazias, para o eixo do tempo nunca encolher. */
export function fillWeeks(weeks: ProgressWeek[], todayIso: string): ProgressWeek[] {
  const out: ProgressWeek[] = [];
  const sorted = [...weeks].map((w) => ({ ...w, weekStart: w.weekStart.slice(0, 10) })).filter((w) => w.weekStart <= todayIso).sort((a, b) => a.weekStart.localeCompare(b.weekStart));
  for (const week of sorted) {
    let next = out.length ? addDays(out[out.length - 1].weekStart, 7) : week.weekStart;
    while (next < week.weekStart) {
      out.push({ weekStart: next, sessoesPrescritas: 0, sessoesFeitas: 0, adherencePercent: null, kmPercorridos: null, kmPrescritos: null, kmExtras: null });
      next = addDays(next, 7);
    }
    out.push(week);
  }
  return out;
}

/** Semanas que tocam as datas escolhidas (a semana inteira entra). */
export function weeksInRange(weeks: ProgressWeek[], from: string | null, to: string | null): ProgressWeek[] {
  return weeks.filter((w) => (!from || addDays(w.weekStart, 6) >= from) && (!to || w.weekStart <= to));
}

export const isCurrentWeek = (weekStart: string, todayIso: string): boolean => weekStart <= todayIso && addDays(weekStart, 6) >= todayIso;

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** "02 nov"; em períodos de mais de um ano, "nov/25". */
export function axisLabel(weekStart: string, long: boolean): string {
  const month = MONTHS[Number(weekStart.slice(5, 7)) - 1];
  return long ? `${month}/${weekStart.slice(2, 4)}` : `${weekStart.slice(8, 10)} ${month}`;
}

/** Quais colunas levam rótulo: no máximo o que cabe na largura, sempre incluindo a mais recente. */
export function labelIndices(count: number, plotWidth: number, labelWidth = 44): Set<number> {
  const every = Math.max(1, Math.ceil(count / Math.max(1, Math.floor(plotWidth / labelWidth))));
  const out = new Set<number>();
  for (let i = count - 1; i >= 0; i -= every) out.add(i);
  return out;
}

/** Curva suave que passa pelos pontos sem inventar picos entre eles; buraco (null) interrompe o traço. */
export function smoothPath(points: Array<{ x: number; y: number } | null>): string {
  let d = '';
  let last: { x: number; y: number } | null = null;
  for (const p of points) {
    if (!p) { last = null; continue; }
    if (!last) d += `M ${p.x} ${p.y} `;
    else {
      const mid = (last.x + p.x) / 2;
      d += `C ${mid} ${last.y} ${mid} ${p.y} ${p.x} ${p.y} `;
    }
    last = p;
  }
  return d;
}

export function bandPath(points: Array<{ x: number; upper: number; lower: number }>): string {
  if (points.length < 2) return '';
  const top = smoothPath(points.map((p) => ({ x: p.x, y: p.upper })));
  const bottom = smoothPath([...points].reverse().map((p) => ({ x: p.x, y: p.lower })));
  return `${top}L ${bottom.slice(2)}Z`;
}
