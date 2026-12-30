'use client';

import React, { useState } from 'react';
import { Card, Empty, nf } from './viz';
import { Legend, SEG_COLOR, WeeklyChart } from './observatory-weekly';
import type { WeeklyLine } from './observatory-weekly';
import { helpFor } from './observatory-help';

// Observatório: EVOLUÇÃO DA DOR (30/12/2026, ordem de Elton). Gráficos semana a semana somando as alunas do grupo escolhido: todas juntas, por faixa de km semanal ou por faixa de pace.
// Só agregados. Tipos espelham apps/api/src/observatory/observatory-evolution.ts.

export type EvoSeries = { key: string; label: string; weekly: Array<number | null>; cumulative: Array<number | null> };
export type EvoLocation = { key: string; label: string; reports: number; count: EvoSeries; per100All: EvoSeries; per1000Km: EvoSeries; per100BySegment: EvoSeries[] };
export type EvoGroup = {
  key: string; label: string; suppressed: boolean; participants: number | null;
  totals: { trainings: number; painTrainings: number; runKm: number; reports: number } | null;
  feedback: { painPer100: EvoSeries[]; levelPointsPer100: EvoSeries[]; meanLevelAmongPain: EvoSeries[]; painPer1000Km: EvoSeries[]; levelPointsPer1000Km: EvoSeries[] } | null;
  relatar: { count: EvoSeries; per100: EvoSeries[]; per1000Km: EvoSeries; notePointsPer1000Km: EvoSeries; meanNote: EvoSeries } | null;
  locations: EvoLocation[];
};
export type EvolutionBy = 'all' | 'km' | 'pace';
export type PainEvolution = { by: EvolutionBy; weeks: string[]; note: string; groups: EvoGroup[]; withoutGroup: number };

const PAL = ['#e5484d', '#2f7de1', '#e8a317', '#8b5cf6', '#16a34a', '#0ea5e9', '#db2777', '#64748b', '#f97316', '#14b8a6'];
const SEGMENTS = ['corrida', 'extra_corrida', 'fortalecimento', 'musculacao', 'extra_geral', 'outras'];
const has = (s: EvoSeries) => s.weekly.some((v) => v != null);
const find = (list: EvoSeries[] | undefined, key: string) => list?.find((s) => s.key === key);
// Pontos por 100 treinos viram nota média por treino (0 a 10): o mesmo número dividido por 100.
const per100ToNote = (s: EvoSeries | undefined): EvoSeries | undefined => (s ? { ...s, weekly: s.weekly.map((v) => (v == null ? null : v / 100)), cumulative: s.cumulative.map((v) => (v == null ? null : v / 100)) } : undefined);
const fmt = (v: number) => nf(v, 1);

const BY_OPTIONS: Array<[EvolutionBy, string]> = [['all', 'Todas as alunas juntas'], ['km', 'Por faixa de km por semana'], ['pace', 'Por faixa de pace']];
const COMPARE: Array<{ id: string; label: string; unit: string; of: (g: EvoGroup) => EvoSeries | undefined }> = [
  { id: 'pain', label: 'Treinos com dor a cada 100 treinos', unit: 'por 100 treinos', of: (g) => find(g.feedback?.painPer100, 'total') },
  { id: 'points', label: 'Nota média por treino (0 a 10)', unit: 'nota 0 a 10', of: (g) => per100ToNote(find(g.feedback?.levelPointsPer100, 'total')) },
  { id: 'mean', label: 'Nota média nos treinos com dor', unit: 'nota de 1 a 10', of: (g) => find(g.feedback?.meanLevelAmongPain, 'total') },
  { id: 'km', label: 'Treinos com dor a cada 1.000 km', unit: 'por 1.000 km', of: (g) => find(g.feedback?.painPer1000Km, 'corridas') },
  { id: 'relatar', label: 'Relatos do Relatar dor a cada 100 treinos', unit: 'por 100 treinos', of: (g) => find(g.relatar?.per100, 'total') },
];
const LOC_METRICS: Array<{ id: 'count' | 'per100All' | 'per1000Km'; label: string; unit: string }> = [
  { id: 'count', label: 'Quantidade de relatos', unit: 'relatos' },
  { id: 'per100All', label: 'A cada 100 treinos', unit: 'por 100 treinos' },
  { id: 'per1000Km', label: 'A cada 1.000 km', unit: 'por 1.000 km' },
];

