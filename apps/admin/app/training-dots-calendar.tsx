'use client';

import React, { useEffect, useMemo, useState } from 'react';

// Calendario de bolinhas da aba "Calendario" (18/12/2026, pedido de Elton): TODO o historico numa rolagem so', do primeiro registro (importado ou nao) ate' hoje,
// sem escolher semanas. Le GET /coach/students/:id/calendar-overview (treinos do programa + atividades fora do programa, importadas inclusive). So' LEITURA e
// so' desenho: nada de treino e' calculado aqui.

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

export interface Overview {
  today: string;
  joinedAt: string | null;
  firstDate: string | null;
  firstAfterJoinDate: string | null;
  items: OverviewItem[];
}

// Paleta mais calma (o verde-limao cheio com anel laranja cansava a vista): circulo claro com borda da cor do estado.
const COLORS = {
  feito: '#1f9d6b',
  extra: '#2f80ed',
  importado: '#6f82a8',
  naoFeito: '#e5484d',
  semRegistro: '#e8a33d',
  futuro: '#b6c0d2',
  aConfirmar: '#8b5cf6',
} as const;

const WEEKDAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const DOT = 40;

type Tone = keyof typeof COLORS;

function toneOf(item: OverviewItem): Tone {
  if (item.status === 'nao_feito') return 'naoFeito';
  if (item.status === 'sem_registro') return 'semRegistro';
  if (item.status === 'futuro') return 'futuro';
  if (item.status === 'a_confirmar') return 'aConfirmar';
  // feito / ajustado
  if (item.kind === 'fora_programa' || item.kind === 'extra_aluno' || item.kind === 'extra_relogio') return item.imported && item.beforeJoin ? 'importado' : 'extra';
  return 'feito';
}

function iconOf(modality: string): string {
  const m = (modality ?? '').toLowerCase();
  if (m.includes('corrida') || m.includes('esteira') || m === 'running') return '🏃';
  if (m.includes('fortale')) return '🦵';
  if (m.includes('muscul') || m === 'forca' || m.includes('strength')) return '🏋️';
  if (m.includes('caminh') || m === 'walk') return '🚶';
  if (m.includes('bike') || m.includes('cicl')) return '🚴';
  if (m.includes('nata') || m.includes('swim')) return '🏊';
  if (m.includes('funcional')) return '🤸';
  if (m.includes('tenis') || m.includes('tennis')) return '🎾';
  return '⚡';
}

function effortColor(effort: number | null): string | null {
  if (!effort) return null;
  if (effort <= 3) return '#60a5fa';
  if (effort <= 6) return '#e8a33d';
  if (effort <= 8) return '#f97316';
  return '#e5484d';
}

