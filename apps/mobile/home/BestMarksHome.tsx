import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '../src/PtText';
import { fetchJsonAuth } from './homeApi';
import { HomeColors, HomeRadius, HomeShadow } from './homeTheme';
import { BestMark, DistanceMarks, formatMarkDate, formatMarkPace, formatMarkTime } from './bestMarks';

// Melhores marcas na TELA INICIAL (01/12/2026, pedido de Elton): as marcas que a aluna fez DEPOIS de comecar no Panzeri Run (a partir do primeiro programa). O servidor calcula tudo (GET /me/best-marks, campo
// sinceStart); aqui so' se mostra. A tela completa (todas as distancias, ranking, origem de cada marca e o relato da entrevista) continua em Evolucao > Melhores marcas.
interface Response { sinceStart?: { since: string; marks: DistanceMarks[] } }
const FEATURED = ['5km', '10km', 'half', 'marathon'];

export function BestMarksHome({ accessToken, onOpenAll }: { accessToken: string; onOpenAll: () => void }) {
  const [data, setData] = useState<Response | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    void fetchJsonAuth<Response>('/me/best-marks', accessToken).then((value) => { if (alive) setData(value); });
    return () => { alive = false; };
  }, [accessToken]);

  if (!data?.sinceStart) return null; // sem resposta (ou servidor antigo): o bloco nao aparece
  const withMark = data.sinceStart.marks.filter((item): item is DistanceMarks & { best: BestMark } => item.best !== null);
  const featured = FEATURED.map((id) => withMark.find((item) => item.distanceId === id)).filter((item): item is DistanceMarks & { best: BestMark } => !!item);
  const shown = featured.length > 0 ? featured : [...withMark].sort((a, b) => b.meters - a.meters).slice(0, 3);

  return (
    <View style={styles.card} accessibilityLabel="Suas melhores marcas">
      <View style={styles.head}>
        <Ionicons name="trophy-outline" size={20} color={HomeColors.panzeriInteraction} />
        <Text style={styles.title}>Suas melhores marcas</Text>
      </View>
      <Text style={styles.subtitle}>Feitas desde que você começou no Panzeri Run ({formatMarkDate(data.sinceStart.since)}).</Text>
      {shown.length === 0 ? (
        <Text style={styles.empty}>Quando você registrar uma corrida de 1 km ou mais, as suas melhores marcas aparecem aqui.</Text>
      ) : shown.map((item) => (
        <View key={item.distanceId} style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.distance}>{item.label}</Text>
            <Text style={styles.meta}>{formatMarkDate(item.best.localDate)} · {formatMarkPace(item.best.paceSecondsKm)}{item.best.extraMeters >= 1 ? ' · tempo da corrida inteira' : ''}</Text>
          </View>
          <Text style={styles.time}>{formatMarkTime(item.best.seconds)}</Text>
        </View>
      ))}
      <Pressable style={styles.link} onPress={onOpenAll} accessibilityRole="button" accessibilityLabel="Ver todas as melhores marcas">
        <Text style={styles.linkText}>Ver todas as marcas</Text>
        <Ionicons name="chevron-forward" size={16} color={HomeColors.panzeriInteraction} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: HomeColors.surface, borderRadius: HomeRadius.cardMedium, padding: 16, gap: 8, borderWidth: 1, borderColor: HomeColors.divider, ...HomeShadow.card },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 18, fontWeight: '800', color: HomeColors.textPrimary },
  subtitle: { fontSize: 12, color: HomeColors.textSecondary },
  empty: { fontSize: 13, color: HomeColors.textSecondary },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, borderTopWidth: 1, borderTopColor: HomeColors.divider },
  distance: { fontSize: 14, fontWeight: '800', color: HomeColors.textPrimary },
  meta: { fontSize: 11, color: HomeColors.textTertiary },
  time: { fontSize: 20, fontWeight: '800', color: HomeColors.panzeriPrimary },
  link: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  linkText: { fontSize: 14, fontWeight: '700', color: HomeColors.panzeriInteraction },
});