function Chips<T extends string>({ value, options, onChange, disabled }: { value: T; options: Array<[T, string]>; onChange: (v: T) => void; disabled?: boolean }) {
  return <div className="evoChips" role="tablist">{options.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={value === id} className={value === id ? 'on' : ''} disabled={disabled} onClick={() => onChange(id)}>{label}</button>)}</div>;
}

export function EvolutionTab({ evo, onChangeBy, loading }: { evo: PainEvolution; onChangeBy: (by: EvolutionBy) => void; loading: boolean }) {
  const [view, setView] = useState<'weekly' | 'cumulative'>('weekly');
  const [groupKey, setGroupKey] = useState('');
  const [compareId, setCompareId] = useState('pain');
  const [locMetric, setLocMetric] = useState<'count' | 'per100All' | 'per1000Km'>('count');
  const [regionKey, setRegionKey] = useState('');
  const pick = (s: EvoSeries) => (view === 'weekly' ? s.weekly : s.cumulative);
  const line = (s: EvoSeries, color: string, label?: string, dashed?: boolean): WeeklyLine => ({ key: `${s.key}-${label ?? ''}`, label: label ?? s.label, color, values: pick(s), dashed });
  const live = evo.groups.filter((g) => !g.suppressed);
  const group = evo.groups.find((g) => g.key === groupKey) ?? evo.groups[0];
  const weeks = evo.weeks;

  const chart = (title: string, lines: WeeklyLine[], unit: string, note?: string, helpText?: string) => {
    const shown = lines.filter((l) => l.values.some((v) => v != null));
    return (
      <Card title={title} help={helpText ?? helpFor(title)}>
        {shown.length === 0 ? <Empty title="Sem pontos para mostrar" text="Nenhuma semana do período tem dados para esta série." /> : (
          <>
            <WeeklyChart weeks={weeks} lines={shown} format={fmt} unit={unit} />
            <Legend lines={shown} />
          </>
        )}
        {note ? <p className="evoNote">{note}</p> : null}
      </Card>
    );
  };

  const regionLocation = group?.locations.find((l) => l.key === regionKey) ?? group?.locations[0];

  return (
    <>
      <Card wide title="Evolução da dor, semana a semana" help="Cada ponto do gráfico é uma semana (segunda a domingo) do período escolhido. Os números somam as alunas do grupo. Passe o mouse ou o dedo sobre o gráfico para ver o valor de cada semana. Uma lacuna na linha significa semana sem dado, nunca zero.">
        <p className="evoRead"><b>Como ler:</b> “Dor marcada no feedback” é a dor que a aluna marcou ao registrar o treino. “Relatar dor” é o botão avulso, com local e nota de 1 a 10, que não é ligado a nenhum treino. Os dois aparecem separados porque medem coisas diferentes.</p>
        <div className="evoBar">
          <span>Separar as alunas</span>
          <Chips value={evo.by} options={BY_OPTIONS} onChange={onChangeBy} disabled={loading} />
        </div>
        <div className="evoBar">
          <span>Mostrar</span>
          <Chips value={view} options={[['weekly', 'Semana a semana'], ['cumulative', 'Acumulado desde o início']]} onChange={setView} />
        </div>
        <p className="evoNote">{view === 'weekly' ? 'Semana a semana: cada ponto usa só os treinos e relatos daquela semana. Mostra a variação real, mas oscila mais quando há poucos treinos.' : 'Acumulado: cada ponto usa tudo desde o início do período até aquela semana. A linha fica mais suave e demora a reagir a mudanças.'}</p>
        <p className="evoNote">{evo.note}</p>
        {evo.by !== 'all' && evo.withoutGroup > 0 ? <p className="evoNote">{nf(evo.withoutGroup)} aluna(s) ficaram fora dos grupos porque não têm {evo.by === 'km' ? 'corrida no período' : 'pace medido'}.</p> : null}
      </Card>

      {evo.groups.length === 0 ? <Empty title="Sem alunas nesta separação" text="Nenhum grupo tem dados no período escolhido." /> : (
        <>
          {evo.by !== 'all' ? (
            <>
              <Card wide title="Comparação entre as faixas" help="Uma linha por faixa, para ver qual faixa tem mais dor e se a diferença aumenta ou diminui com o tempo. Escolha a medida nos botões abaixo.">
                <Chips value={compareId} options={COMPARE.map((c) => [c.id, c.label] as [string, string])} onChange={setCompareId} />
                {(() => {
                  const metric = COMPARE.find((c) => c.id === compareId) ?? COMPARE[0];
                  const lines = live.map((g, i) => { const s = metric.of(g); return s ? line(s, PAL[i % PAL.length], g.label) : null; }).filter((l): l is WeeklyLine => l != null && l.values.some((v) => v != null));
                  return lines.length === 0 ? <Empty title="Sem pontos para mostrar" text="Nenhuma faixa tem dado desta medida no período." /> : <><WeeklyChart weeks={weeks} lines={lines} format={fmt} unit={metric.unit} /><Legend lines={lines} /></>;
                })()}
              </Card>
              <div className="evoBar"><span>Ver em detalhe</span><Chips value={group?.key ?? ''} options={evo.groups.map((g) => [g.key, g.label] as [string, string])} onChange={setGroupKey} /></div>
            </>
          ) : null}

          {!group || group.suppressed || !group.feedback || !group.relatar || !group.totals ? <Empty title="Grupo oculto" text="Poucas alunas neste grupo: os números ficam ocultos para não identificar ninguém." /> : (
            <>
              <p className="evoRead"><b>{group.label}:</b> {nf(group.participants)} aluna(s), {nf(group.totals.trainings)} treinos, {nf(group.totals.runKm, 0)} km de corrida, {nf(group.totals.painTrainings)} treinos com dor marcada e {nf(group.totals.reports)} relatos no Relatar dor.</p>

              <h3 className="evoSub">Dor a cada 100 treinos</h3>
              <div className="evoGrid">
                {chart('Dor a cada 100 treinos, todas as modalidades', [
                  line(find(group.feedback.painPer100, 'total')!, '#e5484d', 'Dor marcada no feedback do treino'),
                  line(find(group.relatar.per100, 'total')!, '#2f7de1', 'Relatos do Relatar dor', true),
                ], 'por 100 treinos', 'A linha cheia conta treinos com dor marcada. A tracejada conta relatos avulsos do Relatar dor sobre os mesmos 100 treinos.')}
                {chart('Dor a cada 100 treinos, por tipo de treino', SEGMENTS.map((id) => { const s = find(group.feedback!.painPer100, id); return s && has(s) ? line(s, SEG_COLOR[id] ?? '#64748b') : null; }).filter((l): l is WeeklyLine => l != null), 'por 100 treinos', 'Cada linha usa só os treinos daquele tipo. Tipo sem treino na semana fica em branco.')}
              </div>

              <h3 className="evoSub">Intensidade da dor</h3>
              <div className="evoGrid">
                {chart('Nota média por treino, com ou sem dor (0 a 10)', [line(per100ToNote(find(group.feedback.levelPointsPer100, 'total'))!, '#e8a317', 'Nota média por treino')], 'nota 0 a 10', 'Soma das notas de dor dividida por todos os treinos, inclusive os sem dor, que valem 0. Cai quando a dor fica rara ou mais leve. Nunca passa de 10.')}
                {chart('Intensidade média só dos treinos com dor', [line(find(group.feedback.meanLevelAmongPain, 'total')!, '#8b5cf6', 'Nota média (1 a 10)')], 'nota', 'Só entram os treinos em que a aluna marcou dor. Mostra se, quando dói, está doendo mais ou menos.')}
              </div>

              <h3 className="evoSub">Dor a cada 1.000 km de corrida</h3>
              <div className="evoGrid">
                {chart('Treinos com dor a cada 1.000 km', [
                  line(find(group.feedback.painPer1000Km, 'corridas')!, '#e5484d', 'Dor marcada no feedback (corrida)'),
                  line(group.relatar.per1000Km, '#2f7de1', 'Relatos do Relatar dor', true),
                ], 'por 1.000 km', 'Os km são só de corrida. Os relatos do Relatar dor são divididos pelos km de corrida do mesmo período, sem dizer que a dor veio da corrida.')}
                {chart('Intensidade das dores a cada 1.000 km', [
                  line(find(group.feedback.levelPointsPer1000Km, 'corridas')!, '#e8a317', 'Pontos de intensidade (feedback, corrida)'),
                  line(group.relatar.notePointsPer1000Km, '#8b5cf6', 'Soma das notas do Relatar dor', true),
                ], 'pontos por 1.000 km', 'Soma das notas de dor dividida pelos km corridos, vezes 1.000.')}
              </div>

              <h3 className="evoSub">Locais da dor (Relatar dor)</h3>
              {group.locations.length === 0 ? <Empty title="Nenhum relato com local no período" /> : (
                <>
                  <div className="evoGrid">
                    <Card title="Evolução de cada local, todas as modalidades" help="Uma linha por local do corpo, somando todas as modalidades. Só os locais mais relatados do período aparecem.">
                      <Chips value={locMetric} options={LOC_METRICS.map((m) => [m.id, m.label] as ['count' | 'per100All' | 'per1000Km', string])} onChange={setLocMetric} />
                      {(() => {
                        const lines = group.locations.map((l, i) => line(l[locMetric], PAL[i % PAL.length], l.label)).filter((l) => l.values.some((v) => v != null));
                        const unit = LOC_METRICS.find((m) => m.id === locMetric)?.unit ?? '';
                        return lines.length === 0 ? <Empty title="Sem pontos para mostrar" /> : <><WeeklyChart weeks={weeks} lines={lines} format={fmt} unit={unit} /><Legend lines={lines} /></>;
                      })()}
                      <p className="evoNote">{locMetric === 'count' ? 'Quantidade de relatos do local em cada semana.' : locMetric === 'per100All' ? 'Relatos do local divididos pelos treinos de todas as modalidades, vezes 100.' : 'Relatos do local divididos pelos km de corrida, vezes 1.000.'}</p>
                    </Card>
                    <Card title="Um local por tipo de treino" help="Escolha o local do corpo. Cada linha mostra os relatos desse local divididos pelos treinos de um tipo, a cada 100 treinos. O Relatar dor não diz em qual treino a dor aconteceu, então isto compara exposição e não aponta o culpado.">
                      <Chips value={regionLocation?.key ?? ''} options={group.locations.map((l) => [l.key, l.label] as [string, string])} onChange={setRegionKey} />
                      {(() => {
                        const lines = (regionLocation?.per100BySegment ?? []).filter(has).map((s) => line(s, SEG_COLOR[s.key] ?? '#64748b'));
                        return lines.length === 0 ? <Empty title="Sem pontos para mostrar" /> : <><WeeklyChart weeks={weeks} lines={lines} format={fmt} unit="por 100 treinos do tipo" /><Legend lines={lines} /></>;
                      })()}
                      <p className="evoNote">Relatos do local ÷ 100 treinos de cada tipo no mesmo período.</p>
                    </Card>
                  </div>
                </>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}