const pad = (n: number) => String(n).padStart(2, '0');
const isoOf = (date: Date) => `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
const mondayOf = (iso: string) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return isoOf(d);
};
const addDays = (iso: string, days: number) => isoOf(new Date(new Date(`${iso}T12:00:00Z`).getTime() + days * 86_400_000));
const brDate = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const kmText = (km: number) => (km >= 100 ? km.toFixed(0) : km % 1 === 0 ? km.toFixed(0) : km.toFixed(1));

const happened = (item: OverviewItem) => item.status === 'feito' || item.status === 'ajustado' || item.status === 'a_confirmar';

export function TrainingDotsCalendar({ apiUrl, token, studentId, onDayClick }: {
  apiUrl: string;
  token: string;
  studentId: string;
  onDayClick?: (date: string, planId: string | null) => void;
}) {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError('');
    (async () => {
      try {
        const response = await fetch(`${apiUrl}/coach/students/${studentId}/calendar-overview`, { headers: { Authorization: `Bearer ${token}` } });
        if (!response.ok) throw new Error(String(response.status));
        const json = (await response.json()) as Overview;
        if (alive) setData(json);
      } catch {
        if (alive) setError('Não foi possível carregar o calendário agora.');
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [apiUrl, token, studentId]);

  if (loading) return <p className="formHintText">Carregando o calendário…</p>;
  if (error) return <p className="formHintText">{error}</p>;
  return <TrainingDotsView data={data} onDayClick={onDayClick} />;
}

/** Desenho puro (sem rede): recebe o historico pronto. */
export function TrainingDotsView({ data, onDayClick }: { data: Overview | null; onDayClick?: (date: string, planId: string | null) => void }) {
  const model = useMemo(() => {
    if (!data || data.items.length === 0) return null;
    const byDay = new Map<string, OverviewItem[]>();
    for (const item of data.items) {
      const list = byDay.get(item.date) ?? [];
      list.push(item);
      byDay.set(item.date, list);
    }
    const first = data.items[0].date;
    const last = data.items[data.items.length - 1].date > data.today ? data.items[data.items.length - 1].date : data.today;
    const weeks: string[] = [];
    for (let monday = mondayOf(first); monday <= last; monday = addDays(monday, 7)) weeks.push(monday);
    weeks.reverse(); // mais recente no topo
    const perYear = new Map<string, number>();
    for (const item of data.items) if (happened(item)) perYear.set(item.date.slice(0, 4), (perYear.get(item.date.slice(0, 4)) ?? 0) + 1);
    const total = data.items.filter(happened).length;
    const beforeJoin = data.items.filter((i) => happened(i) && i.beforeJoin).length;
    return { byDay, weeks, perYear, total, beforeJoin };
  }, [data]);

  if (!data || !model) return <p className="formHintText">Este aluno ainda não tem treinos registrados.</p>;

  const joinWeek = data.joinedAt ? mondayOf(data.joinedAt) : null;
  const header = (
    <div style={{ display: 'grid', gridTemplateColumns: '56px repeat(7, 1fr)', position: 'sticky', top: 0, zIndex: 2, background: 'var(--paper, #fff)', borderBottom: '1px solid var(--line)', padding: '6px 0' }}>
      <div />
      {WEEKDAYS.map((d) => <div key={d} style={{ textAlign: 'center', fontSize: 11, fontWeight: 700, color: 'var(--muted)' }}>{d}</div>)}
    </div>
  );

  let previousYear = '';
  return (
    <div>
      <p className="formHintText" style={{ marginTop: 0 }}>
        {model.total} treinos no histórico, de {brDate(data.firstDate ?? data.items[0].date)} até hoje
        {model.beforeJoin > 0 ? ` · ${model.beforeJoin} deles de antes da entrada no Panzeri Run` : ''}. Role para ver os anos anteriores; toque numa bolinha para abrir o dia.
      </p>
      <div style={{ maxHeight: '72vh', overflowY: 'auto', border: '1px solid var(--line)', borderRadius: 12, background: 'var(--paper, #fff)' }}>
        {header}
        {model.weeks.map((monday) => {
          const year = monday.slice(0, 4);
          const yearBanner = year !== previousYear;
          previousYear = year;
          const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
          return (
            <React.Fragment key={monday}>
              {yearBanner ? (
                <div style={{ padding: '8px 12px', background: 'var(--panel, #f5f7fb)', borderTop: '1px solid var(--line)', fontSize: 12, fontWeight: 800, color: 'var(--accent)' }}>
                  {year} <span style={{ fontWeight: 500, color: 'var(--muted)' }}>· {model.perYear.get(year) ?? 0} treinos</span>
                </div>
              ) : null}
              {joinWeek === monday && data.joinedAt ? (
                <div style={{ padding: '6px 12px', background: 'rgba(177, 247, 0, 0.18)', borderTop: '1px solid var(--line)', fontSize: 11, fontWeight: 700, color: 'var(--forest, #06122b)' }}>
                  ▶ Entrada no Panzeri Run: {brDate(data.joinedAt)}. Acima, o que foi registrado depois; abaixo, o histórico trazido antes.
                </div>
              ) : null}
              <div style={{ display: 'grid', gridTemplateColumns: '56px repeat(7, 1fr)', alignItems: 'center', borderTop: '1px solid var(--line)' }}>
                <div style={{ fontSize: 10, color: 'var(--muted)', textAlign: 'right', paddingRight: 8 }}>{monday.slice(8, 10)}/{monday.slice(5, 7)}</div>
                {days.map((date) => {
                  const items = model.byDay.get(date) ?? [];
                  const isToday = date === data.today;
                  if (items.length === 0) {
                    return (
                      <div key={date} style={{ display: 'flex', justifyContent: 'center', padding: '6px 0', borderLeft: '1px solid var(--line)' }}>
                        <div title={brDate(date)} style={{ width: DOT, height: DOT, borderRadius: '50%', background: 'var(--line)', opacity: 0.22, outline: isToday ? '2px solid var(--accent)' : 'none' }} />
                      </div>
                    );
                  }
                  const primary = items.find((i) => iconOf(i.modality) === '🏃' && happened(i)) ?? items.find(happened) ?? items[0];
                  const tone = toneOf(primary);
                  const color = COLORS[tone];
                  const more = items.length - 1;
                  const isFirstAfterJoin = data.firstAfterJoinDate === date;
                  const effort = effortColor(primary.perceivedEffort);
                  const tooltip = [brDate(date), ...items.map((i) => `${iconOf(i.modality)} ${i.title || i.modality}${i.distanceKm ? ` · ${i.distanceKm} km` : ''}${i.durationMin ? ` · ${Math.round(i.durationMin)} min` : ''}${i.perceivedEffort ? ` · esforço ${i.perceivedEffort}` : ''}${i.imported ? ' · importado' : ''}`)];
                  if (isFirstAfterJoin) tooltip.push('Primeiro treino depois da entrada no Panzeri Run');
                  const planId = items.find((i) => i.planId)?.planId ?? null;
                  return (
                    <div key={date} style={{ display: 'flex', justifyContent: 'center', padding: '6px 0', borderLeft: '1px solid var(--line)' }}>
                      <div style={{ position: 'relative' }}>
                        <button
                          type="button"
                          title={tooltip.join('\n')}
                          onClick={onDayClick ? () => onDayClick(date, planId) : undefined}
                          style={{
                            width: DOT, height: DOT, borderRadius: '50%', padding: 0, cursor: onDayClick ? 'pointer' : 'default',
                            background: `${color}24`, border: `2px solid ${color}`,
                            boxShadow: isFirstAfterJoin ? '0 0 0 3px var(--lime, #b1f700)' : isToday ? '0 0 0 2px var(--accent)' : 'none',
                            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', lineHeight: 1,
                          }}
                        >
                          <span style={{ fontSize: 15 }}>{iconOf(primary.modality)}</span>
                          {primary.distanceKm ? <span style={{ fontSize: 8.5, fontWeight: 800, color: 'var(--ink)', marginTop: 1 }}>{kmText(primary.distanceKm)}</span> : null}
                        </button>
                        {more > 0 ? (
                          <span title={items.slice(1).map((i) => i.title || i.modality).join(', ')} style={{ position: 'absolute', top: -4, right: -5, minWidth: 16, height: 16, borderRadius: 8, background: 'var(--accent)', color: '#fff', fontSize: 9, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1.5px solid #fff' }}>+{more}</span>
                        ) : null}
                        {effort ? <span title={`Esforço percebido ${primary.perceivedEffort}`} style={{ position: 'absolute', bottom: -3, left: -3, width: 12, height: 12, borderRadius: '50%', background: effort, border: '1.5px solid #fff' }} /> : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </React.Fragment>
          );
        })}
      </div>
      <div style={{ display: 'flex', gap: 14, marginTop: 10, fontSize: 11, color: 'var(--muted)', flexWrap: 'wrap', rowGap: 6 }}>
        {([['feito', 'Feito (programa)'], ['extra', 'Extra / fora do programa'], ['importado', 'Histórico importado (antes da entrada)'], ['naoFeito', 'Não feito'], ['semRegistro', 'Sem registro'], ['futuro', 'Futuro'], ['aConfirmar', 'A confirmar']] as Array<[Tone, string]>).map(([key, label]) => (
          <span key={key} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <span style={{ width: 12, height: 12, borderRadius: '50%', background: `${COLORS[key]}24`, border: `2px solid ${COLORS[key]}` }} />{label}
          </span>
        ))}
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span style={{ width: 12, height: 12, borderRadius: '50%', boxShadow: '0 0 0 2px var(--lime, #b1f700)', background: '#fff' }} />Primeiro treino no Panzeri Run</span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span style={{ width: 10, height: 10, borderRadius: '50%', background: '#e8a33d' }} />Ponto de esforço percebido (azul fácil, âmbar moderado, laranja intenso, vermelho máximo)</span>
        <span>+N = mais treinos no mesmo dia</span>
      </div>
    </div>
  );
}
