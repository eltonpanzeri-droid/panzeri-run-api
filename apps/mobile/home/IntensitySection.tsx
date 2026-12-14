import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Text } from '../src/PtText';
import { HomeBorder, HomeColors, HomeRadius, HomeSpace, HomeTypography } from './homeTheme';
import { fetchJsonAuth } from './homeApi';
import { Ionicons } from '@expo/vector-icons';
import { ZONE_CARD } from '../src/physicalTests/texts';

// Proporcao de intensidade por zona (13/12/2026, pedido de Elton). Tudo vem do servidor; aqui so' se desenha. Descreve o que foi corrido, sem meta e sem julgamento.
// `zones` = segundos em Z1..Z6, cada corrida lida com as zonas que valiam naquele dia.
interface Buckets { zones: number[] }
interface ZoneChange { date: string; l1Pace: string; l2Pace: string }
interface Distribution { hasReference: boolean; l1Pace: string | null; l2Pace: string | null; weeks: Array<Buckets & { weekStart: string; runs: number }>; changes?: ZoneChange[]; runsTotal: number; runsWithPace: number }

const PARTS = [
  { label: 'Muito leve', short: 'muito leve', zone: 'Z1', color: ZONE_CARD.Z1.color },
  { label: 'Leve', short: 'leve', zone: 'Z2', color: ZONE_CARD.Z2.color },
  { label: 'Moderado', short: 'moderado', zone: 'Z3', color: ZONE_CARD.Z3.color },
  { label: 'Intenso', short: 'intenso', zone: 'Z4', color: ZONE_CARD.Z4.color },
  { label: 'Intenso', short: 'intenso', zone: 'Z5', color: ZONE_CARD.Z5.color },
  { label: 'Severo', short: 'severo', zone: 'Z6', color: ZONE_CARD.Z6.color },
];

const seconds = (b: Buckets, i: number) => b.zones?.[i] ?? 0;
const total = (b: Buckets) => PARTS.reduce((sum, _, i) => sum + seconds(b, i), 0);
const percent = (b: Buckets, sec: number) => (total(b) > 0 ? Math.round((sec / total(b)) * 100) : 0);
// No texto da semana, Z4 e Z5 aparecem juntas como "intenso".
const weekSummary = (b: Buckets) => [['muito leve', seconds(b, 0)], ['leve', seconds(b, 1)], ['moderado', seconds(b, 2)], ['intenso', seconds(b, 3) + seconds(b, 4)], ['severo', seconds(b, 5)]]
  .map(([name, sec]) => `${name} ${percent(b, sec as number)}%`).join(' · ');
const duration = (sec: number) => { const min = Math.round(sec / 60); return min >= 60 ? `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}` : `${min} min`; };
const shortDate = (day: string) => day.split('-').reverse().slice(0, 2).join('/');

function Bar({ buckets }: { buckets: Buckets }) {
  return (
    <View style={styles.bar}>
      {PARTS.map((part, i) => (seconds(buckets, i) > 0 ? <View key={part.zone} style={{ flex: seconds(buckets, i), backgroundColor: part.color }} /> : null))}
    </View>
  );
}

function ChangeMark({ change }: { change: ZoneChange }) {
  return (
    <View style={styles.change}>
      <Ionicons name="flag" size={14} color={HomeColors.textPrimary} />
      <Text style={styles.changeText}>{`Zonas atualizadas em ${shortDate(change.date)}: L1 ${change.l1Pace} e L2 ${change.l2Pace}. Valem desse dia em diante.`}</Text>
    </View>
  );
}

