// Nova Home do aluno (30/09/2026) — funções PURAS, sem import de React Native, pra serem
// testáveis com jest puro (o projeto mobile não tem infraestrutura de teste de componente RN —
// ver nota de pendência no relatório final). Nenhum cálculo de treino/aderência/medalha aqui:
// só seleção/formatação do que a API já manda pronto.

export interface HomeSessionLite {
  id: string;
  isoDate: string;
  title: string;
  detail: string;
  modality: string;
  distanceKm: number | null;
  durationMin: number | null;
  structure: unknown;
  completion: { status: string } | null;
  // Execucao OBJETIVA (ActivityLog via SessionExecutionLink ativo) — mesma fonte que alimenta os
  // agregados (7/8 treinos, km). Independe de feedback/WorkoutCompletion. Opcional: API antiga nao envia.
  realized?: { activityLogId: string } | null;
}

/** Atividade alternativa (sem prescricao correspondente) — realizada, mas nunca cumpre uma sessao. */
export interface HomeAlternativeLite {
  activityLogId: string | null;
  isoDate: string;
}

/**
 * Estado de execucao de uma sessao prescrita. Execucao objetiva (vinculo ativo) prova que o treino
 * aconteceu mesmo sem feedback; o feedback so' refina (ajustado). Sem vinculo, vale o feedback legado.
 */
export function sessionExecutionState(session: HomeSessionLite): 'done' | 'adjusted' | 'missed' | null {
  const status = session.completion?.status ?? null;
  if (session.realized) return status === 'adjusted' ? 'adjusted' : 'done';
  if (status === 'done' || status === 'adjusted' || status === 'missed') return status;
  return null;
}

export type TodaySessionState = 'not_done' | 'done_as_planned' | 'done_adjusted' | 'missed' | 'rest_day';

export interface TodaySessionResult {
  session: HomeSessionLite | null;
  state: TodaySessionState;
  nextSession: HomeSessionLite | null;
  /** Quantos treinos prescritos há hoje (extras que a própria aluna registrou não contam). */
  todayCount: number;
  /** Feedback do treino mostrado: já registrado (true) ou pendente (false). */
  feedbackGiven: boolean;
}

/**
 * Acha a sessão de HOJE (por isoDate, comparação de string — sempre 'YYYY-MM-DD' vindo da API,
 * nunca Date local) e classifica o estado real dela. `todayIso` é injetado (nunca `new Date()`
 * direto aqui) pra a função ser determinística em teste — a chamada real usa
 * saoPauloDateString(new Date()) de src/weekWindow.ts, já testado e em uso no resto do app.
 */
export function pickTodaySession(sessions: HomeSessionLite[], todayIso: string): TodaySessionResult {
  const todays = sessions.filter((s) => s.isoDate === todayIso);
  // Sem extras da própria aluna (não são "treino do dia"); com mais de um, mostra primeiro o que ainda não foi feito.
  const pool = todays.filter((s) => !isExtraSession(s.structure));
  const candidates = pool.length > 0 ? pool : todays;
  const today = candidates.find((s) => sessionExecutionState(s) === null) ?? candidates[0] ?? null;
  const todayCount = pool.length > 0 ? pool.length : todays.length;
  const future = sessions.filter((s) => s.isoDate > todayIso).sort((a, b) => a.isoDate.localeCompare(b.isoDate));
  const nextSession = future[0] ?? null;

  if (!today) return { session: null, state: 'rest_day', nextSession, todayCount: 0, feedbackGiven: false };

  const status = sessionExecutionState(today);
  let state: TodaySessionState;
  if (status === 'done') state = 'done_as_planned';
  else if (status === 'adjusted') state = 'done_adjusted';
  else if (status === 'missed') state = 'missed';
  else state = 'not_done';

  return { session: today, state, nextSession, todayCount, feedbackGiven: today.completion != null };
}

/**
 * Frase curta sob o "Boa tarde" sobre como vai a semana. Usa os MESMOS números do cartão "Sua semana" (treinos feitos/prescritos/não feitos): só descreve, sem cobrar nem comemorar demais.
 * Sem treinos prescritos na semana, devolve null (a tela mostra a frase de sempre).
 */
export function weekSummarySentence(week: { sessoesPrescritas: number; sessoesFeitas: number; sessoesNaoFeitas: number } | null): string | null {
  if (!week || week.sessoesPrescritas <= 0) return null;
  const planned = week.sessoesPrescritas;
  const done = Math.max(0, week.sessoesFeitas);
  const missed = Math.max(0, week.sessoesNaoFeitas);
  const remaining = Math.max(0, planned - done - missed);
  if (missed === 0 && remaining === 0) return 'Semana completa: você fez todos os treinos.';
  if (missed === 0 && done > 0) return `Você está em dia: ${done} de ${planned} treinos feitos.`;
  if (missed === 0) return remaining === 1 ? 'Seu treino da semana ainda está por vir.' : `Sua semana está começando, com ${remaining} treinos pela frente.`;
  if (remaining > 0) return `Você fez ${done} de ${planned} treinos até agora. Ainda dá tempo de seguir com os próximos.`;
  return `Você fez ${done} de ${planned} treinos nesta semana.`;
}

