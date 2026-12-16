import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../src/PtText';
import { formatNumberBr } from '../src/formatBr';
import { HomeBorder, HomeColors, HomeRadius, HomeSpace, HomeTypography } from './homeTheme';
import { fetchJsonAuth, fetchSnapshot } from './homeApi';
import { dayFromIso } from './chartData';
import { TermChart, TermPoint } from './TermChart';
import { ProgressWeek, fillWeeks, isCurrentWeek } from './progressLogic';

const km = (value: number) => `${formatNumberBr(Math.round(value * 10) / 10)} km`;

// Cartao "Volume semanal de treino" da tela inicial (16/12/2026, desenho de Elton), no padrao unico dos graficos (TermChart).
export function ProgressCard({ accessToken, todayIso }: { accessToken: string; todayIso: string }) {
  const [weeks, setWeeks] = useState<ProgressWeek[] | null | undefined>(undefined);
  const [terms, setTerms] = useState<TermPoint[]>([]);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let alive = true;
    setWeeks(undefined);
    void fetchJsonAuth<{ recentWeeks: ProgressWeek[] }>('/me/evolution/overview?recentWeeks=600', accessToken)
      .then((r) => { if (alive) setWeeks(r?.recentWeeks ?? null); });
    void fetchSnapshot('training.volumeCompletedTotalKm', accessToken, { reference: true })
      .then((snapshot) => { if (alive) setTerms(snapshot?.terms ?? []); });
    return () => { alive = false; };
  }, [accessToken, retry]);

  const points = fillWeeks(weeks ?? [], todayIso).map((w) => ({
    x: dayFromIso(`${w.weekStart}T12:00:00.000Z`),
    value: w.kmPercorridos,
    planned: w.kmPrescritos,
    inProgress: isCurrentWeek(w.weekStart, todayIso),
    note: w.sessoesPrescritas > 0 ? `Treinos do programa nesta semana: ${w.sessoesFeitas} de ${w.sessoesPrescritas}${w.adherencePercent != null ? ` · aderência ${w.adherencePercent}%` : ''}` : null,
  }));

  return (
    <View style={[styles.card, HomeBorder.card]}>
      <View style={{ gap: 2 }}>
        <Text style={styles.title}>Volume semanal de treino</Text>
        <Text style={styles.subtitle}>Seu volume (km) e as tendências de curto, médio e longo prazo.</Text>
      </View>
      {weeks === undefined ? (
        <View style={styles.empty}><ActivityIndicator /></View>
      ) : weeks === null ? (
        <Pressable onPress={() => setRetry((n) => n + 1)} style={styles.empty} accessibilityRole="button">
          <Text style={styles.subtitle}>Não foi possível carregar o gráfico. Toque para tentar de novo.</Text>
        </Pressable>
      ) : points.length === 0 ? (
        <Text style={styles.subtitle}>Seu volume aparece aqui conforme você realiza os treinos.</Text>
      ) : (
        <TermChart points={points} terms={terms} unitWord="semanas" valueLabel="Realizado" plannedLabel="Programado" format={km} axisFormat={(v) => formatNumberBr(Math.round(v * 10) / 10)} todayIso={todayIso} defaultPreset="6m" />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: HomeColors.surface, borderRadius: HomeRadius.cardLarge, padding: HomeSpace.component, gap: HomeSpace.related },
  title: { ...HomeTypography.sectionTitle, color: HomeColors.textPrimary },
  subtitle: { ...HomeTypography.body, color: HomeColors.textSecondary },
  empty: { minHeight: 230, alignItems: 'center', justifyContent: 'center' },
});
