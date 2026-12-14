import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Text } from '../src/PtText';
import { HomeBorder, HomeColors, HomeRadius, HomeSpace, HomeTypography } from './homeTheme';
import { fetchJsonAuth } from './homeApi';

// Proporcao de intensidade por zona (13/12/2026, pedido de Elton). Tudo vem do servidor; aqui so' se desenha. Descreve o que foi corrido, sem meta e sem julgamento.
interface Buckets { lightSec: number; moderateSec: number; intenseSec: number }
interface Distribution { hasReference: boolean; l1Pace: string | null; l2Pace: string | null; weeks: Array<Buckets & { weekStart: string; runs: number }>; runsTotal: number; runsWithPace: number }

const PARTS = [
  { key: 'lightSec', label: 'Leve', zones: 'Z1 e Z2', color: '#132A54' },
  { key: 'moderateSec', label: 'Moderado', zones: 'Z3', color: '#F2B84B' },
  { key: 'intenseSec', label: 'Intenso', zones: 'Z4 a Z6', color: '#E4694F' },
] as const;

const total = (b: Buckets) => b.lightSec + b.moderateSec + b.intenseSec;
const percent = (b: Buckets, key: keyof Buckets) => (total(b) > 0 ? Math.round((b[key] / total(b)) * 100) : 0);
const duration = (sec: number) => { const min = Math.round(sec / 60); return min >= 60 ? `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}` : `${min} min`; };
const shortDate = (day: string) => day.split('-').reverse().slice(0, 2).join('/');

function Bar({ buckets }: { buckets: Buckets }) {
  return (
    <View style={styles.bar}>
      {PARTS.map((part) => (buckets[part.key] > 0 ? <View key={part.key} style={{ flex: buckets[part.key], backgroundColor: part.color }} /> : null))}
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

  const sum = (data?.weeks ?? []).reduce<Buckets>((acc, week) => ({ lightSec: acc.lightSec + week.lightSec, moderateSec: acc.moderateSec + week.moderateSec, intenseSec: acc.intenseSec + week.intenseSec }), { lightSec: 0, moderateSec: 0, intenseSec: 0 });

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
            {PARTS.map((part) => (
              <View key={part.key} style={styles.legend}>
                <View style={[styles.dot, { backgroundColor: part.color }]} />
                <Text style={styles.legendText}>{`${part.label} (${part.zones})`}</Text>
                <Text style={styles.legendValue}>{`${percent(sum, part.key)}% · ${duration(sum[part.key])}`}</Text>
              </View>
            ))}
            <Text style={styles.subtitle}>Semana a semana</Text>
            {data.weeks.map((week) => (
              <View key={week.weekStart} style={styles.week}>
                <Text style={styles.weekText}>{`Semana de ${shortDate(week.weekStart)} · leve ${percent(week, 'lightSec')}% · moderado ${percent(week, 'moderateSec')}% · intenso ${percent(week, 'intenseSec')}%`}</Text>
                <Bar buckets={week} />
              </View>
            ))}
            <Text style={styles.note}>{`Leve é mais lento que ${data.l1Pace} (L1) e intenso é mais rápido que ${data.l2Pace} (L2), pelas suas zonas atuais, aplicadas a todas as semanas. ${data.runsWithPace} de ${data.runsTotal} corridas têm ritmo ponto a ponto; tempo parado não entra.`}</Text>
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
  weekText: { ...HomeTypography.tertiary, color: HomeColors.textSecondary },
  note: { ...HomeTypography.tertiary, color: HomeColors.textSecondary, lineHeight: 16 },
});