/** Alvo ao tocar a bolinha: o treino/atividade daquele dia (nunca o calendario completo). */
export type WeekCellTarget = { kind: 'session' | 'alternative'; id: string } | null;

export interface WeekDayCell {
  isoDate: string;
  weekdayLetter: string;
  state: 'done' | 'today_pending' | 'future' | 'missed' | 'adjusted' | 'extra' | 'rest';
  // Sessoes + atividades alternativas no dia — >1 mostra indicador de multiplas sessoes.
  count: number;
  target: WeekCellTarget;
}

const WEEKDAY_LETTERS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']; // Dom..Sab, getUTCDay() index

function isExtraSession(structure: unknown): boolean {
  const obj = typeof structure === 'object' && structure !== null ? (structure as Record<string, unknown>) : {};
  return obj.type === 'extra' && (obj.source === 'student' || obj.source === 'device');
}

/**
 * Constroi os 7 dias da semana canonica (isoDates fornecidos, sempre segunda->domingo, ja
 * calculados pelo backend) com o estado visual de cada um. Nunca depende so de cor (ver secao 9.1
 * da ordem) — o state aqui mapeia pra forma+icone no componente, nao so tonalidade.
 *
 * Execucao objetiva (sessao com realized) conta como realizada sem exigir feedback — mesma regra
 * que alimenta os agregados da semana. Atividade alternativa marca o dia como 'extra' (realizado),
 * mas nunca cumpre uma sessao prescrita: dia com prescricao nao realizada continua refletindo ela.
 */
export function buildWeekDayCells(
  weekIsoDates: string[],
  sessions: HomeSessionLite[],
  todayIso: string,
  alternatives: HomeAlternativeLite[] = [],
): WeekDayCell[] {
  const byDate = new Map<string, HomeSessionLite[]>();
  for (const s of sessions) {
    const list = byDate.get(s.isoDate) ?? [];
    list.push(s);
    byDate.set(s.isoDate, list);
  }
  const altByDate = new Map<string, HomeAlternativeLite[]>();
  for (const a of alternatives) {
    const list = altByDate.get(a.isoDate) ?? [];
    list.push(a);
    altByDate.set(a.isoDate, list);
  }

  return weekIsoDates.map((isoDate) => {
    const daySessions = byDate.get(isoDate) ?? [];
    const dayAlternatives = altByDate.get(isoDate) ?? [];
    const weekday = new Date(isoDate + 'T12:00:00Z').getUTCDay();
    const weekdayLetter = WEEKDAY_LETTERS[weekday];
    const count = daySessions.length + dayAlternatives.length;
    const firstAlt = dayAlternatives[0] ?? null;
    const altTarget: WeekCellTarget = firstAlt?.activityLogId ? { kind: 'alternative', id: firstAlt.activityLogId } : null;

    if (daySessions.length === 0) {
      if (dayAlternatives.length > 0) return { isoDate, weekdayLetter, state: 'extra', count, target: altTarget };
      return { isoDate, weekdayLetter, state: isoDate > todayIso ? 'future' : 'rest', count, target: null };
    }

    const hasExtra = daySessions.some((s) => isExtraSession(s.structure)) || dayAlternatives.length > 0;
    const real = daySessions.filter((s) => !isExtraSession(s.structure));
    const primary = real[0] ?? daySessions[0];
    const status = sessionExecutionState(primary);
    const target: WeekCellTarget = { kind: 'session', id: primary.id };

    let state: WeekDayCell['state'];
    if (status === 'done') state = hasExtra ? 'extra' : 'done';
    else if (status === 'adjusted') state = 'adjusted';
    else if (status === 'missed') state = 'missed';
    else if (isoDate === todayIso) state = 'today_pending';
    else if (isoDate > todayIso) state = 'future';
    else state = 'rest'; // dia passado sem sessao prescrita nem execucao -> descanso, nunca "missed" inventado

    return { isoDate, weekdayLetter, state, count, target };
  });
}

export interface UnlockedMedalLite {
  code: string;
  category: string;
  name: string;
  description: string;
  grau: string;
  unit: string | null;
  unlockedAt: string; // ISO
  value: number | null;
  // 15/10/2026: estado vindo do servidor (correcao de atividades x conquistas). Opcionais: servidor antigo nao envia.
  status?: 'active';
  reactivatedAt?: string | null;
  provisional?: boolean;
  // 18/12/2026: o treino que gerou a medalha e' anterior a entrada no Panzeri Run (historico importado).
  beforeJoin?: boolean;
}

export interface TrajectoryEvent {
  code: string;
  label: string;
  dateIso: string;
}