export function IntensitySection({ accessToken }: { accessToken: string }) {
  const [data, setData] = useState<Distribution | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    fetchJsonAuth<Distribution>('/physiology/intensity', accessToken).then((result) => { if (alive) setData(result); });
    return () => { alive = false; };
  }, [accessToken]);

  const sum: Buckets = { zones: PARTS.map((_, i) => (data?.weeks ?? []).reduce((acc, week) => acc + seconds(week, i), 0)) };
  // Cada mudanca aparece logo acima da semana em que aconteceu (a lista vai da semana mais nova para a mais antiga).
  const changesFor = (index: number) => (data?.changes ?? []).filter((change) => change.date >= data!.weeks[index].weekStart && (index === 0 || change.date < data!.weeks[index - 1].weekStart)).reverse();

  return (
    <View style={[styles.card, HomeBorder.card]}>
      <Text style={styles.title}>Intensidade das suas corridas</Text>
      {data === undefined ? <ActivityIndicator size="small" color={HomeColors.panzeriInteraction} />
        : data === null ? <Text style={styles.text}>Não foi possível carregar agora. Abra a tela novamente.</Text>
        : !data.hasReference ? <Text style={styles.text}>Para separar as zonas, precisamos de um teste físico registrado. Abra "Testes físicos" no menu.</Text>
        : data.weeks.length === 0 ? <Text style={styles.text}>Ainda não há corrida com o ritmo ponto a ponto nas semanas encerradas.</Text>
        : (
          <>
            <Text style={styles.text}>{`Tempo correndo em cada faixa nas últimas ${data.weeks.length === 1 ? 'semana encerrada' : 'semanas encerradas'} com corrida.`}</Text>
            <Bar buckets={sum} />
            {PARTS.map((part, i) => (
              <View key={part.zone} style={styles.legend}>
                <View style={[styles.dot, { backgroundColor: part.color }]} />
                <Text style={styles.legendText}>{`${part.label} (${part.zone})`}</Text>
                <Text style={styles.legendValue}>{`${percent(sum, seconds(sum, i))}% · ${duration(seconds(sum, i))}`}</Text>
              </View>
            ))}
            <Text style={styles.subtitle}>Semana a semana</Text>
            {data.weeks.map((week, index) => (
              <React.Fragment key={week.weekStart}>
                {changesFor(index).map((change) => <ChangeMark key={change.date} change={change} />)}
                <View style={styles.week}>
                  <Text style={styles.weekText}>{`Semana de ${shortDate(week.weekStart)} · ${weekSummary(week)}`}</Text>
                  <Bar buckets={week} />
                </View>
              </React.Fragment>
            ))}
            <Text style={styles.note}>{`Cada corrida é lida com as zonas que valiam no dia dela: uma referência nova não muda o que já passou. Hoje, L1 ${data.l1Pace} e L2 ${data.l2Pace}. ${data.runsWithPace} de ${data.runsTotal} corridas têm ritmo ponto a ponto; tempo parado não entra.`}</Text>
          </>
        )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: HomeColors.surface, borderRadius: HomeRadius.cardLarge, padding: HomeSpace.component, gap: HomeSpace.small },
  title: { ...HomeTypography.bodyMedium, color: HomeColors.textPrimary },
  subtitle: { ...HomeTypography.bodyMedium, color: HomeColors.textPrimary, marginTop: HomeSpace.small },
  text: { ...HomeTypography.body, color: HomeColors.textSecondary, lineHeight: 21 },
  bar: { flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden', backgroundColor: HomeColors.surfaceHighlight },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { ...HomeTypography.body, color: HomeColors.textPrimary, flex: 1 },
  legendValue: { ...HomeTypography.bodyMedium, color: HomeColors.textPrimary },
  week: { gap: 4 },
  change: { flexDirection: 'row', alignItems: 'center', gap: 6, borderTopWidth: 1, borderTopColor: HomeColors.textPrimary, paddingTop: 6 },
  changeText: { ...HomeTypography.tertiary, color: HomeColors.textPrimary, flex: 1 },
  weekText: { ...HomeTypography.tertiary, color: HomeColors.textSecondary },
  note: { ...HomeTypography.tertiary, color: HomeColors.textSecondary, lineHeight: 16 },
});