/**
 * Últimos N marcos reais da trajetória — vem inteiramente de `unlocked` (já ordenado por
 * unlockedAt desc pela API). Nunca inventa evento (ex: "começou no Panzeri Run") que não tenha
 * fonte real — ver seção 15 da ordem fechada.
 */
export function buildTrajectoryEvents(unlocked: UnlockedMedalLite[], limit = 5): TrajectoryEvent[] {
  return [...unlocked]
    .sort((a, b) => b.unlockedAt.localeCompare(a.unlockedAt))
    .slice(0, limit)
    .map((m) => ({ code: m.code, label: m.name, dateIso: m.unlockedAt }));
}

const CATEGORY_LABELS: Record<string, string> = {
  constancia: 'Constância',
  aderencia: 'Aderência',
  treinos_concluidos: 'Treinos',
  volume_semanal: 'Volume semanal',
  sustentacao_volume: 'Sustentação',
  volume_mensal: 'Volume mensal',
  distancia_unica: 'Distância',
  acumulado: 'Quilometragem',
  feedbacks: 'Feedbacks',
  checkins: 'Check-ins',
  reavaliacoes: 'Reavaliações',
  retomada: 'Retomada',
  provas: 'Provas',
  recorde_pessoal: 'Recordes pessoais',
};

export function categoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? category;
}

/** Formata data curta 'DD mmm' a partir de um ISO ('YYYY-MM-DD' ou timestamp completo). */
export function formatShortDate(iso: string): string {
  const date = new Date(iso.length <= 10 ? iso + 'T12:00:00Z' : iso);
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', timeZone: 'UTC' }).format(date).replace('.', '');
}

/** Dias entre hoje (YYYY-MM-DD, Sao Paulo) e uma data futura (YYYY-MM-DD) — nunca negativo. */
export function daysUntil(targetIso: string, todayIso: string): number {
  const target = new Date(targetIso.slice(0, 10) + 'T00:00:00Z').getTime();
  const today = new Date(todayIso + 'T00:00:00Z').getTime();
  return Math.max(0, Math.round((target - today) / 86400000));
}

/**
 * Medalhas da semana passada (18/12/2026, pedido de Elton): as conquistadas entre a segunda da semana passada e a segunda desta semana (as de volume sao datadas na segunda seguinte
 * a semana fechada). Mais recentes primeiro. `todayIso` = YYYY-MM-DD de hoje.
 */
export function medalsOfLastWeek(unlocked: UnlockedMedalLite[], todayIso: string): UnlockedMedalLite[] {
  const today = new Date(`${todayIso}T12:00:00Z`);
  const thisMonday = new Date(today.getTime() - ((today.getUTCDay() + 6) % 7) * 86_400_000);
  const lastMonday = new Date(thisMonday.getTime() - 7 * 86_400_000);
  const from = lastMonday.toISOString().slice(0, 10);
  const to = thisMonday.toISOString().slice(0, 10);
  return unlocked
    .filter((m) => m.unlockedAt.slice(0, 10) >= from && m.unlockedAt.slice(0, 10) <= to)
    .sort((a, b) => b.unlockedAt.localeCompare(a.unlockedAt));
}

/** Medalhas conquistadas entre duas datas (YYYY-MM-DD, inclusive), mais recentes primeiro. */
export function medalsInRange(unlocked: UnlockedMedalLite[], fromIso: string, toIso: string): UnlockedMedalLite[] {
  return unlocked
    .filter((m) => m.unlockedAt.slice(0, 10) >= fromIso && m.unlockedAt.slice(0, 10) <= toIso)
    .sort((a, b) => b.unlockedAt.localeCompare(a.unlockedAt));
}

/** "DD/MM/AAAA" digitado pela pessoa -> "AAAA-MM-DD"; null se nao for uma data real. */
export function parseBrDateToIso(text: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text.trim());
  if (!m) return null;
  const iso = `${m[3]}-${m[2]}-${m[1]}`;
  const d = new Date(`${iso}T12:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== iso ? null : iso;
}

/** Data completa para a tela de medalhas: "21/03/2026". */
export function formatDateBr(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

/** Dia (YYYY-MM-DD) `days` antes de `todayIso`. */
export function daysBefore(todayIso: string, days: number): string {
  return new Date(new Date(`${todayIso}T12:00:00Z`).getTime() - days * 86_400_000).toISOString().slice(0, 10);
}

/** Semana passada inteira (segunda a domingo), para os recordes, que sao datados no proprio dia do treino. `todayIso` = YYYY-MM-DD de hoje. */
export function lastWeekRange(todayIso: string): { from: string; to: string } {
  const today = new Date(`${todayIso}T12:00:00Z`);
  const thisMonday = new Date(today.getTime() - ((today.getUTCDay() + 6) % 7) * 86_400_000);
  return { from: new Date(thisMonday.getTime() - 7 * 86_400_000).toISOString().slice(0, 10), to: new Date(thisMonday.getTime() - 86_400_000).toISOString().slice(0, 10) };
}
